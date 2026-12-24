# 06. Serving Predictions

A trained model is a file. Turning it into something useful means getting the right facts to it, quickly, and doing something sensible when that fails.

This chapter follows one prediction service from the decision about when to compute answers, through nightly batches and live streams, the stages that narrow millions of items to a dozen, the budget of milliseconds and where it goes, to the careful steps of going live, the way back, and the log that feeds the next model. Chapter 3 made sure the features mean the same thing in training and serving; this chapter makes sure they arrive on time.

## How to read this chapter

There are five groups of sections, and each can be read alone once you know the running example.

| Group | Sections | What you can do afterwards |
| --- | --- | --- |
| Choosing how to answer | When is the answer needed?, up to One price list for every shortcut | Pick batch, stream or request, and say what each shortcut costs |
| Answering in time | Where the time goes, up to Capacity and cost | Set deadlines, build fallbacks, survive a rush, size the servers |
| Changing the model safely | Packaging a model, up to Save what you served | Ship, compare, stop and undo a release, and keep a useful record |
| Cases and failures | Five small programs that are wrong, up to Four incidents | Recognise the same faults in other clothes |
| Using it | People, tests, the card, the plan, the interviews and the exercises | Run a service with a team, and talk about one under pressure |

On a first reading take the running example, *When is the answer needed?*, *One price list for every shortcut*, *Fetching features with a deadline*, *What if it fails?* and *Going live in steps*. That is about half an hour. A second reading is for the simulations: every listing uses only the standard library and they run in order as one program, so change a number and see what moves. The night before an interview, read the mock interview, the questions after it and the summary, and do the first six exercises on paper.

All numbers in this chapter are illustrative. Those that come out of a listing were computed by it; the others were chosen to be plausible.

## A running example

A city library service has 38 branches, 600,000 members and 2.4 million items. When a member opens its app, the home screen shows a shelf called "For you": twelve books that are on the shelves of the member's branch right now. In the form from Chapter 1:

> When a member opens the app, we predict which books at their branch they are most likely to borrow, so that the home screen shows twelve worth walking over for.

On a typical day about 90,000 members open the app, 15% of the total, and each is shown one shelf. Most of the day that is a trickle. The exception is ten o'clock on Saturday, when the week's new books open for reservation and a message goes to everybody's phone: for a few minutes the app is opened 120 times a second. The shelf must be ready within 200 milliseconds for 99 requests in 100, measured at the server, or the app shows something simpler.

Two costs matter for what follows. *Finding* a few hundred promising books for one member, by searching the catalogue in several ways, takes about 250 milliseconds of processor time. *Scoring* 600 of them with the model takes 35.

## When is the answer needed?

| Way of working | Suits | Watch out for |
| --- | --- | --- |
| Work everything out overnight | A weekly email, a list of leads | Stale answers, and new users with none |
| Work it out on request | Fraud checks, search | Every millisecond counts |
| Work it out when something happens | Alarms, live positions | Events that arrive late, twice or not at all |
| Mix them | A home page | Two paths to maintain |

Overnight work is simpler and cheaper to run. Use it whenever yesterday's answer is still a good one. A failure at two in the morning has hours to be repaired, the results can be inspected before anybody sees them, and nothing has to be fast.

Two questions settle most cases. How many of the answers will ever be looked at? And how soon after it was computed does an answer go wrong?

### How many will be looked at?

For the library, here is the arithmetic for three plans.

| Plan | Members worked out | Processor time a day | Cores busy at the peak |
| --- | --- | --- | --- |
| Everything at night, for everybody | 600,000 | 47.5 core-hours | none |
| Everything on request | 90,000 | 7.1 core-hours | 34 |
| Find at night for active members, score on request | 200,000, then 90,000 | 15.8 + 0.9 core-hours | 4.2 |

The first row wastes most of its work: 85% of those shelves are never seen, because most members do not open the app that day. The second does the least work of all and is the hardest to run. At 120 opens a second, $120 \times 0.285 = 34$ cores would be busy, against about 0.3 on an average minute, and since finding alone takes 250 milliseconds, no request could meet the budget without being split over several cores.

The third does more than twice the work of the second and needs an eighth of its peak. That is the usual shape of the bargain. Machines at night are idle or cheap; what costs money is being ready for the busiest minute. So move the work, even at the price of doing more of it.

### How soon does it go wrong?

A shelf worked out at three in the morning is right at three in the morning. The branch opens at nine, and people borrow books. The most promising books are popular ones, so they go first.

### Python
```python
import math


def still_there(daily_rate, open_hours, day=10):
    """Chance that a single copy is still on the shelf after some opening hours, if on
    average it would be borrowed `daily_rate` times in a full day of `day` hours."""
    return math.exp(-daily_rate * open_hours / day)


def missing_books(rates, hour, refreshes=(3,), opens=9, closes=19):
    """Books on a 12-book shelf that have gone by `hour`, when the shelf was last checked
    at the latest of the `refreshes` before it. At least one must lie before it."""
    last = max(r for r in refreshes if r <= hour)

    def open_hours(h):
        return min(max(h, opens), closes) - opens
    passed = open_hours(hour) - open_hours(last)
    return sum(1 - still_there(rate, passed) for rate in rates)
```

`still_there` treats borrowings as random events: if a copy would be taken 0.6 times in an average day of ten opening hours, the chance that it survives the day is $e^{-0.6} = 0.55$. `missing_books` adds up the chances for a shelf. Give the twelve books on a shelf daily rates from 0.6 for the first down to 0.16 for the last.

| Time | Gone, if last checked at 03:00 | Also checked at 13:00 | Checked every two hours from 11:00 |
| --- | --- | --- | --- |
| 11:00 | 0.9 of 12 | 0.9 | 0 |
| 13:00 | 1.7 | 0 | 0 |
| 15:00 | 2.4 | 0.9 | 0 |
| 17:00 | 3.1 | 1.7 | 0 |
| 19:00 | 3.7 | 2.4 | 0.9 |

![Curves of the average number of missing books on a twelve-book shelf from 8:00 to 20:00. The curve for a shelf checked only at 03:00 climbs from 0 at 9:00 to 3.7 at 19:00. With a second check at 13:00 it drops to 0 there and climbs again to 2.4. With a check every two hours it is a low saw-tooth under 0.9.](06-stale-shelf.svg)
<p align="center">Figure 1: How a night-time shelf empties during the day. Each extra check resets the damage, and the last one matters most.</p>

A member who visits the branch at five o'clock would find a quarter of the shelf gone, and a shelf of books that are no longer there is worse than no shelf. So *availability* must be read at the moment of the request, or every few minutes. The member's own day matters too: whoever returned three books at 11:00 has just told the library something, and a member who joined at noon has no night shelf at all.

Other facts age slowly. A book's author never changes. Which books are borrowed together moves over weeks. What this member has liked over five years will be the same tomorrow. The question "batch or live?" therefore belongs to each *fact*, not to the system, and the design follows from sorting them.

| Fact | Goes stale in | So it is |
| --- | --- | --- |
| Which books suit this member, broadly | Weeks | Worked out at night |
| How popular a book is at this branch | A day | Worked out at night |
| What the member did today | At once | Read on request |
| Whether a copy is on the shelf | Minutes | Read on request |

### The design that follows

Each night, for the 200,000 members active in the last 90 days, a batch job finds about 600 candidates each, gives them a first score and stores them. When the app opens, the service reads the member's candidates, drops the ones that are not on the shelf or have been borrowed since, scores the rest again with today's facts, and applies the rules. Inactive members, and those who joined since the night, get the shelf of the most borrowed books at their branch this week, refreshed every hour. The slow part runs where time is plentiful; only the cheap, fresh parts run on request.

One more way of working is missing from this list, because the library hardly needs it: acting when something *happens*, without anybody asking. The section after next is about that.

## Publishing the nightly batch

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

### The batch that was too similar

In its second month the library's job passed all three checks for four nights running while members complained that their shelves never changed. An upstream copy had stopped, so the job read the same loans table every night and produced the same shelves. Same number of members, same share of empty shelves, same average score: nothing could look healthier.

A check that only asks "has it moved too far?" is blind to a job that has stopped moving. Ask also how much *should* change on an ordinary night.

### Python
```python
def turnover(new, old):
    """Average share of a member's shelf that was not on it the night before."""
    shares = []
    for member, shelf in new.items():
        before = {book for book, _ in old.get(member, [])}
        if shelf and before:
            shares.append(sum(book not in before for book, _ in shelf) / len(shelf))
    return sum(shares) / len(shares) if shares else None


def usual_range(history, spare=0.25):
    """(low, high) limits a little wider than anything seen on past ordinary nights, of which
    there must be at least one."""
    low, high = min(history), max(history)
    room = spare * (high - low)
    return low - room, high + room
```

`turnover` measures how much of a shelf is new since the night before, averaged over members who have one on both nights; it returns `None` when nobody does. `usual_range` turns past nights into two limits, with a quarter of the observed spread added on each side.

![Sixty nights of turnover as dots. Most lie between 14 and 25 per cent with a rise after every Saturday, inside a shaded band from 11 to 27 per cent. Four nights in a row, 41 to 44, sit at zero, far below the band. One night, 52, sits at 61 per cent, above it.](06-turnover.svg)
<p align="center">Figure 2: Share of each shelf that is new since the night before, over sixty made-up nights. The stuck table and the night a new model shipped are both outside the band, on opposite sides.</p>

The library's turnover runs from 14% on a quiet Tuesday to 25% after a Saturday, so the band is 11% to 27%. The four stuck nights scored exactly zero. A floor on change costs one line and catches a whole family of faults: frozen inputs, a job that reads yesterday's output, a cache that never expires.

Learn limits from history instead of choosing round ones. The 10% in `batch_problems` was a guess. The library's count of members with a shelf turned out never to move by more than 1.3% from one night to the next, so 10% would let 20,000 members lose their shelf in silence. The top score wobbles more. Holidays and the week a new model ships move these numbers for good reasons; when a check fires, somebody looks, and either fixes the batch or publishes it by hand with a note.

Also record the age of the shelves being served, and alert when it passes about 36 hours. A batch blocked for two nights is a problem even if every shelf in it is sound.

### Let a request see one night only

A pointer has one more trap. Suppose the service looks up the pointer, reads the member's candidates, and a moment later looks up the pointer again to read their stored scores. If the switch happens between the two, the request joins last night's list to tonight's scores. It is rare, it is impossible to reproduce, and it always happens to somebody. Read the pointer once at the start of the request and pass the answer along. The same goes for the model version and every other setting that can change while a request is in flight.

## Following a stream: frost in the vines

Some predictions are needed when something happens, not when somebody asks. A wine growers' co-operative looks after 26 vineyards in a valley. On clear spring nights the cold settles near the ground and can kill the young shoots. Growers have tall fans that pull down the warmer air lying above, and a fan is only useful if it is running before the frost arrives. Starting one takes a person, a drive and a warm engine: about 40 minutes. The co-operative and its figures are invented; frost fans are not.

Each vineyard has a mast with a thermometer that sends a reading every five minutes by radio. The prediction is the temperature an hour ahead. When it falls to −1 °C or lower, the grower's telephone rings.

A nightly batch is useless here, and there is no request to answer, because the people who need the prediction are asleep. The work has to be started by the readings themselves. That is a *stream*: events arrive one after another, for ever, and each may change the answer.

Here is one made-up night, with the two things that go wrong most often built in. For 45 minutes the mast's radio is down, and when it returns it sends the newest reading first and then the backlog. And now and then a reading is sent twice.

### Python
```python
import random


def make_night(seed=11, gap=(250, 295)):
    """One made-up spring night in a vineyard, minute 0 being 21:00. Returns the true
    temperature by minute, and arrivals as (arrived, measured, degrees). During the gap the
    mast's radio is down; afterwards it sends the newest reading first, then the backlog."""
    rng = random.Random(seed)

    def true(m):
        fall = 7.5 - 9.6 * math.sin(math.pi * min(m, 540) / 1080)
        return fall + 0.4 * math.sin(m / 31) + (1.5 * (m - 540) / 60 if m > 540 else 0)
    arrivals, backlog = [], []
    for measured in range(0, 601, 5):
        reading = (measured, round(true(measured) + rng.gauss(0, 0.15), 2))
        if gap[0] <= measured < gap[1]:
            backlog.append(reading)
            continue
        arrivals.append((measured + rng.uniform(0.1, 1.5), *reading))
        if backlog:
            arrivals += [(measured + 2 + 0.1 * i, *old) for i, old in enumerate(reversed(backlog))]
            backlog = []
        if rng.random() < 0.05:
            arrivals.append((measured + rng.uniform(2, 4), *reading))      # sent twice
    return [true(m) for m in range(601)], sorted(arrivals)
```

To keep the listing short, a straight line through the last hour stands in for the model. A real one would also read wind, cloud and humidity; nothing below depends on that.

### The hasty version

The first version treated the stream as a list that grows. Take the last twelve arrivals, fit the line, look an hour ahead, and send a message whenever the answer changes.

### Python
```python
from bisect import insort


def line_ahead(readings, ahead):
    """Temperature `ahead` minutes after the last (minute, degrees), on the best straight line
    through at least one reading."""
    n = len(readings)
    middle = sum(m for m, _ in readings) / n
    level = sum(d for _, d in readings) / n
    spread = sum((m - middle) ** 2 for m, _ in readings)
    slope = sum((m - middle) * (d - level) for m, d in readings) / spread if spread else 0.0
    return level + slope * (readings[-1][0] + ahead - middle)


class FrostWatch:
    """Turns one vineyard's readings into a few messages, whatever order they arrive in."""

    def __init__(self, warn_at=-1.0, clear_at=0.5, ahead=60, keep=60, quiet=20):
        self.warn_at, self.clear_at, self.ahead = warn_at, clear_at, ahead
        self.keep, self.quiet = keep, quiet
        self.readings, self.warned, self.silent = [], False, False

    def hear(self, measured, degrees):
        """Take one reading. Returns 'warn', 'stand down' or None."""
        if any(m == measured for m, _ in self.readings):
            return None                                    # the same reading again
        insort(self.readings, (measured, degrees))         # in order of measuring, not arriving
        newest = self.readings[-1][0]
        self.readings = [r for r in self.readings if r[0] > newest - self.keep]
        if measured == newest:
            self.silent = False
        if len(self.readings) < 4:
            return None
        coming = line_ahead(self.readings, self.ahead)
        if not self.warned and coming <= self.warn_at:
            self.warned = True
            return "warn"
        if self.warned and coming >= self.clear_at:
            self.warned = False
            return "stand down"
        return None

    def tick(self, now):
        """Call every minute. Returns 'silent' once when no fresh reading has come for a while."""
        if self.readings and not self.silent and now - self.readings[-1][0] > self.quiet:
            self.silent = True
            return "silent"
        return None
```

```python
def hasty_watch(arrivals, warn_at=-1.0, ahead=60, last=12):
    """The first version: score each arrival with the last twelve as if they had just been
    measured, five minutes apart, and send a message whenever the answer changes."""
    recent, warned, messages = [], False, []
    for arrived, _, degrees in arrivals:
        recent = [*recent, degrees][-last:]
        if len(recent) < 4:
            continue
        frost = line_ahead([(5 * i, d) for i, d in enumerate(recent)], ahead) <= warn_at
        if frost != warned:
            warned = frost
            messages.append((arrived, "warn" if frost else "stand down"))
    return messages


def careful_watch(arrivals, watch, until=600):
    """The messages of a FrostWatch over the same arrivals, with a tick every minute."""
    messages, waiting = [], list(arrivals)
    for minute in range(until + 1):
        while waiting and waiting[0][0] <= minute:
            arrived, measured, degrees = waiting.pop(0)
            messages.append((arrived, watch.hear(measured, degrees)))
        messages.append((minute, watch.tick(minute)))
    return [(when, what) for when, what in messages if what]
```

On this night the temperature reached −1 °C at 02:46. This is what each version sent.

