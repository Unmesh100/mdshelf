# 06. Splitting and Copying

There are two ways to spread data over many machines. *Copying* puts the same data on several of them, which helps with failures and with reads. *Splitting* puts different data on each, which helps with size and with writes. Large systems use both.

The running example is a messaging app for amateur sports clubs: 2 million members active on a typical day, in 300,000 club chats, sending about 40 million messages a day. Match days are busy, and on a Saturday afternoon the app takes about 2,000 new messages a second and 30,000 reads a second. A message with its details is about 1 KB. These numbers are illustrative, and so are all the organisations, prices and incidents in this chapter. Where the text quotes the output of a program, it is the output of the listing printed beside it.

## How to read this chapter

The chapter goes from one copy of one database to a hundred machines, and then to the people who have to run them.

| Stretch | Sections | You will be able to |
| --- | --- | --- |
| Copying | From "What runs out first" to "Other ways to copy" | Say who has to confirm a write, what a reader may see, and who takes over |
| Splitting | From "Choose what to split by" to "Copies that must not die together" | Choose a key, test it against a day of traffic, and place parts on machines |
| Living apart | From "Moving data without stopping" to "Working out the numbers" | Move data while it is in use, and answer questions that need every part |
| Judgement | Four case studies, six plans, four incidents | See why one organisation should copy, another split, and a third do neither |
| Practice | Running it, the first split, costs, a mock interview, questions, exercises | Operate, defend and explain a design |

For a first reading take the first stretch, "Choose what to split by", "Who keeps which key?" and one case study that resembles your work. The parts on elections, on overlapping reads and on two-phase commit repay a second, slower reading with a pencil. The night before an interview, read "Failure modes", the mock interview and the questions, and do exercises 2, 3, 7 and 9.

## What runs out first

Compare the app's needs with the planning values for one database server in Chapter 2, Rough Numbers. Writes at 2,000 a second are within the 1,000 to 10,000 a single server can take. Reads at 30,000 a second are in the middle of its 10,000 to 50,000, so one machine might just carry them on a good day. Storage is the problem: 40 million messages of 1 KB is 40 GB a day, about 15 TB a year before indexes, and a server holds a few tens of TB at most. Within a year or two, the data will not fit on one machine, however fast it is.

Each limit has its own cure. More reads than one machine can serve: copy the data and spread reads over the copies. Too much data or too many writes for one machine: split it, so each machine holds and writes only part. Surviving the loss of a machine needs copies whatever the load. Figure 1 shows the three arrangements.

![Three panels: copying, where three machines each hold messages A to F; splitting, where three machines hold A-B, C-D and E-F; and both, where each part has a leader and two followers](06-copy-vs-split.svg)
<p align="center">Figure 1: Copying, splitting, and the usual combination of the two</p>

The two are not interchangeable, and mixing them up is a common and expensive mistake. Every copy has to apply every write, so ten copies of a database that cannot keep up with its writes are ten databases that cannot keep up. And splitting makes failures *more* frequent: with 32 machines that each hold something nobody else has, some part of the app is down 32 times as often as it was with one.

## Copying: one leader and its followers

The common setup has one leader that takes writes and several followers that repeat them. The leader records every change in its log, the same write-ahead log it uses to survive crashes, and streams that log to the followers, which apply the changes in the same order. Any copy can answer reads; only the leader accepts writes.

The main choice is when the leader tells the writer "done":

| Mode | The leader confirms a write | Write latency | If the leader dies | If a follower is down |
| --- | --- | --- | --- | --- |
| Asynchronous | At once | Lowest | Writes not yet sent are lost | No effect |
| Synchronous to all | After every follower has it | Set by the slowest follower | Nothing lost | Writes stop |
| Semi-synchronous | After one follower has it | One round trip more | Nothing lost, if that follower survives | Another follower takes its place |

A follower in the same data centre adds about half a millisecond, which is usually worth it. A follower in another region on the same continent adds about 30 ms to every write, so it is usually asynchronous and serves as a disaster copy.

### What travels in the log

"The followers repeat the changes" hides a decision about what a change is. There are three common answers, and each breaks in its own way.

The leader could send the *statements*: `UPDATE members SET last_seen = now() WHERE club = 812`. That is compact, since one line may change ten thousand rows. It is also fragile, because the follower runs the statement again under different conditions. Its `now()` is a little later. A `random()` gives another number. "Delete the ten oldest" with ties may pick a different ten. The copies drift apart without a single error message.

It could send the *rows* as they are after the change. Nothing is worked out twice, so nothing can come out differently. The log is larger, and a one-line statement can produce ten thousand entries. Because the entries speak of rows and not of files on disk, the two ends may run different versions of the software, or keep only some of the tables. MySQL's binary log can hold either form. Rows are its default, and in version 8.4 the setting that lets you choose statements is deprecated.

Or it could send the *bytes*: "in block 40,117 of this file, write these 60 bytes at position 812". This is the write-ahead log itself, and it is what PostgreSQL's standard streaming replication sends. The copy is exact down to the layout on disk and costs the leader almost nothing extra. In exchange both ends must run the same major version, and the follower is all or nothing: you cannot add an index to it that the leader does not have.

The practical consequence shows on the day of a major upgrade. With row-based replication you can bring up a follower on the new version, let it catch up, and switch to it in a few seconds. With byte-based replication you cannot, which is why PostgreSQL also offers the row-based kind under the name *logical* replication.

### How many must say yes?

Waiting for one follower or waiting for all of them sounds like a choice between a little safety and a lot. The latency tells a more interesting story. Suppose a follower's answer takes a 0.5 ms round trip plus about 0.3 ms to put the change safely on disk, and one answer in a hundred is held up by something: a full disk queue, a pause in the network, a backup. These figures are invented; replace them with your own.

```python
def one_follower(rng):
    """Milliseconds until one follower confirms: a round trip, a disk flush, and now and then a long pause."""
    pause = rng.expovariate(1 / 40) if rng.random() < 0.01 else 0.0
    return 0.5 + rng.expovariate(1 / 0.3) + pause


def commit_waits(followers, needed, writes=100_000, seed=1):
    """(median, 99th, 99.9th percentile) of the wait until `needed` of the followers have confirmed, in ms."""
    rng = random.Random(seed)
    waits = sorted(sorted(one_follower(rng) for _ in range(followers))[needed - 1] for _ in range(writes))
    return waits[writes // 2], waits[writes * 99 // 100], waits[writes * 999 // 1000]
```

| The leader waits for | Median | 99th percentile | 99.9th percentile |
| --- | --- | --- | --- |
| The only follower | 0.71 ms | 2.7 ms | 88 ms |
| Any 1 of 2 | 0.61 ms | 1.2 ms | 1.6 ms |
| Any 1 of 3 | 0.57 ms | 1.0 ms | 1.2 ms |
| Any 2 of 3 | 0.71 ms | 1.4 ms | 1.9 ms |
| Both of 2 | 0.88 ms | 26 ms | 111 ms |
| All 3 | 0.99 ms | 43 ms | 129 ms |

![Bars on a logarithmic scale for six rules. Rules with a follower to spare stay below 2 milliseconds even at the 99.9th percentile; rules that need every follower reach about 90 to 130 milliseconds](06-commit-waits.svg)
<p align="center">Figure 2: The wait for a confirmed write. What matters is whether there is a follower to spare</p>

The middle column barely moves. The right one moves by a factor of seventy, and the dividing line is not how many followers must answer. It is whether one of them may be slow without anybody waiting for it. "Any 2 of 3" is safer than "the only follower" *and* faster at the slow end. So when you decide to wait for $k$ confirmations, have at least $k + 1$ followers that can give them.

The app's leader waits for any one of its three followers. In PostgreSQL that is written `synchronous_standby_names = 'ANY 1 (a, b, c)'`. Leave the setting empty, as it is by default, and the leader waits for nobody.

One more distinction hides in the word "has". A follower can confirm that a change has arrived, that it is safely on disk, or that it has been *applied* and can be read. The first two protect against loss, and only the third lets a reader find the change there. A follower that confirms every write is therefore not a follower that is up to date for reads. Databases let you choose, and the last costs the most, because the wait then includes everything the follower was still busy applying.

## Copies fall behind

Followers are usually a little late, and that leads to a familiar complaint: "I changed my name and the page still shows the old one."

The gap is called *replication lag*. It is usually milliseconds, but it grows to seconds when the leader is busy, and to minutes when a follower is running a long report or recovering from a restart. You rarely need to make every follower up to date. It is enough to keep a few promises, of which two matter most:

- **People see their own changes.** For a short time after a write, send that person's reads to the leader.
- **Time does not run backwards.** Keep each person on the same follower, so a page does not become older when it is reloaded.

The first promise is called *read your own writes*, the second *monotonic reads*. Sending reads to the leader "for a short time" is simple but blunt: in a chat app, the people reading are mostly the people writing, so the leader would get much of the read traffic back. A more precise way uses the log position. Every write returns its position in the leader's log. Each person remembers the highest position they have written or read, and any follower that has applied at least that much can serve them.

```python
import random


class Leader:
    """Takes every write, applies it, and appends it to a log that followers replay."""

    def __init__(self):
        self.data = {}
        self.log = []                          # (key, value); a write's position is its index + 1

    def write(self, key, value):
        self.data[key] = value
        self.log.append((key, value))
        return len(self.log)                   # the write's position in the log

    def read(self, key):
        return self.data.get(key), len(self.log)


class Follower:
    """A copy that replays the leader's log, possibly some way behind."""

    def __init__(self, leader):
        self.leader, self.data, self.applied = leader, {}, 0

    def catch_up(self, upto=None):
        """Apply the leader's log up to position `upto`, or all of it."""
        target = len(self.leader.log) if upto is None else min(upto, len(self.leader.log))
        while self.applied < target:
            key, value = self.leader.log[self.applied]
            self.data[key] = value
            self.applied += 1

    def read(self, key):
        return self.data.get(key), self.applied


class Session:
    """One person's view: never older than their own writes, and never older than what they saw before."""

    def __init__(self, leader, followers, choose=random.choice):
        self.leader, self.followers, self.choose = leader, followers, choose
        self.seen = 0                          # the highest log position this person has written or read

    def write(self, key, value):
        self.seen = max(self.seen, self.leader.write(key, value))

    def read(self, key):
        caught_up = [f for f in self.followers if f.applied >= self.seen]
        source = self.choose(caught_up) if caught_up else self.leader
        value, position = source.read(key)
        self.seen = max(self.seen, position)
        return value
```

`Leader.write` applies a change and appends it to the log, returning its position, which starts at 1. `Follower.catch_up` replays log entries in order, up to a given position, so tests can make each follower lag by any amount. Both `read` methods return the value and the position the copy has reached. `Session` holds one number, `seen`. A write raises it to the write's position. A read picks any follower that has applied at least `seen`, falls back to the leader if none has, and then raises `seen` to the position of the copy that answered, so the next read can never land on an older copy.

Figure 3 traces it. Sam renames himself, which is position 41 in the log. Follower 1 has applied up to 39 and follower 2 up to 41. A read sent to a random follower could go to follower 1 and show the old name. Sam's session has `seen = 41`, so follower 1 is skipped. In the tests, four people writing and reading through three randomly lagging followers saw an older value than their own last write in about one read in ten when reads went to random copies, and never with sessions.

