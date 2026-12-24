# 06. Splitting and Copying

There are two ways to spread data over many machines. *Copying* puts the same data on several of them, which helps with failures and with reads. *Splitting* puts different data on each, which helps with size and with writes. Large systems use both.

The running example is a messaging app for amateur sports clubs: 2 million members active on a typical day, in 300,000 club chats, sending about 40 million messages a day. Match days are busy, and on a Saturday afternoon the app takes about 2,000 new messages a second and 30,000 reads a second. A message with its details is about 1 KB. These numbers are illustrative.

## What runs out first

Compare the app's needs with the planning values for one database server in Chapter 2, Rough Numbers. Writes at 2,000 a second are within the 1,000 to 10,000 a single server can take. Reads at 30,000 a second are near the top of its 10,000 to 50,000. Storage is the problem: 40 million messages of 1 KB is 40 GB a day, about 15 TB a year before indexes, and a server holds a few tens of TB at most. Within a year or two, the data will not fit on one machine, however fast it is.

Each limit has its own cure. More reads than one machine can serve: copy the data and spread reads over the copies. Too much data or too many writes for one machine: split it, so each machine holds and writes only part. Surviving the loss of a machine needs copies whatever the load. Figure 1 shows the three arrangements.

![Three panels: copying, where three machines each hold messages A to F; splitting, where three machines hold A-B, C-D and E-F; and both, where each part has a leader and two followers](06-copy-vs-split.svg)
<p align="center">Figure 1: Copying, splitting, and the usual combination of the two</p>

## Copying: one leader and its followers

The common setup has one leader that takes writes and several followers that repeat them. The leader records every change in its log, the same write-ahead log it uses to survive crashes, and streams that log to the followers, which apply the changes in the same order. Any copy can answer reads; only the leader accepts writes.

The main choice is when the leader tells the writer "done":

| Mode | The leader confirms a write | Write latency | If the leader dies | If a follower is down |
| --- | --- | --- | --- | --- |
| Asynchronous | At once | Lowest | Writes not yet sent are lost | No effect |
| Synchronous to all | After every follower has it | Set by the slowest follower | Nothing lost | Writes stop |
| Semi-synchronous | After one follower has it | One round trip more | Nothing lost, if that follower survives | Another follower takes its place |

A follower in the same data centre adds about half a millisecond, which is usually worth it. A follower in another region on the same continent adds about 30 ms to every write, so it is usually asynchronous and serves as a disaster copy.

### Copies fall behind

Followers are usually a little late, and that leads to a familiar complaint: "I changed my name and the page still shows the old one."

The gap is called *replication lag*. It is usually milliseconds, but it grows to seconds when the leader is busy, and to minutes when a follower is running a long report or recovering from a restart. You rarely need to make every follower up to date. It is enough to keep a few promises:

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

Figure 2 traces it. Sam renames himself, which is position 41 in the log. Follower 1 has applied up to 39 and follower 2 up to 41. A read sent to a random follower could go to follower 1 and show the old name. Sam's session has `seen = 41`, so follower 1 is skipped. In the tests, four people writing and reading through three randomly lagging followers saw an older value than their own last write in about one read in ten when reads went to random copies, and never with sessions.