| Time | Hasty version | `FrostWatch` |
| --- | --- | --- |
| 01:26 | | silent |
| 01:57 | warn | warn |
| 01:57 | stand down | |
| 02:16 | warn | |
| 03:55 | stand down | |
| 04:01 | warn | |
| 04:10 | stand down | |
| 04:15 | warn | |
| 06:30 | stand down | |
| 06:50 | | stand down |

Follow the grower's night in the middle column. At 01:57 the radio comes back. The first reading through is the newest and the coldest, so the telephone rings. Then the backlog pours in, newest first, which means each reading is a little *warmer* than the one before. To a program that takes arrival order for time, the vineyard is warming up quickly, and within the same minute it sends her back to bed. The next warning comes at 02:16, half an hour before the frost and too late for a 40-minute start.

![A night from 21:00 to 07:00. The temperature falls from 7.5 degrees and crosses minus 1 at 02:46. Readings are missing from 01:10 to 01:50. Below, two rows of messages. The hasty version sends eight, four warnings and four all-clears. FrostWatch sends three: silent at 01:26, warn at 01:57, stand down at 06:50.](06-frost-night.svg)
<p align="center">Figure 3: One night and two programs. The grey band is the radio gap; the shaded stretch is the time below −1 °C.</p>

### Four repairs

**Order by when it was measured.** Every event has two times: when it happened and when it arrived. `FrostWatch` inserts each reading by the first, so a late one takes its proper place and the line is fitted to the real past. Only the last hour is kept, so a reading that turns up two hours late changes nothing.

**Take each event once.** A reading with a time already seen is ignored. Without that, a repeated reading counts double in the fit.

**Use two lines.** A forecast that hovers near −1 crosses it again and again. `FrostWatch` warns at −1 but stands down only when the forecast climbs above +0.5. Between the two it keeps its mind. This is called *hysteresis*, and it belongs in anything that turns a wobbling score into a message for a person.

**Treat silence as news.** A program driven by events does nothing when the events stop. From 01:10 to 01:57 the vineyard was cooling and the hasty version was perfectly calm. So a clock calls `tick` every minute, and when the newest reading is more than twenty minutes old the grower is told that nobody is watching. On this night that message, at 01:26, was the useful one: she drove out to look, and was standing next to the fan when the warning came.

How much does each repair do? I ran 300 nights through three versions.

| Version | Warnings a night | Nights with a false all-clear before the frost |
| --- | --- | --- |
| Hasty | 2.6 | all of them |
| Ordered by time, one line | 1.5 | 2% |
| Ordered by time, two lines | 1.0 | none |

Every simulated night has a radio gap, so "all of them" describes a bad radio, not a typical spring. The point is which repair cures which fault: ordering removes the false all-clear, and the second line removes the repetition.

### After a stop

The program itself will be restarted, for a new model or because the machine failed. What should it do with the two hours of readings it missed? They are waiting, and they are needed to rebuild the last hour's picture. But running them through as if they were news would ring telephones about a frost that came at midnight and has gone.

So separate the two jobs of an event. It always updates the *state*. It causes an *action* only if it is fresh. The co-operative's rule is that no message is sent while the program is reading events older than ten minutes; when it has caught up, it compares where it stands with the last message sent, and sends one if they differ. For that it must remember the last message somewhere that survives a restart, or a restart in the middle of a frosty night would ring everybody again.

The same split helps when a prediction has to be corrected. A shop window can be repainted; a telephone call cannot be taken back. Where the reader is a screen, publish every revision and let the newest win. Where the reader is a person, or a machine that acts, send as few messages as you can and say in each one what it replaces.

Chapter 5 of *Systems at Scale*, Work That Can Wait, covers the queue underneath: delivery that may repeat, order within a key, and what to do with events that always fail. The part that belongs to prediction is the one above it: which time counts, when an answer has changed enough to say so, and what silence means.

## Narrow it down in stages

You cannot run a heavy model over 2.4 million items for each visit. Use a funnel:

1. **Find** a few hundred candidates with something cheap, such as nearest neighbours of an embedding, recent items or popular ones.
2. **Rank** those with the careful model.
3. **Adjust** the final list with rules: remove what has been seen, mix the sources, respect stock.

The first stage only has to avoid missing good items. The second has to put them in order. Measure them separately, because no ranking can rescue an item that was never found.

![A funnel in three stages. Five candidate sources feed about 600 candidates out of 2.4 million items. A ranking model orders them. Rules remove borrowed and unavailable books and limit each author to two, leaving 12 on the shelf.](06-funnel.svg)
<p align="center">Figure 4: The library's funnel. Each stage is cheaper per item than the next, and sees far more items.</p>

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

## One price list for every shortcut

Serving is a series of small sacrifices. Score fewer candidates. Skip a fact that is slow to arrive. Show last night's list. Each saves something that is easy to measure, milliseconds or machines, and costs something that usually nobody has measured. Arguments about them then go to whoever sounds most certain.

They can all be priced in one unit. For the library it is *loans per 1,000 shelves*: how many books are borrowed because of a thousand shelves shown. With logged requests and a trained model, you can rebuild the shelf that each shortcut would have shown and add up the chances of a loan. Here the data is made up, which has an advantage: the model can be made perfect, so that every loan lost is lost by the serving.

### Python
```python
import random

WEIGHTS = {"history": 0.9, "taste": 0.6, "branch": 0.5, "today": 1.0}


def make_requests(count=150, books=2400, seed=6):
    """Made-up requests. Each is a list of books, the most promising first, with the four
    facts the model reads and whether the book has left the shelf since last night."""
    rng = random.Random(seed)
    requests = []
    for _ in range(count):
        active = rng.random() < 0.3                     # did something in the app or a branch today
        found = []
        for _ in range(books):
            book = {name: rng.gauss(0, 1) for name in ("history", "taste", "branch")}
            book["today"] = rng.gauss(0, 1) if active else 0.0
            book["gone"] = rng.random() < 0.08 * math.exp(0.6 * book["branch"])
            rough = book["history"] + book["taste"] + book["branch"] + rng.gauss(0, 1.5)
            found.append((rough, book))
        found.sort(key=lambda pair: pair[0], reverse=True)
        requests.append([book for _, book in found])
    return requests


def loan_chance(book):
    """Chance that this member borrows this book if it is shown and still on the shelf."""
    return min(1.0, math.exp(-9.2 + sum(w * book[name] for name, w in WEIGHTS.items())))


def loans_per_1000(requests, candidates=600, without=(), check_stock=True, k=12):
    """Expected loans per 1,000 shelves when serving takes some shortcut.

    The model is perfect, so every loan lost is lost by serving, not by training. A fact
    named in `without` is replaced by its training default, 0.
    """
    used = {name: w for name, w in WEIGHTS.items() if name not in without}
    total = 0.0
    for books in requests:
        pool = [b for b in books[:candidates] if not (check_stock and b["gone"])]
        pool.sort(key=lambda b: sum(w * b[name] for name, w in used.items()), reverse=True)
        total += sum(loan_chance(b) for b in pool[:k] if not b["gone"])
    return 1000 * total / len(requests)
```

Each made-up request holds 2,400 books, sorted by a rough score like the one the night job gives. A book has four facts: how well it fits the member's history, whether their taste matches, how popular it is at the branch, and how it relates to what the member did *today*. Only three members in ten have done anything today; for the rest that fact is 0 for every book. Some books have left the shelf since the night, popular ones more often.

`loans_per_1000` rebuilds the shelf under a given shortcut. A fact named in `without` is replaced by its default for every book, just as it would be if the store that holds it did not answer.

| Shortcut | Loans per 1,000 shelves | Kept |
| --- | --- | --- |
| None: 600 candidates, every fact | 60.1 | 100% |
| Score 400 candidates | 58.5 | 97% |
| Score 200 | 54.3 | 90% |
| Score 60 | 43.1 | 72% |
| Without stock: gone books stay on the shelf | 53.9 | 90% |
| Without branch popularity | 53.0 | 88% |
| Without the taste match | 48.9 | 81% |
| Without today's facts | 45.3 | 75% |
| Without history | 35.7 | 59% |
| Last night's shelf as it was: no stock, nothing from today | 39.7 | 66% |
| The branch's popular shelf, gone books removed | 12.3 | 20% |

![Horizontal bars of loans per 1,000 shelves. Everything live 60.1; 400 candidates 58.5; 200 candidates 54.3; no stock 53.9; no branch popularity 53.0; no taste 48.9; no today's facts 45.3; 60 candidates 43.1; last night's shelf 39.7; no history 35.7; popular shelf 12.3.](06-price-list.svg)
<p align="center">Figure 5: What each shortcut costs in one unit. The rest of the chapter spends from this list.</p>

These numbers belong to this made-up library. Your own will be different, and that is the reason to compute them. But look at what a list like this does to a discussion. The popular shelf, which every team calls "a perfectly good fallback", keeps a fifth of the value. Leaving stock out costs as much as throwing away two thirds of the candidates. And history is worth more than three times as much as popularity, so if the service can afford to wait for only one store, it is clear which.

### How many candidates?

The cost of scoring grows in a straight line and the gain does not. From 200 to 400 candidates adds 4.2 loans per 1,000 for 12 milliseconds. From 600 to 1,200 adds 1.4 for 35 more, and the whole 2,400 would add 1.7 for 105 more. Somewhere the next hundred books stop being worth their time, and the library stopped at 600.

That choice is right for calm hours. A later section gives up some of it on purpose when there is a rush.

### When nothing has changed

Seven requests in ten come from members who have done nothing today. For them, today's facts are zero for every book, so the live score puts the books in exactly the order that last night's score did. All that is left to do is to drop the books that have gone. Run separately on those requests, the shelf with and without the live scoring gives the same 37.0 loans per 1,000. On the others, live scoring lifts 63.0 to 109.2.

So the service first asks a cheap question: *has anything the model reads changed since the night?* If not, it filters the stored list and answers without calling the model. That removes 70% of the scoring and no loans at all. The question has to be asked honestly, though. "Anything" includes the version of the model. On the day a new version goes live, stored scores from the old one must not count as unchanged.

### A stage in the middle

Chapter 4 ends its ladder with models that are better and slower. Suppose a large model could read the taste match and the present one could not, which is a fair picture of how the two often differ. Scoring all 600 candidates with it takes 120 milliseconds. But the first model's order is already decent, and only the top of a list is ever shown.

### Python
```python
def loans_two_pass(requests, keep, k=12):
    """Loans per 1,000 shelves when a small model that cannot read `taste` orders 600 books
    and a large model, which can, orders again the best `keep` of them."""
    total = 0.0
    for books in requests:
        pool = [b for b in books[:600] if not b["gone"]]
        pool.sort(key=lambda b: sum(w * b[name] for name, w in WEIGHTS.items()
                                    if name != "taste"), reverse=True)
        best = sorted(pool[:keep], key=loan_chance, reverse=True) + pool[keep:]
        total += sum(loan_chance(b) for b in best[:k])
    return 1000 * total / len(requests)
```

| Scored again by the large model | Loans per 1,000 | Scoring time |
| --- | --- | --- |
| None | 48.9 | 35 ms |
| Best 24 | 56.2 | 40 ms |
| Best 60 | 59.5 | 47 ms |
| Best 120 | 60.0 | 59 ms |
| All 600, without the small model | 60.1 | 120 ms |

Sixty books, a tenth of the pile, deliver 95% of the gain for a tenth of the large model's work. A funnel is not a structure with three stages. It is a habit of asking, before each expensive step, which items could still matter, and the answer nearly always allows one stage more.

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
    """The smallest of the values, at least one, with at least p percent at or below it."""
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

A store's p99 becomes the request's p95 with five calls, and its median with seventy. So every call a request waits for must have a deadline, and the fewer calls the better. Fetching in parallel makes the request as slow as the slowest call instead of the sum of all of them, as Figure 6 shows.

![Two timelines of one request against a budget of 200 milliseconds. In the first, four feature fetches run one after another and the request overruns. In the second, they run side by side with a 40-millisecond deadline; one slow store is cut off and its default used, and the request finishes well inside the budget.](06-request-timeline.svg)
<p align="center">Figure 6: Fetching one after another adds the delays; fetching side by side with a deadline caps them.</p>

### Percentiles do not add

The table above adds five numbers. If each of them is a p99, what is the total?

### Python
```python
def make_steps(count, shared=0.0, seed=3):
    """Made-up milliseconds for the five steps of each request. `shared` is how much of their
    luck the steps of one request have in common, from 0 to 1, as when one machine runs all."""
    rng = random.Random(seed)
    steps = {"check": (4, 0.39), "fetch": (18, 0.34), "read": (9, 0.34),
             "score": (32, 0.04), "rules": (4.5, 0.34)}
    requests = []
    for _ in range(count):
        common = rng.gauss(0, 1)
        row = {}
        for name, (typical, spread) in steps.items():
            luck = math.sqrt(shared) * common + math.sqrt(1 - shared) * rng.gauss(0, 1)
            row[name] = typical * math.exp(spread * luck)
        requests.append(row)
    return requests
```

| Luck of the steps | Sum of the five p99s | p99 of the whole request |
| --- | --- | --- |
| Independent | 114 ms | 93 ms |
| Half shared | 115 ms | 105 ms |
| Entirely shared | 116 ms | 116 ms |

If the steps are slow for unrelated reasons, a request that is unlucky in one is usually ordinary in the others, and the sum of the p99s overstates the total. If one busy machine runs them all, they are slow together and the sum is right. Real services lie between the two, so a sum of p99s is a safe budget and a poor forecast. Measure the whole as well as the parts. Never work backwards either: a service that promises 100 at p99 has not promised 20 for each of five steps, and a team told so will spend a month on a step that was fine.

The unused 85 milliseconds are a decision too. They cover the network inside the building, a pause for garbage collection, and the next feature somebody will want. Write down who may spend them.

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

Log `missing` with every request. A feature that is missing on 0.1% of requests is a nuisance; one that is missing on 30% has silently turned the model into a different model, and an alert on each feature's missing rate is the cheapest monitor you will ever build. Two details of the listing are simplifications. A real service keeps one pool of threads for all requests rather than one per request. And a late fetch keeps running after the request has moved on: `cancel_futures` cancels only calls that have not started, and Python cannot stop one that has. A store that slows down therefore receives ever more abandoned work, so give each call its own time limit inside the store's client too, and limit how many calls may wait on each store at once.

### How long should the deadline be?

"Forty milliseconds" was asserted above. It can be worked out. Two things pull against each other: a longer deadline makes slow requests slower, and a shorter one sends more requests on without a fact. The price list says what a missing fact costs. What is missing is how the stores behave.

### Python
```python
def make_fetches(count=20000, seed=8):
    """Made-up milliseconds that each store takes to answer, for many requests."""
    rng = random.Random(seed)
    stores = {"history": (12, 0.35, 0.01), "branch": (5, 0.3, 0.002),
              "today": (14, 0.4, 0.02), "stock": (9, 0.4, 0.01)}
    fetches = []
    for _ in range(count):
        row = {}
        for name, (typical, spread, slow) in stores.items():
            ms = typical * math.exp(spread * rng.gauss(0, 1))
            row[name] = ms * rng.uniform(4, 30) if rng.random() < slow else ms
        fetches.append(row)
    return fetches


def try_deadline(fetches, deadline):
    """(p99 of the wait, {store: share of requests that go on without it})."""
    waits = [min(deadline, max(row.values())) for row in fetches]
    late = {name: sum(row[name] > deadline for row in fetches) / len(fetches)
            for name in fetches[0]}
    return percentile(waits, 99), late
```

The four stores typically answer in 12, 5, 14 and 9 milliseconds. A small share of calls, up to 2% for the store that holds today's facts, takes four to thirty times as long. For each deadline, multiply the share missing by the loans that fact is worth, 24.3 for history and 14.8 for today's facts, and add up.