![Log positions 36 to 42 on the leader and two followers; follower 1 has applied up to 39, follower 2 up to 41. Sam's rename is position 41. A random read may hit follower 1 and show the old name; the session read, needing 41, skips it](06-lag-timeline.svg)
<p align="center">Figure 3: A session remembers the newest position it has seen and skips copies that are further behind</p>

In a real system the position travels with the person, in a cookie or the app's state, and each follower reports how far it has applied. If every follower is far behind, the session falls back to the leader, which also gives a natural alarm: a rising share of reads served by the leader means the followers are lagging. Databases have begun to offer the waiting half of this themselves. PostgreSQL 19 added `WAIT FOR LSN`, sent to a follower before a query, which pauses until that follower has applied a given log position, with a time limit after which you can go to the leader instead.

### Where the lag comes from

Lag has two parts that behave quite differently. The first is travel: half a millisecond, or 30. The second is a queue. The leader's writes were made by many connections at once, on many processor cores. A follower that replays them strictly one after another uses one core, and must not let the queue grow. As long as it can apply faster than the leader writes, lag is small. When it stops for a while, it has to work off everything it missed *and* everything that arrives meanwhile.

```python
def replay_lag(writes_per_second, capacity, paused, seconds):
    """Seconds behind the leader, at the end of every second, for a follower that can apply `capacity`
    changes a second and applies none during the seconds in `paused`."""
    applied, lags = 0, []
    for now in range(seconds):
        committed = writes_per_second * (now + 1)
        if now not in paused:
            applied = min(committed, applied + capacity)
        lags.append((committed - applied) / writes_per_second)
    return lags
```

Take Saturday afternoon, 2,000 writes a second, and a report on the follower that blocks replay for ten minutes. This really happens: a follower that is about to remove old row versions may find a query still reading them. It must then either cancel the query or wait. PostgreSQL lets the replay wait for up to 30 seconds by default, and many teams raise the limit after their first cancelled report.

| The follower can apply | Lag when the report ends | Time to catch up |
| --- | --- | --- |
| 2,600 changes a second | 10 minutes | 33 minutes |
| 5,000 | 10 minutes | 6 minutes 40 seconds |
| 12,000 | 10 minutes | 2 minutes |

![Lag against time for three followers. All climb to ten minutes while replay is blocked; the fastest is level again after two minutes, the slowest needs thirty-three](06-replay-lag.svg)
<p align="center">Figure 4: The same ten-minute stop. The spare speed decides how long the damage lasts</p>

The recovery time is the backlog divided by the *spare* capacity: $600 \times 2{,}000 / (2{,}600 - 2{,}000) = 2{,}000$ seconds. A follower that runs at 77% of its replay speed looks perfectly healthy all year, with a lag of a few milliseconds, and then needs more than half an hour to get over a ten-minute report. So measure how fast a follower *can* replay, by pausing it on purpose for a minute and timing the recovery. Replaying on several cores helps, and is harder than it sounds, because changes to the same rows must stay in order. In MySQL 8.4 a replica uses four workers by default.

And put the report somewhere else. A follower that serves readers is a bad place for a query of twenty minutes; give reports a follower of their own, which is allowed to be late and which nobody will promote.

### Four promises, and what breaks without them

The two promises above have two companions that people discover later.

*An answer never appears before its question.* Priya asks "Who can bring the nets?" and Tom replies "I can". If the two messages travel by different routes, a third member may see Tom's answer to nothing. Within one log this cannot happen, because a follower stops at some position and has everything before it. This is called a *consistent prefix*. It breaks the moment data is split: with two logs, each follower stops at its own place in each. The remedy is to keep things that refer to each other in the same part, which is a strong argument for splitting by chat, or to send with the answer the position of what it answers, so that a reader can wait for it.

*What I write comes after what I have read.* Tom's reply was written because he saw the question. If his write goes to a leader in another region that has not received the question yet, that region stores the reply first. This one only appears with several leaders.

Two practical traps belong to the session itself. A position is a position *in one log*. Once the data is split into parts, a session needs one number for each part it has touched, and comparing a position from part 3 with a follower of part 7 means nothing. And a person has two devices. Sam renames himself on his phone, then looks at his laptop, whose session has never heard of position 41. If that matters, keep the number on the server under Sam's name, or tell people that other devices follow within a few seconds. Usually the second is the right amount of engineering.

## When the leader fails

If the leader fails, a follower takes over. Any writes it had not received yet are lost, unless the leader waited for at least one follower before confirming them. Waiting is slower. Choose according to what a lost write would cost.

The steps are: notice the failure, usually by missed heartbeats over a period such as 10 seconds; choose the follower that has received the most; tell every client and follower about the new leader. With asynchronous copying, lag of 200 ms at 2,000 writes a second means about 400 confirmed messages vanish. For chat that might be tolerable; for payments it is not, which is why databases holding money use at least one synchronous follower.

The dangerous case is an old leader that was only paused, not dead, and comes back still believing it leads:

| Time | Old leader (term 7) | New leader (term 8) | Followers |
| --- | --- | --- | --- |
| 1 | Pauses for 15 seconds | | |
| 2 | | Promoted; sends writes as term 8 | Accept them, and now expect term 8 |
| 3 | Wakes, sends a write as term 7 | | Refuse it: term 7 is older than 8 |

Two leaders accepting writes at once is called *split brain*, and it leaves two histories that cannot both be right. The guard is a *term* number that rises at every failover and travels with every write; anything carrying an older term is refused. It is the same idea as the attempt number in Chapter 5, Work That Can Wait, which stopped a worker whose lease had expired from finishing a job.

Look closely at row 3, because the table is a little too comforting. The old leader is refused by its *followers*. If it confirms writes without waiting for them, nobody has told it anything, and it can go on saying "done" to its own clients for as long as they keep talking to it. The term protects the copies. Protecting the clients takes one of two further things: a leader that confirms nothing until a follower has accepted it, or a leader that stops by itself when it has not heard from the others for a while. The first incident later in this chapter had neither.

### A leader that stops by itself

The second remedy deserves a closer look, since it is built into many systems. The leader may lead only for a limited time, say 9 seconds, and must keep renewing this permission with the others. They promise in return to elect nobody else within 10 seconds of the last renewal. If the leader is cut off, it notices that its time has run out and falls silent before a rival can exist. This is a *lease* again, held by a machine on its own office.

Two details decide whether it works. The leader must count its 9 seconds from the moment it *sent* the request to renew and not from the moment the answer came, because the others may have started their 10 seconds as soon as the request arrived. And both sides measure time spans on their own clocks, so the spare second has to cover the difference in how fast those clocks run. Ordinary clocks differ by far less than one part in a thousand, or 10 milliseconds here, so one second is generous.

There is still a hole, and it cannot be closed with better clocks. The leader looks at the time, finds two seconds left, and is then frozen for a minute. When it wakes, it carries on with the next instruction, which is to write. The check was correct and is out of date. So a lease is good for sparing *reads* the trip to a majority, where it saves the most, and a write must still be refused by the copies on account of its term. Use the lease for speed and the fence for safety.

### How long to wait before acting

How long should the leader be silent before somebody replaces it? Act too soon, and a two-second pause causes a switch that takes thirty. Act too late, and a dead leader means minutes of failed writes. The answer can be calculated, if you keep a record of past silences.

```python
import math


def yearly_downtime(silences, patience, switch):
    """(seconds without a leader, number of switches). `silences` holds how long the leader was silent each
    time, infinity if it never came back. A silence longer than `patience` ends in a switch."""
    lost = switches = 0
    for silence in silences:
        if silence <= patience:
            lost += silence                    # it came back before anybody acted
        else:
            lost += patience + switch
            switches += 1
    return lost, switches


def invented_silences(years=10, seed=1):
    """150 silences of more than 2 seconds a year, most of them short, and 2 deaths a year."""
    rng = random.Random(seed)
    return [2 * rng.paretovariate(1.3) for _ in range(150 * years)] + [math.inf] * (2 * years)
```

The record here is invented: 150 silences of more than two seconds a year, most of them only just longer, one of nearly six minutes, and two real deaths a year. A switch takes 30 seconds, which covers choosing the new leader, making the old one harmless and moving every connection.

| Wait before switching | Seconds a year without a leader | Switches a year |
| --- | --- | --- |
| 3 s | 3,194 | 92 |
| 5 s | 2,016 | 49 |
| 10 s | 1,356 | 21 |
| 20 s | 1,153 | 10 |
| 30 s | 1,143 | 7 |
| 60 s | 1,193 | 4 |
| 120 s | 1,341 | 3 |
| 300 s | 1,731 | 2 |

![A curve of seconds without a leader against the wait before switching. It falls steeply from 3 to 10 seconds, is nearly flat between 15 and 60, and rises slowly after that; the number of switches a year falls all the way](06-patience.svg)
<p align="center">Figure 5: Lost time against patience, for this record of silences. The best wait is about as long as the switch itself</p>

The curve is flat between 15 seconds and a minute, and steep on the impatient side. The lowest point lies at about the length of the switch, and that is no accident. It is the old puzzle of whether to rent skis or buy them. If you wait exactly as long as a switch takes, then a silence that ends sooner has cost you no more than the best choice would, and one that goes on costs at most twice the best: the wait, plus the switch you should have made at once. No other fixed wait can promise you as much without knowing the future.

Three things move the answer. If every switch risks losing writes, the right-hand column counts too, and you should be more patient than the time alone suggests. If your switch takes two seconds, patience of two seconds is sensible, and it is worth more to shorten the switch than to tune the wait. And the record changes with the hosting: a virtual machine that is moved from one host to another may pause for a moment, sometimes for seconds, and a program with a large heap may stop to collect garbage. Without a record, start at 30 seconds, write every silence down, and work it out properly after three months.

## Who may lead?

A person can decide which follower to promote. If a program does it, it must not decide twice. Suppose two followers both notice that the leader is silent, and the network between them is broken. Each might promote itself. More watching programs do not help, since the watchers can be cut off from each other too.

The cure is to require a *majority*. With five copies, a candidate needs three votes, its own included, and each copy votes once per term. Two groups of three cannot be drawn from five copies without sharing a member, and that member has only one vote. So no term can have two leaders, however the network breaks. The side that holds fewer than three copies cannot elect anybody and stays without a leader, which is the price.

One leader is not enough, though. It must also be the *right* one: it must hold every write that was confirmed. Majorities solve that as well, in a way that is worth seeing slowly. If a write is confirmed only when three of the five copies have it, and a leader needs votes from three of the five, then at least one of the voters has the write. Let every voter refuse a candidate whose log is older than its own, and that voter will block any candidate that lacks the write.

```python
def newest(log):
    """How new a log is: the term of its last entry, then its length. Bigger means newer."""
    return (log[-1][0] if log else 0, len(log))


class Voter:
    """One copy: a log of (term, value) pairs, the newest term it has heard of, and its vote in that term."""

    def __init__(self, name, log=()):
        self.name, self.log = name, list(log)
        self.term, self.vote = 0, None

    def _hear(self, term):
        if term > self.term:
            self.term, self.vote = term, None  # a new term: whatever happened in the old one is over

    def ask(self, term, candidate, candidate_newest):
        """May this candidate lead in `term`? One vote a term, and never for a log older than my own."""
        self._hear(term)
        if term < self.term or self.vote not in (None, candidate) or candidate_newest < newest(self.log):
            return False
        self.vote = candidate
        return True

    def append(self, term, value):
        """A change from a leader. An older term means a leader that has been replaced: refuse."""
        self._hear(term)
        if term < self.term:
            return False
        self.log.append((term, value))
        return True


def run_for_leader(candidate, term, reachable, copies):
    """True if a majority of all `copies` (not only of those reachable) votes for this candidate."""
    votes = sum(voter.ask(term, candidate.name, newest(candidate.log)) for voter in reachable)
    return votes > copies // 2
```

A log is a list of entries, each stamped with the term in which it was written. "Newer" compares the term of the last entry first and the length second, which Python's comparison of pairs does for us. The election restriction in the Raft algorithm, published by Ongaro and Ousterhout in 2014, is this comparison, and `append` shows where the fence of the last section lives.

![Five copies with logs of 3, 3, 3, 2 and 1 entries. Entry 3 is on a majority, so it is confirmed. The first three copies can win an election; the fourth can collect only two votes and the fifth one](06-election.svg)
<p align="center">Figure 6: Entry 3 is confirmed because three copies have it. Every group of three voters contains one of them, so a candidate without it cannot win</p>

An argument like this has several conditions, and it is easy to nod at them. Better to drop them one by one and count the damage. The next listing plays every case for a leader that wrote up to three entries: how far each copy has got, who stands for election, and which other copies it can reach.

```python
from itertools import combinations, product


def lost_by_election(copies, confirm, votes, look_at_logs=True):
    """Every way a leader's last writes can have spread, every candidate, every set of copies it can reach.
    Returns (elections that lose a confirmed write, elections won). A write counts as confirmed on `confirm` copies."""
    lost = won = 0
    for lengths in product(range(4), repeat=copies):           # how much of the log each copy has received
        confirmed = sorted(lengths, reverse=True)[confirm - 1]
        for candidate in range(copies):
            others = [c for c in range(copies) if c != candidate]
            for size in range(copies):
                for reached in combinations(others, size):
                    agree = [c for c in reached if not look_at_logs or lengths[c] <= lengths[candidate]]
                    if len(agree) + 1 >= votes:
                        won += 1
                        lost += lengths[candidate] < confirmed
    return lost, won
```

| Copies | Confirmed when on | Votes needed | Logs compared? | Elections won | Of these, a confirmed write is lost in |
| --- | --- | --- | --- | --- | --- |
| 5 | 3 | 3 | yes | 30,910 | 0 |
| 5 | 3 | 3 | no | 56,320 | 15,510 |
| 5 | 2 | 3 | yes | 30,910 | 4,080 |
| 5 | 3 | 2 | yes | 59,030 | 7,360 |
| 5 | 2 | 4 | yes | 10,690 | 0 |
| 3 | 2 | 2 | yes | 390 | 0 |
| 3 | 1 | 2 | yes | 390 | 120 |

Each condition carries weight. Without the comparison, more than a quarter of the elections throw away a confirmed write. The fifth row is the surprise: writes confirmed by only two copies are safe if a leader needs four votes. So "majority" is not the real requirement. The two groups, those who hold a write and those who elect a leader, must overlap: confirmations plus votes must exceed the number of copies. Two and four gives faster writes and a cluster that cannot replace its leader once two copies are gone. Three and three is the balance most systems choose.

The last row is the ordinary leader-with-two-followers that confirms at once. Its elections are orderly, each has one winner, and nearly a third of the possible endings still lose something. A proper election does not make up for a leader that promised too early.

Two footnotes that matter if you ever build this instead of using it. The listing counts entries written in one term. When a new leader finds an older entry of a previous term on a majority of copies, that entry is *not* yet safe, because a rival with a later term can still replace it. A Raft leader therefore confirms something of its own term first, and everything before it becomes safe along with it. And votes must survive a restart: a copy that votes, crashes, forgets and votes again has broken the rule of one vote a term. Both have caught out experienced people, which is the best reason to use an established implementation. Yours, most likely, is a small group of three or five machines running etcd, ZooKeeper or Consul, which holds the answer to one question, "who leads?", for all the databases you have.

Why three or five, and never four? Three copies need two votes and survive one loss. Four need three votes and also survive one loss, so the fourth machine buys nothing except another thing that can break. Five survive two, which lets you take one down for maintenance and still have a spare failure in hand.

## Other ways to copy

Not every system has one leader. With *several leaders*, typically one per region, users write to the nearest copy and regions exchange changes. Writes are fast everywhere, but two people can change the same item in two regions at once, and the conflict must be merged; Chapter 11, A Shared Shopping List, is about exactly that.

*Leaderless* systems send each write to all $n$ copies and count it done when $w$ have confirmed; a read asks $r$ copies and keeps the newest version it finds. If $w + r > n$, every read set overlaps every write set, so at least one copy asked has the latest value.

```python
from math import comb


def fresh_read_chance(n, w, r):
    """Chance that a read asking r of n copies reaches one of the w copies a write has reached."""
    return 1 - comb(n - w, r) / comb(n, r)
```

`comb(n - w, r) / comb(n, r)` is the chance that all $r$ copies asked come from the $n - w$ that missed the write. With three copies, $w = 2$ and $r = 2$ always overlap. With $w = 1$ and $r = 1$ a read straight after a write finds it only one time in three. With five copies, $w = 2$ and $r = 2$ gives 70%. The missing copies catch up within moments, so these chances describe a read immediately after a write, which is when it matters.

| | One leader | Several leaders | Leaderless |
| --- | --- | --- | --- |
| Writes go to | The leader | The nearest leader | Any $w$ of $n$ copies |
| Conflicting writes | Cannot happen | Must be merged | Must be merged, by version |
| Distant writers wait for | A trip to the leader | Nothing extra | The $w$-th reply |
| Survives losing | The leader, after a failover | A whole region | $n - w$ copies for writes |
| Choose it for | Most systems | Users across continents; offline editing | Very high availability of simple keys |

### What the overlap does not promise

It is tempting to read $w + r > n$ as "reads are always current". It says less. The overlap covers writes that have *finished*. A write that is still on its way can be seen by one reader and then missed by the next.

![Three copies; a write has reached only the first. Reader one asks copies 1 and 2 and sees the new value. Reader two, a moment later, asks copies 2 and 3 and sees the old one](06-backwards.svg)
<p align="center">Figure 7: Two of three for writes, two of three for reads, and time still runs backwards</p>

```python
def steps_backwards(n, w, r, write_back=False):
    """A write has reached fewer than w of n copies when two people read, one after the other, r copies each.
    Returns (cases in which the second sees an older value than the first, all cases)."""
    backwards = cases = 0
    for reached in range(w):
        for first in combinations(range(n), r):
            for second in combinations(range(n), r):
                has_new = set(range(reached))
                first_saw_new = bool(has_new & set(first))
                if first_saw_new and write_back:
                    has_new |= set(first)      # the first reader repairs the copies it asked, then answers
                backwards += first_saw_new and not has_new & set(second)
                cases += 1
    return backwards, cases
```

`steps_backwards(3, 2, 2)` finds 2 bad cases in 18, and `steps_backwards(5, 3, 3)` finds 33 in 300. A write that *fails* is worse. It reached one copy, the second timed out, and the writer was told "failed". The value is still on that one copy, and will surface in some reads and not in others until something overwrites it. In a leaderless store, "failed" means "unknown".

The cure is odd at first sight: a reader has to write. Having found the newest value, it stores it on the copies it asked and answers only then. Now any later reader must meet it, and with `write_back=True` both counts are zero. The idea is from a paper by Attiya, Bar-Noy and Dolev of 1995. Many stores do a weaker version called *read repair*, which fixes the outdated copies in the background after answering, so it heals the data but leaves the gap in Figure 7 open. Check which one you have before you promise anybody that time does not run backwards.

There is one more hole, and it is opened on purpose. When one of a key's three copies is unreachable, some stores let another machine take the write and hold it until the proper owner is back. Dynamo, the store that Amazon described in 2007, called this *hinted handoff* and the relaxed counting a *sloppy quorum*. It keeps writes possible during failures. It also means that the two copies which said "yes" may include one that no reader will ask, so $w + r > n$ no longer implies any overlap.

### Two leaders, one row

With several leaders, a copy that receives two versions of a row has to know whether one is simply newer or whether both were changed independently. Clocks cannot tell it: the later stamp may come from somebody who never saw the other change. Counting can. Let every version carry, for each place, how many changes from there it includes.

```python
def which_is_newer(a, b):
    """Compare two version vectors, such as {"lyon": 3, "porto": 1}: how many changes from each place a copy has seen."""
    places = a.keys() | b.keys()
    a_ahead = any(a.get(place, 0) > b.get(place, 0) for place in places)
    b_ahead = any(b.get(place, 0) > a.get(place, 0) for place in places)
    if a_ahead and b_ahead:
        return "conflict"
    return "a" if a_ahead else "b" if b_ahead else "same"
```

A guest record edited three times in Lyon and once in Porto carries `{"lyon": 3, "porto": 1}`. A version with `{"lyon": 2, "porto": 1}` is an ancestor, and can be dropped without a thought. A version with `{"lyon": 2, "porto": 2}` has something the first one lacks, and lacks something the first one has. That is a conflict, and `which_is_newer` says so instead of guessing. These counters are called *version vectors*. They detect conflicts and do not settle them. What to keep is a question about guests and not about databases: take the union of two lists of allergies, add up two payments, and show a person the two spellings of a name.

## What "up to date" can mean

"Is it consistent?" gets a yes or a no in meetings, and means at least four different things. The strongest is easy to say: the system behaves as if there were one copy, doing one thing at a time, and each request took effect at some moment between being sent and being answered. The name for this is *linearizable*. Everything weaker is a list of the ways in which you may notice that there are several copies.

You can test it. Write down who asked what and when, and see whether one copy could have given those answers. The check below tries every order that respects the clock: if one request had finished before another began, it must come first.

```python
def one_copy_could_say(history):
    """Could a single copy, doing one thing at a time, have given these answers? `history` lists
    (start, end, "read" or "write", value) for one key, which holds None at the beginning."""
    def possible(left, value):
        if not left:
            return True
        first_end = min(history[i][1] for i in left)
        for i in left:                         # what may have come first among those that are left?
            start, _, kind, seen = history[i]
            if start <= first_end and (kind == "write" or seen == value) and possible(left - {i}, seen):
                return True
        return False

    return possible(frozenset(range(len(history))), None)
```

Take Figure 7 as a history. "Old" is written. Then a write of "new" begins at 2 and is slow, ending at 9. One reader sees "new" between 3 and 4, and another sees "old" between 5 and 6. The function returns `False`: once somebody has seen the new value, a single copy could not have gone back. Stretch the first read so that it lasts from 3 to 6, and let the second run from 4 to 5. Now it returns `True`. The reads overlap, so the one that saw "old" may have come first. Whether an answer is wrong can depend on when the *other* requests ran, which is why such faults are so hard to describe in a bug report and why this kind of recording is how databases are tested in earnest.

| A reader is promised | How one leader with followers provides it | What it costs |
| --- | --- | --- |
| As if there were one copy | All reads at the leader, which first makes sure that it still leads | The followers serve no reads; the leader asks a majority, or relies on a time limit during which nobody else may be elected |
| One consistent picture, perhaps of a moment ago | A read at one follower, at one log position | Nothing extra within one part; across parts, an agreed moment |
| Own writes, and never backwards | Sessions that carry a position | A number per person and part |
| Eventually the last write | Any copy at all | Nothing, and nothing can be said about today |

The first row has a condition that is often forgotten. A leader that was replaced a second ago, and does not know it, answers from its memory with confidence. To be sure, it has to hear from a majority that it is still the leader, for each read or for a whole batch of them.

What happens when the network breaks between two halves of the copies? The half without the majority has a choice. It can go on answering, and then some of its answers will be old, or it can refuse. No design avoids choosing, and this is what the *CAP theorem* says, once the slogans are removed: during a break, a request that arrives on the wrong side is either not answered or perhaps not up to date. The rest of the year there is no break, and the real everyday choice is between waiting for other copies and answering now.

Choose per question, not per system. The clubs app needs "as if one copy" for almost nothing: for claiming a user name, and for removing a member who must not read on. It needs "own writes, never backwards" for reading a chat. For the number of people who are online, anything will do.

## Choose what to split by

Splitting is also called *partitioning* or *sharding*, and each part a *partition* or *shard*. A good key for splitting has two qualities. It spreads the load evenly, and the things you read together end up in the same place.

| Key for a messaging app | Even load? | Read together? |
| --- | --- | --- |
| Date | No, today's part takes every write | Yes |
| Message number | Yes | No, one chat is scattered everywhere |
| Chat | Mostly, apart from giant chats | Yes |

Splitting by chat is the best of the three, with a plan for the giant ones.

There are two ways to turn a key into a partition. *Range* partitioning sorts keys and gives each partition a contiguous range, like volumes of an encyclopaedia. *Hash* partitioning hashes the key and places it by the hash, which scatters neighbouring keys.

| | Range | Hash |
| --- | --- | --- |
| Range queries | One or a few partitions | Every partition |
| Spread | Uneven if keys arrive in order: new times all land in the last range | Even, given many keys |
| A partition grows too big | Split its range in two | Move whole slots or points |

The chat app uses both, much as the wide-column stores in Chapter 3, Choosing Where Data Lives, use a partition key and a clustering key: the hash of the chat id chooses the partition, and within it, messages are sorted by chat and time. "The last 50 messages in this chat" then reads one partition, in one short sorted run.

### Let a day of traffic decide

A table with "yes" and "mostly" in it invites argument. A log does not. Take a day of real requests, write down which rows each one touched, and replay it against every candidate key. Two numbers come out: how many parts an average request has to visit, and how much hotter the busiest part is than the average one.

```python
import hashlib
import itertools


def part_number(key, parts):
    return int(hashlib.sha256(str(key).encode()).hexdigest()[:12], 16) % parts


def judge_key(requests, key, parts=64):
    """Each request is the list of rows it reads or writes. Returns (parts touched by an average request,
    load on the busiest part as a multiple of the average part's)."""
    load, touched = [0] * parts, 0
    for rows in requests:
        hit = {part_number(key(row), parts) for row in rows}
        touched += len(hit)
        for part in hit:
            load[part] += 1
    return touched / len(requests), max(load) * parts / touched


def club_day(requests=6000, chats=3000, seed=1):
    """One day of invented traffic: 15 openings of a chat (its last 50 messages) for every message posted."""
    rng = random.Random(seed)
    popularity = list(itertools.accumulate(1 / (k + 10) for k in range(chats)))
    members = [rng.randint(8, 60) for _ in range(chats)]
    number, day = itertools.count(1), 400

    def message(chat, age):
        return {"number": next(number), "chat": chat, "sender": (chat, rng.randrange(members[chat])), "day": day - age}

    made = []
    for _ in range(requests):
        chat = rng.choices(range(chats), cum_weights=popularity)[0]
        if rng.random() < 1 / 16:
            made.append([message(chat, 0)])                    # one new message
        else:
            days = 1 + rng.randrange(6)                        # the last 50 messages go back a few days
            made.append([message(chat, i * days // 50) for i in range(50)])
    return made
```

`club_day` invents a small day so that the listing runs on its own: 3,000 chats of very unequal popularity, and 15 openings for every message posted. Yours should come from the log.

| Key | Parts an average request visits, of 64 | Busiest part, compared with the average |
| --- | --- | --- |
| Day | 3.3 | 19 times |
| Message number | 32.7 | 1.0 times |
| Sender | 19.2 | 1.2 times |
| Chat | 1.0 | 2.4 times |
| Chat and month together | 1.0 | 2.9 times |

Read the two columns against each other. Splitting by sender looked reasonable in the meeting: members are many and similar, and it is perfectly even. But the last 50 messages of a chat come from two dozen people, and one tap on the screen becomes 19 requests. Message number is the extreme case, with a beautiful balance and half the cluster disturbed by every tap. Day fails in the other direction. Chat wins on the first column and is only fair on the second, and that is the usual shape of a good answer: accept some unevenness, which can be treated, and refuse scattering, which cannot.

The replay also finds the requests you forgot. In this story it was the night job that exports one member's messages on request, which under "chat" must ask every part. At four requests a day nobody minds. At four a second it would have needed a second arrangement of the data.

### The chat that never ends

A key can be right today and wrong in five years. A chat is never finished, so its partition only grows. The supporters' chat, with 400,000 members, collects perhaps 60 GB a year. A part of the data that cannot be divided further must still be copied, moved and repaired in one piece, and pieces of hundreds of gigabytes make all three slow.

The remedy is to put a second, coarser thing in the key: chat *and month*. A chat's newest messages are still in one place, and an old month never changes again, so it can be compressed or moved to cheap storage. The cost shows on the first days of a month, when "the last 50 messages" may need two parts, and for a quiet chat, whose last 50 messages may lie five months apart. Keep the months a chat has used in its own small record, and read the newest ones first. If most chats are small, do it only for those above a threshold, and record in the chat which rule applies.

### Ranges that cut themselves

With ranges, nobody decides in advance where the borders are. A range that has grown too big is cut at its middle key, and one half may then move to another machine.

```python
from bisect import bisect, bisect_left, insort


class RangeMap:
    """Sorted keys in ranges, like the volumes of an encyclopaedia. A range that grows past `limit` is cut in two."""

    def __init__(self, limit):
        self.limit = limit
        self.starts, self.keys = [""], [[]]    # each range holds the keys from its start up to the next start

    def part_of(self, key):
        return bisect(self.starts, key) - 1

    def add(self, key):
        """Store a key and return the number of the range that took the write."""
        part = self.part_of(key)
        held = self.keys[part]
        insort(held, key)
        if len(held) > self.limit:
            cut = bisect_left(held, held[len(held) // 2])      # never between two equal keys
            if cut:                            # a range full of one single key cannot be cut
                self.starts.insert(part + 1, held[cut])
                self.keys[part:part + 1] = [held[:cut], held[cut:]]
        return part

    def parts_between(self, low, high):
        """The ranges that a question about all keys from low to high must ask."""
        return range(self.part_of(low), self.part_of(high) + 1)
```

Two experiments with 20,000 keys and a limit of 500 show the character of ranges. Keys arriving in random order produce 64 ranges, 62% full on average, and the writes spread over all of them. The same number of keys arriving in *ascending* order produce 79 ranges, about half full. Every single write went to the last one.

![Two rows of ranges. With random arrival all are partly full and new writes fall everywhere; with ascending arrival each range was cut when it was last and stays half full, and every new write falls into the final range](06-ranges.svg)
<p align="center">Figure 8: Ranges under random and under ascending keys. The second kind of traffic has one hot range, however many machines there are</p>

The cut comes too late to help, in the second case. The range is divided because it is busy, its lower half never receives another write, and the upper half is as busy as before. This happens with timestamps, with counters, and with identifiers that begin with the time, which includes some of the ones recommended for databases on one machine. If you want ranges *and* have ascending keys, put something else in front: the chat, the sensor, or a small number from 0 to 15 worked out from the row, at the price of sixteen reads for each range question.

Notice also the comment about a range full of one single key. `add` leaves it uncut, because there is nowhere to cut. A key more popular than a machine can bear is beyond the reach of any scheme on this page, and gets its own section below.

## Who keeps which key?

The simplest rule is `hash(key) % machines`. Its weakness shows when the number of machines changes, because nearly every key gets a new home.

A better rule is to let every machine bid for every key. Hash the key together with each machine's name, and the highest score wins. When a machine leaves, only its own keys move, since the winners of all the other contests are still there. This is called rendezvous hashing, and was described by Thaler and Ravishankar in the 1990s.

### Python
```python
import hashlib

def score(machine, key):
    digest = hashlib.sha256(f"{machine}|{key}".encode()).hexdigest()
    return int(digest[:12], 16)

def owners(machines, key, copies=1):
    ranked = sorted(machines, key=lambda machine: score(machine, key), reverse=True)
    return ranked[:copies]
```

### TypeScript
```typescript
import { createHash } from "node:crypto";

function score(machine: string, key: string): number {
  const digest = createHash("sha256").update(`${machine}|${key}`).digest("hex");
  return parseInt(digest.slice(0, 12), 16);
}

function owners(machines: string[], key: string, copies = 1): string[] {
  return [...machines].sort((a, b) => score(b, key) - score(a, key)).slice(0, copies);
}
```

Asking for two or three owners also tells you where the copies should live.

`score` hashes the machine's name and the key together and reads the first 12 hex digits as a number, a pseudo-random score that is fixed for each pair. `owners` ranks all machines by their score for this key and takes the top few. Adding a machine adds one new contestant to each key's contest: it wins about $1/(n+1)$ of them and takes only those keys. Removing a machine hands each of its keys to that key's runner-up, which is exactly the machine `owners(..., copies=2)` already named as the second copy. The cost is one hash per machine for every lookup, fine for tens or hundreds of machines.

To see the difference, measure how many keys change owner:

```python
def modulo_owner(machines, key):
    """The simple rule: hash the key and take the remainder by the number of machines."""
    digest = hashlib.sha256(key.encode()).hexdigest()
    return machines[int(digest[:12], 16) % len(machines)]


def share_moved(keys, before, after):
    """Share of keys whose owner differs between two ways of placing them."""
    return sum(before(key) != after(key) for key in keys) / len(keys)
```

For 50,000 chat ids going from 10 machines to 11, the remainder rule moves 91% of them; rendezvous hashing moves 9%, all onto the new machine. With the remainder rule, a key stays put only if its hash leaves the same remainder by 10 and by 11, which happens for about one key in 11. Moving 91% of 15 TB to add one machine is not a plan. Figure 9 shows 20 keys going from four machines to five.

![Twenty keys placed on four machines and then five. With the remainder rule most keys change machine; with rendezvous hashing only the few that the new machine wins move](06-moved-keys.svg)
<p align="center">Figure 9: Adding a fifth machine. Shaded keys change owner</p>

### A ring of points

The other well-known method, *consistent hashing*, places machines on a ring. Hash each machine's name to a point on a circle of numbers; hash each key to a point too; the key belongs to the first machine point clockwise from it. Adding a machine claims only the arc just before its point. With one point per machine, the arcs are very uneven, so each machine takes many points, called *virtual nodes*, scattered round the ring.

### Python
```python
from bisect import bisect, insort


class HashRing:
    """Consistent hashing: each machine takes many points on a ring; a key belongs to the next point."""

    def __init__(self, machines=(), points=100):
        self.points = points
        self.positions = []                    # sorted points on the ring
        self.machine_at = {}                   # point -> machine
        for machine in machines:
            self.add(machine)

    @staticmethod
    def position(text):
        return int(hashlib.sha256(text.encode()).hexdigest()[:12], 16)

    def add(self, machine):
        for i in range(self.points):
            point = self.position(f"{machine}#{i}")
            self.machine_at[point] = machine
            insort(self.positions, point)

    def remove(self, machine):
        self.positions = [p for p in self.positions if self.machine_at[p] != machine]
        self.machine_at = {p: m for p, m in self.machine_at.items() if m != machine}

    def owner(self, key):
        i = bisect(self.positions, self.position(key)) % len(self.positions)
        return self.machine_at[self.positions[i]]
```

### TypeScript
```typescript
/** Consistent hashing: each machine takes many points on a ring; a key belongs to the next point. */
class HashRing {
  private positions: number[] = []; // sorted points on the ring
  private machineAt = new Map<number, string>(); // point -> machine
  private points: number;

  constructor(machines: string[] = [], points = 100) {
    this.points = points;
    for (const machine of machines) this.add(machine);
  }

  static position(text: string): number {
    return parseInt(createHash("sha256").update(text).digest("hex").slice(0, 12), 16);
  }

  /** Index of the first point strictly after `p`, by binary search. */
  private after(p: number): number {
    let lo = 0;
    let hi = this.positions.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.positions[mid] <= p) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  add(machine: string): void {
    for (let i = 0; i < this.points; i++) {
      const point = HashRing.position(`${machine}#${i}`);
      this.machineAt.set(point, machine);
      this.positions.splice(this.after(point), 0, point);
    }
  }

  remove(machine: string): void {
    this.positions = this.positions.filter((p) => this.machineAt.get(p) !== machine);
    for (const [p, m] of this.machineAt) if (m === machine) this.machineAt.delete(p);
  }

  owner(key: string): string {
    const i = this.after(HashRing.position(key)) % this.positions.length;
    return this.machineAt.get(this.positions[i])!;
  }
}
```

A machine's points come from hashing `db3#0`, `db3#1` and so on. `positions` is kept sorted, so finding a key's owner is a binary search for the first point after the key's position; the `%` wraps past the last point back to the first, which closes the ring. The TypeScript version reuses `createHash` from the listing above, writes the binary search out by hand, and gives the same owners as the Python version. An empty ring has no owner to offer, and asking it for one is an error in both. Figure 10 shows a small ring.