![Log positions 36 to 42 on the leader and two followers; follower 1 has applied up to 39, follower 2 up to 41. Sam's rename is position 41. A random read may hit follower 1 and show the old name; the session read, needing 41, skips it](06-lag-timeline.svg)
<p align="center">Figure 2: A session remembers the newest position it has seen and skips copies that are further behind</p>

In a real system the position travels with the person, in a cookie or the app's state, and each follower reports how far it has applied. If every follower is far behind, the session falls back to the leader, which also gives a natural alarm: a rising share of reads served by the leader means the followers are lagging.

### When the leader fails

If the leader fails, a follower takes over. Any writes it had not received yet are lost, unless the leader waited for at least one follower before confirming them. Waiting is slower. Choose according to what a lost write would cost.

The steps are: notice the failure, usually by missed heartbeats over a period such as 10 seconds; choose the follower that has applied the most; tell every client and follower about the new leader. Too short a period causes needless failovers during a brief pause; too long means seconds of failed writes. With asynchronous copying, lag of 200 ms at 2,000 writes a second means about 400 confirmed messages vanish. For chat that might be tolerable; for payments it is not, which is why databases holding money use at least one synchronous follower.

The dangerous case is an old leader that was only paused, not dead, and comes back still believing it leads:

| Time | Old leader (term 7) | New leader (term 8) | Followers |
| --- | --- | --- | --- |
| 1 | Pauses for 15 seconds | | |
| 2 | | Promoted; sends writes as term 8 | Accept them, and now expect term 8 |
| 3 | Wakes, sends a write as term 7 | | Refuse it: term 7 is older than 8 |

Two leaders accepting writes at once is called *split brain*, and it leaves two histories that cannot both be right. The guard is a *term* number that rises at every failover and travels with every write; anything carrying an older term is refused. It is the same idea as the attempt number in Chapter 5, Work That Can Wait, which stopped a worker whose lease had expired from finishing a job.

### Other ways to copy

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

## Who keeps which key?

The simplest rule is `hash(key) % machines`. Its weakness shows when the number of machines changes, because nearly every key gets a new home.

A better rule is to let every machine bid for every key. Hash the key together with each machine's name, and the highest score wins. When a machine leaves, only its own keys move, since the winners of all the other contests are still there. This is called rendezvous hashing.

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

For 50,000 chat ids going from 10 machines to 11, the remainder rule moves 91% of them; rendezvous hashing moves 9%, all onto the new machine. With the remainder rule, a key stays put only if its hash leaves the same remainder by 10 and by 11, which happens for about one key in 11. Moving 91% of 15 TB to add one machine is not a plan. Figure 3 shows 20 keys going from four machines to five.

![Twenty keys placed on four machines and then five. With the remainder rule most keys change machine; with rendezvous hashing only the few that the new machine wins move](06-moved-keys.svg)
<p align="center">Figure 3: Adding a fifth machine. Shaded keys change owner</p>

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

A machine's points come from hashing `db3#0`, `db3#1` and so on. `positions` is kept sorted, so finding a key's owner is a binary search for the first point after the key's position; the `%` wraps past the last point back to the first, which closes the ring. The TypeScript version reuses `createHash` from the listing above, writes the binary search out by hand, and gives the same owners as the Python version. Figure 4 shows a small ring.

![A circle with points for machines A, B and C scattered round it; key k1 belongs to the next point clockwise, a B point; adding machine D's points takes over only the arcs just before them](06-ring.svg)
<p align="center">Figure 4: Each key belongs to the next machine point clockwise</p>

With ten machines and 50,000 keys, one point each leaves the busiest machine with 2.4 times its fair share and the quietest with almost none. Ten points each gives 1.37 and 0.61; a hundred gives 1.08 and 0.90. Adding an eleventh machine with 100 points moved 11% of the keys, close to the ideal of one in eleven.

Many databases use a third method: a fixed number of *slots*, say 1,024, with `hash(key) % 1024` choosing the slot and a small table saying which machine holds each slot. The slot count never changes, so keys never change slot; adding a machine means moving some whole slots to it and updating the table. The table also lets an operator move a busy slot on purpose.

| Method | Finding the owner | Moved when going from 10 to 11 | Notes |
| --- | --- | --- | --- |
| Remainder, `hash % n` | One hash | About 91% | Only if the count never changes |
| Rendezvous | One hash per machine | About 9% | Simple; also names the copies |
| Ring with virtual nodes | One hash and a binary search | About 9% | Needs many points per machine |
| Fixed slots and a table | One hash and a lookup | The slots you choose to move | The table must be shared and versioned |
| Ranges and a directory | A binary search over ranges | Only split or moved ranges | Keeps range queries |

## Moving data without stopping

Whatever the method, the map from slots or points to machines must be shared. It usually lives in a small, strongly consistent configuration service, with a version number. Clients cache it; a machine that receives a request for a slot it no longer holds replies "moved, the map is now version 18", and the client refreshes.

Moving a slot while it is in use follows a pattern. Copy a snapshot of the slot to the new machine. Then stream the changes made since the snapshot, using the same log position idea as followers. When the new machine is only moments behind, pause writes to that slot for a second, apply the last changes, switch the map, and resume. Delete the old copy later. A 200 GB slot copied at a throttled 200 MB/s, leaving room for live traffic, takes about 17 minutes plus catch-up. Move one slot at a time, and never while a machine has just failed, when the cluster is already short of capacity.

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

Transactions across partitions are harder still. Moving a member from one club's records to another's may touch two machines, which needs either a *two-phase commit*, where a coordinator asks both to prepare and then tells both to commit, at the cost of blocking if the coordinator fails, or a chain of jobs with compensation, as in Chapter 5. Better to choose the key so that most transactions stay inside one partition. Uniqueness across partitions, such as usernames, needs its own table partitioned by the unique value itself, so the check is one lookup.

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

## Working out the numbers

Put the pieces together for the national stage. Suppose one copy comfortably serves 12,000 reads a second, which keeps it near the 60% utilisation Chapter 2 recommends; this figure is illustrative. Match-day reads of 30,000 a second then need three copies' worth of reading. That is where the leader and three followers in the table that follows come from: the followers carry the reads, and the leader takes the writes and the reads that sessions send back to it, with enough room left to cover for a follower that is being restarted or rebuilt.

How many reads come back to the leader depends on lag. A session falls back to the leader only when no follower has applied that person's latest position. With lag around 50 ms and people reading a few seconds after they write, that is rare. If lag grows to 5 seconds, most reads straight after a write go to the leader, which can tip it over just when it is busiest. The share of reads served by the leader is therefore worth an alarm of its own.

Storage per copy is the year's 15 TB plus indexes, say 20 TB, near the top of what one machine holds. Archiving messages older than a year keeps it there instead of growing.

At ten times the national numbers, 20,000 writes a second and about 150 TB of new data a year, one leader is no longer enough. Split into 1,024 slots on 32 leaders, each takes about 625 writes a second and under 5 TB of new data a year, both comfortable. Each slot then gains about 150 GB a year, so moving one at 200 MB/s takes about 12 minutes. A 33rd machine should take over 31 slots, which is about six hours of moving, one slot at a time, while the cluster keeps serving.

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

## What to say in an interview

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

## Exercises

1. Pick a splitting key for a library system with 5,000 branches. Which questions become harder?
2. With 10 machines and `hash % machines`, roughly what share of keys moves when you add one more?
3. Three copies, writes confirmed by two, reads from one. What is the chance a read straight after a write misses it? What would you change to make it zero?
4. A leader confirms writes before any follower has them. Lag averages 300 ms and writes run at 1,500 a second. About how many confirmed writes are lost if the leader dies?
5. Sam's session has `seen = 57`. Follower A has applied 55, follower B 60, and the leader is at 61. Which copies may serve Sam's next read, and what is `seen` afterwards if B answers?
6. Each of 32 partitions answers within 50 ms 99.5% of the time. What share of queries that ask all 32 take longer than 50 ms?

### Answers

**1.** Split by branch: a branch's loans, stock and members are read together and the load is spread over 5,000 keys, with the central library as the likely hot one. Harder questions: searching the catalogue across all branches (keep a separate search index), a member who borrows from several branches (their loans span partitions, so keep a global index by member), and moving a book between branches (two partitions in one change, so use a chain of steps with compensation).

**2.** About $10/11$, or 91%. A key keeps its machine only if its hash gives the same remainder by 10 and by 11, which happens for about one key in 11.

**3.** The write is on two of three copies; a read from one copy misses with probability $1/3$. Read from two copies instead: $w + r = 4 > 3$, so the sets always overlap. Or wait for all three on write, at the price of blocking when any copy is down.

**4.** About $1{,}500 \times 0.3 = 450$ writes, those confirmed but not yet sent.

**5.** Follower B, which has applied 60. Follower A, at 55, is behind Sam's 57 and is skipped. The leader could always answer, but `Session` uses it only when no follower has caught up. After B answers, `seen` is 60, so Sam's later reads also need a copy at 60 or beyond.

**6.** $1 - 0.995^{32} \approx 0.148$, about 15%: a one-in-200 delay on each partition becomes nearly a one-in-seven delay for the whole query.

## Summary

Copy data to serve more reads and survive the loss of a machine; split it when it is too big or too busy for one. A leader streams its log to followers, and you choose whether writes wait for a follower according to what a lost write would cost. Followers lag, so keep promises per person: their own writes, and no going backwards, by remembering a log position. Fence failovers with terms. Choose a splitting key that spreads load and keeps together what is read together, map keys to machines with a method that moves little when machines change, and move slots carefully with a versioned map. Split hot keys further, answer cross-partition questions with global indexes, and keep transactions inside one partition where you can. And before any of this, try the cheaper steps: a bigger machine, indexes, a cache, read copies and archiving.