| Deadline | Without history | Without today's facts | Loans lost per 1,000 | Loans lost a day |
| --- | --- | --- | --- | --- |
| 20 ms | 8.2% | 20.2% | 5.2 | 467 |
| 30 ms | 1.4% | 4.7% | 1.1 | 100 |
| 40 ms | 0.9% | 2.4% | 0.6 | 58 |
| 60 ms | 0.9% | 2.0% | 0.6 | 51 |
| 100 ms | 0.8% | 1.7% | 0.5 | 43 |
| 200 ms | 0.5% | 1.1% | 0.3 | 26 |

![Two curves against the deadline from 10 to 200 milliseconds. Loans lost per 1,000 shelves fall steeply from above 30 at 10 milliseconds to about 1 at 30 and then flatten. The p99 of the wait rises in a straight line with the deadline. A dashed line at 40 marks the bend.](06-deadline.svg)
<p align="center">Figure 7: The price of a deadline. Left of the bend, every millisecond saved is paid for in loans; right of it, waiting buys almost nothing.</p>

The bend is at about 35 milliseconds. Below it the deadline cuts off ordinary calls. Above it only the truly slow ones are left, and those are so slow that waiting twice as long does not catch them: going from 40 to 100 saves about 14 loans a day and adds 60 milliseconds to the worst requests. Whenever a store has a compact body and a long thin tail, the right deadline is just past the body.

### Ask twice

The tail is often a matter of luck: this copy of the store was busy, that one was not. So if a call has not answered by its usual p95, send a second copy to another replica and take whichever answers first. Jeffrey Dean and Luiz André Barroso described this in 2013 as a *hedged* request.

### Python
```python
def with_second_try(times, after, seed=0):
    """Times when a call that has not answered `after` ms is sent again elsewhere, and the
    share of calls that were sent twice. The second try is a fresh draw from `times`."""
    rng = random.Random(seed)
    result = [t if t <= after else min(t, after + rng.choice(times)) for t in times]
    return result, sum(t > after for t in times) / len(times)
```

For the store of today's facts, a second try after 30 milliseconds, its p95, brings the p99 from 213 milliseconds down to 44, and it costs 5% more calls. The simulation assumes that the second call is a fresh draw of luck. When the whole store is slow, it is not: every call is late, every call is sent twice, and the load on a struggling store doubles. Put a ceiling on it, for instance no second tries when more than a tenth of recent calls have needed one.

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

Caches improve the average far more than the tail. If 80% of lookups hit the cache in 1 millisecond and 20% miss and take 20, the average is $0.8 \times 1 + 0.2 \times 20 = 4.8$ milliseconds, a fourfold gain. But with 20% misses, the p95 is still a miss, 20 milliseconds. And after a new release starts with an empty cache, every lookup misses at once; warm the cache before sending traffic, or let traffic in gradually. Chapter 4 of *Systems at Scale*, Caching With Care, goes through what else can go wrong with a store of copies.

### Caching the answer itself

Why cache only the facts, when the finished prediction could be kept? Because a prediction is valid for one combination of *everything* that went into it. For the shelf that is the member's facts, the branch's stock, the rules and the model, and the combination hardly ever comes twice. The night job's stored list is the exception that proves how careful the key has to be: it is reused only when nothing it was made from has changed.

Caching answers does pay where many requests share one. The popular shelf depends on the branch and the hour, so 38 shelves serve every new member. A model that estimates how long a book will be out on loan depends on the title, so 90,000 members need a few thousand answers. Before building anything fast, count the *distinct* questions a day, not the requests. The mock interview near the end turns on that count.

Two rules for the key. Put the model's version in it, always. And round nothing silently: caching the answer for "age 34" and giving it to everybody from 30 to 39 is a new, coarser model, and it needs testing like one.

## Scoring in groups

Large neural models are usually served on graphics processors, which are fast only when given many inputs at once. Suppose, illustratively, that one card scores one request's candidates in 4 milliseconds, and 32 requests' candidates together in 12. One at a time, the card can serve at most 250 requests a second. In groups of 32 it can serve about 2,700. Collecting requests for a moment and scoring them together is called *batching requests*, or micro-batching, to tell it from the nightly kind.

The usual recipe has two settings: the largest group, and how long to wait for it to fill, for instance "32, or 5 milliseconds, whichever comes first". The second setting deserves suspicion. Simulate it.

### Python
```python
def score_in_groups(arrivals, largest, wait=0.0, fixed=3.74, each=0.26):
    """Milliseconds from arrival to answer on one card that scores requests in groups.

    A group of n takes fixed + each * n. The card starts when `largest` requests wait, or
    when the first of them has waited `wait`. With wait=0 it takes whatever is there."""
    answers, first, free = [], 0, 0.0
    while first < len(arrivals):
        start = max(free, arrivals[first] + wait)
        if first + largest <= len(arrivals):
            start = min(start, max(free, arrivals[first + largest - 1]))
        last = first
        while last < len(arrivals) and last - first < largest and arrivals[last] <= start:
            last += 1
        free = start + fixed + each * (last - first)
        answers += [free - t for t in arrivals[first:last]]
        first = last
    return answers


def random_arrivals(per_second, seconds, seed=2):
    """Moments in milliseconds, at random, at an average rate."""
    rng, t, moments = random.Random(seed), 0.0, []
    while (t := t + rng.expovariate(per_second / 1000)) < 1000 * seconds:
        moments.append(t)
    return moments
```

The times follow the figures above: a fixed 3.74 milliseconds for each run and 0.26 for each request in it. `score_in_groups` walks through the arrivals once. The card starts a group when it is free and either enough requests are waiting or the first has waited long enough, and it takes everybody who has arrived by then.

| Requests a second | One at a time | Up to 32, no waiting | Up to 32, wait 5 ms |
| --- | --- | --- | --- |
| 100 | 4 / 13 ms | 4 / 8 ms | 9 / 10 ms |
| 240 | 32 / 125 | 6 / 9 | 9 / 10 |
| 400 | cannot keep up | 6 / 9 | 9 / 10 |
| 1,000 | cannot keep up | 8 / 12 | 9 / 12 |
| 2,000 | cannot keep up | 12 / 19 | 12 / 19 |

Each cell shows the median and the p99 over 20 simulated seconds. The surprise is the middle column. With no waiting at all, groups form by themselves: while the card is working, requests collect, and it takes them all when it is free. When traffic is light the groups are small and nobody waits. When it is heavy they are large, and that is precisely when the throughput is needed. The deliberate wait of 5 milliseconds makes every quiet request slower and helps no busy one.

![The p99 answer time against requests a second, from 50 to 2,500. Scoring one at a time shoots up before 220. Groups of up to 8 stay under 14 milliseconds until about 1,000 and shoot up before 1,350. Groups of up to 32 climb gently from 8 to 33 across the whole range.](06-groups.svg)
<p align="center">Figure 8: Slowest answers on one card for three limits on the group size, without any deliberate waiting. A larger limit costs nothing when traffic is light.</p>

So when does a deliberate wait earn its place? When the card is shared or paid for by use. At 400 requests a second the version that waits runs the card for 60% of the time, against 90% without, because it makes fewer and fuller groups. If another model wants the rest of that card, 3 extra milliseconds may be a fair price.

There is a trap in that "90% busy". A card that takes whatever is there looks nearly full at 400 requests a second and can in fact serve six times as many, because its groups are still tiny. For anything that works in groups, the busy share says little about the room left. Watch the average group size against the largest allowed.

Two more things to settle before turning grouping on. A group is as slow as its largest member, so if some requests have 50 candidates and others 5,000, group similar ones or split the big ones. And one broken input must not spoil the answers of 31 strangers: check inputs before they join a group, and when a run fails, score its members again one by one.

## What if it fails?

Decide in advance. If the model does not answer in time, show something simpler. If a feature is missing, use the same default as in training. A plain answer on time is better than a perfect one that never arrives.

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

Watch the share of requests answered by each step. A service that quietly answers 30% of requests from the popular shelf looks healthy on every latency chart, and by the price list it is losing a quarter of its loans.

### What each rung is worth

The price list turns the ladder into arithmetic. The live ranking brings 60.1 loans per 1,000 shelves, last night's shelf filtered by availability 45.3, the popular shelf 12.3. An hour on the second rung, in which an average of 3,750 shelves are shown, costs 56 loans. An hour on the third costs 179.

That tells you where to put effort. Making the *second* rung hard to lose is worth more than making the first one never fail, since falling from the second to the third loses more than twice as much as falling from the first to the second. The library keeps two copies of the night's shelves in different buildings and only one ranking service.

### Rungs that break together

A ladder is only as good as its rungs are separate. If the live ranking fails one hour in 100 and the night's shelf one in 200, both fail together one hour in 20,000, *if* the failures have nothing to do with each other. They usually do. Both may read the same database, run on the same machines, need the same login service, or be released by the same person on the same afternoon. Draw the ladder and write under each rung everything it needs. Any name that appears under two rungs is the real failure to plan for. At the library that exercise found that all three server-side rungs asked the stock store for availability, and an answer to that had to be invented: when the stock store is silent, use the night's copy of it and say "check at the desk".

### Climbing down on purpose

A fallback that never runs has probably stopped working. Somebody renamed a table in March, and nobody will know until the evening in November when it is needed. The remedy is to use it. The library answers one request in 500 from the second rung on purpose, for members chosen at random each day, and compares the outcome with the rest. That costs 2.7 loans a day. In return, the path is exercised 180 times daily, its speed is known, and the 45.3 on the price list stops being an estimate.

Test the deepest rungs by hand, in daylight, twice a year. Block the ranking server and look at the app on a telephone. Two things always turn up. One is a timeout longer than the budget. The other is a person at the front desk who should have been told.

## Ten o'clock on Saturday

A rush is a failure that nothing caused. Every part works, and there is too much to do.

The library runs a reading challenge each spring. On its first Saturday the message goes to every member's phone in the same second. Opens jump from 60 to 420 a second and stay there for two minutes. One of the two servers is being replaced that week, which leaves eight cores. Each request needs a core for 10 milliseconds plus the scoring, 45 in all for 600 candidates, so eight cores can finish 178 requests a second.

### Python
```python
import heapq


def rush_rate(second):
    """Opens a second around ten o'clock on a challenge Saturday: calm, a wave, calm."""
    return 60 if second < 60 or second >= 180 else 420


def always_600(wait):
    return 600


def turn_down(wait):
    """Fewer candidates when requests have begun to wait. 0 means: use the popular shelf."""
    return 600 if wait < 10 else 200 if wait < 50 else 60 if wait < 120 else 0


def ten_o_clock(rule, cores=8, budget=200, seconds=300, seed=4):
    """Rows (second of arrival, candidates scored, ms to answer), one queue for all cores.

    Scoring n candidates keeps a core busy for 10 ms plus 35 ms per 600. An answer later
    than the budget is worthless to the member: the app has shown something simpler."""
    rng = random.Random(seed)
    free, t, rows = [0.0] * cores, 0.0, []
    while (t := t + rng.expovariate(rush_rate(t / 1000) / 1000)) < 1000 * seconds:
        wait = max(0.0, free[0] - t)
        n = rule(wait)
        if n == 0:
            rows.append((t / 1000, 0, 1.0))
            continue
        done = t + wait + 10 + 35 * n / 600
        heapq.heapreplace(free, done)
        rows.append((t / 1000, n if done - t <= budget else 0, done - t))
    return rows
```

```python
def drop_late(wait):
    """All 600 candidates, or nothing when the answer could not be ready in time."""
    return 600 if wait <= 155 else 0
```

`ten_o_clock` keeps one queue in front of all the cores. The heap holds the moment at which each core will be free; a request takes the earliest. The `rule` sees how long the request will have to wait and chooses how many candidates to score. Zero means the popular shelf, which needs no core. An answer that comes after 200 milliseconds counts as zero too, although the work was done.

| Rule | Useful live shelves, minutes 2 and 3 | Loans per 1,000 in the rush | Minutes 4 and 5 |
| --- | --- | --- | --- |
| Always score 600 | 0% | 12.3 | Still 0% |
| Drop what cannot be ready in time | 43%, all with 600 | 32.6 | Back to normal at once |
| Turn down the candidates | 100%: 68% with 200, 32% with 60 | 50.8 | Back to normal at once |

The first row is the one to remember. A server that can do 43% of the work produces *nothing* of use, because the queue grows in the first second and from then on every request is late before it starts. The cores are fully busy for the whole time, making shelves for people whose phones have already shown something else. And it does not stop when the rush stops. The backlog of 29,000 requests is worked off in order, at 178 a second against 60 arriving. The last late shelf is produced four minutes after the crowd has gone.

![Share of requests that get a live shelf in time, over eight minutes, with the rush in minutes 2 and 3 shaded. Always scoring 600: drops to zero when the rush begins and returns only in minute 8. Dropping late work: falls to 43 per cent during the rush, then back to 100. Turning down candidates: stays at 100 per cent throughout.](06-rush.svg)
<p align="center">Figure 9: Two minutes of rush, three rules. Without a rule, the damage lasts three times as long as the cause.</p>

*Dropping* is the least a service must do: before starting, ask whether the answer can still be on time, and if not, give the simple answer at once. It costs one comparison.

*Turning down* is what a prediction service can do and most services cannot. The work has a dial. Scoring 200 candidates instead of 600 makes a request take 22 milliseconds instead of 45 and keeps 90% of its value. Scoring 60 takes 13.5 and keeps 72%. Everybody gets a personal shelf, a little less considered than usual, and the price list says that this is the best way to spend eight cores. Other dials work the same way: fewer trees of the ensemble, a smaller model, a skipped second pass.

Choose the steps in advance, from the price list. Make the rule depend on something measured at once, such as the waiting time, instead of on yesterday's traffic. And record the number of candidates with every shelf, or the analysts will spend April wondering why the model was worse on one Saturday.

There is a third remedy, and it is cheaper than both. Nothing in the challenge needed 600,000 telephones to buzz in the same second. The next message went out over half an hour, branch by branch.

## Capacity and cost

### Python
```python
def servers_needed(peak_per_second, cpu_ms, cores_per_server, busy=0.6, spare=1):
    """Servers for the peak with each core busy at most `busy` of the time, plus spares."""
    cores = peak_per_second * cpu_ms / 1000 / busy
    return math.ceil(cores / cores_per_server) + spare
```

At the ordinary Saturday peak of 120 requests a second, with 35 milliseconds of processor time each, the service keeps $120 \times 0.035 = 4.2$ cores busy. Planning for each core to be busy only 60% of the time gives 7 cores, which is one 8-core server, plus one spare in case a server fails: `servers_needed(120, 35, 8)` returns 2.

The 60% is not caution for its own sake. When requests arrive at random, they sometimes arrive together and must wait for each other. In the simplest queueing model, the average time a request spends in the system is its working time divided by $1 - \rho$, where $\rho$ is the share of time the server is busy:

| Busy share $\rho$ | 50% | 60% | 80% | 90% | 95% |
| --- | --- | --- | --- | --- | --- |
| Time, as a multiple of working time | 2 | 2.5 | 5 | 10 | 20 |

At 90% busy, a 35-millisecond request takes 350 on average, and the tail is far worse. Waiting time explodes as a server approaches full, so leave room. (A pool of cores fed from one queue does better than this formula, and a card that works in groups does better still, as *Scoring in groups* showed. The direction is the same.)

Two changes show how capacity follows the design. A reading challenge that doubles the peak to 240 a second needs 3 servers. A heavier model that takes 120 milliseconds instead of 35 needs 4 at the normal peak. The cost of serving is roughly the servers times the hours: at an illustrative 0.40 a server-hour, two servers cost 19.20 a day, about 0.21 per 1,000 shelves.

### What does one more loan cost?

"Can we afford the larger model?" is the wrong question until you know what it brings. Put cost and value in the same row.