![A circle with points for machines A, B and C scattered round it; key k1 belongs to the next point clockwise, a B point; adding machine D's points takes over only the arcs just before them](06-ring.svg)
<p align="center">Figure 10: Each key belongs to the next machine point clockwise</p>

With ten machines and 50,000 keys, one point each leaves the busiest machine with 2.4 times its fair share and the quietest with almost none. Ten points each gives 1.37 and 0.61; a hundred gives 1.08 and 0.90. Adding an eleventh machine with 100 points moved 11% of the keys, close to the ideal of one in eleven. More points are not free: each one is a border between two machines, and every border is a separate stretch of data to copy and repair. Cassandra gives each machine 16 by default, and chooses them with some care instead of at random.

### Slots, and what they are really for

Many databases use a third method: a fixed number of *slots*, say 1,024, with `hash(key) % 1024` choosing the slot and a small table saying which machine holds each slot. The slot count never changes, so keys never change slot; adding a machine means moving some whole slots to it and updating the table. Redis Cluster works this way, with 16,384 slots.

| Method | Finding the owner | Moved when going from 10 to 11 | Notes |
| --- | --- | --- | --- |
| Remainder, `hash % n` | One hash | About 91% | Only if the count never changes |
| Rendezvous | One hash per machine | About 9% | Simple; also names the copies |
| Ring with virtual nodes | One hash and a binary search | About 9% | Needs many points per machine |
| Fixed slots and a table | One hash and a lookup | The slots you choose to move | The table must be shared and versioned |
| Ranges and a directory | A binary search over ranges | Only split or moved ranges | Keeps range queries |

People often expect many slots to make the load even by themselves. They do not. Hashing spreads *keys* evenly, and a few of the keys are giants. What the table offers is the freedom to put a slot where you want it.

```python
import heapq
import zlib


def place_by_load(load, machines):
    """Heaviest first, each item goes to the machine with the least on it so far. Returns {item: machine}."""
    on, home = [(0, i) for i in range(len(machines))], {}
    for item in sorted(load, key=lambda name: (-load[name], name)):
        total, i = heapq.heappop(on)
        home[item] = machines[i]
        heapq.heappush(on, (total + load[item], i))
    return home


def fullest(load, home, machines):
    """Load on the busiest machine, as a multiple of the average."""
    on = dict.fromkeys(machines, 0)
    for item, machine in home.items():
        on[machine] += load[item]
    return max(on.values()) * len(on) / sum(on.values())


def slot_loads(slots, chats=300_000):
    """Load on each slot when chats are hashed to slots and a few chats are far busier than the rest."""
    load = dict.fromkeys(range(slots), 0.0)
    for chat in range(chats):
        load[zlib.crc32(b"chat:%d" % chat) % slots] += 1 / (chat + 4)
    return load
```

`slot_loads` spreads 300,000 chats, of which the busiest gets 2% of all traffic, over the slots. Then 32 machines share the slots in two ways: dealt out in turn, so each has the same number, and placed heaviest first, each on the machine with the least load so far.

| Slots | Busiest machine, same number of slots each | Busiest machine, placed by load |
| --- | --- | --- |
| 32 | 1.51 times the average | 1.51 |
| 64 | 1.51 | 1.31 |
| 256 | 1.51 | 1.03 |
| 1,024 | 1.51 | 1.00 |

![Load on 32 machines with 1,024 slots. Dealt out in turn the bars are uneven and one reaches one and a half times the average; placed by load they are level](06-placed-by-load.svg)
<p align="center">Figure 11: The same 1,024 slots, dealt out and then arranged. The slots do not balance anything; they can be balanced</p>

The first column of results does not improve at all. The second does, because small slots are like small coins: with enough of them you can make up any amount. One slot per machine gives nothing to arrange. About thirty per machine is plenty here. Far more has its own cost, since every slot has a log to follow, files to keep open and a line in the table, and a machine that looks after 5,000 slots spends its time on housekeeping.

Choose the number once, for the largest cluster you can imagine and not for today's: with 1,024 slots you can never use more than 1,024 machines, and at 300 machines some would hold four slots and some three, which is uneven again. Changing the number later moves nearly everything.

## Copies that must not die together

How much do copies buy? Say each machine is out of action half a percent of the time, for repairs, updates and faults, and independently of the others. Then the chance that too few are left can be added up.

```python
def chance_down(copies, needed, out=0.005):
    """Share of the time in which fewer than `needed` of the copies work, if each is out independently."""
    return sum(comb(copies, up) * (1 - out) ** up * out ** (copies - up) for up in range(needed))
```

| Copies, and how many must work | One part is down, per year | At least one of 32 parts is down, per year |
| --- | --- | --- |
| 1, needing 1 | 44 hours | 54 days |
| 2, needing both | 87 hours | 100 days |
| 3, needing 2 | 39 minutes | 21 hours |
| 4, needing 3 | 78 minutes | 42 hours |
| 5, needing 3 | 39 seconds | 21 minutes |

The second column belongs to a member with one chat, the third to the team that runs the cluster. For the member, splitting changes nothing: his chat is on one part. For the team, on most days nothing is wrong with one copy, and yet for 54 days a year something is. This is why nobody splits without copying. The fourth row is the fourth voter again, who costs money and doubles the outage. And the second is a warning about pairs in which *both* must confirm: that is worse than no copy at all, as far as staying up is concerned. Changes of leader come on top: seven a year at 30 seconds each add three and a half minutes, more than the whole of the last row.

All of this rests on the word "independently", and there lies the real work. Three copies protect against the loss of two machines only if the three do not share a fate. Machines in one rack share a switch and a power feed. Machines in one building share a fire. So the first rule of placement is to put the copies of each part in different racks or, better, in different buildings a few kilometres apart, close enough for the half-millisecond kind of confirmation.

The second rule is less well known. It concerns *which* machines are partners. The international version of the app, worked out below, has 96 machines: 1,024 slots with three copies each. How should the copies be arranged?

*In fixed threes.* Machines 1, 2 and 3 hold the same slots; so do 4, 5 and 6. There are 32 groups.

*Scattered.* Each slot gets three machines of its own choosing. Machine 1 then shares slots with about 47 others.

Scattering has a splendid property. When a machine dies at the end of the first year, its 5 TB must be copied from the survivors. In fixed threes, one new machine receives it all, and at a throttled 200 MB/s that takes about seven hours. Scattered, 47 partners each send a small piece to a different place, and at the same modest rate for each it is done in nine minutes. During those seven hours, the group of three has been one failure away from having a single copy left.

So scatter? Consider the other kind of failure: not one machine, but several at the same moment. After a power cut, some machines simply do not come back. A study of storage clusters by Cidon and others in 2013 quotes half a percent to one percent of them as typical.

```python
def chance_of_loss(groups, machines, dead, trials=20_000, seed=1):
    """Chance that `dead` machines failing at the same moment take every copy of at least one slot with them.
    `groups` lists, for each slot, the machines that hold its copies."""
    rng, groups = random.Random(seed), {frozenset(group) for group in groups}
    copies = len(next(iter(groups)))
    lost = 0
    for _ in range(trials):
        failed = rng.sample(machines, dead)
        lost += any(frozenset(some) in groups for some in combinations(failed, copies))
    return lost / trials
```

| Machines that die at once, of 96 | Scattered: some slot loses all copies | Four sets of threes | Fixed threes |
| --- | --- | --- | --- |
| 3 | 0.8% | 0.07% | 0.03% |
| 4 | 2.9% | 0.3% | 0.1% |
| 6 | 13% | 1.7% | 0.5% |
| 10 | 58% | 10% | 2.6% |

![Chance of losing every copy of some slot against the number of machines that die at once, for scattered copies, four sets of threes and fixed threes. The scattered curve rises fastest](06-copysets.svg)
<p align="center">Figure 12: Scattering repairs faster and loses more often. Four sets of threes give up little of either</p>

With 1,021 different trios in use, a handful of dead machines easily contains one of them. With 32 trios it seldom does. The same paper names the trios *copysets*, and its advice is the third column: use a few arrangements of threes instead of one or a thousand. Here, shuffle the 96 machines four times and cut each shuffle into threes. Each machine then has about 8 partners, so a rebuild takes under an hour, and the chance of a loss when six die is an eighth of the scattered figure.

The expected *amount* lost is the same in all three designs. Scattered copies lose a little, often. Fixed threes lose a great deal, very rarely. Which is better depends on what a loss costs you. If each event means a public apology, a night of restoring from backup and a week of questions, whatever its size, then rare is worth a lot.

## Moving data without stopping

Whatever the method, the map from slots or points to machines must be shared. It usually lives in a small, strongly consistent configuration service, with a version number.

First decide what to move. For 1,024 slots on 32 machines, a 33rd machine should end up with 31 or 32 slots, taken one here and one there, and no slot should travel between two old machines.

```python
def rebalance(table, machines):
    """The fewest moves after which every machine has its fair number of slots. `table` maps slot -> machine;
    returns (slot, from, to) triples. Slots of machines that are no longer listed are given new homes."""
    if not machines:
        raise ValueError("no machines to hold the slots")
    held, spare = {machine: [] for machine in machines}, []
    for slot, machine in sorted(table.items()):
        if machine in held:
            held[machine].append(slot)
        else:
            spare.append((slot, machine))
    fair, extra = divmod(len(table), len(machines))
    fullest_first = sorted(machines, key=lambda machine: -len(held[machine]))
    quota = {machine: fair + (i < extra) for i, machine in enumerate(fullest_first)}
    for machine in machines:
        while len(held[machine]) > quota[machine]:
            spare.append((held[machine].pop(), machine))
    moves = []
    for machine in machines:
        for _ in range(quota[machine] - len(held[machine])):
            slot, old = spare.pop()
            moves.append((slot, old, machine))
    return moves
```

`rebalance` makes 31 moves for the 33rd machine and 32 when one of the 32 is retired. It counts slots; a version for uneven slots would weigh them, as in the section on slots, and stop as soon as the busiest machine is within a few percent of the average, because each further move costs hundreds of gigabytes of traffic for less and less.

Moving a slot while it is in use follows a pattern. Copy a snapshot of the slot to the new machine. Then stream the changes made since the snapshot, using the same log position idea as followers. When the new machine is only moments behind, pause writes to that slot for a second, apply the last changes, switch the map, and resume. Delete the old copy later. A 200 GB slot copied at a throttled 200 MB/s, leaving room for live traffic, takes about 17 minutes plus catch-up. Move one slot at a time, and never while a machine has just failed, when the cluster is already short of capacity.

### Where the replay must begin

The word "snapshot" suggests a photograph, taken in an instant. A copy that takes 17 minutes is no photograph. Rows near the beginning are copied as they were at 10:00 and rows near the end as they were at 10:17, and people went on writing all the time. That sounds hopeless, and it is fine, on one condition.

```python
class SlotMove:
    """Copies a slot to a new machine while it is in use: first the rows, then every change since the start."""

    def __init__(self, source):
        self.source = source                                   # the slot's present Leader
        self.target = Follower(source)
        self.target.applied = len(source.log)                  # replay from *this* moment, the start
        self.to_copy = sorted(source.data)

    def copy_some(self, rows):
        """Copy the next few rows, as they are now. False when there are none left."""
        batch, self.to_copy = self.to_copy[:rows], self.to_copy[rows:]
        for key in batch:
            self.target.data[key] = self.source.data[key]
        return bool(self.to_copy)

    def behind(self):
        return len(self.source.log) - self.target.applied

    def finish(self):
        """Call with writes to the slot paused. Returns the new machine's data, now the same as the old one's."""
        if self.to_copy:
            raise RuntimeError("rows are still missing")
        self.target.catch_up()
        return self.target.data
```

The new machine is simply a follower for this one slot. The condition is in the constructor: the position from which changes are replayed is noted *before the first row is copied*.

![Timeline of a slot move. Rows are copied from 10:00 to 10:17 while three writes change rows already copied, and the replay that starts at the position noted at 10:00 brings all three to the new machine; a replay that starts at 10:17 would miss them](06-slot-move.svg)
<p align="center">Figure 13: Rows are copied at different moments. The replay repairs this if it starts from the first moment, and not from the last</p>

Why does it work? Take any row, and look at the last change made to it before the switch. If the change came after the start, it is in the replayed part of the log, and the replay applies it. If it came before the start, the row was already in its final state when it was copied. Either way the new machine ends with the right value. Along the way it may hold a mixture that never existed: a row copied at 10:12 already contains the change of 10:05, and the replay then briefly sets it back to what it was at 10:03 before setting it forward again. Nobody reads the slot there yet, so nobody sees it. It also requires that the log holds complete new values and not instructions such as "add one", which would be applied twice.

The tempting mistake is to note the position when copying *ends*, because that is when the replay starts. Every change made during the copy to a row that had already been copied is then lost. In a test with 200 rows and about 25 writes during the copy, the correct version agreed with the source in 1,000 runs of 1,000. The version with the late position left about 12 rows wrong per run and never once came out right. On a quiet test system, where nobody writes during a move that takes a second, both would pass.

### Telling everybody

The data has moved. Now thousands of clients must learn about it, and they will not all learn at the same moment. The rule that makes this safe is that a machine answers only for the slots it holds *now*, and refuses the rest.

```python
class Moved(Exception):
    """This machine does not hold that slot."""


class SlotMap:
    """The shared truth about who holds what. Every change raises the version."""

    def __init__(self, holder):
        self.holder, self.version = dict(holder), 1

    def move(self, slot, machine):
        self.holder[slot] = machine
        self.version += 1

    def fetch(self):
        return dict(self.holder), self.version


class Holder:
    """A machine that answers only for the slots it holds."""

    def __init__(self, slots=()):
        self.slots = {slot: {} for slot in slots}

    def write(self, slot, key, value):
        if slot not in self.slots:
            raise Moved(slot)
        self.slots[slot][key] = value


class Router:
    """A client: remembers the map, and fetches it again only when a machine says that a slot has moved."""

    def __init__(self, slot_map, machines):
        self.slot_map, self.machines = slot_map, machines
        self.holder, self.version = slot_map.fetch()
        self.refreshed = 0

    def write(self, slot, key, value, attempts=3):
        for _ in range(attempts):
            try:
                return self.machines[self.holder[slot]].write(slot, key, value)
            except Moved:
                self.holder, self.version = self.slot_map.fetch()
                self.refreshed += 1
        raise Moved(slot)                      # the slot is between two homes: try again shortly
```

The client keeps a map and does not ask whether it is current. If a machine says "moved", it fetches the new map and tries again. After 12 slots have moved to a fifth machine, a client with the old map makes one wrong call, refreshes once and is up to date for all twelve. In quiet times the configuration service receives no traffic at all, and if it is down, everything goes on as long as nothing moves.

Without the refusal, a client with an old map would write into a copy that nobody reads any more, and be told "done". So the order at the switch matters: the old machine stops accepting the slot first, then the map changes, then the new machine starts. For a moment nobody accepts it, which costs a retry. The other way round there would be a moment with two owners. Redis Cluster has the same reply, which it also calls `MOVED`, and a second one, `ASK`, for a slot in the middle of being moved: "this one key is over there already, but keep asking me for the others".

## One very popular key

Splitting does not help when a single key gets most of the traffic. For reads, add a cache or more copies. For writes, such as a counter on a viral post, split the counter into several smaller ones and add them up when reading.

On cup final day, the national supporters' club chat has 400,000 members, and when a goal goes in, 3,000 people a second react to the same message. The reactions counter is one key on one machine.

```python
class SplitCounter:
    """One busy counter kept as several smaller ones, whose keys land on different machines."""

    def __init__(self, name, parts, store, pick=random.randrange):
        self.name, self.parts, self.store, self.pick = name, parts, store, pick

    def keys(self):
        return [f"{self.name}#{i}" for i in range(self.parts)]

    def add(self, amount=1):
        key = f"{self.name}#{self.pick(self.parts)}"
        self.store[key] = self.store.get(key, 0) + amount   # a real store adds in one atomic step

    def total(self):
        return sum(self.store.get(key, 0) for key in self.keys())
```

Each `add` picks one of the parts at random, so 3,000 reactions a second become about 375 a second on each of eight keys. Because the part number is in the key, the parts hash to different machines: placed with `owners` among six machines, the eight keys `likes:goal-812#0` to `#7` land on five of them. `total` reads all eight and adds them, so reading costs eight lookups instead of one; for a number shown on screen, cache the total for a second, as Chapter 4, Caching With Care, describes.

The chat's message stream can be split the same way: write each message to one of eight sub-partitions, `chat:812#0` to `#7`, chosen by the sender, and have readers merge the eight by time. Only the few giant chats get this treatment, because every read of them now costs eight reads. Finding them needs per-key traffic counts, usually from sampling a small share of requests.

How many pieces? Divide the peak by what one key can take, and round up, no further. Managed stores publish that limit: DynamoDB, for example, documents at most 1,000 write units and 3,000 read units a second for any one partition. And check first whether the key is hot at all. The number that alarms people is usually the size of the audience. The number that matters is changes per second, and 400,000 members who mostly read are a job for a cache.

## Numbers without a counter

On one machine the database hands out message numbers: 48,213, then 48,214. With 32 leaders there is no such hand. A shared counter would bring back the single machine that everything waits for. Giving each leader its own range, or every 32nd number, works until the 33rd arrives, and it loses something quietly useful, which is that a higher number means a later message.

Random identifiers need no agreement and have no order at all. A well-known middle way packs three numbers into 63 bits: the time in milliseconds, the number of the machine, and a count within the millisecond.

```python
class IdMaker:
    """Identifiers without a central counter: 41 bits of milliseconds, 10 of machine number, 12 of count."""

    def __init__(self, machine, clock, start=1_735_689_600_000):       # 1 January 2025, UTC
        if not 0 <= machine < 1024:
            raise ValueError("machine numbers run from 0 to 1023")
        self.machine, self.clock, self.start = machine, clock, start
        self.last, self.count = -1, 0

    def next(self):
        now = self.clock() - self.start
        if now > self.last:
            self.last, self.count = now, 0
        else:                                  # the same millisecond, or a clock that was set back
            self.count += 1
            if self.count == 4096:
                self.last, self.count = self.last + 1, 0       # borrow from the next millisecond
        return self.last << 22 | self.machine << 12 | self.count
```

Forty-one bits of milliseconds last 69 years from the chosen start. Ten bits allow 1,024 machines, and twelve bits allow 4,096 identifiers per machine per millisecond. If the clock is set back, the maker carries on from the last millisecond it used, so it never repeats itself. After a restart it no longer knows that value, so it should wait a moment before the first one, or keep the last on disk. The machine numbers must be unique as well, and the way to be sure is to lease them from the configuration service and not to type them into a settings file, which will one day be copied.

Two traps wait downstream. JavaScript keeps whole numbers exactly only up to $2^{53}$, and these identifiers pass that size 25 days after the start date. Send them to browsers and phones as text, or the last digits change and two messages become one.

The second is subtler. The order is only as good as the agreement between clocks. Suppose a follower process reads "everything after identifier X" and remembers the highest it has seen. Leader 9, whose clock is 40 ms slow, then stores a message with a *lower* identifier than one already read from leader 4. The process never sees it. This bug loses one message in many thousands, and ordinary tests do not find it. Use these numbers to sort and to name. To read "what is new", use the position in each part's log, which has no gaps and no clocks.

## Questions that cross partitions

With messages split by chat, "show me this chat" touches one partition. "Find every message that mentions the final" touches all of them.

An index on something other than the partition key can be kept in two ways:

| | Local index | Global index |
| --- | --- | --- |
| Where it lives | Each partition indexes its own rows | The index is partitioned by the indexed value |
| A write | Updates one partition | Also updates the index partition, often a little later |
| A lookup | Asks every partition and merges | Asks one index partition |
| Suits | Rare lookups; small clusters | Frequent lookups, such as "which chats is this member in?" |

Asking every partition is called *scatter-gather*, and its cost is in the slow end. If each of 64 partitions answers within 20 ms 99% of the time, a query that waits for all 64 is slower than 20 ms with probability $1 - 0.99^{64}$, about 47%: nearly every other query. Chapter 2 shows the same effect for fan-out.

### Page one hundred

Lists are the usual reason to visit every part, and they contain a trap that grows with the page number. A moderator wants all reported messages, newest first, 20 to a page. For the first page each of 64 parts returns its newest 20, and the coordinator merges them and keeps 20. For page 100, which rows are needed? Any one part might hold all of the first 2,000, so every part has to send 2,000.

```python
import heapq
from itertools import islice


def page_by_number(parts, page, size):
    """Page `page`, from 1, of all parts merged in order. Returns (rows, rows that had to be fetched)."""
    reach = page * size
    fetched = [part[:reach] for part in parts]                 # any one part might hold them all
    rows = list(islice(heapq.merge(*fetched), reach - size, reach))
    return rows, sum(map(len, fetched))


def page_after(parts, last_seen, size):
    """The `size` rows that follow `last_seen`. Each part starts right there, with its index."""
    fetched = [part[(start := bisect(part, last_seen)):start + size] for part in parts]
    return list(islice(heapq.merge(*fetched), size)), sum(map(len, fetched))
```

| Page | Rows fetched by page number | Rows fetched after the last one seen |
| --- | --- | --- |
| 1 | 1,280 | 1,280 |
| 10 | 12,800 | 1,280 |
| 100 | 128,000 | 1,280 |

The second function asks a different question: "the next 20 after this one". The page carries the last row it showed, and each part begins there with its index. The work is the same on every page, and rows that arrive meanwhile do not push others from one page to the next. What it cannot do is jump to page 100, which hardly anybody wants. Sort by something unique, such as time and then identifier, or rows with equal times fall between two pages.

### Tables that belong everywhere

Some data does not split at all, because everybody needs it. The app has a list of 140 sports, their icons and their match rules, 2 MB in total, and nearly every request looks something up in it. Split by its own key, it would add a trip to another machine to each request. So it is copied whole to every part, and each query finds it next to the messages. A change must then reach 32 leaders, which is fine for something edited twice a month.

Between "split" and "copied everywhere" lies the awkward middle: members. A message shows its sender's name, and members are split by member and messages by chat. Three ways are open. Look the names up in a second step, one batch for the 20 senders on the screen, which costs one more round trip. Store the name inside each message, which costs nothing to read and leaves the old name on old messages, and some would call that correct. Or keep, beside each chat, a small list of its members with their names, updated when somebody renames himself. The app does the third, since a chat has a few dozen members and names change rarely. A member of 30 clubs who changes her name causes 30 small writes, spread over as many parts, a second or two apart.

### Counting people once

How many different members opened the app today? Each part can count its own readers, and the sum is wrong, because a member of four clubs is counted by up to four parts. Counts of *things* add up over parts. Counts of *different* things do not. To be exact, the parts would have to send complete lists of members to one place, every time somebody looks at the dashboard.

An estimate can be made from far less. Hash every member to a number between 0 and 1. If the hashes are spread evenly, then the more different members there are, the closer the smallest hashes lie to zero. With 60,000 of them, the 1,024th smallest should be near $1{,}024 / 60{,}000$, about 0.017. So keep the 1,024 smallest hashes, and work backwards from the largest of those.

```python
class DistinctCount:
    """Estimates how many different things were added, from the `size` smallest hashes. Counts can be merged."""

    def __init__(self, size=1024):
        self.size, self.hashes = size, []      # sorted, without repeats

    def add(self, thing):
        self._keep(int(hashlib.sha256(str(thing).encode()).hexdigest()[:16], 16))

    def _keep(self, number):
        i = bisect_left(self.hashes, number)
        if i < self.size and self.hashes[i:i + 1] != [number]:
            self.hashes.insert(i, number)
            del self.hashes[self.size:]

    def merge(self, other):
        for number in other.hashes:
            self._keep(number)

    def estimate(self):
        if len(self.hashes) < self.size:
            return len(self.hashes)            # few enough to know exactly
        return round((self.size - 1) * 2 ** 64 / self.hashes[-1])
```

The same member always has the same hash, on whatever part she appears, so repeats vanish by themselves, and two such lists are merged by throwing them together and keeping the smallest 1,024. In a test, 60,000 members each opened between one and six chats, spread over 64 parts. Adding up the parts' own exact counts gave 204,596. Merging their lists gave 61,080. Each list is 8 KB, whatever the number of members, and the typical error is about 3%, one divided by the square root of the size. Databases and analysis tools offer a cousin of this under the name HyperLogLog, which needs less memory still for the same error.

Whenever something has to be computed over many parts, ask first whether the answers of the parts can be combined: sums, counts, largest values and lists like this one can. Averages can if each part sends a sum and a count. Medians and "how many different" cannot, unless they are prepared for it.

### Changing two parts at once

Transactions across partitions are harder still. Moving a member from one club's records to another's may touch two machines, which needs either a *two-phase commit* or a chain of jobs with compensation, as in Chapter 5. In a two-phase commit, a coordinator first asks both to prepare. A part that answers yes gives a promise: it has everything written down, and will be able to commit whatever happens. When all have said yes, the coordinator tells them to commit.

```python
def two_phase(votes, dies_after=None):
    """Two-phase commit over several parts. The coordinator dies after so many steps, if a number is given.
    Returns (what the coordinator wrote down, the state each part is left in)."""
    parts, written, steps = ["untouched"] * len(votes), None, itertools.count(1)

    def step():
        return dies_after is None or next(steps) <= dies_after

    for i, vote in enumerate(votes):           # phase one: "can you?"
        if not step():
            return written, parts
        parts[i] = "in doubt" if vote else "undone"            # a yes is a promise, and holds its locks
    if not step():
        return written, parts
    written = "commit" if all(votes) else "undo"               # this record is the moment of decision
    for i, vote in enumerate(votes):           # phase two: "do it"
        if not step():
            return written, parts
        if vote:
            parts[i] = "done" if written == "commit" else "undone"
    return written, parts
```

What happens if the coordinator dies half-way? With two parts there are five steps, so it can die after 0 to 5 of them.

| It dies after | The coordinator had written | Part A | Part B |
| --- | --- | --- | --- |
| Nothing | Nothing | Untouched | Untouched |
| Asking A | Nothing | In doubt | Untouched |
| Asking B | Nothing | In doubt | In doubt |
| Writing its decision | Commit | In doubt | In doubt |
| Telling A | Commit | Done | In doubt |
| Telling B | Commit | Done | Done |

In four rows of six somebody is *in doubt*. A part in that state may not commit, since the other might have said no. It may not undo either, since the coordinator might have decided to commit and told the other already. It has to keep its locks and wait for the coordinator to come back and read its own notes. If the notes hold a decision, it repeats it to everyone; if not, everything is undone.

![Three lanes: coordinator, part A and part B. Both parts vote yes and hold their locks from that moment; the coordinator dies after writing its decision, and the locks stay held until it returns and repeats the message](06-in-doubt.svg)
<p align="center">Figure 14: The dangerous stretch begins with a "yes" and ends when the decision arrives. Nobody but the coordinator can shorten it</p>

So a two-phase commit is correct, and it lets the crash of one machine freeze rows on others for as long as the repair takes. PostgreSQL's documentation warns of exactly this for its `PREPARE TRANSACTION`: a forgotten one holds its locks and stands in the way of cleaning up old row versions, and the command is meant for transaction managers and not for applications. Databases that split themselves reduce the danger by making the coordinator's notes and every part a group of copies with an elected leader, so that the death of one machine ends no conversation.

In an application, better to choose the key so that most transactions stay inside one partition. For the rest, look for an order of steps in which every halfway point is harmless and visible: add the member to the new club, then remove him from the old one. For a second he is in both, which nobody minds. The other order loses him if the second step fails. Uniqueness across partitions, such as usernames, needs its own table partitioned by the unique value itself, so the check is one lookup.

## Put it off if you can

Splitting makes joins, transactions and backups harder. Before you do it, try a larger machine, better indexes, a cache, read copies and moving old data elsewhere. Many products never need the next step.

| Step | What it buys | What it costs |
| --- | --- | --- |
| A bigger machine | More of everything, at once | Money; a ceiling |
| Indexes for the real questions | Often ten times or more for the queries that matter | Slower writes |
| A cache | Most repeated reads | Staleness to manage |
| Read copies | Read capacity; a standby | Lag to handle |
| Archive old data | A smaller hot table | Old messages served more slowly |
| Separate databases per function | Chat, billing and accounts stop competing | Joins across them in code |
| Split by key | Size and writes without a ceiling | Every cross-partition question |

For the chat app, messages older than a year are rarely read: moving them to cheaper storage keeps the main database near 15 TB for years, and splitting can wait until writes or the remaining data demand it.

Putting it off does not mean ignoring it. Three habits cost almost nothing now and save months later: put the future key, here the chat, in every table and every query; allow no transaction that spans two chats without somebody writing down why; and keep things that must be unique across the whole app in tables of their own.

## Working out the numbers

Put the pieces together for the national stage. Suppose one copy comfortably serves 12,000 reads a second, which keeps it near the 60% utilisation Chapter 2 recommends; this figure is illustrative. Match-day reads of 30,000 a second then need three copies' worth of reading. That is where the leader and three followers of the national stage come from: the followers carry the reads, and the leader takes the writes and the reads that sessions send back to it, with enough room left to cover for a follower that is being restarted or rebuilt.

How many reads come back to the leader depends on lag. A session falls back to the leader only when no follower has applied that person's latest position. With lag around 50 ms and people reading a few seconds after they write, that is rare. If lag grows to 5 seconds, most reads straight after a write go to the leader, which can tip it over just when it is busiest. The share of reads served by the leader is therefore worth an alarm of its own.

Storage per copy is the year's 15 TB plus indexes, say 20 TB, near the top of what one machine holds. Archiving messages older than a year keeps it there instead of growing.

At ten times the national numbers, 20,000 writes a second, 300,000 reads and about 150 TB of new data a year, one leader is no longer enough. Three limits each ask for a number of parts, and the largest wins.

```python
def machines_for(writes, reads, new_tb_a_year, years, writes_each=6_000, reads_each=12_000, tb_each=20):
    """(parts, copies of each) for a load at its busiest. One copy more than the reads need, and never fewer than three."""
    parts = max(1, math.ceil(writes / writes_each), math.ceil(new_tb_a_year * years / tb_each))
    copies = max(3, math.ceil(reads / parts / reads_each) + 1)
    return parts, copies
```

With indexes, the year's data is about 200 TB. Keeping one year online, `machines_for(20_000, 300_000, 200, 1)` returns 10 parts of 4 copies; keeping three years, it returns 30 parts of 3. Writes alone would ask for four parts. Storage decides, and the question behind the storage is how long an old message must be a tap away. The product team wants three years. Thirty becomes 32, because 1,024 slots divide evenly by it.

Split into 1,024 slots on 32 leaders, each takes about 625 writes a second and under 5 TB of new data a year, both comfortable. Each slot then gains about 150 GB a year, so moving one at 200 MB/s takes about 12 minutes. A 33rd machine should take over 31 slots, which is about six and a half hours of moving, one slot at a time, while the cluster keeps serving.

## Case study: a copy in every room

A poison advice service has eight centres. Doctors and worried parents ring, about 1,400 calls a day in all, and an adviser looks up what was swallowed. The database of substances, products and treatments is 60 GB. A small team edits it about 30 times a day. Every few months the network to one of the centres fails, and for some hours its advisers work from memory and from a printed book.

A supplier has offered a cluster across three data centres in different cities, with majority elections and automatic failover, for £6,200 a month. "It survives the loss of an entire region."

Is it load? One call a minute, 30 edits a day: no. Is it size? The database fits on a memory stick. So neither of the usual reasons for copying or splitting is present, and the only thing to design for is failure. Which failure? The service's own log says that the database server was down for 40 minutes last year, and that the lines to the centres were down for about nine hours each. With 7 calls an hour per centre, that is some 65 calls at each centre taken without the database. The offered cluster would have cured the 40 minutes. A database that survives the loss of a region is no use to a room that cannot reach any region.

**Reads first.** Put a full copy in every centre, on two small machines. Suppose each is out of order half a percent of the time, independently; then both are out together for 0.0025% of the year, 13 minutes. They are not independent, since they stand in one cupboard and share a plug, so each adviser's laptop also receives a copy every night.

**Then writes, separately.** Reading must always work. Must editing? The team was asked what would happen if nobody could edit for a morning, and the answer was "we would do it in the afternoon". So there is one leader, in the main office, and if it dies a person promotes another machine, with a checklist and without hurry. No election, no automatic switch, and no possibility of two leaders at night. "Highly available" had been said of the system as if it were one property. It is two, and only one of them was needed.

**How old may a copy be?** Usually it does not matter: a new brand of washing-up liquid may arrive this evening. About three times a month it matters a great deal, when a recommended dose is found to be wrong. One rule cannot serve both, so the choice is made for each write. Ordinary edits are confirmed at once and follow when they can. An urgent correction is confirmed only when all eight centres have *applied* it; the editor's screen shows which have not, and somebody telephones those. Databases support this directly. In PostgreSQL the setting that decides how long a commit waits, `synchronous_commit`, can be changed for a single transaction.

Each screen also shows how recent its copy is: "Contents as of 14:02". As in the ferry company's boards in Chapter 4, a small heartbeat written every minute tells "nothing has changed" apart from "nothing has arrived". The copy never refuses to answer because it is old. It says so, and the adviser decides.

**The notes of the calls** are a second kind of data with the opposite shape. They are written all day, by one centre each, and read mostly by the same centre. Storing them in the main office would bring back the dependence on the line. So each centre leads its own notes and sends copies to the office. One organisation, one small system, and two arrangements: the knowledge is written in one place and copied to eight, the notes are written in eight places and copied to one.

Cost: seventeen small machines at about £40 a month and two weeks of work. What would change the design? If the edits came from all eight centres and touched the same pages, there would be conflicts to settle. If the data were 6 TB instead of 60 GB, a cupboard would no longer do.

## Case study: twenty thousand small customers

A company rents out booking software to 22,000 hair salons. Nearly all of its 20,101 customers own a single salon. One is a chain with 1,900. Everything is in one database of 2.4 TB, which runs at 70% on a Saturday, and the business doubles every year. There is about a year left, which is the right moment to start.

What should the key be? Here the log settles it in an afternoon: 99.7% of requests concern exactly one customer. A salon's calendar, staff, price list and clients are never read together with another's. Splitting by *customer* makes almost every query and every transaction local. Splitting by salon would look finer and more even, and would tear the chain's shared price list and staff into 1,900 pieces.

The next question is how customers find their machine. By hash, with eight machines, each gets about 2,500 of the small ones, and one of them also gets the chain: 4,400 salons, 1.6 times the average. Rendezvous hashing would place the customers just as blindly. But there are only 20,101 of them. A table with 20,101 rows, saying which customer lives where, is a file of half a megabyte that every web server can hold in memory. With so few keys, a *directory* beats any formula: the chain goes on a machine of its own, and the other seven take about 2,900 each.

The team chose the directory for balance and found that balance was the least of what it gave them.

*Moving is trivial.* One salon has about 110 MB. It can be moved at three in the morning by pausing its writes for two seconds and copying it, with no snapshot, stream or replay. The whole machinery of "Moving data without stopping" is needed for one customer out of twenty thousand, the chain with its 200 GB, and for that one it was done once, with everybody watching.

*A failure has a border.* Every machine has a follower. When one dies and the follower takes over, the only people to notice are its own customers, at most one in seven. A new release goes to one machine first, where the most patient customers have been gathered, and to the chain last.

*A customer is a unit.* "We deleted our price list by mistake, can we have yesterday's?" used to mean restoring 2.4 TB somewhere to fish out one table. Now each customer's data can be exported, restored and, when they leave, deleted. When a German group asked for its data to be stored in Germany, the answer was a machine in Frankfurt and a row in the directory.

What got worse? Changes to the schema must be run eight times, and for some days the program must work with both forms. Logging in needs one lookup before anything else, from email address to customer, so that table stands apart, small and with three copies, since nobody works without it. And the company's own questions, such as "how many bookings did we take today?", cross every machine; they are answered from a reporting database that is filled every night.

One request in the drawer will test the design. The marketing people want a page where anyone can find "a free cut near me at five o'clock". That question has no customer in it. The plan is a separate index of free times, split by town, which the machines feed with a delay of some seconds. The page searches there and is allowed to be slightly wrong. The booking itself goes to the salon's own machine, which decides.

And if the chain grows to 6,000 salons? Then one customer no longer fits one machine. For that day the key was made of two parts from the beginning, customer and salon, although for now only the first half decides the place.

## Case study: beds on three continents

A network of 620 hostels has guests from everywhere and one database, in Lyon. Desk staff in Osaka complain. Checking in a guest runs six database statements, one after another, and a round trip from Osaka to Lyon takes 230 ms. So the button takes 1.4 seconds, in the evening, with forty people and their rucksacks waiting. From Bogotá, at 170 ms, it takes one second.

**The first proposal** is a leader in each region: Lyon, Osaka and Bogotá all accept every write and exchange changes. The button takes 10 ms everywhere. Then somebody draws two arrows on the whiteboard. A guest in Berlin books the last bed in Kyoto through Lyon, while a walk-in guest takes the same bed at the desk, through Osaka. Both are told yes. The changes meet a fraction of a second later. Merging works for a shopping list, where both changes can be kept. Two people in one bed cannot be merged, and somebody will find out at eleven at night.

**The second proposal** starts from the log instead. Of all desk actions, 92% concern the hostel in which the desk stands. So give every hostel a *home region*. Its rows are led there, and the other two regions hold copies for reading, which are late by about as long as the light takes.

![Three regions, each leading its own hostels with copies of the others' for browsing. A booking from Berlin for Kyoto is sent once to Osaka, where all six statements run beside the data](06-home-regions.svg)
<p align="center">Figure 15: Each hostel is led by one region. Requests for a bed travel to its home; the statements stay there</p>

The key becomes region and hostel, and there is still exactly one place that can sell a bed. For the 92%, a check-in takes 10 ms. What about a guest in Berlin booking Kyoto? Browsing uses the copy in Lyon, which may be a second old. The booking must go to Osaka, but it need not go six times. The whole request, "one bed, these three nights, this guest", is sent as a single message to the program in Osaka, which runs the six statements next to the data and answers: 230 ms plus a few. Nobody minds a quarter of a second after pressing "Book". Where data cannot be near everyone, send the question to the data in one piece.

This is how it compares, in milliseconds spent waiting for the network:

| | Osaka desk, own hostel | Berlin guest books Kyoto | Same bed sold twice? |
| --- | --- | --- | --- |
| One leader in Lyon | 1,380 | 10 | No |
| A leader everywhere | 10 | 10 | Yes |
| Home regions, six statements from afar | 10 | 1,380 | No |
| Home regions, one message | 10 | 240 | No |

**A trip through three regions.** A traveller wants Lyon, Osaka and Bogotá, all or none. A two-phase commit over a triangle with sides of 170 to 290 ms would lock beds on three continents, and a broken cable would leave them in doubt. Instead each hostel gives a hold for ten minutes, as in Chapter 9, Selling the Last Seat. If all three say yes, the holds are confirmed one by one; if one says no, the others are released or simply run out.

**When a region is cut off,** its own hostels carry on, because their leader is with them. Other regions show old data for it, marked with the time, and cannot book there until the line returns. Should another region take over? This was the longest discussion. A cable fault lasting an hour happens every year or so. A data centre lost for good has never happened to them. If Lyon promoted itself for Japan during a cable fault, there would be two leaders for the same beds within minutes. So failover is automatic *within* a region, between three machines in three buildings, and across regions it takes two people and a telephone call to Osaka. The promise written down is: at most a day without bookings for a region if a data centre burns, and at most about a second of lost bookings, which is one booking or none.

The copies in other regions leave out the guests' identity documents. Nobody there needs them, and it is one question fewer for the lawyers of three continents.

## Case study: forgetting four million rows a night

A motorway operator has 340 toll gantries, which record 4.2 million passages a day. Under the agreement with the privacy authority, a passage must be gone within a day after it turns 90 days old. So the table holds about 380 million rows, and every night a job deletes 4.2 million of them. It started out taking 40 minutes. It now takes five hours, invoices wait for it, and it has twice failed to finish before the morning traffic.

The proposal is to split the table by motorway over six machines. Look at the load first: 4.2 million a day is 49 a second on average and perhaps 200 at the busiest. One modest machine takes that without effort. Splitting six ways would turn a five-hour delete into six deletes of fifty minutes, on six machines, and growing again from there.

Why is forgetting so expensive? A row arrives in one piece and leaves in many. The oldest day's rows sit together in the table, but every index is ordered differently. In the index by toll tag, the 4.2 million entries are scattered over the whole of it, one here and one there, and each has to be found, removed and logged. Afterwards the space must be reclaimed.

Partitioning helps, on *one* machine. Keep each day in a table of its own, which the database presents as one large table, and forget a day by dropping it.

```python
import os
import sqlite3
import tempfile


def pages_rewritten(days=90, rows_a_day=2_000):
    """Pages of 4 KB that SQLite writes to forget the oldest day: (deleting its rows from one big table,
    dropping the table that holds only that day)."""
    rng, columns = random.Random(1), "(at int, gantry int, tag int, lane int)"

    def make(db, name):
        db.execute(f"create table {name}{columns}")
        for i, column in enumerate(("at", "tag, at", "gantry, at")):
            db.execute(f"create index {name}_{i} on {name}({column})")

    def forget(split, statement):
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, "tolls.db")
            db = sqlite3.connect(path)
            db.execute("pragma journal_mode = wal")            # every changed page goes to a log we can weigh
            db.execute("pragma wal_autocheckpoint = 0")
            for day in range(days):
                name = f"day{day}" if split else "passages"
                if split or day == 0:
                    make(db, name)
                rows = [(day * 86_400 + rng.randrange(86_400), rng.randrange(340), rng.randrange(900_000), 1)
                        for _ in range(rows_a_day)]
                db.executemany(f"insert into {name} values (?, ?, ?, ?)", rows)
            db.commit()
            db.execute("pragma wal_checkpoint(truncate)")
            db.execute(statement)
            db.commit()
            written = os.path.getsize(path + "-wal") // 4096
            db.close()
            return written

    return forget(False, "delete from passages where at < 86400"), forget(True, "drop table day0")
```

SQLite makes it easy to count the work instead of timing it. With 90 days of 2,000 rows each, deleting the oldest day wrote 1,084 pages. Dropping that day's table wrote 7. With ten times as many rows a day the first number would grow by thousands, and the second would stay where it is. PostgreSQL, MySQL and most others offer this under the name of table partitioning, and PostgreSQL's documentation lists the quick removal of old data among its benefits.

The night job became one statement. The rest of the work was in thinking through what daily pieces do to everything else.

*Questions with no date in them* now look into 91 tables, and into the empty ones that wait for the coming days. "All passages of tag 4417", for a dispute, does about a hundred small index lookups, which takes perhaps 20 ms instead of one. That is fine for disputes. A query that runs a thousand times a second would have needed a date in it.

*Uniqueness.* A gantry sometimes sends a passage twice. The rule "one row per gantry, tag and second" can only be checked inside one piece, so in PostgreSQL a unique constraint on such a table must include the column it is split by. Here it does, because the second determines the day. A rule without the time in it would have needed another place to live.

*Exceptions to forgetting.* A passage under dispute must outlive its 90 days. A dropped table makes no exceptions, so disputed rows are copied to a table of their own when the dispute is opened.

*Tomorrow.* Each day's table must exist before midnight. A job creates them 14 days ahead, and an alarm sounds if fewer than 7 are ready. This is the part that fails in practice, usually on a holiday, a long time after everyone has forgotten how it works.

The agreement says one day, so the pieces are days. If it said "within a month", weeks would do, with a seventh of the tables.

Set beside each other, the four look like this:

| | What was scarce | What they did | What they turned down |
| --- | --- | --- | --- |
| Poison line | A connection, some hours a year | Copied everything to where it is read | Automatic failover |
| Salons | Room to grow | Split by customer, with a directory | A hash |
| Hostels | Time, over long distances | Gave each row a home | Leaders everywhere |
| Tolls | Hours in the night | Split in place, on one machine | More machines |

## Six plans, marked

These six are invented, and each contains a mistake that is easy to make. Read the plan, decide what you would say, and then read the note.

**One.** "Three followers carry all the reads, each at 70% of its capacity. If one fails, the other two take over."

> They would need $3 \times 70 / 2 = 105\%$ each. The first failure becomes three. With $n$ copies sharing the reads, each may run at $(n-1)/n$ of its limit at most, here 67%, and in practice well below, because the third machine will usually fail on the busiest day.

**Two.** "We split the orders by status: open, packed, sent, returned."

> There are four values for as many machines as you ever buy, and "sent" holds 95% of the rows. Worse, a row changes its status, so an ordinary update becomes a move from one machine to another, which is a transaction across two parts. A key must have many values and must not change.

**Three.** "Customers are split by customer number. The email address has a unique index, so nobody can register twice."

> There are 16 unique indexes, each of which knows a sixteenth of the customers. The same address can be registered 16 times. The addresses need a table of their own, split by address, in which registering means inserting the address first.

**Four.** "We have copies in three cities, so we have stopped making backups."

> A deleted table is deleted in three cities, within a quarter of a second. Copies protect against machines. Backups, or a follower that is kept some hours behind on purpose, protect against people and programs.

**Five.** "Four copies in two buildings, two in each, with a majority needed to elect a leader. We survive the loss of a building."

> A majority of four is three, and after the loss of a building two are left. In fact *either* building stops the system, so there are now two single points of failure instead of one. Put a small voter that holds no data in a third place.

**Six.** "To add capacity quickly on the big day, the cluster adds machines by itself when load passes 80%."

> A new machine is empty. To be useful it must first receive data, copied from machines that are at 80% already. At 200 MB/s for each, the copying makes the busiest machines busier for hours, and the relief comes after the peak. Capacity for data is added the week before. What can be added within a minute is web servers and caches.

## Four incidents

All four are invented, and put together from things that commonly happen. For each, compare what people believed with what was true.

### Two leaders for eleven minutes

A chain of 70 tool-hire shops keeps its bookings on a leader and one follower. A small program watches the leader. If it does not answer for 10 seconds, the program promotes the follower and moves the network address that all shops use.

| Time | What happened |
| --- | --- |
| 14:02:10 | The machine under the leader is moved to new hardware by the hosting firm. The leader freezes |
| 14:02:20 | Ten seconds of silence. The follower is promoted and gets the address |
| 14:02:41 | The old leader wakes up. For it, no time has passed |
| 14:02:41 | 23 shops still have open connections to it from before, and carry on using them |
| 14:05 | A shop rings: "I've just hired out a chainsaw and it's still shown as free." |
| 14:09 | The team checks the new leader. It is healthy and has no trace of the chainsaw |
| 14:13:30 | Somebody notices that two machines are accepting writes. The old one is switched off |

*Believed:* the program had switched over properly, because the new leader was up and had the address. *True:* moving an address redirects *new* connections. The old ones ended at the old machine, which had been told nothing and had no reason to doubt itself. For eleven minutes the shops were divided between two databases, both saying "done".

![Lanes for the old leader, the new leader and the shops. The old leader freezes at 14:02:10 and wakes at 14:02:41; 23 shops go on writing to it while 47 write to the new one, until it is switched off at 14:13:30](06-two-leaders.svg)
<p align="center">Figure 16: Both leaders are healthy, and that is the trouble. A monitor that asks "is the leader up?" sees nothing wrong</p>

Then came the part that took a week. The old leader held 212 hires that the new one did not know. They could not simply be copied over, since 9 of the tools had been hired out by the other side as well, and both databases had given the same numbers to different hires, starting where they parted. Two people compared the lists by hand and telephoned nine customers.

*Fix.* The leader now waits for its follower before it confirms a write. On its own, the old leader would have had nobody to confirm to and would have answered with errors, which is precisely what one wants of it. (The price is that bookings also stop when the *follower* dies, until a person allows the leader to go on alone. They accepted that for a few months, and then bought a third machine and a proper election.) The switch-over also makes the old machine harmless first, by cutting off its power through the hosting firm's interface. Only then is the new one promoted, with permission to work alone until it has a follower again. If the command fails, nothing is promoted and a person is called. There is an ugly traditional name for this step, "shoot the other node in the head". Its usefulness lies in the order.

*Changed afterwards.* The alarm no longer asks whether the leader is up. It counts the machines that say they are leaders, and rings at any number but one.

### The copy that nobody missed

A regional radio station keeps its programme archive in a database with two followers, one for the website and one for statistics. In June the statistics move elsewhere, and on a Friday afternoon the second follower is switched off. Nobody removes it from the leader's settings.

A leader that promises a follower to keep everything it has not received yet must keep its promise while the follower is away. That is a useful feature for a restart of ten minutes. In this case the leader kept its log for a machine that had been sold. On quiet days it piled up 6 GB an hour.

The leader's disk had 380 GB free. It lasted 63 hours. At 06:40 on Monday, with the breakfast programme on air, the database could write no further and stopped. The follower of the website was intact and could have been promoted. The person on call did not dare to, because the monitoring page showed "replication: OK, lag 0.0 s", and a stopped leader with perfect replication made no sense to him. He freed space by deleting old log files by hand, which is one of the few truly dangerous things one can do to a database, and was lucky in his choice of files.

*Believed:* the lag display covers replication. *True:* it listed the *connected* followers, and the one with 380 GB of lag was not connected. The number that mattered was on no screen: how much log the leader is holding back, and for whom.

*Fix:* remove the forgotten entry, whereupon the space is freed within minutes. *Changed afterwards:* an alarm on retained log at 50 GB. And a limit, above which the leader gives up on a follower, which must then be rebuilt from scratch. That is a choice between two harms, and losing a follower is the smaller one. In PostgreSQL the entry is called a replication slot, and the limit `max_slot_wal_keep_size`. By default there is none. Since version 18 there is also a time limit for slots that nobody uses, and that is switched off by default too.

### The cluster that repaired itself to death

A weather service stores measurements on 60 machines, with three copies of everything. When a machine has been silent for five minutes, the cluster declares it dead and makes new copies of its data from the survivors. This had worked without a word on eleven occasions.

| Time | What happened | Machines considered alive |
| --- | --- | --- |
| 19:10 | A network switch restarts after an update. Ten machines are cut off, all healthy | 60 |
| 19:15 | Five minutes of silence. The cluster starts to copy 40 TB | 50 |
| 19:17 | The switch is back, and so are the ten. The copying goes on | 60 |
| 19:21 | Every network card is saturated. Heartbeats arrive late; four machines are declared dead | 56 |
| 19:26 | More copying. Six more are declared dead | 50 |
| 19:40 | Disks reach 95% on 20 machines, because of the extra copies. They refuse writes | 41 |
| 20:05 | A person switches automatic repair off. Within ten minutes the cluster is well | 60 |

*Believed*, for half an hour: machines are failing, one after another, and the repair is fighting bravely. *True:* one switch had been away for seven minutes, two minutes more than the limit. Everything after 19:17 was done by the repair. It took the same network that carried the heartbeats, so repairing caused silence, and silence caused repairing. Chapter 7, When Things Fail, describes such loops, which go on after their cause has gone.

There were three mistakes, and each looks sensible by itself. The patience of five minutes was chosen for machines, and a switch or a power feed takes longer to come back. All copying was allowed at once and at full speed. And there was no question asked about scale: the repair for one lost machine is routine, but ten machines lost in the same second are almost certainly not ten broken machines.

*Changed afterwards:* repair waits 30 minutes when several machines vanish together, and only one machine's worth of data is copied at a time, at 200 MB/s. If more than 5% of the machines are missing, the program stops and calls a person. Heartbeats go over a small reserved share of the network. An automatic action needs a limit on how much it may do before somebody looks, and the limit should be written by the person who will be woken.

### Eight backups, eight moments

A savings club for schoolchildren holds 300,000 small accounts, split over eight parts by account number. Every night at two o'clock each part is backed up. A faulty release, on a Wednesday at 10:15, sets some balances to zero, and by the time it is stopped the damage is so mixed with good changes that the club decides to go back to the night's backups and to enter the morning's payments again.

The restore takes two hours and goes well. Then the accountant adds up all the balances and is £3,118.40 short.

*Believed:* some accounts are still damaged, so the restore must be repeated. It was, with the same result to the penny. *True:* the backups were perfect, one by one. They started together at two o'clock, and the parts are of different sizes, so the first was a picture of 02:04 and the last of 02:31. In those 27 minutes the club's monthly job had been moving money from children's accounts to the accounts for school trips. A transfer is two entries, usually on different parts. For 641 transfers the "out" was in one picture, and the "in" had come after the other.

Copies of parts are no copy of the whole. Every question that spans parts, and "is the money all there?" is one, needs all of them as of one moment.

*Fix:* each part also kept its log, so all eight were restored again and rolled forward to exactly 02:35, when no transfer was under way. The accounts agreed. *Changed afterwards:* backups are always restored to a common time, never to "whenever each was finished". Every transfer carries a number that appears in both entries, so a program can list the halves without a partner; it runs every night and after every restore. And the drill, which had been "restore one part and see if it opens", became "restore all eight and add up".

There is a small consolation in this story, and the accountant deserves it. Money comes with a check built in, because the total is known. Most data does not. Had these been messages or hairdressing appointments, the same halves would have been missing, and nobody would have found out.

## Five symptoms, traced

Incidents have an ending. A normal week has symptoms. For each of these, decide what you would look at first, before reading on.

**Lag rises to four minutes at ten past every hour and is gone by twenty past.** Something runs hourly. It need not be on the follower: a job on the leader that rewrites 500,000 rows in one transaction is quick for the leader, which uses many cores, and arrives at the follower as one long piece of work. Until it has been replayed, everything behind it waits. Cut the job into batches of 1,000 with a short pause, and the peak becomes a small hill.

**One member in a few hundred says that messages "flicker": there, gone, there again.** Every reload shows a different moment, so the reads go to copies with different lag, and the session number is being lost on the way. In this case it was kept in a cookie, and the people affected had blocked cookies. Keep one person on one follower, chosen from the member's number, as a fallback when there is no position to compare.

**After a failover, inserts fail for some minutes with "duplicate key".** The counter that hands out numbers is ahead on the old leader. A new leader promoted from a copy that lacked the last writes begins at a lower number, or, with row-based copying, may never have been told about the counter at all. The rows that already carry those numbers then get in the way. Move the counter forward by a comfortable margin as part of every switch, or use identifiers that need no counter.

**A machine was added three weeks ago and is almost idle.** Slots were moved to it by number, and it received the 31 coldest, because the tool took the ones that were quickest to copy. The size of a slot and its load are different things. Move a few busy ones, and tell the tool which of the two you are short of.

**The number of parts doubled, and the slowest pages became slower.** Pages about one chat did not change. Pages that ask all parts now wait for the slowest of 64 instead of 32. With 1% slow answers per part, the share of slow pages went from $1 - 0.99^{32} = 28\%$ to 47%. Splitting further helps requests that carry the key and harms those that do not, so count the second kind before you do it.

## Running copies and parts

### What to measure

| Measure | Why | Look for |
| --- | --- | --- |
| Lag in *seconds*, for each follower | What a reader feels | More than the promise made to users |
| Lag in *bytes of log* | What a failover would lose, and what is left to replay | Growth that does not stop |
| Followers expected minus followers connected | A missing one reports no lag at all | Anything but zero |
| Log held back on the leader, and for whom | A full disk stops all writes | Hours until full, at today's rate |
| Machines that claim to lead a part | Two is the worst number in this chapter | Anything but one |
| Share of session reads that end at the leader | Lag as the application sees it | Above 5% |
| Load on the busiest part, divided by the average | One hot key or slot | Above 1.5 for ten minutes |
| Requests answered with "moved" | Clients with an old map | A rate that stays up after a move |
| Parts asked per request, by kind of request | Scatter creeping in with new features | Any kind whose number rose with a release |

The first two rows are both called lag, and they fail differently. Seconds are measured by comparing the time of the last change applied with the time now. On a quiet night nothing changes, and the "lag" rises to an hour although the follower has everything. Some databases then report nothing at all: PostgreSQL's own columns turn empty when a follower has caught up and nothing is being written, and its documentation leaves it to you to decide what empty means. Write a heartbeat row on the leader every second, read it on each follower, and subtract. That gives seconds which mean something, and it covers the whole path.

### Alarms with a reason

Work backwards from promises. The app tells its users that messages are never lost after the tick appears, and that the page is at most five seconds old.

*Lag above 5 seconds for a minute* wakes nobody by day, since sessions send affected readers to the leader. It is a message in the channel. What must wake someone is the consequence: a leader above 70% of its capacity because followers no longer help it.

*Fewer than two followers able to confirm* is an alarm at any hour. Nothing is broken yet; writes still wait for one follower. But the next failure stops all writes, and Figure 2 shows that the slowest writes in a thousand already wait seventy times longer.

*Log held back:* take the free disk space, 2 TB, and today's rate, 2,000 changes a second at about 1.5 KB of log each, or 3 MB a second. That fills the disk in $2 \times 10^{12} / 3 \times 10^6$ seconds, nearly eight days. Alarm at one day left, as a time, for the same reason that Chapter 2 prefers dates to percentages.

### When a follower falls behind

For the person on call at three in the morning, a page in the order of doing:

1. Is it one follower or all? If all, the leader is writing more than usual, or the network is slow. Look for a bulk job and stop it.
2. If it is one: is anything running there for longer than a minute? A report blocks replay. Cancel it.
3. Still behind? Compare the rate of replay with the rate of writing. If replay is faster, work out the time to catch up, write it down and go back to bed. If it is slower, the follower will never arrive.
4. Take it out of the readers' list, so that sessions stop trying it. Check first that the others can bear its share: three followers at 60% become two at 90%.
5. If it cannot catch up within the time for which the leader keeps its log, rebuild it from a backup, during the day.

And one line in capitals: NEVER DELETE LOG FILES BY HAND. The tool that shows who needs them is on the same page.

### Changing the leader on purpose

A planned switch is the same procedure as an emergency with one difference: you can wait for the follower to have everything. Stop accepting writes, wait until the follower's position equals the leader's, promote it, send the clients over, and let the old leader follow. For the app this takes about four seconds, during which writes are held back and retried and not refused.

Do it every month, on a Tuesday, as part of installing updates. Then the emergency is a rehearsed movement and not a document. A failover that has not been practised for two years contains at least one address, password or permission that has changed since.

### Rehearsals with a prediction

Write down what you expect, then break one thing on the test copy, with Saturday's traffic replayed against it.

| Break this | Expect | If not, then |
| --- | --- | --- |
| Freeze the leader for 20 seconds, then let it wake | Nothing is switched; writes wait. With 40 seconds: one switch, and the old leader refuses everything on waking | The old leader believes it still leads |
| Cut one follower off for ten minutes | Reads go to the other two; at 12,000 changes a second, it is level again after two minutes | Replay has little speed to spare |
| Cut off the building with the leader | A new leader within a minute; messages without a tick are sent again by the phones; no message with a tick is missing | A write was confirmed too early |
| Stop the configuration service | Nothing happens at all, as long as nothing moves | Something asks it on every request |
| Make one key take 40% of the traffic | One part is hot, the others are not affected | Parts share something you had not thought of |
| Restore all parts to 11:00 yesterday | Totals agree across parts | See "Eight backups, eight moments" |

The third row is worth doing with a counter. Let a program send numbered messages and write down every number for which it got a tick. After the switch, look for each of them. "We lost nothing" is then a result and not an impression.

## The first split, with a way back

The app has outgrown its single leader, and the 32 parts have been decided. How does one get there while 30,000 reads a second go on? It took this invented team four months, most of which went into the first two steps.

| Step | What happens | Move on when | Way back |
| --- | --- | --- | --- |
| 1. Key everywhere | Every table with messages gets the chat's number, and every query mentions it | The log shows no query without it for two weeks, apart from a list of known exceptions | Nothing to undo |
| 2. Exceptions | "My chats", search and the night exports are given their own indexes or a scatter-gather with a limit | Each exception has an owner and a measured rate | Switch back to the old query |
| 3. A map with one answer | All access goes through the router. The map has 1,024 slots, and all of them point to the old machine | A week with no error from the router | Bypass the router |
| 4. One small slot | A slot with only the team's own test chats moves to a new machine | It has been moved there and back twice | Move it back |
| 5. One per cent | Ten slots | Two weekends, with the numbers as predicted | Move them back |
| 6. The rest | A few slots a night, the busiest last | Every machine is within 10% of the average | Stop at any point |

![Four stages: one database without a map; a router whose map sends all 1,024 slots to the same database; one slot on a new machine; slots spread over 32 machines](06-first-split.svg)
<p align="center">Figure 17: The map comes first, while everything still lives in one place. After that the split is a series of small moves</p>

The third step is the heart of it. Once every request goes through a map, splitting is no longer an event. It is an ordinary operation that is repeated 992 times, and could be stopped after any of them. The step changes nothing that a user or a disk can see, so managers find it hard to value. It is where all the risk has gone.

Where exactly is the way back when a slot has been moved and has accepted new messages? For a day after each move, the old machine follows the *new* one for that slot, with the same log and the direction turned round. To go back, let it catch up, pause, and switch the map again. Without this, the old copy is out of date after one second, and "we can always go back" means "if we may throw away what has been written since".

Two things went differently from the plan. Step 1 found 11 queries nobody had known about, three of them in a program that was thought to have been retired. And after step 5, "my chats" was slower for a few hundred people with more than 200 chats, because each of their chats might now be on another machine. They got a global index a month early.

Four months sound long. Count back from the day the disk is full, and add what goes wrong. The time to begin is when a year is left.

## What it costs

The prices are illustrative again: a server with 20 TB of fast storage costs £900 a month, and a day of an engineer's time £400.

```python
def yearly_bill(parts, copies, elsewhere=1, machine=900, day=400):
    """(machines, people) in pounds a year. `elsewhere` further copies of every part stand in another region."""
    machines = parts * (copies + elsewhere)
    days_a_month = 1.5 if parts == 1 else 4 + parts / 16       # upgrades, alarms, moves, rehearsals
    return machines * machine * 12, round(days_a_month * day * 12)
```

| Design | Machines | Machines a year | People a year |
| --- | --- | --- | --- |
| National: 1 part, 4 copies, 1 in another region | 5 | £54,000 | £7,200 |
| International, one year online: 10 parts, 4 copies, 1 elsewhere | 50 | £540,000 | £22,200 |
| International, three years online: 32 parts, 3 copies, 1 elsewhere | 128 | £1,382,400 | £28,800 |

The people are the small column, which surprises those who fear splitting for its complexity. It is small because the figures assume the machinery exists: the router, the moves, the rehearsals. Building it cost four people four months, about £130,000, and that belongs in the comparison with "buy a bigger machine for another year".

The difference between the last two rows is £850,000 a year, and it is spent on keeping messages from the year before last one tap away on fast disks, in four copies. Somebody should ask whether they are read. If 1% of openings touch a message older than a year, those messages can live in object storage and open in a second and not in twenty milliseconds. At £20 a terabyte a month, the 400 TB of older messages and indexes would cost £96,000. The largest saving in this chapter comes from a question to the product team, and from no algorithm.

What about the price of a lost write? The leader that confirms at once loses about 400 messages in a failover. If one lost message in twenty leads to a complaint that costs £6 to answer, a failover costs £120, and by that sum alone nobody would wait for a follower. For a payment service the same 400 writes are payments, each of which takes an hour to trace, and the bill is £20,000. Set against this, 0.6 ms per write is cheap for both. The app waits too, because the tick beside a message is a promise, and it wanted the promise to be true.

## How the design grows

| Stage | Numbers | Design |
| --- | --- | --- |
| One region's clubs | 50 messages a second | One database with a synchronous standby in the same data centre |
| National | 2,000 writes and 30,000 reads a second | A leader with three followers, session-based reads, an asynchronous copy in another region; old messages archived |
| International | 20,000 writes a second | 1,024 slots on 32 leader machines, each with followers; slots moved one at a time; giant chats split further; a global index for "my chats" |

## Failure modes

| Failure | How you notice | What to do |
| --- | --- | --- |
| Followers lag | "I changed it and it didn't change"; lag metric rising | Session positions; alarm on lag; move reports off the followers |
| Writes lost in a failover | Missing recent messages after a promotion | A synchronous follower where loss is unacceptable; promote the most advanced follower |
| Split brain | Two copies with different histories | Terms on every write; refuse older terms |
| A hot partition | One machine busy, the others idle | Split the hot key; move busy slots |
| A slow scatter-gather | p99 far above p50 | Global indexes for common lookups; fewer partitions per query |
| Mass movement when adding a machine | Hours of copying, cold caches | Rendezvous, a ring or slots; never `hash % n` |
| A stale map | Requests sent to the wrong machine | Versioned maps; "moved" replies; refresh on error |
| A follower that was forgotten | The leader's disk fills | Compare expected with connected; limit the log kept |
| Repair that feeds on itself | More machines "fail" after the cause has gone | Limit repair; stop and ask when many vanish at once |

## A mock interview: ten thousand telescopes

Forty-five minutes, shortened. The remarks between the lines say what the interviewer is weighing.

**Interviewer:** Amateur astronomers all over the world measure how bright stars are, and send the measurements to us. We store them and show them. How would you lay out the data?

**Candidate:** May I ask first what gets sent and how much of it?

**Interviewer:** There are 30,000 telescopes. On a given night a third have a clear sky. Each makes about 300 measurements an hour for six hours. A measurement is a star, a time, a brightness, the telescope and the number of the picture it came from.

**Candidate:** So 10,000 times 1,800, 18 million a night. At 200 bytes that's 3.6 gigabytes, and about 1.3 terabytes a year. Even if all ten thousand were working at the same moment, that's about 830 a second. What do people look at?

**Interviewer:** Mostly one star, its brightness over all the years. Perhaps 500 of those pages a second. Some researchers want every star in a patch of sky between two dates. And each owner wants to see what his telescope sent last night.

**Candidate:** Then I wouldn't split anything. That's one database with an index on star and time, one on telescope and time, and followers for the reads and for failures. It fits for ten years.

> Right, and it takes nerve, since the topic was obviously going to be splitting. The candidate computed first and let the numbers speak.

**Interviewer:** Fine. Next year three professional survey telescopes join. Each delivers 50 million measurements an hour, ten hours a night.

**Candidate:** That's 1.5 billion a night. 300 gigabytes a night, about 110 terabytes a year, call it 150 with indexes. Now storage decides, within weeks. Writes are 150 million an hour, 42,000 a second. That's over any single leader as well, unless they arrive in batches.

**Interviewer:** They do. One picture every few seconds, with tens of thousands of stars in it. There are some 300 million stars altogether, so each is seen about five times a night.

**Candidate:** All right. So we split. The measurements come night by night, and an old night never changes. I'd split by night. Today's part gets the writes, old nights can be compressed, and deleting is easy if we ever need it.

**Interviewer:** An astronomer opens the page of one star. Three years of data.

**Candidate:** She wants... one star, all nights. That's 1,095 parts for the most common request we have. No. I picked the key for the writes, and the writes weren't the problem, because they're batched. May I start again with the reads?

> This is the turn of the interview. Everyone chooses a wrong key sometimes. What counts is how fast the main question is held against it, and that the candidate names the reason for the mistake.

**Candidate:** Five hundred pages a second want one star. So the star should decide the place. If I hash the star, one page reads one part. Then a researcher's patch of sky with 40,000 stars is spread over every part, and so is every picture that comes in.

**Interviewer:** Is that bad?

**Candidate:** For the pictures not very. A picture of 70,000 measurements becomes 24 batches of 3,000, if I have 24 parts. For the patches it's a scatter to all parts. But stars have a natural neighbourhood: where they are in the sky. Suppose I divide the sky into tiles, five thousand of them, and the key is the tile and then the star. The page of one star still reads one part, because the star's position gives me its tile. A patch of sky is a few tiles. And a picture falls into two or three tiles, so into two or three batches.

> A key that comes from the subject and not from a list of standard answers. Notice that all three questions were checked against it in one breath.

**Interviewer:** Are the tiles equally big?

**Candidate:** In area, yes. In stars, no. Towards the Milky Way there might be fifty times as many. So I wouldn't hash tiles to machines and hope. I'd have a table from tile to machine and place them by load, and cut a tile in four if it's too heavy. With 5,000 tiles and a few dozen machines the table is small.

**Interviewer:** A survey telescope looks at the same field for ten minutes. All of its 14,000 measurements a second go to one tile.

**Candidate:** One tile, one leader. Is that too hot? With one transaction per measurement it would be. In batches, a picture every five seconds is 70,000 rows, 14 megabytes, written in a handful of transactions. The disk does 14 megabytes in no time. So 3 megabytes a second on one leader. I don't think I need to do anything.

> The reflex would have been to add a random number to the key, and every reader would have paid for it for ever. Two lines of arithmetic saved that.

**Interviewer:** How do you copy each part?

**Candidate:** What happens to the pictures after they've been measured?

**Interviewer:** The observatories keep them for sixty days.

**Candidate:** Then I can lose measurements and get them back. So the leader can confirm at once, and two followers follow asynchronously. If a leader dies, a follower takes over, we may have lost the last second, and we ask for that hour's pictures again. That requires that sending twice does no harm. Telescope, picture and star together are unique, so a second copy of a row is ignored.

**Interviewer:** Most people tell me they need a synchronous follower.

**Candidate:** If these were payments I'd say so too. Here the truth is the picture, and we can go back to it. I'd rather spend the money elsewhere. If somebody shortened the sixty days to one, I'd change my mind.

> Strong. The choice follows from what a loss would cost, and the candidate says which fact would overturn it.

**Interviewer:** So how many machines?

**Candidate:** 150 terabytes a year. If we keep three years ready, 450, at 20 a machine that's 23 parts, say 24, times three copies: 72 machines.

**Interviewer:** We're a university.

**Candidate:** Hm. What gets read? I'd guess that people look at the whole curve of a star, all years, but at low resolution, a few thousand points on a screen. So for data older than a year I'd keep one compressed file per tile and month in object storage, and in the database only a daily average per star. That's one row per star and night instead of five, and small ones. Then the cluster holds one year: eight parts, 24 machines. I would check with the log how often anybody zooms into an old night.

**Interviewer:** Machine 5 needs replacing during the season. How?

**Candidate:** Its tiles have followers elsewhere. I make those the leaders, one tile after another, then fill the new machine as a follower: copy the rows, and replay the log from the position at the *beginning* of the copy. When it's level, it can lead again. Clients have a cached table of tiles, and a machine that no longer leads a tile answers "moved".

**Interviewer:** You've mentioned followers for a tile on different machines. Which ones?

**Candidate:** Different racks, first of all. I'd also avoid that every tile picks its own random trio. With 5,000 tiles on 24 machines, nearly every possible trio would be in use, and then almost any three machines dying together lose something. I'd allow a few dozen trios.

**Interviewer:** Suppose I'm the owner of a small telescope in Chile. I want to see what I sent last night.

**Candidate:** That's the question I've neglected. His 1,800 measurements are spread over some dozens of tiles. If I ask all eight parts, each uses a local index on telescope and time. How many owners look?

**Interviewer:** Each of the ten thousand, once in the morning.

**Candidate:** Ten thousand a day, eight lookups each, that's one a second. Scatter-gather is fine. If it were on every page, I'd keep a second copy by telescope.

> Once more a rate was asked for before a mechanism was offered. A second copy would not have been wrong, only unnecessary.

**Interviewer:** Last question. What would you build in the first month, before the survey telescopes arrive?

**Candidate:** Still one database. But with the tile in every row and every query, and a table of tiles that all point to the same machine. Then the split is a matter of moving tiles. And I'd ask the survey people for one night of data, to replay it, because everything I've said about batches rests on one sentence of yours.

Judged as a whole: one wrong turn, which the candidate noticed when asked a single question. The numbers came early and were used to say "no" twice, to splitting at first and to spreading a hot tile later. What a stricter interviewer might miss is monitoring, and a word about what readers see while a follower is late. There were five minutes left for neither.

### What to say in an interview

Start from what runs out: storage, writes or reads, with numbers. Copy for reads and survival; split for size and writes. For copies, say whether writes wait for a follower and what a failover could lose, and how you will keep people seeing their own changes. For splitting, name the key and check it against the two tests: even load, and things read together kept together. Say how keys map to machines and what moves when you add one. Then name the hot key and the cross-partition question, and how you will handle each. Mention what you tried before splitting.

## Questions an interviewer may ask you

**Why not split by user instead of by chat?**
Because a chat's messages are read together by every member. Split by sender, one chat's messages would be on as many machines as it has members, and opening a chat would be a scatter-gather. Splitting by chat keeps the common read on one machine; "my chats" becomes the cross-partition question, which a global index answers.

**How do you add a machine without downtime?**
Use slots or rendezvous hashing so only about $1/(n+1)$ of the data moves. Move one slot at a time: copy a snapshot, stream changes, pause writes to that slot for a moment, switch the versioned map, resume. Clients with an old map get a "moved" reply and refresh.

**A follower in another region is two minutes behind. What breaks?**
Reads served there show two-minute-old chats, and if the primary region failed now, two minutes of messages would be lost on promotion. Find the cause, often a long query or a slow link. Meanwhile, sessions keep each person's reads on copies that have their writes, and the recovery promise should say "up to a few seconds of loss", not "none", unless a synchronous copy exists.

**When would you use a leaderless store?**
For simple keyed data that must accept writes even when several machines are down, such as reaction counts or presence, where a merged or slightly old answer is acceptable. Not for messages that must appear in a clear order, or for anything that needs transactions.

**The leader waits for a synchronous follower. Can I read my own writes from that follower?**
Not necessarily. "Synchronous" usually means that the follower has the change safely on disk. It may be applied, and become visible, a moment later. Either ask for confirmation after applying, which makes every write wait for the follower's replay, or carry the log position and let the read wait for it.

**Three copies or five?**
Three survive one loss, and during maintenance none. Five survive two, so that one machine can be updated while another fails. Five also cost two-thirds more storage and traffic. A common mixture is five small voters that decide who leads, and three copies of the bulky data.

**Would splitting make a slow query faster?**
Only one that reads a lot of data and can be done in pieces, such as a sum over all chats, where 32 machines each do a part. A slow lookup of one chat is exactly as slow on a smaller machine with less data, apart from the better chance that its index fits in memory. Look at the query plan first.

**Can the splitting key be changed later?**
Yes, at the price of building the whole data set a second time. Create a second cluster with the new key, copy and replay into it as for a slot, compare, and move the readers over kind by kind. It takes months, and for that time you pay for both. This is why an afternoon spent replaying a log against candidate keys is so well spent.

**Why not buy a database that splits itself?**
Often you should. Several relational databases split ranges, move them, elect a leader per range and run transactions across them. They remove the machinery of this chapter from your code. They do not remove its physics: a transaction across ranges still costs round trips, ascending keys still make one range hot, and a query without the key still asks everyone. You must choose keys with the same care, and you need people who can operate the thing.

**What do you do about a change to the schema on 32 parts?**
Expect that they are in different states for a while. First add the new column everywhere, empty and optional. Then release the program that writes both forms, then fill in the old rows part by part, then read the new form, and only at the end remove the old. A list shows which part is at which step. A program that insists on the same schema everywhere turns a five-minute change into an outage.

**The configuration service that holds the map is down. What now?**
Reads and writes go on with the maps that clients and machines have remembered. No slot can move and no new leader can be elected, so a second failure during that time would hurt. Program clients so that they need the service only when they start or are told "moved", and let them keep the last map on disk, so that a restart does not depend on it either.

**Where should the nightly report run?**
On a follower of its own, which may fall behind and is never promoted. On a follower that serves readers it causes lag; on the leader it competes with writes. If reports span all parts, feed a separate analytical store from the logs, and accept that it is a few minutes old.

**How would you split a table that has two natural keys, such as buyers and sellers?**
Choose the one under which a change must be atomic, and keep a derived copy under the other. For a marketplace, an order might live with the buyer, and a feed driven by the change log writes a shorter version under the seller, some seconds later. Both can then read their list from one part. Never write the two from the application with two separate requests, since one of them will fail some day; Chapter 3 shows the outbox that avoids it.

**How many followers can one leader have?**
For the network, many: 2,000 changes a second at 1.5 KB is 3 MB a second for each follower. The limits come earlier elsewhere. Every follower repeats every write, so it adds reading capacity and none for writing, and each one is another machine to update and watch. Beyond five or so, let some followers copy from another follower, and accept that those are later by one more step.

**A member asks for all her data to be deleted. Where do you look?**
Everywhere the data was copied to, which is why somebody should keep the list. On the parts: her messages lie in as many parts as she has chats, so the global index of "her chats" is needed first and deleted last. Followers repeat the deletion by themselves. Search, caches and the reporting store have to be told. Backups cannot be edited, so they are kept for a stated time, and the list of deleted members is applied again after every restore. Write down which of these are finished, with a date for each.

**Should every small service get its own split database?**
No. Splitting by *function*, chat here and billing there, is usually the first and cheapest split, and it follows the borders between teams. Within a function, one leader with followers is enough until the numbers say otherwise. Most tables never grow past one machine.

**How do you know which copy is right when two differ?**
With one leader, the leader's, and the follower is rebuilt. With several leaders or none, compare versions: if one contains the other's history, it is newer; if neither does, both are right and must be merged. Compare fingerprints of ranges at night, as described in Chapter 3, so that you find the difference before a user does. And ask *why* they differ, since a follower that differs once will do so again.

**What does it mean for a write to be "in doubt", and who resolves it?**
In a two-phase commit, a part that has voted yes and heard nothing since. Only the coordinator's record can resolve it. An operator who forces a decision by hand may commit on one side what was undone on the other, so the tool should show the coordinator's record before it offers the button.

## Exercises

1. Pick a splitting key for a library system with 5,000 branches. Which questions become harder?
2. With 10 machines and `hash % machines`, roughly what share of keys moves when you add one more?
3. Three copies, writes confirmed by two, reads from one. What is the chance a read straight after a write misses it? What would you change to make it zero?
4. A leader confirms writes before any follower has them. Lag averages 300 ms and writes run at 1,500 a second. About how many confirmed writes are lost if the leader dies?
5. Sam's session has `seen = 57`. Follower A has applied 55, follower B 60, and the leader is at 61. Which copies may serve Sam's next read, and what is `seen` afterwards if B answers?
6. Each of 32 partitions answers within 50 ms 99.5% of the time. What share of queries that ask all 32 take longer than 50 ms?
7. A leader writes 1,500 changes a second. A follower can apply 2,100. It is stopped for 20 minutes. How far behind is it at the end of the stop, how long until it is level, and how far behind is it when half of that time has passed?
8. Five copies have logs that end with these entries, written as (term, length): A (4, 9), B (4, 8), C (3, 11), D (4, 9), E (2, 5). Which of them can win an election if all five can be reached? Which if only B, C and E can reach each other?
9. For each pair of version vectors, say which is newer or whether they conflict: (a) `{"lyon": 2}` and `{"lyon": 2, "osaka": 1}`; (b) `{"lyon": 3, "osaka": 1}` and `{"lyon": 2, "osaka": 4}`; (c) `{}` and `{"osaka": 1}`; (d) `{"lyon": 1, "osaka": 0}` and `{"lyon": 1}`.
10. Machines differ: `db1` has twice the disk of the others. Change rendezvous hashing so that each machine gets keys in proportion to a weight, and still only the necessary keys move when a weight changes.
11. Redis Cluster lets a caller force several keys into one slot by putting the same text in curly brackets: `{812}:members` and `{812}:messages`. Write the function that chooses the text to be hashed, and say when this feature is dangerous.
12. Twelve machines hold 1,024 slots with three copies each. Three machines die at the same moment. Compare the chance of losing a slot for fixed threes with that for fully scattered copies.
13. Members move between clubs that live on different parts. Give the order of steps, say what can be seen after each, and what happens if the program dies between them and is started again.
14. A team's identifiers begin with the time in milliseconds, and the messages are split by *ranges* of the identifier. What goes wrong, and which two repairs would you offer?

### Answers

**1.** Split by branch: a branch's loans, stock and members are read together and the load is spread over 5,000 keys, with the central library as the likely hot one. Harder questions: searching the catalogue across all branches (keep a separate search index), a member who borrows from several branches (their loans span partitions, so keep a global index by member), and moving a book between branches (two partitions in one change, so use a chain of steps with compensation).

**2.** About $10/11$, or 91%. A key keeps its machine only if its hash gives the same remainder by 10 and by 11, which happens for about one key in 11.

**3.** The write is on two of three copies; a read from one copy misses with probability $1/3$. Read from two copies instead: $w + r = 4 > 3$, so the sets always overlap. Or wait for all three on write, at the price of blocking when any copy is down.

**4.** About $1{,}500 \times 0.3 = 450$ writes, those confirmed but not yet sent.

**5.** Follower B, which has applied 60. Follower A, at 55, is behind Sam's 57 and is skipped. The leader could always answer, but `Session` uses it only when no follower has caught up. After B answers, `seen` is 60, so Sam's later reads also need a copy at 60 or beyond.

**6.** $1 - 0.995^{32} \approx 0.148$, about 15%: a one-in-200 delay on each partition becomes nearly a one-in-seven delay for the whole query.

**7.** At the end of the stop it is 20 minutes behind, which is 1.8 million changes. The spare speed is 600 a second, so it needs $1{,}800{,}000 / 600 = 3{,}000$ seconds, 50 minutes. The backlog shrinks evenly, so after 25 minutes 900,000 changes are left, and it is 10 minutes behind. Its *readers* see something odd meanwhile: for them, time runs at 1.4 times its normal speed.

**8.** Compare the term first, then the length. The order from newest is A and D (equal), B, C, E. C is long but its last entry is old. With all five reachable, A and D can win with five votes each if they stand alone. B gets votes from itself, C and E, which is three, so B can win as well. C gets its own and E's: no. E: no. If only B, C and E can meet, B wins with three. Can that lose a confirmed write? The ninth entry of A and D is on two copies only, so it was never confirmed by a majority, and may be lost.

**9.** (a) The second is newer. (b) Conflict: the first has a change from Lyon that the second lacks, and the second has three from Osaka. (c) The second is newer. (d) The same: a missing place counts as zero.

**10.** Turn each score into a number between 0 and 1, and give a machine with weight $w$ the value $-w / \ln(\text{score})$. The highest value wins.

```python
def owner_by_weight(weights, key):
    """Rendezvous hashing for unequal machines: `weights` maps each machine to its share, such as {"db1": 2, "db2": 1}."""
    def bid(machine):
        between_0_and_1 = (score(machine, key) + 0.5) / 16 ** 12
        return -weights[machine] / math.log(between_0_and_1)

    return max((machine for machine in weights if weights[machine] > 0), key=bid)
```

For weights 2, 1, 1 and 1 and 50,000 keys, `db1` gets 40% and the others 20% each, as they should. When its weight falls from 2 to 1, its own value falls for every key and nobody else's changes, so keys only leave `db1`. Adding a second name, `db1b`, for the same machine would also have worked for a weight of exactly 2.

**11.** Hash only the text between the first `{` and the next `}`, if there is any between them; otherwise the whole key.

```python
def hashed_part(key):
    """The part of a key that decides its slot: the text in the first {...}, unless that is empty or missing."""
    start = key.find("{")
    end = key.find("}", start + 1)
    return key[start + 1:end] if start >= 0 and end > start + 1 else key
```

It makes changes to both keys possible in one step, since they share a slot. It is dangerous when the bracketed text has few values or one very popular one. Put `{clubs}` into every key, and everything lives in a single slot on a single machine, whatever the size of the cluster.

**12.** There are $\binom{12}{3} = 220$ possible trios. In fixed threes, 4 of them hold data, so the chance is $4/220 \approx 1.8\%$. Scattered, 1,024 slots choose among only 220 trios, so practically all are in use, and the loss of any three machines loses something: about 99%. In a small cluster scattering is not a small risk but nearly a certainty.

**13.** First add the member to the new club, with a number for the transfer; then remove him from the old one, naming the same number; then mark the transfer as finished. After the first step he is in both clubs, after the second only in the new one. If the program dies, it starts again from the first step, and because each step first looks whether this number was already applied, nothing happens twice. The transfer's own record, on the part of the old club, says that something is unfinished, and a job looks for records older than a minute. If the new club refuses him, for example because it is full, nothing has been removed yet and the transfer is simply cancelled.

**14.** All new messages belong at the end, so they all go to the last range, on one machine. Cutting the range does not help, because the hot end moves with it. Either put the chat in front of the identifier, so that writes are spread over as many places as there are active chats, and "this chat, newest first" remains one short run. Or, if questions really are about time across all chats, put a number from 0 to 15 in front, computed from the identifier, and read the sixteen runs side by side. The first is right for the app; the second suits a log of events.

## Summary

Copy data to serve more reads and survive the loss of a machine; split it when it is too big or too busy for one. And before any of this, try the cheaper steps: a bigger machine, indexes, a cache, read copies and archiving.

A leader streams its log to followers. Decide per kind of write how many must confirm it, by what a lost write would cost, and keep one follower to spare, or the slowest sets your pace. Followers lag, and recover only with the speed they have to spare. Keep promises per person, their own writes and no going backwards, by remembering a log position.

Replace a silent leader after about as long as a switch takes. Let a majority choose it, and let voters refuse a candidate whose log is older than theirs. Fence the old one with terms before the new one starts. Overlapping reads and writes find finished writes, and promise nothing about unfinished ones.

Choose a splitting key that spreads load and keeps together what is read together, and test it by replaying a day of traffic. Map keys to machines with a method that moves little when machines change. Many small slots can be balanced; they do not balance themselves. A single hot key must be split by hand. Spread the copies of a part over racks, and let them share only a few groups of partners.

Move a slot by copying its rows and replaying the log from the moment the copy *began*. Let machines refuse what they no longer hold, and version the map. Use global indexes for common questions across parts, cursors for long lists, and keep transactions inside one part where you can.

Limit what automatic repair may do. Count the machines that claim to lead, compare the followers you expect with those you have, restore all parts to one moment, and practise the switch every month. When you must split, introduce the map first, with every slot still on one machine, and go on in small steps, each of which can be undone.