| Plan | Servers | Cost a day | Loans a day | Cost of each loan beyond the plan above |
| --- | --- | --- | --- | --- |
| Popular shelf only, two small shared machines | 0.5 | 4.80 | 1,107 | |
| Present model, live | 2 | 19.20 | 4,401 | 0.004 |
| Large model on the best 60 | 3 | 28.80 | 5,355 | 0.010 |
| Large model on all 600 | 4 | 38.40 | 5,409 | 0.18 |

The third and fourth rows use the two-pass experiment, in which the present model cannot read the taste match and earns 48.9 loans per 1,000. The large model on the best 60 books adds 954 loans a day for 9.60, a hundredth of a unit each. Letting it score all 600 adds 54 more for the same amount again, 18 times as dear. The average cost per loan would have hidden this: it is below 0.01 in every row. Decisions are made on the *next* step, so price the next step.

Compare the last column with whatever else brings about a loan. The library's posters cost about 0.30 for each extra loan, so even the fourth row is a better buy than a poster. It is a poor buy only beside the second pass.

Then add what the table leaves out. The night job runs 15.8 core-hours, about two server-hours, 0.80 a day. The logs of a year may cost more than the servers. And people cost more than all of it: if the large model needs a second engineer to be woken at night, the arithmetic above is a footnote. A useful habit is to write the *total* for a year, with hours of work, next to the main measure, and read both aloud together.

### Cheaper without being worse

Before buying anything, look through the list of savings that cost no quality. The library found four: not scoring when nothing has changed (70% of the scoring), finding candidates only for members active in the last 90 days (two thirds of the night's work), stopping work for requests whose caller has gone, and turning off the shadow copy of a model that had been launched a year before. Only then come the ones with a price: fewer candidates, smaller trees, numbers stored in fewer bits, or *distillation*, training a small model to imitate a large one. Each of those is a new model as far as the members are concerned, and goes through the same steps as one.

### Smaller numbers

One entry on that list is simple enough to build here. *Neighbours*, one of the five candidate sources, compares the member with 2.4 million books, each described by 64 numbers. At four bytes a number that is 614 megabytes to keep in memory and to read through. Do the numbers need to be so exact?

### Python
```python
def make_vectors(count, size=64, topics=8, seed=14):
    """Made-up embeddings: each lies near one of a number of topics."""
    rng = random.Random(seed)
    centres = [[rng.gauss(0, 1) for _ in range(size)] for _ in range(topics)]
    return [[x + rng.gauss(0, 0.7) for x in rng.choice(centres)] for _ in range(count)]


def shrink(vector, bits=8):
    """(step, whole numbers): each entry is about step * number, and the numbers fit in
    `bits`, which must be at least 2."""
    top = 2 ** (bits - 1) - 1
    step = max(abs(x) for x in vector) / top or 1.0
    return step, [round(x / step) for x in vector]


def nearest(query, vectors, k):
    """Positions of the k vectors with the largest dot product with the query."""
    scores = [sum(q * x for q, x in zip(query, v)) for v in vectors]
    return sorted(range(len(vectors)), key=scores.__getitem__, reverse=True)[:k]


def kept_after_shrinking(vectors, queries, bits, k=100, fetch=100):
    """Share of the true best k that is still found when the vectors are stored in few bits,
    and `fetch` of them are read again in full and put in order."""
    small = [[step * n for n in numbers] for step, numbers in (shrink(v, bits) for v in vectors)]
    kept = 0
    for query in queries:
        rough = nearest(query, small, fetch)
        exact = [rough[i] for i in nearest(query, [vectors[i] for i in rough], k)]
        kept += len(set(exact) & set(nearest(query, vectors, k)))
    return kept / (k * len(queries))
```

`shrink` keeps one step size for each vector and rounds every entry to a whole number of steps. With 8 bits the whole numbers run from −127 to 127, so a book needs 64 bytes and four more for its step. The test asks how many of the true 100 nearest books are still found when the search uses the shrunken vectors, among 3,000 made-up books for 20 queries.

| Bits a number | Memory for the catalogue | True 100 found | Found if 200 are fetched and checked in full |
| --- | --- | --- | --- |
| 32, as before | 614 MB | 100% | 100% |
| 8 | 163 MB | 99.7% | 100% |
| 4 | 86 MB | 91.6% | 100% |
| 3 | 67 MB | 80.0% | 99.2% |
| 2 | 48 MB | 52.8% | 79.0% |

Eight bits lose next to nothing. Four bits lose one neighbour in twelve, and the last column gets it back: fetch twice as many with the rough numbers, read those 200 in full from disk, and put them in order. It is the funnel again, with the same item in two qualities. The rounding is called *quantisation*. It does for the weights inside a neural network what it does here for the vectors, with the same trade and the same need to measure on your own data, since these made-up vectors are friendlier than most.

## Packaging a model

What ships is more than the model file. A deployable package holds the model, the list of features it expects with their types and defaults, any calibration map and decision line from Chapter 5, a version number, and the record of the run that trained it, from Chapter 4. When the service loads a package, it should check that it can supply every expected feature with the right type, and refuse to start otherwise; a mismatch caught at start-up costs a minute, while one caught by members costs a week of poor shelves.

### Python
```python
from dataclasses import dataclass


@dataclass(frozen=True)
class ModelPackage:
    """Everything that must change together: one of these is one release."""
    version: str
    score: object        # facts -> number
    features: dict       # name -> (type, default, lowest seen in training, highest)
    examples: tuple      # (facts, score recorded on the training machine)


def package_problems(package, supplied, tolerance=1e-6):
    """Reasons to refuse to start. `supplied` maps each fact the service has to a real sample."""
    problems = []
    for name, (kind, default, low, high) in package.features.items():
        if name not in supplied:
            problems.append(f"{name}: the service does not supply it")
            continue
        sample = supplied[name]
        if any(not isinstance(value, kind) for value in [*sample, default]):
            problems.append(f"{name}: expected {kind.__name__}")
        elif sample and sum(low <= value <= high for value in sample) < 0.9 * len(sample):
            problems.append(f"{name}: live values lie outside {low} to {high}")
    for facts, expected in package.examples:
        if abs(package.score(facts) - expected) > tolerance:
            problems.append(f"example gives {package.score(facts):.4f}, not {expected:.4f}")
    return problems
```

`package_problems` makes three checks, and each catches something that the others miss.

**Is every fact there, with the right type?** This finds a renamed field, or a number that arrives as text.

**Do live values look like training values?** Each feature carries the lowest and highest value seen in training. The service passes in a small sample of real values, and at least nine in ten must fall inside. Suppose training stored the share of a member's loans that were children's books as a number from 0 to 1, and the service supplies the same thing in per cent, from 0 to 100. The name is right, the type is right and nothing crashes. The range check speaks up.

**Does the model still say what it said at home?** The package carries a few examples with the score that the training machine gave them. If the service computes anything else, the model file, the library that reads it or the code around it differs. The tolerance is tiny on purpose. A gap of 0.0004 will not hurt anybody, but it means that something is not the same, and next time the gap may be 0.4. Choose examples that visit the odd corners: a member with no history, a missing fact, the largest value you know.

One warning about the file itself. Python's `pickle` format, a common way to save a model, can run arbitrary code while it is being read, and its documentation says to unpickle only data you trust. A model file is a program. Fetch it from your own store, check its fingerprint against the one written down by the training run, and prefer a format that can hold only numbers where your library offers one.

### Running is not the same as ready

A server that has just started is not yet a server that can serve. The model has to come from the store and into memory. The library's trees are 90 megabytes and take a second. A large neural model of, say, 8 gigabytes, read at 500 megabytes a second, takes 16, and then the first requests are slow as well, because parts of the machinery are only set up when they are first used.

So let a new server report that it is ready only after three things: the package is loaded, `package_problems` has returned an empty list, and a hundred recorded requests have gone through the whole path with their answers thrown away. Until then nobody sends it traffic.

This also limits what "add servers when it gets busy" can do. If it takes a minute to notice a rush, a minute to get a machine and half a minute to be ready, the new server arrives after a two-minute rush is over. Capacity that follows demand is for the slow rise of a morning. For ten o'clock on Saturday it has to be there already, or the work has to be turned down.

### Names that never change their meaning

If "shelf-v3" can be overwritten, then a log line that says "shelf-v3" says nothing. So a version, once stored, is never altered. What changes is a pointer.

### Python
```python
class Versions:
    """Named things that never change once stored, and a pointer to the one in use."""

    def __init__(self):
        self.stored, self.past = {}, []

    def store(self, name, thing):
        if name in self.stored:
            raise ValueError(f"{name} exists; a changed thing needs a new name")
        self.stored[name] = thing

    def use(self, name):
        if name not in self.stored:
            raise KeyError(name)
        self.past.append(name)

    def back(self):
        """Return to what was in use before the present one."""
        if len(self.past) < 2:
            raise ValueError("nothing to go back to")
        self.past.pop()

    def current(self):
        """(name, thing). Read it once per request, and pass it along."""
        if not self.past:
            raise LookupError("nothing is in use yet")
        return self.past[-1], self.stored[self.past[-1]]

    def drop_unused(self, keep=2):
        """Delete all but the last `keep` things that were in use, and any not yet used."""
        needed = set(self.past[-keep:]) | (self.stored.keys() - set(self.past))
        self.stored = {name: thing for name, thing in self.stored.items() if name in needed}
```

The same small class serves for models, for nightly tables and for settings. `store` refuses to replace a thing. `use` moves the pointer and remembers where it was. `back` returns to the previous one, and calling it twice goes back two steps. `current` returns the name together with the thing, so a request can carry both. `drop_unused` clears out old versions but keeps the last two that were in use, because the way back must still exist when somebody needs it.

What belongs in one version? Everything that must change together. Chapter 5 told of a calibration map that shipped while its decision line stayed behind in another file. The test is a question: *if I went back to last week's model and kept today's X, would the answers be wrong?* If yes, X belongs in the package. For the library that covers the model, its feature list and defaults, the score below which a book is not shown at all, and the rule for ties. It does not cover the rule of two books per author, which is right for any model.

### When the model needs a new fact

Shelf-v3 reads something that v2 does not: the number of days since the member's last visit to a branch. The order of the steps matters, because for a while both versions are alive.

![Four steps from left to right along a timeline. Step 1, add: the store holds the old facts and the new one, v2 runs and ignores it. Step 2, ship: v3 runs beside v2, both can be served. Step 3, wait: v3 serves everyone, v2 kept for return, all facts still present. Step 4, remove: the fact only v2 needed is dropped once v2 is gone.](06-new-fact.svg)
<p align="center">Figure 10: Adding a fact and dropping another without a moment at which either version lacks what it needs.</p>

First add the fact to the store and let it fill, while v2 takes no notice. Then ship v3. Then *wait*, with every old fact still being produced, for as long as you might want to go back. Only when v2 is retired may the facts that only it used be removed. A return that fails has often been spoiled by somebody who tidied up between the second step and the fourth.

## Going live in steps

1. **Shadow.** The new model gets real traffic and its answers are only recorded. This finds crashes, slow calls and features that differ from training.
2. **Small share.** Send it 1% of users and watch closely.
3. **Experiment.** Compare it properly with the old one.
4. **Everyone,** with the old model ready to return at the flip of a switch.

![Four stages from left to right. Shadow: everyone sees the old shelf while the new model's answers are logged. Small share: 1% see the new shelf. Experiment: half and half. Everyone: 100%, with a switch back to the old model.](06-rollout.svg)
<p align="center">Figure 11: Going live in steps. Each stage has its own question, and a way back.</p>

| Stage | Question | Watch | Move on when |
| --- | --- | --- | --- |
| Shadow | Does it run correctly on real traffic? | Errors, latency, missing features, scores compared with the old model's | A week without surprises |
| 1% | Does it hurt anyone? | Fallback share, complaints, loans per shelf | A few days with guards steady |
| Experiment | Is it better? | The main measure and guards, as in Chapter 5 | The planned end |
| Everyone | Does it stay better? | Everything above, and drift, as in Chapter 7 | Never stop watching |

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

Member m-1084 is among the first 1% for the new shelf, yet only joins the new search at 2%, because the two experiments hash differently.

Choose the unit with care. The library hashes the member, so one person sees one model on the phone, the tablet and the website. If the prediction were about a *book*, such as how long a loan will last, two members standing at the same shelf might be told different things, and hashing the book would be right. Whatever people can compare with each other should come from one version.

## What a shadow can tell you

In shadow mode the new model runs beside the old one and only its answers are logged. The first thing everybody looks at is how much the two shelves have in common.

### Python
```python
def overlap_at_k(first, second, k):
    """Share of the top k items that two lists have in common."""
    return len(set(first[:k]) & set(second[:k])) / k
```

If the old and new shelves share 7 of their 12 books, the overlap is 0.58. That is neither good nor bad: a new model is supposed to change something. What shadow mode can judge is everything else: whether the new model crashes, how its latency and missing-feature rates compare, and whether its scores look like the scores it produced offline.

The most useful of these is the last, and an overall average is the wrong way to look. Here is a made-up shadow log for shelf-v3, scoring the chance that a shelf leads to a loan.

### Python
```python
def make_shadow_log(count=6000, seed=9):
    """Made-up requests scored by the old model, which answers, and the new one, which only
    writes. New members have no loans yet. Training filled that gap with the average, 11 a
    year; the live service sends 0 to the new model."""
    rng = random.Random(seed)

    def chance(loans_a_year, quirk):
        return 1 / (1 + math.exp(3.7 - 0.07 * loans_a_year - quirk))
    log = []
    for _ in range(count):
        is_new = rng.random() < 0.1
        loans, quirk = max(0.0, rng.gauss(11, 5)), rng.gauss(0, 0.4)
        log.append({
            "member for": "under a month" if is_new else "over a month",
            "branch": rng.choice(["Leith", "Morningside", "Gorgie"]),
            "app": rng.choice(["old app", "new app"]),
            "old": chance(11 if is_new else loans, quirk + rng.gauss(0, 0.1)),
            "new": chance(0 if is_new else loans, quirk + rng.gauss(0, 0.1))})
    return log


def gaps_by(log, field):
    """For each value of a field: (value, requests, average new / average old), oddest first.
    Scores must be above 0."""
    groups = {}
    for row in log:
        groups.setdefault(row[field], []).append(row)
    table = [(value, len(rows), sum(r["new"] for r in rows) / sum(r["old"] for r in rows))
             for value, rows in groups.items()]
    return sorted(table, key=lambda row: abs(math.log(row[2])), reverse=True)
```

Over all 6,000 requests, the new model's scores average 0.95 of the old one's. Five per cent lower: new models differ, and nobody would stop for that. Now ask for the same ratio along every field you have.

| Field | Values, with new divided by old |
| --- | --- |
| Branch | Gorgie 0.94, Morningside 0.95, Leith 0.95 |
| App | New app 0.94, old app 0.95 |
| Member for | Under a month **0.48**, over a month 1.00 |

![A dot chart of the ratio of new to old scores for seven groups. Three branches and two app versions sit close to the overall 0.95. Members of over a month sit at 1.00. Members of under a month sit alone at 0.48, far to the left.](06-shadow-gaps.svg)
<p align="center">Figure 12: The same shadow log cut three ways. One field holds the whole difference.</p>

The difference is not spread out at all. It is one group, new members, who are a tenth of the requests and whose chances have been halved. The cause is in the listing's docstring. A new member has no loans to count. Training left that blank and filled in the average, 11 a year; the live service sends 0. To the model, somebody with no history looks like somebody who never borrows.

Six thousand requests are an hour and a half of ordinary traffic. Without the shadow this would have reached the experiment, which might even have been won: nine members in ten would have had better shelves, and the average would have covered for the tenth. Make the cut by every field a routine part of reading a shadow, widest gap first, and expect the culprit to be a default.

### What a shadow cannot tell you

Nobody sees a shadow's answers, so nobody reacts to them. It cannot say whether the new shelf is better. It can mislead in one more way: outcomes in the log belong to the *old* shelf. "The books that v3 ranked first were hardly ever borrowed" is true and means nothing, since most of them were never shown.

A shadow must also have no effects. It may read whatever it likes, and it may write to its own log and to nothing else. This is harder than it sounds. A shadow that fetches facts doubles the load on the four stores. One that shares a cache with the live model warms it, and makes the live model look faster than it will be alone. And if serving a shelf also marks its books as "shown lately", a shadow that runs the same code marks books that nobody saw.

Finally, a shadow need not see everything. It costs as much as the live model, and most questions are answered by a sample. One request in twenty gives the library 4,500 a day. Run it over a whole week, including a Saturday, and take *all* the traffic for an hour or two at the end, because how the new version behaves under full load is the one question that a sample cannot answer.

## How much can one per cent see?

A 1% share is 900 shelves a day. Whether that is a lot depends on what you hope to notice.

### Python
```python
from statistics import NormalDist


def days_to_see(rate, worse, shelves_a_day, alpha=0.05, power=0.8):
    """Days until two groups of `shelves_a_day` each can tell `worse` from `rate`."""
    z = NormalDist().inv_cdf
    spread = rate * (1 - rate) + worse * (1 - worse)
    each = (z(1 - alpha / 2) + z(power)) ** 2 * spread / (rate - worse) ** 2
    return each / shelves_a_day
```

This is the sample-size formula from Chapter 5, divided by the daily traffic of each group.

| What gets worse | Normally | Then | Days at 1% | Days at 50% |
| --- | --- | --- | --- | --- |
| Shelves that fail and fall back | 0.2% | 1% | 1.6 | under an hour |
| Loans per 1,000 shelves, halved | 60 | 30 | 0.8 | under half an hour |
| Loans per 1,000, down by a tenth | 60 | 54 | 26 | 12 hours |
| Loans per 1,000, down by a twentieth | 60 | 57 | 107 | 2.1 |

So the small share answers one question, *is something broken?*, and cannot answer the other, *is it a little worse?*. A team that leaves a release at 1% for a week and then announces that "loans held up" has looked for a tenth and could not have seen anything smaller than a fifth. Say in advance which faults the stage is meant to catch, and move on when it has had the chance to catch them. The slow decline is a job for the experiment.

### Deciding as the results come in

A fixed number of days is wasteful for a bad fault and hasty for a subtle one. Failures arrive one by one, so weigh them one by one. Name two rates, one that is fine and one that would be bad, and after every shelf ask how much better the bad rate explains what has been seen so far.

### Python
```python
def sequential_check(outcomes, fine, bad, false_alarm=0.05, miss=0.05):
    """Decide between two failure rates while results arrive (Wald's test, 1945).

    outcomes: True for each failure. Returns (verdict, results used), where the verdict is
    'fine', 'bad' or 'undecided' when the results ran out."""
    upper = math.log((1 - miss) / false_alarm)
    lower = math.log(miss / (1 - false_alarm))
    evidence, used = 0.0, 0
    for failed in outcomes:
        used += 1
        evidence += math.log(bad / fine) if failed else math.log((1 - bad) / (1 - fine))
        if evidence >= upper:
            return "bad", used
        if evidence <= lower:
            return "fine", used
    return "undecided", used
```

Each failure adds $\ln(0.01/0.002) = 1.61$ to the evidence, because failures are five times as likely if the release is bad. Each success takes away a little, 0.008. The run stops at $\ln(0.95/0.05) = 2.94$ or at $-2.94$. This is the *sequential probability ratio test*, published by Abraham Wald in 1945. The two limits follow from the two mistakes you are willing to make, here one in twenty of each kind, and they hold however often you look, since looking after every shelf is part of the design.

I ran 2,000 made-up releases at each of four true rates.

| True share of failed shelves | Called bad | Shelves used, on average | At 1% of traffic |
| --- | --- | --- | --- |
| 0.2% | 3% | 564 | 15 hours |
| 1% | 95% | 392 | 10 hours |
| 3% | 100% | 90 | 2.4 hours |
| 10% | 100% | 22 | 35 minutes |

![The evidence for a bad release against the number of shelves, for three made-up releases. A healthy one drifts steadily down with one upward jump and crosses the lower line near 560 shelves. One with 1 per cent failures climbs in four steps and crosses the upper line near 420. One with 5 per cent failures crosses it after 50.](06-sequential.svg)
<p align="center">Figure 13: Three releases judged shelf by shelf. The worse the fault, the sooner the line is crossed.</p>

The test spends its patience where it is needed. A disaster is called within the hour, and a sound release is cleared in most of a day. Between the two rates you named, say at 0.5%, it takes longer and may answer either way, which is fair, since you did not say what you wanted there.

### A percentile made of nine requests

Speed is watched at this stage too, and here a small share plays a trick. The p99 of 900 shelves rests on the nine slowest of them. To see how much that wobbles, I drew groups of requests from one fixed set of made-up times, with no deadline on the stores, whose true p99 is 307 milliseconds.

| Shelves in the group | p99, middle 95% of repeated draws | p95, the same |
| --- | --- | --- |
| 900 | 226 to 400 ms | 61 to 95 ms |
| 9,000 | 279 to 336 | 63 to 68 |
| 90,000 | 295 to 312 | 65 to 66 |

With a day of the small share, the p99 of an *unchanged* service comes out anywhere from 226 to 400. A chart that compares two such numbers every hour, from 38 shelves each, is showing the weather. Count instead. In this set 2.2% of requests take more than 200 milliseconds, so 900 shelves should hold about 20 late ones, give or take nine. That is a count with a known wobble, it can be fed to `sequential_check` like any other failure, and "late" is what the promise was about in the first place.

### Like with like

Compare the 1% with whom? Not with last week, when it was not raining. And not simply with the other 99%, because the small share differs from them in ways that have nothing to do with the model. Its server has just started and its cache is empty. It has 900 shelves a day where the others have 89,100, so its connections go cold between requests. Its p99 will look worse even if you deploy the *old* model.

So do deploy the old model, in the same way, to another 1%, at the same moment. Three groups then: the bulk, untouched; the *control*, 1% on a fresh copy of the old version; and the new version, 1%. Compare the last two. It costs one more small server, and it removes the most common false alarm in this trade, together with the most common excuse.

## Getting back

Rolling back is setting the percentage to 0, which should be a setting that takes effect in seconds, not a new release. Practise it before you need it.

How much harm does a careful release avoid? Less than people think in one way, and more in another.

### Python
```python
def bad_shelves(share, fault, evidence, react_hours, shelves_a_day=90000):
    """Faulty shelves shown before a release is undone: those needed to notice a fault that
    spoils a share `fault` of shelves, and those served while people react."""
    a_day = shelves_a_day * share
    return fault * evidence, fault * a_day * react_hours / 24, 24 * evidence / a_day
```

Suppose a fault spoils 3% of shelves. The test above needs about 90 shelves to notice, and somebody needs an hour to look, believe it and turn the dial back.

| Share | Time to gather the evidence | Bad shelves while gathering | Bad shelves in the hour after |
| --- | --- | --- | --- |
| 1% | 2.4 hours | 2.7 | 1 |
| 10% | 14 minutes | 2.7 | 11 |
| 50% | 3 minutes | 2.7 | 56 |
| 100% | 1.4 minutes | 2.7 | 112 |

The evidence costs the same number of spoiled shelves at any share. What the small share buys is the *last* column: the harm done while people are finding their shoes. If the dial turned itself back within a minute, starting at 10% would be about as safe as starting at 1% and ten times as quick. That is the argument for an automatic return. For the small share the library lets the test turn the dial without asking anybody, because a mistaken return costs one morning.

There are faults that take time instead of traffic: a cache that fills up after two days, a weekly job, a Saturday. No share is large enough to see those early. They are why a stage has a minimum length as well as a minimum number of shelves.

### What the switch does not switch

The dial decides which model answers the *next* request. Everything the new model has already done stays where it is.

![A timeline from Tuesday 03:00 to Wednesday 09:00. The new model serves from Tuesday 09:00 to 15:00, when the switch is turned back. Four bars show how long its traces last: the cached popular shelf until 16:00, shelves kept by phones until 21:00, the table it made in the night until Wednesday 03:00, and rows in the training log with no end.](06-traces.svg)
<p align="center">Figure 14: One switch back at 15:00 and four kinds of trace that outlive it.</p>

| What remains | How long | What to do about it |
| --- | --- | --- |
| Answers cached by the service | Until they expire, an hour for the popular shelf | Put the version in the key, so that old and new never mix |
| Shelves the app has kept to open faster | Up to 6 hours | Send the version with the shelf, and let the app ask whether it is still wanted |
| The night's table, scored by the new model | Until the next night | Move the table's pointer back together with the model's |
| Rows in the log, soon to be training data | For ever | Mark the period; leave it out of training if the shelves were wrong |

Write this table for your own service before the first release. The question to ask for each store is: *could something in here have been made by the version we are leaving?* A return is finished when the answer is no everywhere, and until then the log should not claim that it is.

Going back may also be impossible in one direction. If v3 changed what the stores hold, v2 may no longer find what it needs. That is the reason for the slow third step in Figure 10, and for rehearsing the return on the first day of every release, while the new version is at 1% and nothing is wrong.

## Save what you served

Log the features, the model version, the score and what the user was shown. You will need it to find out what went wrong, and it becomes the training data for the next version.

| Field | Example | Why |
| --- | --- | --- |
| Request id and time | `r-7f3a…`, 10:04:12 | To join outcomes later |
| Member, as a pseudonym | `c41e…` | To group requests without storing who it is, as in Chapter 2 |
| Branch | Leith | Availability and popularity depend on it |
| Model version and step used | shelf-v2, live ranking | To compare versions and count fallbacks |
| Candidates scored | 600 | To explain shelves made during a rush |
| Feature values and missing names | 23 values; `history` missing | To rebuild what the model saw, and catch skew |
| Books shown, in order, with scores | 12 ids and scores | Position matters, and the next model learns from it |
| Seen on the screen, and how far down | Yes, first 5 | A shelf that nobody saw is not a rejected shelf |
| Latency | 84 ms | To watch the tail |

Record the position of each book, because books in the first two places are seen far more often than those at the end, and a model trained without positions learns that whatever the old model put first was popular. Log every shelf shown, but only a sample of the full candidate lists, which are fifty times larger. Keep the log only as long as the next few trainings need it, and delete a member's entries when they leave.

**Write down the values themselves, at the moment they are used.** It is tempting to log only the member and the time, and to look the facts up again when they are needed. By then they have changed. One of the incidents below is about exactly this.

### Served is not seen

The library's app asks for the shelf as soon as it starts, so that the home screen appears at once. Many people open the app to renew a loan, and never look at the home screen. In the first version of the log, 38% of the shelves had been served and never appeared. To the next model each of them was twelve books that a member had "ignored", and since people with overdue books renew most, the model learned that keen readers dislike everything.

The fix is a second event, sent by the app when the shelf has been on the screen for a second, with how many of its books were visible. Outcomes are joined to *that*.

### Joining the outcome

A loan happens at a desk, hours or days after a shelf was shown, and nothing in it says which shelf caused it. A rule has to.

### Python
```python
def join_outcomes(shown, loans, now, days=7):
    """Training rows from a log of shelves and a list of loans, times in days.

    shown: (time, member, books in order), only shelves that really appeared on a screen.
    loans: (time, member, book). A loan is credited to the member's latest shelf that showed
    the book in the `days` before it. Shelves younger than `days` have no final answer yet
    and are left out. Returns rows of (member, time, place, book, borrowed)."""
    credited = set()
    for when, member, book in loans:
        earlier = [s for s in shown if s[1] == member and book in s[2] and 0 <= when - s[0] <= days]
        if earlier:
            latest = max(earlier, key=lambda s: s[0])
            credited.add((latest[0], member, book))
    return [(member, time_shown, place, book, (time_shown, member, book) in credited)
            for time_shown, member, books in shown if now - time_shown >= days
            for place, book in enumerate(books, start=1)]
```

The rule credits the latest shelf that showed this book to this member within the seven days before. Follow a small example. Member m sees shelf A, with books 1, 2 and 3, on day 0 and shelf B, with books 2 and 4, on day 3. She borrows book 2 on day 5, book 3 on day 9 and book 4 on day 2. Today is day 12.

![A line of days from 0 to 12. Shelf A on day 0 shows books 1, 2 and 3; shelf B on day 3 shows books 2 and 4. A loan of book 4 on day 2 comes before shelf B. A loan of book 2 on day 5 is credited to shelf B, the later of the two that showed it. A loan of book 3 on day 9 is nine days after shelf A and gets no credit.](06-join.svg)
<p align="center">Figure 15: Three loans and two shelves. Only one loan is credited, and to the later shelf.</p>

| Loan | Credit | Why |
| --- | --- | --- |
| Book 2, day 5 | Shelf B, place 1 | Both shelves showed it; B is the later one |
| Book 3, day 9 | None | Nine days after shelf A, past the window |
| Book 4, day 2 | None | She borrowed it before shelf B was shown |

The function returns five rows, one marked as borrowed. On day 9 it would have returned only the three of shelf A, since B was not a week old. Leaving out young shelves matters: a shelf from yesterday has had one day to lead to a loan, and counting it as a failure teaches the model that recent shelves are bad. Chapter 2 deals with labels that arrive late in general.

Any such rule is a convention. Seven days and "latest shelf wins" are choices, and a different choice gives a different loans-per-shelf. Fix them in one place, use the same ones for both versions in an experiment, and write them on the card.

### Test the log by using it

Once a week, take 200 logged requests, feed the logged values to the logged version of the model, and compare the scores with the logged scores. They should agree to the last digit that was written. If they do not, the log is not a record of what happened, and it is better to learn that on a Thursday than during an investigation. The same replay, with a new model in place of the old one, gives the first honest preview of a candidate, on real facts, before any of it is served.

## Five small programs that are wrong

Each of these is short, plausible and has been written many times. Cover the text below the listing and find the fault first. The outputs are real.

### The member who changed sides

```text
def in_small_share(member, percent):
    return hash(member) % 100 < percent

first run:   m-1001 False, m-1002 False, m-1041 False, m-1084 False
second run:  m-1001 False, m-1002 True,  m-1041 True,  m-1084 False
third run:   m-1001 True,  m-1002 True,  m-1041 True,  m-1084 True
```

The share was 50% in all three runs. Python mixes a random number into the hash of every string, chosen afresh each time a program starts, as a defence against people who craft inputs to slow it down. Within one process the answer is stable, so a test passes. With two servers, a member's model depends on which server answers, and after every restart the groups are dealt again. An experiment run like this compares two mixtures of the same people. Use a hash that is defined by a standard, as `in_rollout` does with SHA-256.

### The stranger's books

```text
DEFAULTS = {"loans_a_year": 11, "last_books": []}

def facts_for(member, stored):
    facts = DEFAULTS
    facts.update(stored.get(member, {}))
    return facts

facts_for("m-0007", stored)   # not in the store
  {'loans_a_year': 11, 'last_books': []}
facts_for("m-1001", stored)
  {'loans_a_year': 52, 'last_books': ['Tides']}
facts_for("m-0007", stored)   # the same question as before
  {'loans_a_year': 52, 'last_books': ['Tides']}
```

`facts = DEFAULTS` gives the dictionary a second name; it does not copy it. The first member with a record writes into the defaults, and from then on every newcomer is served as if they were the last person who had one. The predictions are poor, which somebody may notice, and one member's reading has leaked into another's shelf, which is worse. Write `facts = {**DEFAULTS, **stored.get(member, {})}`, and test by asking about a newcomer twice, with somebody else in between.

### One bad score

```text
scores = {"A": 0.9, "B": 0.2, "C": nan, "D": 0.8, "E": 0.95}
sorted(scores, key=scores.get, reverse=True)
  ['E', 'A', 'B', 'C', 'D']
```

Book C has a missing number somewhere in its facts, and arithmetic with a missing number gives *not a number*. The surprise is D, which scores 0.8 and comes last. Every comparison with `nan` is false, so the sort cannot place it and loses its grip on the neighbours as well. In 20,000 made-up lists of 600 scores with a single `nan` in each, the first twelve places were wrong in about six lists out of ten, and the very first in one out of ten. No exception is raised at any point. The same value walks through a decision line, since `nan > 0.5` and `nan <= 0.5` are both false. Check scores with `math.isfinite` as they leave the model, drop the item, and count how often it happens.

### A budget inside a budget

```text
app gives up on the service after           200 ms
service gives up on the ranker after        300 ms, then tries twice more
ranker gives up on the feature store after  500 ms
```

Every line was set by a careful person looking at one call. Together they mean that when the store slows down, the app has gone after 200 milliseconds, the service goes on asking for up to 900, and each of its three tries starts up to 500 milliseconds of waiting at the store. One slow reply has become three, all for a member who is looking at something else. Limits must shrink on the way in. Pass the time that is *left*, as `serve` does, let every layer keep a little for itself, and allow a second try only where there is time for it.

### Zero is an answer

```text
def risk(facts):
    return model.score(facts) or 0.5     # 0.5 when there is no score
```

The author meant "if the score is missing". Python's `or` also passes over 0.0, so the cases about which the model is *surest* are turned into its vaguest answer. It shows only after somebody rounds scores to two decimals, because an exact zero was rare before. The same slip hides in `if shelf:` for an empty but correct shelf, and in counting `not value` as missing. Ask the question you mean: `is None`.

These five have a family likeness. None raises an error, each gives sensible output on the first example anybody tries, and all pass a test that runs once in one process. Test serving code twice over, with a different user in between, a restart in the middle and a missing value in the list.

## Case: linen for nine hospitals

A laundry washes for nine hospitals. Every morning its packers load carts for 214 wards with eleven kinds of item, from sheets to theatre gowns. Too few, and a ward rings for an extra delivery. Too many, and clean linen sits in a corridor. A model now predicts how many of each item each ward will use the next day: 2,354 numbers. The laundry, its people and its figures are invented.

The first proposal was a prediction service, running day and night, with an answer in 50 milliseconds and a promise to be up 99.9% of the time. At the review the packing foreman, Osei, asked who would be calling it.

There was a silence. Nobody would. The packers work with gloves, from a paper sheet taped to each cart. There is one reader, a printer, and it reads once a day.

### Working backwards from the paper

Packing starts at 05:00. Osei wants the sheets half an hour earlier, to sort them by route. So the promise is not "50 milliseconds" but "in my hand at 04:30". Everything follows from that, counted backwards.

When should the job start? As late as possible, since wards report admissions through the night and later facts are better ones. But not so late that a slow run, or one that fails and has to be repeated, misses the printer. The team had timed the job on 200 test nights.

### Python
```python
def chance_ready(start, deadline, durations, retry_at=0.6):
    """Chance that a job started at `start` is done by the deadline, in minutes. A run that
    fails (None in durations) is noticed after `retry_at` of a normal run and started again."""
    normal = percentile([d for d in durations if d is not None], 50)
    good = 0
    for first in durations:
        for second in durations:
            if first is not None:
                end = start + first
            elif second is not None:
                end = start + retry_at * normal + second
            else:
                continue
            good += end <= deadline
    return good / len(durations) ** 2


def latest_start(deadline, durations, enough=0.995, step=5):
    """The latest start, in whole steps before the deadline, that is ready often enough."""
    for start in range(int(deadline), -1, -step):
        if chance_ready(start, deadline, durations) >= enough:
            return start
    return None


def make_runs(count=200, seed=12):
    """Made-up run times in minutes of past nights; None is a run that failed."""
    rng = random.Random(seed)
    return [None if rng.random() < 0.03 else round(22 * math.exp(rng.gauss(0, 0.18)), 1)
            for _ in range(count)]
```

An ordinary run takes 21 minutes, and one in a hundred takes more than 32. Nine of the 200 failed outright. `chance_ready` tries every pair of past nights, one as the first run and one as the repeat, and counts how often the work is done in time.

| Started before the deadline | 20 min | 25 | 30 | 35 | 40 | 45 | 60 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Chance of being ready | 30% | 75% | 92.9% | 97.9% | 99.4% | 99.8% | 99.8% |

`latest_start` with a wish of 99.5% answers 45 minutes, so 03:45. The last two columns are the interesting ones. An hour is no better than 45 minutes, because what remains is two failures in a row, and no head start cures that. Beyond this point, more time buys nothing; only a different kind of safety does.

![A time line read from right to left. 05:00 packing begins; 04:30 sheets in hand; 03:45 the main run starts, using facts up to 03:40; a repeat, if needed, fits before 04:30. At 22:00 the evening before, an early run has already printed a complete set as a reserve. Below, last week's sheet for the same weekday is the final reserve.](06-linen.svg)
<p align="center">Figure 16: The laundry's night, planned from the moment the paper is needed.</p>

### Safety that is already on the shelf

So the job runs twice by design. At 22:00 it produces a complete set from what is known then, and prints it. At 03:45 it runs again with the night's facts. If the second set is not there at 04:30, Osei takes the first. If neither exists, he takes last week's sheets for the same weekday, which hang in a folder and need no electricity.

How much worse is the reserve? The team measured it on the test nights: the numbers from 22:00 miss actual use by 7.4% on average, those from 03:45 by 5.9%, and last week's sheets by 14%. The early run is therefore a good fallback, and that settled an argument about whether to pay for a second machine. The answer was no.

One detail came from Osei. Each sheet carries the hour of the run in large figures and a coloured bar, green for 03:45 and yellow for 22:00. Before that, a bundle with sheets from both runs had been packed on two test nights, and nobody could tell from the carts.

### The number that people may change

A ward sister rings at 04:40: they are opening six more beds. The packer crosses out a number and writes another. The first design had no place for this. The second asks the packer to key in the changed number afterwards, and stores three values for every ward and item: what was predicted, what was packed, and what came back unused.

Without the middle one, the log would say that the model's number had been used, and next month's training would have learned from linen that was never sent. It also shows which wards are changed most. Two of them were changed nearly every day, always upwards, and both turned out to be wards whose admissions did not reach the computer until noon. No model could have fixed that. A telephone call to the hospital did.

### Going live with paper

A shadow run is easy when the output is a sheet of paper: for two weeks the predicted sheets were printed and kept in a drawer, and the packers went on as before. Then one hospital used them, then three, then all nine. A return to the old way needed no switch, only the folder.

It was judged by the calls for extra deliveries, which fell from 31 a week to 12, and by the clean linen returned unused, which had to stay level and did. There is no service. There are two runs, a printer and a folder, and the engineer who built it is rung about once a quarter.

## Case: a shard on the belt

A plant sorts broken glass for bottle makers. On six belts, cameras look for bits of pottery and porcelain, and a row of air jets blows them out of the stream. Ceramics matter because they do not melt in a glass furnace; they come through as hard specks, and a bottle with a speck in its wall can crack. The plant and its figures are invented.

Here the time limit is not a preference. The belt moves at 3 metres a second and the jets sit 1.2 metres after the camera, so every piece arrives 400 milliseconds after its picture. Taking and moving the picture uses 45, opening a jet 25, and 30 are kept for safety. That leaves 300 for the prediction. An answer after that is not a slow answer. The piece has gone.

### Not where the time went

The first plan sent pictures to a data centre 40 kilometres away. People expected the network to be too slow, and it was not: the median round trip, with the model, was 62 milliseconds and one picture in 4,000 took longer than 300. The plan failed on another line of the same report. In a month of testing, the connection broke 11 times, for 96 minutes in all. Six belts at about 11 tonnes an hour would have run blind for a hundred tonnes, or stood still.

So a computer went into a dustproof box beside each belt. It is a hundred times weaker than the data centre, and its connection to the camera is a cable two metres long.

Its limit turned out to be a different one again. Each belt takes 60 pictures a second. The model needs 28 milliseconds for one picture, far inside 300, but $60 \times 28 = 1{,}680$ milliseconds of work arrive every second. Scoring four pictures together takes 41 milliseconds. Collecting them takes 50, so an answer is ready 91 milliseconds after the first picture, and the box can handle 97 pictures a second. The budget had looked like a problem of *latency*, how long one answer takes. It was a problem of *throughput*, how many can be finished, and the generous latency was what paid for the solution.

### What should a late answer do?

Now and then the box is late: a hot afternoon, a layer of dust on the fan. The jets have to do something with a strip of belt that nobody has judged. "Nothing" is what a program does by default. Price it instead.

A strip holds about five pieces, and one piece in 800 is ceramic, so the chance that a strip hides one is 0.6%. A shard that slips through costs about 40 pence in rejected loads. A good piece blown out is not lost, since it falls on a return belt and comes round again, for about 0.01 pence of belt time.

| For one unjudged strip | Expected cost |
| --- | --- |
| Leave it | $0.0062 \times 40 = 0.25$ pence |
| Blow all of it out | $5 \times 0.01 = 0.05$ pence |

So the fallback is to fire every jet. That is five times cheaper, and it is the opposite of what the first version did. It has a limit, though. If the box is dead, every strip is unjudged and all the glass goes round for ever. When more than one strip in twenty has been unjudged for ten seconds, the belt stops and a light comes on. A fallback needs a rule for when it has itself become the fault.

### Two versions on one belt

How do you compare models on a belt? One belt against another is hopeless: they carry glass from different towns. This week against last week is no better, because it rained. But a belt has 64 jets side by side. The box runs both versions on every picture and lets the new one command the left 32 jets and the old one the right 32. Every hour they change sides, because the feeder throws heavier pieces to the left.

![A belt seen from above, moving right. A camera line on the left, 1.2 metres before a row of 64 jets. The upper half of the jets is commanded by the new version, the lower half by the old. An arrow shows that they swap every hour. After the jets, one sampling bucket for each half.](06-belt.svg)
<p align="center">Figure 17: One belt, one stream of glass, two versions. Swapping sides each hour cancels whatever differs between the halves.</p>

The outcome is counted by hand. After the jets, a worker takes a bucket from each half every hour and picks through 20 kilograms. In 160 hours, the old version's half had let through 99 shards in 3,200 kilograms and the new one's 70. The gap of 29 is a little more than twice its own wobble, $\sqrt{99 + 70} = 13$. The new version also blew out more good glass, 2.6% against 1.9%. In money, for every 100 kilograms: 0.9 fewer shards save 36 pence, and 70 more good pieces on the return belt cost 0.7. The prices decide, and it is not close.

### A key, not a deployment

On the wall by each belt is a key switch with two positions, OLD and NEW. Marek, who runs the night shift, does not have a login and does not need one. On the fourth night a lorry brought glass that had stood in the rain. Wet paper labels shine, the new version took the shine for porcelain, and the jets hammered away at one piece in eleven. He turned the key at 02:20, wrote the time and "wet?" on the whiteboard, and carried on.

He was right about the cause, as the pictures showed next morning. What matters is that he did not have to be. The person who sees the trouble first could end it in a second, and the reason could wait until people were awake. The box keeps both versions loaded, so the key changes which of two finished answers reaches the jets.

Those pictures existed because somebody had thought about storage. Six belts take 21 million pictures in a 16-hour day, about four terabytes. The box keeps one in 10,000 at random, one in 20 of those with a shard, and all of the pictures from the minute around a turned key.

### Two cases, two answers

The laundry had 24 hours and one reader, and the right design was a print job. The plant had 300 milliseconds and jets for a reader, and the right design was a box on a wall. Neither needed what each had first drawn, a central service with an address that others call. In both, one question changed the plan: who or what receives the answer, and what are they doing at that moment?

## Four incidents

These are invented, put together from parts that will be familiar. In each, watch the gap between what was believed and what was true.

### Eleven minutes of ghosts

| Time, Saturday | What happened |
| --- | --- |
| 10:00 | The weekly message goes out. Opens reach 120 a second, as every week |
| 10:01 | The live ranking begins to time out. The service falls to the second rung, then the third |
| 10:02 | The popular shelf fails as well. The app shows its built-in list |
| 10:04 | An engineer sees the timeouts and doubles the ranking servers. Things get slower |
| 10:09 | A branch librarian rings: why is the app showing ghost stories in March? |
| 10:13 | The wave passes, and everything recovers by itself |

*Believed:* the ranking servers were too few. *True:* the ranking servers were waiting. That week the reservations for new books had been moved into the same database that answers "is it on the shelf?", and at ten o'clock everybody reserves. Live ranking, the night shelf and the popular shelf all asked that database about availability. The 38 popular shelves had all been stored at nine o'clock for one hour, so all of them ran out in the same minute, at the worst moment of the week. Doubling the rankers doubled the questions to the store that was struggling.

And the last rung had been written the previous October, by somebody who thought that Halloween would be fun.

Four changes. Stock is read from its own copy, kept up to date by events. When that is silent, the night's copy is used, with "check at the desk" on the shelf. Popular shelves are refreshed at a random minute in the hour, and an old one is served if a new one cannot be made. The built-in list has a date and an owner, and the release checklist asks for both. The check that would have found it all in advance is the drawing from *Rungs that break together*: one name under three rungs.

### Somebody else was reading the scores

A new model went live after a flawless experiment. The next morning 140,000 members received the monthly letter "Books we think you will love", with nothing in it below the greeting.

The letter was made by another team. Two years earlier, with nobody's knowledge, they had started to read the night's table and to take books with a score above 0.3. The old model's scores were a rank between 0 and 1. The new model's were honest probabilities, and hardly any book has a 30% chance of being borrowed by a given person.

*Believed:* the shelf had one consumer, the app. *True:* anything that can be read will be read, and used in ways nobody announced. A score is an interface. Its scale, its range and its meaning are promises, whether or not anybody made them.

The night table now has two parts. One is published: twelve books in order and a band, "strong", "fair" or "weak", with a written definition that every new version has to honour. The other, with raw scores, can be opened only by the service that owns it. The access log of the table was read for the first time as well, and showed a third reader, a student's project from 2023, still running.

### The log that looked again

The spring model was better than any before it: on held-out data its average precision was up by a fifth. In the experiment it lost.

The investigation took two weeks and ended in the log. To save space, the service had been writing only the member, the time and the shelf. The other columns were filled in by a job that ran every evening and looked up each member's facts, *as they were in the evening*. One of those facts was "books borrowed in the last 24 hours". For a shelf shown at ten in the morning, the evening's value included the loan that the shelf had led to.

So the training data told the model the answer, and the model listened. On live requests, where the evening had not happened yet, its best clue was always 0.

| | Logged at the time | Looked up in the evening |
| --- | --- | --- |
| Shelf shown at 10:00, no loan that day | 0 | 0 |
| Shelf shown at 10:00, loan at 16:00 | 0 | 1 |

Chapter 3 calls this a leak and shows how to find one in training data. This one was made by the *serving* side. The replay described in *Test the log by using it* fails on the first day in such a case, because the logged facts do not reproduce the logged score. Values are now written at the moment they are used. It takes 40 gigabytes more a year, which costs less than one afternoon of the investigation.

### One per cent of the wrong people

The first canary at the library chose its members with `member_number % 100 == 0`. For four days it ran without a single complaint, and the fallback rate was lower than ever. At 10%, the telephones started.

Member numbers ending in 00 had been set aside, years earlier, for institutions: schools, care homes, a prison. They borrow in bulk, through a librarian, and seldom open the app. The shelves in the small share had been shown to almost nobody, and the few who saw them were testing accounts.

*Believed:* 1% had tried it, and it was fine. *True:* 1% had been selected, and hardly any of them had looked.

A hash would have prevented the choice. The more general lesson is to check the group before the result. How many shelves did the 1% actually *see*, against the 900 expected? How many of them are new members, how many have a history, how many are on old telephones? The canary now has a first gate that has nothing to do with the model: the two groups must look alike on five plain facts, and be of the expected size, before anybody reads another number.

## The people at each end

A served prediction meets people at both ends: those whose behaviour is being predicted, and those who stand beside it when it is wrong.

### The front desk

When the app says that a book is on the shelf and it is not, the member does not write to the engineers. She tells the person at the desk. So the desk got two things before launch. The first is a page that shows what the app is showing this member now, and from which rung, so that "the computer is being slow today, this is the popular list" can be said with confidence. The second is a button, *not on the shelf*. It hides the book from every shelf at that branch at once and puts it on the list for tomorrow's search. In a month it corrected 1,900 stock records, more than the yearly count had found.

Librarians can also pin a book for a week and block one for good. These are rules, so they live outside the model, they act within a minute, and each carries the name of the person who set it and the day it ends. Without an end date a system fills up with other people's exceptions.

The front desk also decided what the third rung says. The engineers had written "Recommended for you" over all of them. This is roughly how that ended, in an invented conversation with Moira, who runs the branch at Leith.

"So when your clever part is broken, they see what's popular here."

"Yes. It looks the same, so nobody's disturbed."

"I'd be disturbed. A man who reads nothing but naval history gets twelve picture books, because it's half-term, and over them it says they're for *him*. He'll think you've lost his record. He'll come and ask me."

"What should it say?"

"What it is. 'Popular at Leith this week.' He'll look at it, shrug, and maybe take one for his granddaughter."

The heading now belongs to the rung and is stored with it. Later it turned out to be worth something. Members who were shown popular books under an honest heading borrowed as many of them as before, and far fewer rang to ask what had happened to their account. A fallback has to be true as well as quick.

### The members

What somebody borrows can show what they believe, whom they love and what illness they fear. A log of shelves and loans deserves more care than its owner's convenience suggests.

- The log holds a pseudonym instead of a member number, and the table that connects the two is kept elsewhere and can be opened by two people. This lowers the risk; it does not make the data anonymous. Under the European Union's data protection regulation, data that could be tied to a person again with extra information still counts as personal data.
- Feature values are kept for 13 months, enough to train on one full year and test on the next month, and then deleted. Totals are kept.
- Members under 16 get the popular children's shelf of their branch, and no log.
- There is a switch, "do not use my loans for suggestions". Behind it is the popular shelf, a rung that already exists and is already tested. Offering a way out is cheap when the ladder is in good order.

On every shelf a small line says why: "because you borrowed *Tides*". The reason is stored with the shelf when it is made. Working it out afterwards would produce a plausible story about a model that has since changed.

### When it matters more

A poor shelf costs a wasted walk. If a prediction decides about a loan of money, a place in a school or a benefit, almost everything in this chapter gets stricter. The fallback is a person, not a simpler model. The exact facts, the version and the line are kept for as long as the decision can be challenged. And the law has a say: the same European regulation gives people the right not to be subject to a decision based solely on automated processing when it has legal or similarly significant effects on them, with exceptions, and where such decisions are allowed it asks for safeguards such as a human who can step in. Other places have other rules, and they change. Ask before you design the path, because "a human can step in" is a queue, a screen and working hours, not a sentence in a policy.

## Tests that belong to serving

Ordinary tests ask whether the code does what it says. A prediction service needs a few more, because it can do exactly what it says with the wrong facts. Each row below caught something in this chapter, or would have.

| Test | What it does | Runs | What it finds |
| --- | --- | --- | --- |
| Examples from home | The package's stored examples through the real service | At every start | A different library version, a damaged file |
| Two users and a restart | Newcomer, regular, newcomer, restart, all again | At every change | Shared state, unstable hashing |
| Holes | Every fact missing in turn, then all of them, then `nan` | At every change | Defaults that differ, a model that refuses |
| Slow store | One store answers after two seconds | At every change | Limits that do not shrink on the way in |
| Two versions of the facts | Old model on the new store, new model on the old | Before every release | A return that would fail |
| Replay | Logged facts through the logged version | Weekly | A log that is not a record |
| Double load | Twice the usual peak from recorded traffic, on a copy | Monthly | A rush rule that does not switch in time |
| Rung by rung | Each rung blocked, by hand, with the app on a real phone | Twice a year | A fallback that stopped working in March |

Write the second one first. It takes ten minutes, and two of the five wrong programs above would not have passed it.

The double-load test deserves a remark, because recorded traffic hides a trap. Replaying yesterday's requests twice as fast sends every member's request twice within the minute, so the second one finds everything in the cache. The service looks wonderful. Shift the copies to other members, or empty the cache between them, and check that the share of cache hits in the test equals the one in real life.

## The card, the runbook and the plan

### A service card, filled in

One page tells whoever is woken at night, or takes over next year, what this service promises. This is the library's.

| Field | Entry |
| --- | --- |
| Who reads the answer | The home screen of the app; nobody else. The published part of the night table is read by the letters team |
| Promise | Twelve books on the shelf at the member's branch, within 200 ms for 99 requests in 100, measured at the server |
| Load | 90,000 shelves a day, 120 a second at 10:00 on Saturday |
| Night job | Starts at 02:00, checked and published by 03:00, for 200,000 members |
| Live version, and the one before | shelf-v3, shelf-v2; both loaded |
| Stores it needs | History, branch, today, stock; deadline 40 ms; a second try for *today* after 30 |
| Ladder | Live, night shelf, popular shelf, built-in list of 1 March (owner: the children's librarian at Leith) |
| Under pressure | 600 candidates, then 200, then 60, then the popular shelf, by waiting time |
| Way back | Setting `shelf_share` to 0 and the table pointer to the night before; four minutes in the last rehearsal, on 9 March |
| Log | What was served and seen, 13 months, pseudonyms |
| Never | Scores to other teams; shelves for members under 16 from their history |
| Cost | 19.20 a day for serving, 0.80 for the night, about four hours of somebody's week |
| Known weakness | Members in their first month: with so few loans to go by, their shelves are little better than the popular one, and they are the ones we most want to keep |

Two entries have a date in them on purpose. A rehearsal without a date is a hope, and a list without an owner has ghosts in it by the spring.

### What wakes somebody, and what waits

An alert at night should mean that a person can do something now that cannot wait until morning. Few things pass that test, because the ladder is there to buy time.

| Signal | Limit | Night or morning | First step |
| --- | --- | --- | --- |
| Built-in list shown | Over 1% of shelves for 5 minutes | Night | All server rungs are failing. Look at what they share: stock, login, network |
| Popular shelf to active members | Over 5% for 15 minutes | Night | Is the live ranker down, or the night table? They have different owners |
| p99 at the server | Over 200 ms for 10 minutes | Night, if the share falling back rises too | Turn candidates down to 200 by hand, then look |
| One fact missing | Over 5% for an hour | Morning | Call the store's owner; the price list says how much it hurts |
| Age of the night table | Over 36 hours | Morning | Read last night's list of problems from the check |
| Turnover outside its band | Any night | Morning | Do not publish by hand before somebody has looked at ten shelves |
| Scores: median against last week | Off by a tenth | Morning | Compare by group, as with a shadow. Was anything released? |
| Shelves seen, against shelves served | Under 50% | Morning | A new app version may have stopped sending the event |

The limits come from the price list and from history. Five per cent of active members on the popular shelf loses about 2.4 loans per 1,000 shelves, some nine an hour, which is hardly worth waking anybody for. It is there because it has never been that high for a harmless reason.

Under each row the library keeps three lines: what this usually was in the past, how to tell those causes apart, and what must not be done. "Do not double the ranking servers before you have looked at the stock store" is one of the last kind.

### From nothing to a live shelf in ten weeks

The order below puts a complete, simple service in front of members before anything clever exists, and grows it from there. Three engineers and a librarian for half her time.

| Weeks | Work | Finished when |
| --- | --- | --- |
| 1 | Write the promise and the ladder. Ask who reads the answer | The front desk has corrected the draft |
| 2–3 | The *last* rungs first: built-in list, popular shelf by branch, the log with "seen" | Every member sees a popular shelf, and shelves are logged |
| 4–5 | Night job with checks and a pointer, using a simple score | A wrong table has been offered on purpose and refused |
| 6 | Live path: stock and today's facts, deadlines, the skip when nothing has changed | The price list exists, computed from the log of weeks 3 to 5 |
| 7 | The trained model as a package; shadow for a week | The widest gap between groups has a cause |
| 8 | 1% with a control; a rehearsed return on the first day | The groups are alike and no fault was called |
| 9–10 | The experiment; the double-load test before the first Saturday at full share | The planned end |

A usual plan builds the live model first and leaves "fallback and logging" for the end, where it is cut. Turned round, there is something to show after three weeks, the first model trains on shelves that members really saw, and every later stage already has a rung to fall back to.

### Reviewing somebody else's

| Question | Why it is asked |
| --- | --- |
| Who or what receives the answer, and what are they doing at that moment? | It may be a printer |
| How many different answers are needed in a day? | Perhaps far fewer than the requests |
| What is shown when nothing works, and when did somebody last see it? | It was written in October |
| What do two rungs of the ladder have in common? | They will fail together there |
| What happens at three times the usual peak? | "It scales" is not an answer; a rule is |
| Which facts are read twice, once to score and once to log? | The second reading is a different value |
| Who else reads the scores? | Look at the access log, not at the diagram |
| Turn it back now, please. How long did that take, and what is left of the new version? | The only proof is to do it |
| Which group of people gets the worst answer, and how would you find out? | Averages cover for a tenth of the members |

## Common mistakes

**Computing everything on request.** If yesterday's answer is good enough, a nightly batch is simpler, cheaper and easier to repair.

**Ranking without measuring the first stage.** A ranker cannot show what candidates never contained.

**Quoting average latency.** Budgets are promises about the tail; report p95 and p99.

**Waiting for every feature.** Without a deadline, the slowest store sets the speed of every request.

**Serving defaults that differ from training.** A missing value must look the same in both.

**Overwriting last night's results.** Write tonight's batch to a new table, check it, then switch a pointer.

**A fallback nobody watches.** Count how often each step answers.

**Finishing work that nobody is waiting for.** In a rush, late answers crowd out the ones that could have been on time.

**Reading a shadow by its average.** One broken group hides in it.

**A rollback that needs a release.** It should be a setting, practised in advance, with a list of what the setting does not undo.

## A mock interview

The problem is new, so that you can see the ideas used without the library. Cover the next line and give your own answer first. The comments between describe what the interviewer is weighing.

**Interviewer:** We run the trains of a small country. Our app should show, for each train, how full every carriage will be, so that people on the platform can walk to an emptier one. The model exists and it's good enough. Design how its predictions reach the passengers.

**Candidate:** How do people see it? In the app only, or on the platform too?

**Interviewer:** The app at first. The screens on the platforms next year.

**Candidate:** And what does the model read?

**Interviewer:** Counters over the doors. When a train leaves a station, each carriage knows how many people are in it, give or take a few. The model predicts the load on leaving each of the following stations.

**Candidate:** How fresh must it be? I'd guess people look while they're waiting, so the last ten minutes before the train comes.

**Interviewer:** Right. A minute's delay is fine. Ten would be useless.

**Candidate:** Then I'd build a service that the app calls. It gets the train and the station, fetches the latest counts, runs the model and answers within, say, 200 milliseconds. How many requests are there?

**Interviewer:** 1.8 million a day, and 400 a second in the morning.

**Candidate:** Let me do one more sum before I size that. How many trains a day, and how many stations?

**Interviewer:** 1,150 trains. About 14 stops each, and six carriages.

**Candidate:** So a train leaves a station about 16,000 times a day. Each departure changes the forecast for the rest of *that* train and for nothing else. On average seven stops remain, times six carriages, so 42 numbers. That's 680,000 numbers a day in all, and between two departures everybody who asks about the train gets the same answer. I'd like to take back what I said. There's nothing to compute on request. A departure should start the work.

*This is the turn of the interview. The first design would have worked, and many candidates would have gone on to cache it, shard it and defend it. Counting distinct answers takes one minute and replaces a service under load with a small job driven by events. Saying "I take that back" costs nothing.*

**Interviewer:** So draw me the second design.

**Candidate:** When a train leaves a station, its counts arrive as an event. A worker takes the event, computes the 42 numbers and writes them as one record for the train: train, day, the station it has just left, the time of the counts, the model's version, the numbers. The app reads that record. It's a small file that is the same for everybody, so it can sit in a cache at the edge of the network for 20 seconds. 400 requests a second become a few dozen at our side. 16,000 events a day are one every five seconds, perhaps four a second at the peak. One small machine does it, and a second one stands by.

**Interviewer:** The events come over the mobile network from moving trains.

**Candidate:** So some are late, some come twice, and some never. Late first: each event has the time it was counted. If the count from station five arrives after the one from station six, the worker must not overwrite newer with older. I compare the stations, not the arrival. Twice is harmless, because writing the same record again changes nothing. Never is the interesting one. A tunnel, or a broken counter. The record gets old, and nobody notices, because nothing happens when nothing arrives.

**Interviewer:** What would you do?

**Candidate:** The timetable tells me when the train should have left. If a departure is more than three minutes overdue with no event, a clock marks the record as *stale*, and the worker falls back.

**Interviewer:** To what?

**Candidate:** There's a ladder. The newest counts and the model. Then the model with the counts of an earlier station, which is worse for stops far away and still decent. Then the usual load of this train on this weekday, worked out every night for all trains, so it's always there. And then nothing: a plain train without colours, and "no information". I'd rather show nothing than an invented green carriage, because somebody with a pram will walk the length of the platform for it.

*The ladder ends in silence, and the candidate says why silence is better here than a guess. The library's last rung was a list of books, since a dull list harms nobody. The right last rung depends on what people do with the answer.*

**Interviewer:** Would the passenger see which rung they're on?

**Candidate:** For the usual load, yes. "Usually" is a different promise from "now", and it takes one word. Between the first two rungs I'd show no difference in the app, but the record carries it, so we can measure how good each rung is.

**Interviewer:** Good. You have a new version of the model. How do you release it?

**Candidate:** First a shadow. It's cheap here: every event is scored by both, both are stored, and the app reads the old one. An hour or two later I know what the carriages really held, so unlike most shadows this one can be judged by the outcome. If people didn't react, that is.

**Interviewer:** Do they?

**Candidate:** That's the purpose of the thing. If we show carriage two as empty, people walk there, and it's less empty. In a shadow nobody has seen the new numbers, so it can tell me that the new version predicts well for a world in which the *old* one is on display. To see the rest I need to put it in front of people.

**Interviewer:** One per cent of users?

**Candidate:** No. Two friends on the same platform would compare phones and see different colours, and then they'd trust neither. And they'd be changing the same train, so I couldn't separate the effects. I'd choose by train and day. A hash of the train number, the date and the name of the release decides which version that train shows, to everybody. For the first step one or two short lines, where I can stand on the platform and watch.

*Choosing the unit is where many candidates apply a recipe. The reasons given, that people can compare and that they affect each other, are the ones that decide it. Going to look at a platform is worth more than another chart.*

**Interviewer:** What do you compare?

**Candidate:** The main measure isn't the error. It's how evenly people are spread, say the load of the fullest carriage against the average one. The error is a guard: if we say green and it's red, trust is gone. I'd watch false greens on their own, since a false red only costs someone a short walk.

**Interviewer:** You start on a Monday. On Wednesday the false greens on the new version have doubled, from 2% to 4%. Do you roll back?

**Candidate:** I'd want the counts behind the percentages. If it's 2 out of 100 against 4 out of 100, that's nothing. If it's 200 against 400 out of 10,000, I turn it back now and ask questions afterwards.

**Interviewer:** 60 against 118, out of about 3,000 each.

**Candidate:** The difference is 58 and it would wobble by about the square root of 178, so 13. That's more than four wobbles. Turn it back. It's one setting, and it works for the next departure. But the records already written by the new version stay until their trains have left the next station, or for the rest of the day where the counter is broken. So I'd also run a job that scores the current records again with the old version. That's about 80 trains at any moment, a second's work.

*Counts before a verdict, then a quick decision, and then the part that most people forget: what the new version has left behind. The number of trains was estimated from figures given twenty minutes earlier.*

**Interviewer:** What do you write in the log?

**Candidate:** For every event: the counts exactly as the model got them, which were missing, the version, the 42 numbers, the rung. Then the true count at each later station when it comes. And what was *shown*, which isn't the same thing: with a cache of 20 seconds and phones that keep a page open, people may have seen the record before this one. If I want to learn how people react, I need the numbers on the screen at the time the doors opened.

**Interviewer:** And personal data?

**Candidate:** The counters count, they don't recognise anybody, so the records have none. The app's requests do: who asked about which train, every morning, is a diary. I'd keep the number of requests for each train and drop who made them. We don't need it, and what we don't have can't leak.

**Interviewer:** My last question. Next year the platform screens. What changes?

**Candidate:** Not the computation, and I'm glad about that. The screens read the same records. What changes is the price of being wrong. A phone is asked by a person who has chosen to look; a screen tells 300 people at once, and they'll move together. The forecast could make its own carriage full. I'd show less on it, perhaps only "more room at the front", and I'd want the experiment by train to include screens before the whole country has them. Also, a screen that fails must go blank by itself. It has to check the age of what it's showing, because we may not be able to reach it.

**Interviewer:** If you had this conversation again, what would you do differently?

**Candidate:** I'd count the distinct answers before saying the word "service". I designed for 400 requests a second when the problem had four events a second in it.

*Asked for a weakness, the candidate names the real one and the habit that would have prevented it.*

## In an interview

Start with who receives the answer, when it is needed and how fresh it must be, because that decides batch, stream, online or a mixture. Count the different answers a day. Then draw the funnel with rough numbers at each stage, give the latency budget as a percentile and split it between the steps, and say what happens when each part fails. Finish with how the model goes live, how it goes back, and what is logged.

**"Why not score all 2.4 million books for every request?"** At even 0.05 milliseconds each, that is two minutes of processor time per request. A cheap first stage finds a few hundred candidates in milliseconds, and the careful model scores only those. I would measure the first stage's recall separately, because it limits everything after it.

**"Your p99 latency doubled after adding one feature. Why?"** The new feature probably comes from another store, adding a call to the fan-out, or from a slow one. I would check that fetches run in parallel with a deadline, look at that store's own p99, and consider caching the feature or computing it in the nightly batch.

**"How do you know the new model is safe to send to everyone?"** Shadow it first, to find crashes, slow calls and skewed features without affecting anyone. Then a small, stable share of users, watching guards and the fallback rate, then a proper experiment, with rollback as a setting throughout.

**"How many servers do you need?"** Peak requests per second times processor time per request gives busy cores. Divide by a target busy share, around 60%, because queueing delays explode near full, and add a spare. For 120 a second at 35 milliseconds, that is 7 cores, so two 8-core servers including the spare.

**"What does a new member see?"** They have no history, so the personal sources return nothing. Serve the popular shelf for their branch, perhaps narrowed by interests they chose when joining, and switch to the personal shelf once they have borrowed a few books. Measure new members separately, because an average over everyone hides them.

**"What do you log, and why?"** The features, including which were missing, the model version and fallback step, the items shown with positions and scores, and the latency, under a request id that outcomes join to later. It explains failures and becomes the next training set.

**"Real time or batch?"** I ask what would change the answer, and how soon somebody would act on the change. If nothing changes within a day, batch. If something changes and the person is waiting, on request. If something changes and nobody is there to ask, a stream. Often each *fact* gets its own answer, and only the volatile ones are read live.

**"The night job hasn't finished and it's six in the morning."** Members see the shelves of the night before, because the job never writes over them. I check the age against our limit, look at why it is late, and decide whether a run at six would finish before the branches open. If the data was at fault, I do not publish a rushed table by hand. Two-day-old shelves filtered by today's stock are nearly as good.

**"The model server's median is 30 milliseconds and its p99 is 900. Where do you look?"** Something happens to a few requests and not to the rest. I would split the slow ones: by size of input, by server, by time since that server started, by group size if it scores in groups. Waiting in a queue and computing need separate measurements, since the first calls for capacity and the second for a cheaper model. If one server in twenty is slow, no change to the model will help.

**"Should we wait a few milliseconds to fill a group on the graphics card?"** Usually not. Take whatever has arrived while the card was busy, up to a maximum. Groups then grow by themselves when traffic does. A deliberate wait makes sense when the card is shared or billed by use, and then it goes into the budget.

**"The canary has 20% more errors than the rest. Do you roll back?"** I ask how many errors that is. Twelve against ten is noise. I also ask what it is compared with, since a freshly started server with an empty cache looks worse whatever it runs. Against a control of the same size and age, with a rule agreed beforehand, I would let the rule decide and be quick about it.

**"You rolled back and the numbers did not recover."** Something made by the new version is still in use: cached answers, a stored table, pages kept by phones. Or the old version is no longer the old version, because a feature it needs was removed or its cache is cold. Or the release was never the cause, and something else changed at the same time. I would look at the version on each answer in the log, which says at once which of the three it is.

**"How do you test a fallback?"** By using it. Send a small random share of real requests through it every day, so that its speed and quality are always known. Rehearse the rare rungs by blocking what they protect against, on a quiet day, with somebody looking at the real screen.

**"Where do the business rules go?"** After the model, as code with names, owners and end dates. Rules that must hold exactly, such as stock, cannot be left to something that learns. I would log which rule removed what, because a rule that removes half of the model's favourites is a message about the first stage.

**"Another team wants to use our predictions."** Good, and it needs an agreement. They get a published form with a stable meaning, such as an order and a few defined bands, not raw scores that change with every version. I want to know what they do with them, since a score made for a shelf may be harmful in a decision about a person.

**"The stream was down for two hours. What happens when it comes back?"** The missed events are read in order to rebuild the state, and none of them causes a message or an action. When it has caught up, it compares its present view with the last thing it told people and sends one correction if they differ. While it was down, a clock outside it should have reported the silence.

**"How would you halve the bill?"** Find out first what is being paid for. Then stop work that nobody uses: answers for people who never look, scoring when nothing has changed, a forgotten shadow. Then add a stage, so that the expensive model sees a tenth of the items. Only after that accept something worse, with its price in the main measure next to the saving.

## Try it

1. A bank checks card payments in 100 milliseconds. What should happen when the model is down?
2. Which stage of the funnel would you improve if good items never appear at all?
3. Each request calls 8 services, each slow on 0.5% of calls. How often is a request delayed by at least one?
4. Peak traffic is 300 requests a second at 20 milliseconds of processor time each, on 16-core servers. How many servers, with a 60% target and one spare?
5. A shadow model's scores are all about 0.1 lower than in offline testing. What do you suspect?
6. Experiments "A" and "B" each run at 10% using `in_rollout`. About what share of members are in both?
7. A theatre has 40,000 subscribers and 60 plays a season. It wants suggestions in a weekly email and on its website, where 2,000 subscribers a day log in, many of them just after booking a ticket. A suggestion list takes 50 milliseconds to compute. What would you compute when?
8. A store holds a fact worth 8 loans per 1,000 shelves. With a deadline of 30 milliseconds it is missing on 3% of requests, with 60 on 1%. What do the extra 30 milliseconds bring in a day at the library? Who decides whether to spend them?
9. A `FrostWatch` hears these readings, as (minute measured, degrees), in this order: (0, 4.0), (5, 3.8), (10, 3.6), (20, 3.2), (15, 3.4), (20, 3.2), (25, 2.2), (30, 1.2). When does it send a message? Then nothing more arrives. When does `tick` report silence?
10. A card needs 10 milliseconds for each run plus 1 for each request in it, and takes at most 20 at a time. What is the most it can serve in a second? At 400 requests a second and no deliberate waiting, how large do the groups become?
11. With `sequential_check` and rates of 0.2% and 1%, how many faultless shelves in a row clear a release? Can two failures condemn one?
12. The text recommends a ceiling on second tries. Write a small class that allows them only while at most a tenth of the last hundred calls have missed their usual time.
13. A pharmacy chain fills in order forms every night from a model's forecast. Managers correct them until noon, when they go to the wholesaler. At 10:00 a fault is found in the new version. What has it already touched, and what does "going back" mean for each?
14. A log line for one shelf holds, for each of 12 books, 23 facts of 4 bytes, and 100 bytes besides. How much is that in a year of 90,000 shelves a day? And if all 600 candidates were logged with their facts? What would you keep?
15. The laundry's job begins to fail on 9 nights in 100 instead of 9 in 200. What does `latest_start` say with a wish of 99.5%, and what would you do?

## Worked answers

**1.** Decide in advance, and it depends on the cost of each mistake. Usually the payment goes ahead under simple rules: approve below a set amount, decline a few clear patterns such as a card used in two countries within an hour, and send the rest for a later check. Declining every payment would turn an outage into a disaster for customers. Log every decision made without the model, so that it can be reviewed when the model returns.

**2.** The first stage, candidate generation. If good items never reach the ranker, no ranking can show them. Measure the first stage's recall on what users went on to choose, and add or widen sources.

**3.** $1 - 0.995^8 \approx 3.9\%$, about one request in 25.

**4.** $300 \times 0.02 = 6$ busy cores; at 60%, 10 cores; one 16-core server plus a spare makes 2.

**5.** A feature read differently in serving, such as a missing value replaced by a different default, a unit change, or a store that returns stale data. Cut the difference by every field, as in Figure 12: if one group holds all of it, the feature is nearly found. If the shift really is the same everywhere, look at the scale: a calibration map that was left out of the package lowers or raises every score. A shift in every score is rarely the model itself.

**6.** About 1%, since the two experiments hash independently: 10% of 10%.

**7.** The email is a batch: 40,000 lists of 50 milliseconds are 33 minutes of one core, once a week, with hours to check them. For the website the interesting visitors are those who have just booked, since their list should no longer offer the play they are going to. That does not need the model. Take the week's stored list and remove what has been booked, which is a rule. Recompute a list when its member books something, triggered by the booking, so that it is ready at the next visit. New subscribers get what is popular among people who chose the same interests. Nothing has to be computed while somebody waits, and if a morning's run fails, last week's lists still stand.

**8.** Two per cent of requests get the fact back, so $0.02 \times 8 = 0.16$ loans per 1,000 shelves, or 14.4 a day. The cost is that the slowest requests, up to 3% of them, take 30 milliseconds longer, and that 30 of the 85 milliseconds held in reserve are gone. The engineer can say both of those things. Whether 14 loans a day are worth a third of the reserve is for whoever promised the 200 milliseconds and knows what else is waiting to use it.

**9.** After the reading at minute 25. The first four fall by 0.04 degrees a minute, which gives a forecast of 0.8 for minute 80. The late one, at 15, lies on the same line and changes nothing, and the second (20, 3.2) is ignored. The drop to 2.2 bends the line, the forecast for minute 85 is −1.2, and it warns. The reading at 30 makes the forecast worse, but the grower has been told. The newest reading is then from minute 30, and `tick` reports silence at 51, the first minute that is more than twenty later.

**10.** In full groups, 20 requests take 30 milliseconds: 667 a second. At 400 a second, 0.4 arrive in each millisecond, and a group of $n$ keeps the card busy for $10 + n$. Groups stop growing when as many arrive in that time as are in the group: $n = 0.4\,(10 + n)$, so $n \approx 6.7$. The groups settle near seven without anybody having set that number. An arriving request waits for the rest of the present run and then for its own, about 25 milliseconds. Feed `score_in_groups` a minute of random arrivals and it answers 26 on average and 42 at the p99, because real arrivals come in bunches and some groups are larger.

**11.** Each success subtracts 0.00805 and the line is at 2.94, so 366 in a row, ten hours at 1%. And yes: a failure adds 1.61, so two failures at the very start reach 3.22 and cross the upper line after two shelves. That looks rash. It follows from the numbers that were put in: two failures in two shelves are 25 times as likely at 1% as at 0.2%. If you do not want a release condemned by two, say a server that was still starting, ask for a minimum number of shelves before any verdict, and accept that a real disaster then takes that long.

**12.** Keep the last hundred outcomes in a queue that drops the oldest by itself.

### Python
```python
from collections import deque


class SecondTry:
    """Allows a second try only while few of the recent calls have needed one."""

    def __init__(self, ceiling=0.1, recent=100):
        self.ceiling, self.calls = ceiling, deque(maxlen=recent)

    def finished(self, was_late):
        """Tell it about every first call: did it miss its usual time?"""
        self.calls.append(bool(was_late))

    def allowed(self):
        return sum(self.calls) <= self.ceiling * max(len(self.calls), 10)
```

`finished` is told about every *first* call, late or not; counting only the late ones would leave nothing to divide by. With a short history the ceiling is counted as if there had been at least ten calls, so that one unlucky start does not switch the second tries off. When a store slows down as a whole, a tenth of the recent calls are late within moments, `allowed` turns false, and the store gets no more than its ordinary load. When it recovers, the late calls slide out of the window and second tries return.

**13.** Four things. *Forms not yet corrected*: fill them in again with the old version, which is easy. *Forms that a manager has already corrected*: leave them, because the correction was made against the wrong number and a new number would throw a person's work away; mark them instead, and show both forecasts. *Orders already sent early* to the wholesaler: nothing can be switched; ring up, or accept them and correct tomorrow's. *The log*: note the night and the version, so that neither the forecasts nor the corrections made against them teach the next model anything. So the return is a list of people to tell as much as a setting. The design lesson is to store the forecast and the correction separately from the start.

**14.** $12 \times 23 \times 4 + 100 = 1{,}204$ bytes for a shelf, 108 megabytes a day, 40 gigabytes a year. All candidates: $600 \times 92 = 55$ kilobytes for a shelf, 5 gigabytes a day and 1.8 terabytes a year. Keep every shelf shown, and the full candidate lists of one request in a hundred, chosen at random, which adds 18 gigabytes. The sample is what lets you ask, a year from now, whether a new model would have found something better among the books that were *not* shown. Before that, look at the 23 facts: the ones that belong to the member are the same for all books and need writing only once.

**15.** It returns `None`. Two failures in a row now happen on $0.09^2 = 0.8\%$ of nights, so 99.2% is the best that any start can give, and the function says honestly that there is no answer. Starting at midnight would not help. First find out why the job fails, since a rate that has doubled has a cause. Until then, three things do help: a second repeat, which needs a start about 13 minutes earlier, the time it takes to notice one more failure, and brings the risk down to $0.09^3$; a repeat on a different machine, if the failures belong to the machine; and the evening set, which is already printed. With that in the drawer, the sheet that Osei cannot get at 04:30 costs him 1.5 points of accuracy and nothing else, so nobody should be woken for it.

## Summary

Ask first who receives the answer, when, and how soon it goes stale. Compute in a nightly batch whatever yesterday's facts can answer, on request only what must be fresh, and from a stream what nobody will ask for in time. Move work away from the busiest minute, even if that makes it more work.

Publish each batch by checking it against the last, for too little change as well as too much, and switch a pointer. In a stream, order events by when they happened, take each once, use two lines so that messages do not flicker, and treat silence as news.

Narrow millions of items in stages, and price every shortcut in one unit that the organisation cares about. Then deadlines, candidate counts, fallbacks and larger models become sums. Write the latency budget as a percentile, fetch in parallel with a deadline just past the body of ordinary calls, and use the training defaults for anything late, logging what was missing. On hardware that works in groups, take whatever is waiting.

Build a ladder of fallbacks that ends in an answer needing nothing, look for what the rungs share, and use the lower ones every day. In a rush, drop what cannot be on time and turn the work down; finishing late work helps nobody.

Ship everything that must change together as one package that checks itself at start-up. Go live through a shadow, read group by group; a small share against an equal control, judged by a test made for looking often; and an experiment. Make going back a setting, and know what it leaves behind.

Finally, write down what the model read, at the moment it read it, together with what was seen. That record is your evidence when something goes wrong and the training set for whatever comes next.
