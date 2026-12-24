# 03. Choosing Where Data Lives

Services can be rewritten in a week. Data stays for years. Choose its home by looking at the questions you will ask of it, not at which database is popular.

A wrong choice is expensive to undo. Moving a live system to another database means copying years of records while the old store keeps changing, and switching every reader and writer over without a gap. This chapter shows how to describe what your data needs, what each kind of store does well and badly, what goes on inside them, and how to keep several copies of the same facts from drifting apart.

The running example is a chain of repair shops for household things: kettles, lamps, radios. The chain, the other organisations, their numbers and the incidents are all invented. Output shown from code is real. It comes from the listings printed here, run with Python 3.14 and SQLite 3.53; other versions may count a few steps more or fewer.

## How to read this chapter

The chapter starts with one database on one machine and only later adds others. Each stretch can be read alone.

| Stretch | Sections | You will be able to |
| --- | --- | --- |
| Deciding | From "Begin with the questions" to "Shaping the tables" | Turn a conversation into four lists, and the lists into tables |
| Being right | "What two transactions can see of each other" and "What saved means" | Say which races each isolation level allows, and what survives a power cut |
| Being quick | "Indexes are a trade" to "When the planner says no" | Design one index for a whole question, count its work, and explain why the database ignores it |
| Other stores | "Key-value stores" to "A way to choose" | Say what each kind gives up, and roughly what it costs inside |
| Several stores | "Copying data on purpose" and "One source, many views" | Feed copies that cannot silently drift, and find the row that differs |
| Judgement | Five case studies, eight surprises, four incidents | Reach different answers for different organisations |
| Practice | Running, moving, costs, a mock interview, questions, exercises | Operate a store, leave one, and defend a choice |

On a first reading take the first stretch, "Indexes are a trade", "A way to choose" and two case studies. On a second, run the listings and change their numbers. The night before an interview, read "One index for a whole question", "Failure modes", the mock interview and the questions.

## Begin with the questions

List the reads and writes the product needs, with how often each happens. A repair shop might have:

| Question | How often | Needs |
| --- | --- | --- |
| What is the status of this repair? | Constantly | Lookup by one key |
| Which repairs are late today? | A few times an hour | Filter and sort |
| Did we take payment and close the job together? | Every repair | Both or neither |
| Find the customer with the green kettle | Now and then | Text search |

The third row is a transaction, and the second is a range query. A relational database does both well, and the first row is easy for anything. Text search can be added later from a copy of the data.

The question list is one of four short lists worth writing before choosing anything:

| List | For the repair shop |
| --- | --- |
| **Questions**, with rates | The four above. For a chain of 40 shops, "late today" runs about 160 times an hour and status checks about 50,000 times a day |
| **Rules that must always hold** | A repair is closed only if it is paid. Stock never goes below zero. A payment belongs to exactly one repair |
| **Sizes** | A repair is about 1.5 KB with its notes; each has three 2 MB photos |
| **Growth** | 40 shops take in 1,200 repairs a day, about 440,000 a year: under 1 GB of rows, but 2.6 TB of photos |

A rule that must always hold is called an *invariant*. Invariants matter most, because they decide where transactions are needed. The sizes matter next, because they split the data into two very different kinds: small, structured, often-queried records, and large files that are written once and fetched whole. The rates are, for this business, small: 50,000 status checks a day is less than one a second on average. A single database will cope for years. That is a fine conclusion to reach, and the rest of this chapter shows how to reach the other conclusions when the numbers are different.

### Weigh each question

A rate on its own ranks the questions badly. What a store feels is the rate multiplied by the rows it must look at. Take the chain after its first year, with 440,000 repairs in the table, and suppose for a moment that nothing has been done to help any question.

| Question | An hour | Rows looked at each time, unaided | Rows an hour | Rows needed for the answer |
| --- | --- | --- | --- | --- |
| Status of one repair, by its number | 2,100 | 1 | 2,100 | 1 |
| Late today, in one shop | 160 | 440,000 | 70 million | about 25 |
| Repairs mentioning a green kettle | 2 | 440,000 | 880,000 | about 10 |
| Average repair time per shop, last month | 0.01 | 440,000 | 4,400 | 36,000 |

The status checks are the most frequent and hardly matter. The late list, thirteen times rarer, is nearly all the work: 19,500 rows looked at every second, all day, to print lists of 25. The last two columns, compared, say what to do. Where they differ by a factor of thousands, the data is in the wrong order for the question, and an index or a copy arranged differently will help enormously. Where they are close, as in the monthly report, no index can help much, because the answer really is made of that many rows. The only remedies are to read them faster, to read them elsewhere, or to add them up in advance.

Ask two more things of every row in such a table. How old may the answer be? The monthly report may be a day old, which allows it to run on a copy. And who is waiting? A person at a counter with a customer in front of them, or nobody. A question asked twice an hour by someone who is waiting deserves more care than one asked a thousand times by a program that is not.

## What each kind is good at

- **Relational** databases handle related records, transactions and questions you have not thought of yet. They are a sound default.
- **Key-value** stores answer "give me the thing with this name" at very high rates, and little else.
- **Document** stores keep a nested record in one place, which suits data that is read and written as a whole.
- **Wide-column** stores take in huge volumes of writes, provided you know your queries up front.
- **Object storage** keeps large files cheaply. Put photos there and their details in a database.
- **Search indexes** find words and rank results. Treat them as a copy that can be rebuilt.
- **Columnar** stores add up a few columns over millions of rows. They too are fed copies.

The sections below take each in turn, starting with the default.

## Relational databases

A relational database stores data as tables of rows, each row with the same named columns. Rows point at each other through keys, and a query language, SQL, can join tables together to answer questions nobody planned for. Two features make it the default for records that matter.

The first is *constraints*: rules the database itself enforces on every write, whatever program is writing. The second is *transactions*: a group of changes that take effect together or not at all. Transactions are usually described by four properties, ACID. *Atomic*: all or nothing. *Consistent*: every constraint holds afterwards. *Isolated*: transactions running at the same time do not see each other's half-finished work. *Durable*: once confirmed, the change survives a crash.

Here is the repair shop's core, using SQLite, which ships with Python:

```python
import sqlite3
from contextlib import contextmanager

SCHEMA = """
create table repairs (
    id        integer primary key,
    shop      text    not null,
    customer  text    not null,
    item      text    not null,
    due_date  text    not null,          -- 'YYYY-MM-DD', so text order is date order
    status    text    not null default 'open' check (status in ('open', 'ready', 'closed')),
    note      text    not null default '',
    version   integer not null default 0
);
create table payments (
    repair_id integer primary key references repairs (id),
    amount    integer not null check (amount > 0)       -- in pence
);
create table parts (
    name      text    primary key,
    stock     integer not null check (stock >= 0)
);
"""


def open_shop_db(path=":memory:"):
    db = sqlite3.connect(path, isolation_level=None, timeout=10)   # we begin and commit ourselves
    db.execute("pragma foreign_keys = on")
    if not db.execute("select 1 from sqlite_master where name = 'repairs'").fetchone():
        db.executescript(SCHEMA)
    return db


@contextmanager
def transaction(db):
    """Run a block of statements as one unit: all of them take effect, or none do."""
    db.execute("begin immediate")
    try:
        yield db
    except BaseException:
        db.execute("rollback")
        raise
    else:
        db.execute("commit")


def close_job(db, repair_id, amount):
    """Record the payment and close the repair together."""
    with transaction(db):
        closed = db.execute(
            "update repairs set status = 'closed' where id = ? and status = 'ready'",
            (repair_id,)).rowcount
        if closed != 1:
            raise ValueError(f"repair {repair_id} is not ready to close")
        db.execute("insert into payments (repair_id, amount) values (?, ?)", (repair_id, amount))


def take_part(db, name):
    """Take one part from stock. False if none are left; stock never goes below zero."""
    taken = db.execute(
        "update parts set stock = stock - 1 where name = ? and stock > 0", (name,)).rowcount
    return taken == 1
```

The schema states the invariants. `check (amount > 0)` refuses a zero payment, `check (stock >= 0)` refuses negative stock, `references repairs (id)` refuses a payment for a repair that does not exist, and the primary key on `payments.repair_id` refuses a second payment for the same repair. Dates are stored as `YYYY-MM-DD` text so that sorting the text sorts the dates.

`transaction` begins a transaction, runs the block, and commits; if anything in the block raises, it rolls back instead. `begin immediate` takes the write lock at the start, so two transactions cannot both read and then both try to write. `close_job` uses it to do two things as one: mark the repair closed, but only if it is currently ready, and insert the payment. If the payment insert fails, say because the amount is zero, the status change is undone too. The `rowcount` check turns "nothing matched" into an error, so closing a repair twice is refused rather than silently ignored.

### The lost update

`take_part` looks almost too simple. Compare it with the obvious approach of reading the stock, checking it, and writing it back. Two technicians each need the last washer:

| Time | Technician A | Technician B | Stock in the database |
| --- | --- | --- | --- |
| 1 | Reads stock: 1 | | 1 |
| 2 | | Reads stock: 1 | 1 |
| 3 | 1 > 0, writes 0 | | 0 |
| 4 | | 1 > 0, writes 0 | 0 |

Both technicians believe they have the washer. The database is happy, because 0 is a valid number, and the second write simply replaced the first. This is a *lost update*. The fix is to let the database check and change in one step: `update ... set stock = stock - 1 where ... and stock > 0`. The database applies such statements one at a time to each row, so the second technician's update finds the stock at 0, matches no row, and `take_part` returns `False`. Sixteen threads racing for five fuses through separate connections get exactly five successes.

Relational databases have limits. Writes usually go through one primary machine, so a very high write rate needs splitting, which Chapter 6, Splitting and Copying, covers. Changing the schema of a table with a billion rows takes planning, and a later section does some. Large files do not belong in rows. None of these limits is close for the repair chain.

## Shaping the tables

The chain's first shop kept everything in one spreadsheet. When it opened a second, somebody proposed to load the sheet into a database as it stood, one table with a column for each of its columns. Five of its lines show what would go wrong.

| Repair | Customer | Phone | Shop | Shop's phone | Part used | Part price |
| --- | --- | --- | --- | --- | --- | --- |
| 101 | Ada | 0700 | S02 | 0202 | hinge | 350 |
| 102 | Ada | 0700 | S02 | 0202 | fuse | 40 |
| 103 | Bram | 0711 | S02 | 0202 | hinge | 350 |
| 104 | Chidi | 0722 | S05 | 0505 | fuse | 40 |
| 105 | Ada | 0799 | S05 | 0505 | hinge | 380 |

Three kinds of trouble live in it. If shop S02 changes its number, three lines must change, and missing one leaves the shop with two numbers. If a new shop opens, there is nowhere to write its number until somebody brings in a kettle. If repair 104 is cancelled and its line deleted, the only record of Chidi's phone goes with it. These are called the *update*, *insert* and *delete anomalies*, and all three have one cause: a line that is supposed to be about a repair also states facts about shops, customers and parts.

The cure is to put each fact where it is stated once. The question to ask of each column is, "Which other column decides it?" A repair's number decides its customer. A shop decides its phone. When one column decides another, there is a *functional dependency*, and each group of columns decided by the same key wants a table of its own. That is the whole of *normalisation*, minus the numbered forms.

You can let existing data argue with you about it:

```python
def determines(rows, left, right):
    """Values of `left` seen with more than one value of `right`. Empty means: so far, left decides right."""
    seen = {}
    for row in rows:
        seen.setdefault(row[left], set()).add(row[right])
    return {value: sorted(found) for value, found in seen.items() if len(found) > 1}
```

On the five lines, `determines(sheet, "shop", "shop_phone")` returns an empty dictionary: the shop decides its phone. Two of the others are more interesting.

```text
customer -> phone       {'Ada': ['0700', '0799']}
part     -> part_price  {'hinge': [350, 380]}
```

Each exception is a question for a person. For Ada there are three possible answers: she has two phones, she changed her number and the old lines are wrong, or there are two Adas. The table design differs in each case, and no amount of staring at data settles which. In the shop's case it was the third, so customers got a number of their own, since a name decides nothing.

![One wide sheet with coloured groups of columns on the left, and on the right the four tables it becomes: shops, customers, repairs and part prices, with lines from each repair to the rows it refers to](03-one-sheet.svg)
<p align="center">Figure 1: One wide sheet states the shop's number three times. Split by what decides what, each fact is stated once</p>

Data can only disprove a dependency. An empty result on five lines, or on five million, means that no exception has turned up yet. Whether one *can* turn up is a fact about the business, and once you know it, a constraint makes it stay true.

### What was true on the day

The hinge is the other exception, and its answer is different: the price went up on 10 March. A part does decide its price, on any one day. The key is therefore the pair of part and date:

```python
PRICES = """
create table part_prices (
    part      text    not null,
    from_date text    not null,                -- the first day on which this price applies
    pence     integer not null check (pence > 0),
    primary key (part, from_date)
) without rowid;
"""


def price_on(db, part, day):
    """The price that applied on a day, or None if the part had no price yet."""
    row = db.execute("select pence from part_prices where part = ? and from_date <= ? "
                     "order by from_date desc limit 1", (part, day)).fetchone()
    return row and row[0]
```

With 350 from 1 January and 380 from 10 March, `price_on(db, "hinge", "2026-03-09")` gives 350 and the next day gives 380. The query is one step backwards from a point in a sorted list, so a hundred years of prices would cost no more to search than one. (`without rowid` tells SQLite to keep the rows themselves in the order of the primary key.) Next month's price can be typed in today, and it takes effect by itself at midnight.

Storing only `from_date`, and no end date, is deliberate. With both, somebody can enter prices that overlap or leave a gap, and you need another rule to forbid it. With one, each price lasts until the next begins, and neither mistake can be written down. A design in which a wrong state has no way of being expressed is worth more than a check that catches it.

Ask of every column that changes: will anyone want to know what it *used* to be? For prices, addresses on invoices, and who was responsible on a certain day, the answer is yes. For a phone number it is usually no, and an overwritten column will do.

### Naming things

Every table needs a key, and there are three ways to get one. A *natural* key comes from the world: an ISBN, a car's registration. It is tempting, and it is somebody else's to change. People change their email address; numbers thought unique turn out to have been issued twice. Keep natural identifiers as ordinary columns with a `unique` constraint, and point at rows with a key of your own that means nothing.

Your own key can be a *counter*, given out by the database: 48,213, then 48,214. It is small and quick, but it tells anyone who sees two receipts how many repairs you did in between, and it cannot be made by a tablet that is offline. Or it can be a *random identifier* of 128 bits, a UUID, which any device can make without asking and which says nothing. A counter needs a second, hidden cost to be weighed against it, the order in which new rows land in the index, and "What indexes cost" measures that.

A common compromise is to use both: a counter inside the database, for joins, and a random public code for web addresses and receipts. If you do expose a counter, remember that a neighbour's number is one keystroke away, so check on every request that the person asking may see that row. You should do so with random codes too. They make guessing hard, but people forward links.

## What two transactions can see of each other

`take_part` works because one statement does everything. Many decisions do not fit in one statement: read this, read that, think, write. While such a transaction thinks, others are committing. What it sees of them is set by its *isolation level*, and the levels have reassuring names that hide sharp differences. The way to learn them is to watch what each one lets through.

Most databases avoid making readers and writers wait for each other by keeping *versions*. An update does not overwrite a row; it adds a new version, stamped with the transaction that made it. A reader is given a *snapshot*, meaning a moment, and ignores every version committed after that moment. Two levels differ only in when the moment is chosen. *Read committed* takes a fresh snapshot for every statement. *Snapshot isolation*, which PostgreSQL calls *repeatable read*, takes one at the start and keeps it.

![Two values with their versions as bars along a time axis. A counting transaction reads the shelf before a move commits and the van after it. Under read committed its two reads cross the commit line; under snapshot isolation both read from the moment it began](03-snapshots.svg)
<p align="center">Figure 2: Counting kettles while one is moved from the shelf to the van. Read committed counts it twice; a snapshot counts it once</p>

In Figure 2 there are three kettles. The count reads the shelf, finds 2, and then somebody moves one kettle to the van and commits. The count now reads the van and finds 2 there as well. The total is four. No value it read was ever wrong; they were right at different moments. With one snapshot for the whole transaction, the van's new version is ignored, and the count is three.

Now build it. This toy keeps every version and offers three levels.

```python
from itertools import combinations


class Conflict(Exception):
    """This transaction cannot commit at its isolation level. The caller should run it again from the start."""


class Snapshots:
    """A toy database that keeps every version of every value, with the time at which each was committed."""

    def __init__(self, level, start):
        self.level, self.clock = level, 0
        self.versions = {key: [(0, value)] for key, value in start.items()}

    def value(self, key, at):
        return next(value for when, value in reversed(self.versions[key]) if when <= at)


class Transaction:
    def __init__(self, store):
        self.store, self.start, self.read = store, store.clock, set()

    def get(self, key):
        self.read.add(key)
        at = self.store.clock if self.store.level == "read committed" else self.start
        return self.store.value(key, at)

    def commit(self, **changes):
        store = self.store
        guarded = {"read committed": set(), "snapshot": set(changes), "serialisable": self.read | set(changes)}
        if any(store.versions[key][-1][0] > self.start for key in guarded[store.level]):
            raise Conflict                            # somebody has committed a change to it since we began
        store.clock += 1
        for key, value in changes.items():
            store.versions[key].append((store.clock, value))
```

Everything interesting is in `guarded`, the set of values that must not have changed since the transaction began. Read committed guards nothing. Snapshot isolation guards what the transaction *writes*: of two that change the same value, the first to commit wins and the second must start again. The strictest level also guards what it *read*. A transaction that commits there could just as well have run alone, at the instant of its commit, because everything it looked at was still true. That is what *serialisable* means: the result is one that some one-at-a-time order would have given.

Here are three pairs of transactions to race against each other. Each `yield` is a pause in which the other may run.

```python
def take_washer(store):
    t = Transaction(store)
    washers = t.get("washers")
    yield
    if washers > 0:
        t.commit(washers=washers - 1)
        return "taken"


def count_kettles(store):
    t = Transaction(store)
    total = t.get("shelf")
    yield
    return total + t.get("van")


def move_kettle(store):
    t = Transaction(store)
    shelf, van = t.get("shelf"), t.get("van")
    yield
    t.commit(shelf=shelf - 1, van=van + 1)


def plug_in(mine, other):
    """Test a 2,000-watt kettle on a bench whose circuit carries 3,000: look at both sockets, then switch on."""
    def run(store):
        t = Transaction(store)
        load = t.get(mine)
        yield
        load += t.get(other)
        yield
        if load + 2000 <= 3000:
            t.commit(**{mine: 2000})
            return "on"
    return run


RACES = {      # name: (start, first, second, turns each needs, what counts as wrong)
    "two take the last washer": ({"washers": 1}, take_washer, take_washer, (2, 2),
                                 lambda result, now: result == ["taken", "taken"]),
    "count during a move": ({"shelf": 2, "van": 1}, count_kettles, move_kettle, (2, 2),
                            lambda result, now: result[0] != 3),
    "two kettles on one bench": ({"left": 0, "right": 0}, plug_in("left", "right"), plug_in("right", "left"), (3, 3),
                                 lambda result, now: now["left"] + now["right"] > 3000),
}


def every_order(level, start, first, second, turns, wrong):
    """Run two transactions in every order. Returns (wrong endings, orders in which one had to start again, orders)."""
    bad = again = total = 0
    for mine in combinations(range(sum(turns)), turns[0]):       # the turns that belong to the first transaction
        store = Snapshots(level, start)
        running, result, retry = [first(store), second(store)], [None, None], []
        for turn in range(sum(turns)):
            who = 0 if turn in mine else 1
            try:
                next(running[who])
            except StopIteration as stop:
                result[who] = stop.value
            except Conflict:
                retry.append(who)
        for who in retry:                                        # the other has finished, so this one runs alone
            again_from_start = (first, second)[who](store)
            while True:
                try:
                    next(again_from_start)
                except StopIteration as stop:
                    result[who] = stop.value
                    break
        now = {key: versions[-1][1] for key, versions in store.versions.items()}
        total += 1
        again += bool(retry)
        bad += wrong(result, now)
    return bad, again, total
```

`every_order(level, *RACES[name])` tries each race in every order of turns. The table shows how many orders end wrongly and, in brackets, in how many somebody had to start again.

| Race | Orders | Read committed | Snapshot | Serialisable |
| --- | --- | --- | --- | --- |
| Two take the last washer | 6 | 4 wrong | 0 (4 again) | 0 (4 again) |
| Count during a move | 6 | 2 wrong | 0 | 0 |
| Two kettles on one bench | 20 | 12 wrong | **18 wrong** | 0 (18 again) |

The first two rows are what the names promise. The third is a surprise worth remembering. Two technicians each check that the bench is free, each switch on a kettle in *their own* socket, and the fuse blows. The stronger level is *worse* than the weaker one here. Under read committed, the second technician sometimes happens to see the first one's kettle. Under snapshot isolation neither can see the other unless one had finished before the other began, and since they write to different sockets, no conflict is noticed. This is *write skew*: each transaction reads what the other is about to change, and the rule they break together is one that neither breaks alone.

There are three ways out, in the order in which to try them.

1. **Give the rule a row.** Keep one row per bench with its present load, and change it with the condition in the statement: `update benches set watts = watts + 2000 where id = ? and watts + 2000 <= 3000`. Both technicians now write to the same row, and the rule is checked by the same step that changes it. It is `take_part` again.
2. **Let a constraint do it,** if the rule can be expressed as one: `unique`, `check`, a foreign key. Constraints look past snapshots at what is really there.
3. **Ask for serialisable,** and be ready to run again.

The third is the most general and the least work to reason about, but the database keeps its promise by refusing some transactions, so every one needs a loop around it that starts again from the first read. Starting from the first read matters: retrying only the last write repeats a decision based on old facts.

### Two that wait for each other

One more thing can go wrong between two transactions, at any level. A database makes the second writer of a row wait until the first has committed. Two transactions that write the same two rows in opposite orders can each end up holding what the other wants:

| Time | Moving a kettle from S02 to S05 | Moving a lamp from S05 to S02 |
| --- | --- | --- |
| 1 | Changes the stock row of S02 | |
| 2 | | Changes the stock row of S05 |
| 3 | Wants the row of S05: waits | |
| 4 | | Wants the row of S02: waits |

This is a *deadlock*. Neither can ever go on, so the database notices the circle after a moment, picks one and refuses it. The program that receives that error should do what it does after a conflict: start again from the first read. But a deadlock that happens daily is worth removing, and the cure is a rule about order. If every program changes stock rows in order of the shop's name, whichever way the goods are moving, then both start with S02. The second waits at the first step, while it holds nothing that anybody else wants, and no circle can form.

The other cure is to hold locks for less time. Do the slow things, such as asking the card company or drawing a receipt, before the transaction begins or after it ends. A transaction that waits for another company's server makes everybody else wait for it too.

### What yours does by default

Real databases differ in what they give you when you ask for nothing. PostgreSQL's default is read committed. MySQL's InnoDB calls its default repeatable read, but only plain reads use the snapshot there; an `update` works on the newest committed row. PostgreSQL's repeatable read refuses such an update with an error, `could not serialize access due to concurrent update`. So the same words protect you in one product and not in the other. Look up your own, and test it with two terminals.

SQLite is serialisable, and you can watch it refuse. Put a file into write-ahead mode with `pragma journal_mode = wal`, which the next section explains, and open two connections, `a` and `b`. Each begins and reads a total load of 0. Then `a` writes 2,000 and commits.

```text
b: select sum(watts) from bench                              0          still the old snapshot
b: update bench set watts = 2000 where socket = 'right'      database is locked    (SQLITE_BUSY_SNAPSHOT)
b: rollback; begin immediate; select sum(watts) from bench   2000       start again and see the truth
```

The message is misleading, since nothing is locked any more. What it means is that `b` made its decision from a snapshot that is no longer the latest, and SQLite will not build on it. Waiting would not help. This is why `transaction` in this chapter says `begin immediate`: a transaction that means to write takes the write lock first and reads afterwards, so its snapshot cannot go out of date.

## What "saved" means

When a database says a change is committed, where is it? Not yet in the table, as a rule. Changing the right pages of a table and all its indexes means writing to several places on the disk, and the power can fail between any two of them. So the change is first described in one place, at the end of a *write-ahead log*. Once that description is safely on disk, the change is saved, whatever happens to the tables. They are brought up to date later, at leisure, and after a crash the database reads the log and repeats whatever was missing.

Everything now rests on the log's last few bytes. A crash can leave the final entry half written, so each one carries its length and a checksum:

```python
import struct
import zlib


def record(payload):
    """One log entry: how long it is, a checksum, and the bytes themselves."""
    return struct.pack(">II", len(payload), zlib.crc32(payload)) + payload


def recover(log):
    """The whole entries at the front of a log, and how many bytes of it are good. Stops at the first damage."""
    found, at = [], 0
    while at + 8 <= len(log):
        size, check = struct.unpack_from(">II", log, at)
        payload = log[at + 8:at + 8 + size]
        if len(payload) < size or zlib.crc32(payload) != check:
            break
        found.append(payload)
        at += 8 + size
    return found, at
```

Write three entries, `close 101`, `pay 101 4500` and `take hinge`, and the log is 55 bytes long. Now pull the plug at every possible byte. Of the 56 places to stop, 17 lose everything, 20 keep one entry, 18 keep two, and only the last keeps all three. At none of them does `recover` return half an entry or an entry out of order. The survivors are always the first few, complete.

![A log of three entries drawn as a strip of 55 bytes, with entry boundaries at 17 and 37. A cut at byte 46 falls inside the third entry; recovery keeps the first two and cuts the strip back to byte 37](03-torn-log.svg)
<p align="center">Figure 3: The power fails at byte 46. Two entries are whole; the third fails its length check and is cut off</p>

Look at the first two entries again. Closing the job and taking the payment are one transaction, but in this log they are two entries, and a cut between them keeps the closing and loses the payment. Atomicity has to be written down too. Real logs do it with a *commit* entry: changes without one after them are ignored in recovery. The transaction is saved at the moment its commit entry is.

### The price of a promise

"On disk" is less simple than it sounds. A program that writes to a file has only handed bytes to the operating system, which keeps them in memory until it suits it to pass them on. To be sure, the database asks for them to be forced out, with a call named `fsync`, and waits. On a good solid-state disk that takes a fraction of a millisecond, on a network volume in a data centre a millisecond or two, on a spinning disk about ten.

That wait is why a single stream of tiny transactions is slow. At 2 ms each, one connection cannot commit more than 500 times a second, however fast the processor. Two remedies follow. Put many rows into one transaction, and they share one wait: loading 100,000 rows one by one costs 200 seconds of waiting, and in batches of 1,000 a fifth of a second. And let the database make strangers share: if 40 connections want to commit at the same moment, one forced write can carry all 40, a trick called *group commit*, and 500 waits a second become up to 20,000 commits.

Most databases let you skip the wait. In SQLite's write-ahead mode, `pragma synchronous = normal` commits without forcing the log. The database stays consistent, but the last few transactions before a power cut may be gone, though their programs were told they were saved. For a counter of page views, that is a fair trade. For a payment it is not. A system that holds both needs to choose for each kind of data: PostgreSQL lets one transaction set `synchronous_commit` for itself, and in SQLite the setting belongs to the connection, so the counter gets a connection of its own.

Even a kept promise is a narrow one. It says that the change survives a crash of this program or this machine. It says nothing about the disk being destroyed, which needs a copy elsewhere, and nothing about somebody deleting the wrong rows, which is saved just as durably as everything else. Backups are for that, and they come later in this chapter.

## Indexes are a trade

An index is a second, sorted copy of some columns. It turns a scan of every row into a short walk, and it makes every write a little slower because the copy needs updating too.

Most databases keep indexes as *B-trees*: trees whose nodes are disk pages holding a few hundred sorted keys each. With 500 keys per page, three levels cover $500^3$, about 125 million rows, and four levels cover tens of billions. Finding one key means reading three or four pages, and the top levels are almost always in memory. Finding a range means finding its start and then reading along the sorted keys until the range ends.

For an index on several columns, order matters. An index on `(shop, due_date)` answers "late repairs in this shop" quickly. It is little help for "late repairs everywhere", because the dates are only sorted within each shop.

![Index entries sorted by shop then date; one shop's late repairs sit together, while late repairs across all shops are scattered](03-composite-index.svg)
<p align="center">Figure 4: In an index on (shop, due date), one shop's late repairs are one short run; everyone's are scattered</p>

Figure 4 shows why. Entries are sorted by shop first and by date only within a shop. All of shop S02's repairs due before today sit together in one run, so the database jumps to its start and reads to its end. Repairs due before today in every shop are spread through the whole index, one patch per shop, and the database must read everything. The same idea in plain Python, with a counter of entries read:

```python
from bisect import bisect_left


class ShopDueIndex:
    """A sorted copy of (shop, due_date, id): what a database keeps for an index on (shop, due_date)."""

    def __init__(self, repairs):
        self.entries = sorted((r["shop"], r["due_date"], r["id"]) for r in repairs)

    def late_in_shop(self, shop, today):
        """Ids of one shop's repairs due before today, and how many entries were read."""
        start = bisect_left(self.entries, (shop,))
        end = bisect_left(self.entries, (shop, today))
        return [entry[2] for entry in self.entries[start:end]], end - start

    def late_everywhere(self, today):
        """Ids of every shop's repairs due before today: the order does not help, so read it all."""
        return [entry[2] for entry in self.entries if entry[1] < today], len(self.entries)
```

`bisect_left` finds a position in a sorted list by halving, in about $\log_2 n$ steps. Python compares tuples element by element, and a shorter tuple sorts before any longer one that starts the same way, so `(shop,)` lands just before the shop's first entry, and `(shop, today)` lands just before its first entry due today or later. Everything between the two positions is the answer, and nothing else is read. With 40 shops holding 300 open repairs each, `late_in_shop` reads only that shop's late entries, perhaps 25; `late_everywhere` reads all 12,000.

You can ask a real database the same question. SQLite's `explain query plan` describes how it intends to run a query:

```python
def plan(db, sql, params=()):
    """How SQLite means to run a query, as one line of text."""
    return "; ".join(row[-1] for row in db.execute("explain query plan " + sql, params))
```

On a table of 2,000 repairs after `create index by_shop_due on repairs (shop, due_date)`:

```text
where shop = ? and due_date < ?   SEARCH repairs USING INDEX by_shop_due (shop=? AND due_date<?)
where due_date < ?                SCAN repairs
where shop = ?                    SEARCH repairs USING INDEX by_shop_due (shop=?)
```

SEARCH means a walk to a range; SCAN means reading every row. The third line shows the *leftmost prefix* rule: an index on `(shop, due_date)` also serves questions about `shop` alone, but not about `due_date` alone. If "late everywhere" mattered, the fix would be a second index on `due_date`, after which the plan becomes `SEARCH repairs USING INDEX by_due (due_date<?)`.

### Counting the work

A plan says what the database intends. To see what it does, count. SQLite runs a query as a small program on a machine of its own, and will call you back as that program's steps go by. Steps are better than seconds for learning, because they come out the same on every run.

```python
import random
from datetime import date, timedelta


def work(db, sql, params=()):
    """Roughly how many steps SQLite's own machine takes to run a query. A count, so it does not vary from run to run."""
    db.execute(sql, params).fetchall()          # the first run of a statement also prepares it, so count the second
    steps = 0

    def tick():
        nonlocal steps
        steps += 1

    db.set_progress_handler(tick, 1)
    try:
        db.execute(sql, params).fetchall()
    finally:
        db.set_progress_handler(None, 0)
    return steps


def sample_repairs(shops, per_shop, days=60, still_open=100, seed=1):
    """A shop database filled with invented repairs, `still_open` per cent of them open, the rest closed."""
    rnd, first = random.Random(seed), date(2026, 3, 1)
    rows = [(f"S{shop:02d}", f"C{rnd.randrange(10**6):06d}", "kettle", str(first + timedelta(rnd.randrange(days))),
             "open" if rnd.randrange(100) < still_open else "closed")
            for shop in range(1, shops + 1) for _ in range(per_shop)]
    rnd.shuffle(rows)                                        # shops do not take turns
    db = open_shop_db()
    with transaction(db):
        db.executemany("insert into repairs (shop, customer, item, due_date, status) values (?, ?, ?, ?, ?)", rows)
    return db
```

Let the chain grow while each shop stays the same size, with 300 open repairs, and ask for shop S03's late list each time. It is always the same 28 repairs.

| Shops | Rows | Steps with no index | Steps with an index on `(shop, due_date)` |
| --- | --- | --- | --- |
| 4 | 1,200 | 4,292 | 182 |
| 40 | 12,000 | 36,692 | 182 |
| 400 | 120,000 | 360,692 | 182 |
| 1,000 | 300,000 | 900,692 | 182 |

![A chart with logarithmic axes. Without an index the steps climb in a straight line from about 4,300 to 901,000 as rows grow; with the index they stay flat at 182](03-scan-vs-search.svg)
<p align="center">Figure 5: The same question while the chain grows. A scan's work follows the table; a search's follows the answer</p>

The scan takes three steps for every row in the table, whoever asked. The search takes about six for every row in the *answer*, plus a few to get started, and does not notice that the chain has opened 960 more shops. That is what an index buys: the cost of a question stops depending on data that has nothing to do with it. It also says when an index will disappoint. If the answer itself grows, so does the work, index or not.

One more line in a plan is worth knowing. If the query asks only for `id`, the plan says `USING COVERING INDEX`: every column it needs is already in the index, because SQLite keeps each row's id there, so it never visits the table. A *covering index* saves one lookup per row, which adds up for queries that return thousands.

### What indexes cost

Every index is written on every insert, and on every update that touches its columns. A table with six indexes does seven writes for each new row. Indexes also take space, often 20% to 100% of the table's size. And an index on a column with few distinct values, such as `status` with three, rarely helps by itself: a third of the table still has to be read. Choose indexes from the question list. Each frequent question should have one that serves it, and each index should serve a question someone actually asks.

There is a further cost that depends on the *order* in which keys arrive. This function keeps keys in sorted pages, splits a page when it is full, and counts how many different pages each thousand inserts change. Those are the pages the database must read into memory and later write back.

```python
from bisect import bisect_right, insort


def pages_touched(keys, per_page=200, batch=1000):
    """Insert keys into sorted pages that split when full.
    Returns (pages, how full they are, pages changed by the last `batch` inserts)."""
    firsts, pages, names, changed, last = [None], [[]], [0], set(), 0      # firsts[i]: smallest key of pages[i]
    for count, key in enumerate(keys, start=1):
        i = bisect_right(firsts, key, lo=1) - 1
        insort(pages[i], key)
        changed.add(names[i])
        if len(pages[i]) > per_page:
            last_page = i == len(pages) - 1
            cut = per_page * 9 // 10 if last_page else per_page // 2    # where keys keep arriving at the end, pack pages well
            pages.insert(i + 1, pages[i][cut:])
            del pages[i][cut:]
            firsts.insert(i + 1, pages[i + 1][0])
            names.insert(i + 1, len(names))
            changed.add(names[i + 1])
        if count % batch == 0:
            last, changed = len(changed), set()
    return len(pages), len(keys) / (len(pages) * per_page), last
```

| 200,000 keys arriving | Pages | How full | Pages changed by the last 1,000 inserts |
| --- | --- | --- | --- |
| In order, from a counter | 1,111 | 90% | 6 |
| At random | 1,438 | 70% | 718 |
| A time, then random bits, from devices whose clocks differ by up to 50 ms | 1,111 | 90% | 6 |

A counter always adds at the right-hand end, so a thousand inserts change six pages and the rest of the index can sleep on disk. Random identifiers land anywhere. Most inserts change a different page from the last, and once the index is too big for memory, each of those is a read from disk and later a write. The pages also end up about 70% full, close to $\ln 2$, the known average for pages split at random. (At the right-hand end the function packs pages to 90% before moving on, which is also PostgreSQL's default.)

The third row is the way to have both. A *version 7* UUID, standardised in RFC 9562 in 2024, begins with the time in milliseconds and ends with random bits. Any device can make one without asking, nobody can guess the next, and successive ones land near each other. Its price is that anyone who sees one can read off when it was made. If that matters, keep it inside and show people a random code.

## One index for a whole question

The late list used two conditions. Real screens ask more. The first thing every shop opens in the morning is this:

> The 20 open repairs in my shop that are due soonest, with the customer's name.

```text
select id, customer from repairs
where shop = ? and status = 'open'
order by due_date limit 20
```

It has an equality on two columns, an order on a third, and a limit. Give the table 100,000 repairs from 40 shops, 12% of them open, and try a series of plausible indexes one at a time. All give the same 20 rows.

| Index | Steps | What the plan says |
| --- | --- | --- |
| None | 306,891 | SCAN; then sort |
| `(status)` | 61,841 | SEARCH (status=?); then sort |
| `(shop)` | 14,394 | SEARCH (shop=?); then sort |
| `(due_date, shop, status)` | 28,724 | SCAN USING INDEX i |
| `(shop, due_date)` | 1,036 | SEARCH (shop=?) |
| `(shop, status, due_date)` | 151 | SEARCH (shop=? AND status=?) |

The first index is the one people add first, because the query mentions `status`. It narrows 100,000 rows to 12,000 and then sorts them. The second narrows to one shop's 2,500. The third has every column the query needs, in the wrong order, and is twice as bad as the second. The fourth finds the shop and walks its repairs in date order, so nothing has to be sorted, and it can stop as soon as it has 20; but it must look at each repair's status, and nearly nine in ten are closed. The fifth goes to the exact spot, reads 20 entries, and stops. From the first index to the last the work falls by a factor of 400, and from the third to the last, which hold the same three columns, by 190.

![A strip of index entries sorted by shop, then status, then due date. The entries for shop S07 and status open form one run, already in date order; the query reads the first few and stops](03-index-shape.svg)
<p align="center">Figure 6: With the equalities first and the order next, the answer is the front of one run. Reading stops at the limit</p>

The rule that comes out of it: **first the columns compared with `=`, then the columns you sort by, then the ones you filter by a range.** Equalities pin the index down to one unbroken run. Within that run, entries are in the order of the next column, so if that is the sorting column the sort is free and a limit can stop early. A range breaks the run into something that is no longer sorted by whatever follows, so ranges go last. When a query sorts by one column and has a range on another, you must choose: put the range first and sort what it finds, or put the order first and skip what does not match. If there is a small limit and most rows match, order first; if the range is narrow, range first.

### Smaller and wider indexes

Two refinements come after the order is right.

A *partial index* holds only the rows that meet a condition: `create index open_by_due on repairs (shop, due_date) where status = 'open'`. It answers the morning question in about as few steps as the best full index, 150 against 151, at a tenth of its size: 272 KB against 3.0 MB. The gap widens every year, because closed repairs pile up and open ones do not. Inserts and updates of closed repairs do not touch it at all.

A *wider* index carries extra columns for the ride. The query above still visits the table 20 times to fetch the customer. With `customer` added at the end of the index it would not visit it at all. For 20 rows that hardly matters. For a report that reads 50,000 rows out of a table far bigger than memory, it is the difference between one long read and 50,000 short ones scattered over the disk. PostgreSQL has a separate word for it, `include`, for columns that are carried and not sorted by.

Then look for indexes to remove. An index on `(shop)` is useless beside one on `(shop, status, due_date)`, because of the leftmost prefix rule. Three questions asked by the same screen are often served by one index with its columns in the right order. The aim is the smallest set in which every frequent question has a run of its own, and usually it is three or four per busy table.

### Page one hundred and one

A manager scrolls through a shop's history, 20 repairs to a page. The usual way to fetch page 101 is `limit 20 offset 2000`. The database cannot jump to the two-thousandth entry, because an index knows where a *value* is and not where a *position* is. So it walks past 2,000 entries to throw them away.

The other way is to remember where the last page ended and ask for what comes after it.

```python
def page_after(db, shop, after=("", 0), size=20):
    """The next page of a shop's repairs in date order. `after` is the (due_date, id) that ended the page before."""
    return db.execute("select due_date, id from repairs where shop = ? and (due_date, id) > (?, ?) "
                      "order by due_date, id limit ?", (shop, *after, size)).fetchall()
```

| Page | Steps with an offset | Steps with a position |
| --- | --- | --- |
| 1 | 152 | 214 |
| 2 | 212 | 230 |
| 11 | 752 | 274 |
| 51 | 3,152 | 247 |
| 101 | 6,152 | 254 |
| 125 | 7,592 | 234 |

![Steps against page number. With an offset the line climbs steadily to about 7,600 at page 125; continuing from a position stays flat, between 214 and 314](03-paging.svg)
<p align="center">Figure 7: Twenty rows a page either way. An offset walks past everything before it</p>

One shop's 2,500 repairs make this a small matter. For a crawler on page 40,000 it is 800,000 entries walked and discarded per page, and a common way for one visitor to slow a site down.

Positions are also more correct. If a new repair is added at the front while the manager reads, every offset shifts by one and the last row of page 3 appears again at the top of page 4. A position does not move. What you give up is jumping straight to page 57, which few people do, and a link to "page 57", which means something different every day anyway.

Notice that the position is the pair `(due_date, id)`. Many repairs are due on the same date. With the date alone, the page would restart either in the middle of that date, repeating rows, or after it, losing them. Exercise 9 loses some on purpose.

## When the planner says no

You add the perfect index, and the plan still says SCAN. Usually the database is right.

An index gives you a list of row addresses. Fetching the rows means visiting the table once per address, in an order that has nothing to do with the table's own, so each visit is likely to be a different page. A scan reads every page, but one after another, which is cheaper per page. PostgreSQL's planner, unless told otherwise, counts a page read out of order as four times as dear as one read in sequence. That gives a rough break-even:

```python
def worth_an_index(rows, bytes_per_row, page_bytes=8192, random_cost=4.0):
    """The share of rows above which reading the whole table is cheaper than fetching them one by one."""
    pages = rows * bytes_per_row / page_bytes
    return pages / random_cost / rows
```

For the chain's 1.5 KB repairs it gives 4.6%. For a table of 100-byte rows, 0.3%. That is far lower than most people guess. The narrower the rows, the more of them sit on each page, and the sooner it pays to read the lot. So an index on a flag that is true for a tenth of the table is dead weight, and `status = 'open'` gets its index only by being one column of a longer one or the condition of a partial one.

How does the database know, before running a query, how many rows it will find? It guesses, from statistics collected by sampling the table now and then: how many different values a column has, which are the most common and how common, and a rough histogram of the rest. PostgreSQL keeps up to 100 common values and 100 histogram steps for a column by default. Three things make the guess wrong, and each has a cure:

| Why the guess is wrong | An example | Cure |
| --- | --- | --- |
| The data has changed since it was sampled | A million rows loaded a minute ago | Run `analyze` at the end of the load |
| Two columns are related, and it assumes they are not | Shop S02 repairs only lamps; "S02 and lamp" is guessed as a fraction of a fraction | Tell it: in PostgreSQL, `create statistics` on the pair |
| The condition hides the column | `where substr(due_date, 1, 7) = '2026-03'` | Write a range on the bare column, or index the expression |

The third is the commonest in practice and is not really about guessing. An index on `due_date` is sorted by dates, not by whatever a function makes of them, so as soon as the column is wrapped in a function the order is of no use. `due_date >= '2026-03-01' and due_date < '2026-04-01'` asks the same thing and finds one run.

When a query is slower than its plan suggests, compare the *estimated* number of rows at each step with the *actual* one, which `explain analyze` shows side by side in PostgreSQL. Find the first step where they part by a factor of ten or more. Whatever went wrong went wrong there, and everything above it is a consequence.

## Key-value stores

A key-value store keeps values under unique keys and offers little more than get, put and delete. Without joins or constraints to check, it can answer each request in well under a millisecond and spread keys across many machines with ease. Many also let a key expire after a set time.

That suits data that is only ever fetched by one exact name: login sessions, shopping baskets, feature switches, rate-limit counters, and cached answers. If the repair chain grew into a national service whose customers checked status through a short code in a text message, a key-value store could hold `R-7Q2K → "ready for collection"` and serve millions of checks a day. The repairs table would remain the truth.

The weakness is every other question. "Which repairs are late?" cannot be asked of a key-value store at all unless you build and maintain the answer yourself under another key. It is worth seeing what that involves. You might keep a list of repair numbers for each shop and due date:

```text
repair:48213          {"shop": "S07", "due": "2026-03-05", "status": "open", ...}
due:S07:2026-03-05    [48213, 48377, 48402]
```

A late list for S07 now reads one key for each recent date, which is quick. Booking a repair writes two keys. Moving its due date writes three: the repair, the old list and the new list. If the program stops after the second, the repair is on two lists or on none, and nothing in the store knows that this is wrong. Two people adding to the same list at once can lose one of the additions, unless the store has a command for adding to a list in one step. And the day somebody wants late repairs *by technician*, there is a second family of lists to write, and a job to fill it for the repairs that already exist.

All of that is an index, maintained by hand. In a relational database it was one line. The trade can be worth making, since hand-made lists split over a hundred machines without trouble, but it should be made with that sentence in mind.

Read the small print on expiry too. An expired key is commonly hidden at once and removed later, but not always hidden: DynamoDB's documentation says that expired items are typically deleted within a few days, and that until then they can still turn up in reads. If "expired" decides whether somebody may sign in, compare the time yourself.

## Document stores

A document store keeps each record as a nested document, often JSON, and reads or writes it whole. A repair's job card is a natural document:

```json
{
  "v": 3,
  "id": 48213,
  "shop": "S07",
  "customer": {"name": "Ada", "phone": "+44 7700 900123"},
  "item": "green kettle",
  "status": "waiting for part",
  "notes": [
    {"at": "2026-03-02T10:14", "by": "Sam", "text": "Lid hinge cracked; element fine."},
    {"at": "2026-03-03T09:40", "by": "Sam", "text": "Hinge ordered."}
  ],
  "parts": [{"name": "hinge", "price": 350}]
}
```

The technician's screen shows exactly this, and one read fetches it. Different kinds of item can carry different fields without changing a schema. The cost appears when questions cross documents. "Total spent on hinges this month" must open every job card, and if the customer's phone number is copied into each of their cards, changing it means finding them all.

The key choice is what to embed and what to refer to by id:

| Embed when | Refer when |
| --- | --- |
| The parts are read together with the whole | The parts are read on their own |
| The list stays small and bounded | The list grows without limit |
| The data belongs to this record alone | Other records share it, such as a customer |

Notes on one repair are few and belong to it: embed them. A customer's history across years of repairs grows without bound: refer to it. A document that keeps growing, such as a sensor's readings kept as one document with every reading inside, makes each read fetch megabytes and each small change rewrite them, and in the end it hits a wall. MongoDB allows 16 MiB per document. DynamoDB allows 400 KB per item, names of the fields included.

### The shape has moved, not gone

Document stores are often called *schemaless*. The data still has a shape, because the program that reads it expects one. The difference is where the shape is written down, and who finds out when it is broken.

The job card has had three shapes. At first `customer` was a name with a phone number beside it. Then it became a small record of its own. Later the single `note` became a list. In a table, each change would have been applied to every row on the day. Here old cards simply stay as they were, and every program that reads a card must cope with all three. Do that in one place, at the door:

#### Python

```python
def upgrade_card(card):
    """A job card of any age, brought to today's shape. A card without a version number is the oldest kind."""
    card = dict(card)
    if card.get("v", 1) == 1:                          # the customer was a name, with the phone beside it
        card["customer"] = {"name": card["customer"], "phone": card.pop("phone", None)}
        card["v"] = 2
    if card["v"] == 2:                                 # there was one note, without a time
        note = card.pop("note", "")
        card["notes"] = [{"at": None, "text": note}] if note else []
        card["v"] = 3
    if card["v"] != 3:
        raise ValueError(f"job card version {card['v']} is newer than this program")
    return card
```

#### TypeScript

```typescript
type Customer = { name: string; phone: string | null };
type CardV1 = { v?: 1; id: number; customer: string; phone?: string; note?: string };
type CardV2 = { v: 2; id: number; customer: Customer; note?: string };
type Card = { v: 3; id: number; customer: Customer; notes: { at: string | null; text: string }[] };

function upgradeCard(stored: CardV1 | CardV2 | Card): Card {
  let card = stored;
  if (card.v === undefined || card.v === 1) {
    const { customer, phone, ...rest } = card;
    card = { ...rest, v: 2, customer: { name: customer, phone: phone ?? null } };
  }
  if (card.v === 2) {
    const { note, ...rest } = card;
    card = { ...rest, v: 3, notes: note ? [{ at: null, text: note }] : [] };
  }
  if (card.v !== 3) {
    throw new Error(`job card version ${(card as { v: unknown }).v} is newer than this program`);
  }
  return card;
}
```

Each step knows only how to go from one version to the next, so a fourth shape adds one step and touches no other. The last check matters during a release, when some servers run the new program and some the old. A card saved by the new one may be read by the old one a second later, and an honest refusal is better than quietly dropping the fields it does not know. If refusing is too harsh, release in two rounds: first a version that can read the new shape, everywhere, and only then one that writes it.

Write the upgraded card back when the repair is next saved, and run a slow job over the ones nobody opens. Without the job, the oldest shape lives for ever, and so does the code for it.

### Documents inside a table

Many relational databases store JSON in a column, so you can keep a flexible job card inside a table and still have transactions around it. They can also index a field inside it. In SQLite, `create index by_colour on cards (body ->> 'colour')` lets a query for red lamps go straight to them.

A working rule for the mix: a field gets a real column when it is used to find, sort, join or total rows, or when a rule must hold for it. What is only ever shown can stay in the document. Fields tend to move in one direction, from the document to a column, on the day somebody first asks a question about them. An auction house, in one of the case studies, takes this as far as it will go.

## Wide-column and log-structured stores

Some data arrives as a fast, endless stream of small facts that are rarely changed: Chapter 2's bike positions at 800 a second, meter readings, clicks. Wide-column stores are built for this. You choose a *partition key*, which decides which machine holds a row, and a *clustering key*, which sorts rows within a partition. For bike positions, partition by bike and day and cluster by time: "where was bike 3,071 between 14:00 and 15:00?" becomes one sorted read on one machine. A question the keys do not serve, such as "which bikes were in the park at noon?", needs another table organised for it.

Underneath, these stores usually use a *log-structured* design, often called an LSM tree after a paper of 1996 by O'Neil, Cheng, Gawlick and O'Neil. Rather than finding a record's place on disk and changing it, which costs a random disk write, every write is appended to a log for safety and placed in a sorted table in memory. When that table fills, it is written out in one go as a sorted file, a *run*, which is never changed again. A read checks memory first, then the runs from newest to oldest. In the background, *compaction* merges runs, keeping only the newest value of each key. Figure 8 shows both paths.

![Writes go to memory and are flushed as sorted runs; reads check memory then runs from newest to oldest; compaction merges runs](03-log-store.svg)
<p align="center">Figure 8: A log-structured store: cheap writes, reads that may check several places</p>

A toy version shows every moving part:

```python
TOMBSTONE = object()   # marks a deleted key until compaction removes it


class LogStore:
    """A toy log-structured store: writes collect in memory, then become sorted runs that never change."""

    def __init__(self, memory_limit=4):
        self.memory = {}
        self.runs = []                 # each run is a sorted list of (key, value); newest last
        self.memory_limit = memory_limit

    def put(self, key, value):
        self.memory[key] = value
        if len(self.memory) >= self.memory_limit:
            self.runs.append(sorted(self.memory.items()))
            self.memory = {}

    def delete(self, key):
        self.put(key, TOMBSTONE)

    def get(self, key, default=None):
        if key in self.memory:
            value = self.memory[key]
            return default if value is TOMBSTONE else value
        for run in reversed(self.runs):            # newest first: the first hit is the latest value
            i = bisect_left(run, (key,))
            if i < len(run) and run[i][0] == key:
                return default if run[i][1] is TOMBSTONE else run[i][1]
        return default

    def compact(self):
        """Merge every run into one, keeping each key's newest value and dropping deleted keys."""
        merged = {}
        for run in self.runs:                       # oldest first, so newer values overwrite
            merged.update(run)
        live = sorted((k, v) for k, v in merged.items() if v is not TOMBSTONE)
        self.runs = [live] if live else []
```

A write never touches a run, so it costs one dictionary update and, now and then, one sorted write of a whole run. A delete cannot remove a key from runs that never change, so it writes a *tombstone*, a marker that says "deleted", which hides older values until compaction drops both. `get` stops at the first place that knows the key, newest first, which is why a newer value or tombstone always wins. `compact` merges oldest to newest so later values overwrite earlier ones. Dropping tombstones is safe here only because every run is merged; a real store compacting some runs must keep a tombstone while any older run might still hold the key.

Trace it with a limit of 2: `put("a", 1)`, `put("b", 2)` fills memory and flushes the run `[("a", 1), ("b", 2)]`. Then `put("a", 3)` and `delete("b")` flush `[("a", 3), ("b", TOMBSTONE)]`. `get("a")` finds 3 in the newer run and stops; `get("b")` finds the tombstone and returns nothing. After `compact()` one run remains: `[("a", 3)]`.

With several copies on several machines a tombstone has a second duty: it must reach the copy that was switched off when the delete happened. Cassandra keeps tombstones for ten days by default for this reason. Its documentation warns that a machine away for longer may bring deleted rows back with it, because the others have by then forgotten that they were ever deleted. The incident of the members who came back, later on, is the same thing in a system with one database.

The trade against a B-tree:

| | B-tree | Log-structured |
| --- | --- | --- |
| A write | Find the page and change it in place | Append to a log and to memory; flush in bulk |
| A read | One path down the tree | Memory, then perhaps several runs |
| Space | Pages kept partly empty for inserts | Old versions linger until compaction |
| Background work | Little | Compaction, which uses disk and processor time |
| Suits | Mixed reads and writes; range queries | Heavy streams of writes; time-ordered data |

### Not looking where it is not

A read for a key that does not exist is the worst case: it looks in every run and finds nothing. Real stores soften this with a small summary of each run's keys, called a *Bloom filter*, that can say "definitely not here" without opening the run.

The filter is a row of bits, all zero. To add a key, compute several numbers from it by hashing and set the bits at those places. To test a key, look at the same places. If any bit is zero, the key was never added. If all are one, it probably was, though other keys may have set those bits between them.

```python
import hashlib
import math


class RunFilter:
    """A Bloom filter. It may say "perhaps" about a key it was never given, but never "no" about one it was."""

    def __init__(self, expected, bits_per_key=10):
        self.size = max(8, expected * bits_per_key)
        self.hashes = max(1, round(bits_per_key * math.log(2)))          # the number that errs least
        self.bits = bytearray(self.size // 8 + 1)

    def places(self, key):
        digest = hashlib.blake2b(repr(key).encode(), digest_size=16).digest()
        first, step = int.from_bytes(digest[:8]), int.from_bytes(digest[8:]) | 1
        return [(first + i * step) % self.size for i in range(self.hashes)]

    def add(self, key):
        for place in self.places(key):
            self.bits[place // 8] |= 1 << place % 8

    def might_hold(self, key):
        return all(self.bits[place // 8] >> place % 8 & 1 for place in self.places(key))
```

Filled with 20,000 keys and asked about 50,000 others, it is wrongly hopeful this often. The last column is what the theory, $(1 - e^{-kn/m})^k$ for $k$ places, $n$ keys and $m$ bits, says to expect.

| Bits for each key | Places | Wrong "perhaps", measured | Expected |
| --- | --- | --- | --- |
| 4 | 3 | 14.73% | 14.69% |
| 8 | 6 | 2.19% | 2.16% |
| 10 | 7 | 0.80% | 0.82% |
| 16 | 11 | 0.04% | 0.05% |

Ten bits a key, whatever the key's own size, and a read opens a run in vain less than once in a hundred times. For a run of a million keys that is 1.25 MB kept in memory. The filter helps only with exact keys, however. "Everything from 14:00 to 15:00" has no single key to hash, so range reads must look into every run that overlaps the range.

### What compaction really costs

The phrase "writes are cheap" hides a bill. Every record written once is written again each time compaction merges the run it is in. How often depends on the merging style, and there are two main ones.

*Tiered* compaction waits until it has several runs of about the same size, say eight, and merges those into one run of the next size. *Levelled* compaction keeps a single run at each size, each say eight times larger than the one before, and merges new data into it straight away. The first writes less and leaves more runs to search. The second is the other way round. How much?

```python
def compaction_costs(style, fan=8, puts=200_000, keys=50_000, limit=1000, seed=1):
    """Write random keys through a log-structured store that flushes `limit` records at a time.
    Returns (records written to disk per put, most runs a read may check, most records stored per live key)."""
    rnd, levels, memory, live = random.Random(seed), [[]], set(), set()
    written = most_runs = most_space = 0
    for _ in range(puts):
        memory.add(rnd.randrange(keys))
        if len(memory) < limit:
            continue
        live |= memory
        levels[0].append(memory)
        written, memory, depth = written + len(memory), set(), 0
        while depth < len(levels):
            here = levels[depth]
            stored = sum(map(len, here))
            if len(here) >= fan if style == "tiered" else here and (depth == 0 or stored > limit * fan ** depth):
                if depth + 1 == len(levels):
                    levels.append([])
                below = levels[depth + 1]
                merged = set().union(*here, *(below if style == "levelled" else []))
                levels[depth], levels[depth + 1] = [], [merged] if style == "levelled" else below + [merged]
                written += len(merged)
            depth += 1
        most_runs = max(most_runs, sum(map(len, levels)))
        most_space = max(most_space, sum(len(run) for level in levels for run in level) / len(live))
    return written / puts, most_runs, most_space
```

| Style | Records written per put | Most runs to check | Most records kept per live key |
| --- | --- | --- | --- |
| Tiered, 4 runs at a time | 3.3 | 11 | 2.6 |
| Tiered, 8 at a time | 2.4 | 16 | 2.7 |
| Levelled, each size 4 times the last | 7.7 | 3 | 1.3 |
| Levelled, 8 times | 10.0 | 2 | 1.1 |
| One run, always | 38.5 | 1 | 1.0 |

![A scatter of five compaction settings. Tiered settings sit at two to three writes per put and 11 to 16 runs; levelled ones at eight to ten writes and two or three runs; a single run needs 38 writes](03-amplification.svg)
<p align="center">Figure 9: Every setting pays somewhere. Fewer writes mean more places to look</p>

These ratios are called *write*, *read* and *space amplification*, and no setting keeps all three low. The last row is what you get by insisting on a single tidy run at all times: every put costs 38 writes. A B-tree has its own version of the first column. Changing one 100-byte record means writing back the 8 KB page it lives on, about 82 times as much, unless other changes happen to land on the same page before it goes out. That is why a log-structured store can take in random writes faster, even though it writes everything several times.

The space column is a warning for whoever orders the disks. A tiered store may briefly need nearly three times the size of the data, and a merge needs room for its output before it can delete its input. A log-structured store on a disk that is 80% full is close to being unable to tidy itself up.

## Object storage

Object storage keeps files, called objects, under names in large flat buckets. It is cheap per gigabyte, spreads copies across machines and sites for you, and serves files directly to browsers. Objects are written whole and replaced whole; you cannot change a few bytes in the middle, and you cannot ask "which photos show a kettle?".

The repair chain's 2.6 TB of photos a year belong here, never in database rows, where they would bloat backups and slow every query that touches the table. The usual pattern: the app asks the server for permission to upload; the server returns a short-lived signed address; the app uploads straight to object storage; and the server records the object's name, size and owner in the database. The database holds the facts about the file; object storage holds the bytes. If the upload succeeds but the row is never written, the object is an orphan, so a nightly sweep deletes objects with no row that are more than a day old.

Why that order, and not the row first? Count the crashes. With the bytes first, a crash in the middle leaves a file nobody refers to: a few pence of waste, swept up tonight. With the row first, it leaves a row that points at nothing, and somebody sees a broken picture. Deleting goes the other way round: remove the row, then the object. In both directions the rule is that the pointer is the last thing to appear and the first to go.

What an object store promises about concurrent writers has changed over the years, so check rather than remember. Amazon S3 now gives strong read-after-write consistency: once a write has been confirmed, every later read or listing shows it. Changing one object is atomic, but there is no way to change two together, and if two people write the same name at once, one of them silently wins. A conditional write, sent with `If-None-Match: *`, succeeds only if the name is not taken, and the loser gets a 412 answer. The simplest protection is never to write a name twice. Give each photo a new random name, and an "edited photo" is a new object and a changed row.

## Search indexes

A search index answers "find the repairs that mention a green kettle". Scanning every note for every search gets slower as notes pile up. An *inverted index* turns the problem around: for each word, keep a list of the records that contain it. A search looks up each word's list and intersects them.

```python
import re
from collections import Counter, defaultdict


def words(text):
    return re.findall(r"[a-z0-9]+", text.lower())


class NoteSearch:
    """An inverted index over repair notes: each word points to the repairs that mention it."""

    def __init__(self):
        self.postings = defaultdict(dict)    # word -> {repair id: times it appears}
        self.indexed = {}                    # repair id -> the word counts indexed for it

    def put(self, repair_id, note):
        self.remove(repair_id)
        counts = Counter(words(note))
        for word, n in counts.items():
            self.postings[word][repair_id] = n
        self.indexed[repair_id] = counts

    def remove(self, repair_id):
        for word in self.indexed.pop(repair_id, {}):
            del self.postings[word][repair_id]
            if not self.postings[word]:
                del self.postings[word]

    def search(self, query):
        """Repairs whose notes contain every word of the query, most mentions first."""
        terms = words(query)
        if not terms:
            return []
        lists = [self.postings.get(term, {}) for term in terms]
        found = set(lists[0]).intersection(*lists[1:])
        score = {rid: sum(found_in[rid] for found_in in lists) for rid in found}
        return sorted(found, key=lambda rid: (-score[rid], rid))
```

`words` lowercases the text and keeps runs of letters and digits, so "Kettle," and "kettle" match. `put` first removes whatever was indexed for that repair, then records how often each word appears; `remove` deletes those entries and any word list left empty. `search` intersects the lists for every query word and ranks by how often the words appear, with the id breaking ties. With notes "Green kettle, lid cracked" on repair 1 and "kettle: green, green handle" on repair 2, searching "green kettle" returns `[2, 1]`.

Real search engines add much more: word stems, so that "cracked" finds "cracking"; spelling tolerance; better ranking. The structure is the same, and so is the most important rule: the index is a copy. Notes are written to the database first, and the index is fed from it. At the repair chain's size, the database's own full-text feature may be enough; a separate search system earns its place when search traffic or features outgrow it.

### Ranking by surprise

Counting mentions is a poor way to rank. Try "green kettle" on seven notes:

```text
1  Green kettle, lid cracked
2  kettle kettle kettle element replaced
3  Green lamp, switch replaced
4  The kettle of a customer who says it is green; boils dry, trips the shop fuse, lid sticks, handle loose, base rusty
5  kettle
6  toaster lever
7  kettle fuse
```

Three ideas improve on it. A word found in few notes says more than one found in most: in a repair shop, "kettle" is nearly noise. A second mention adds less than the first. And a word in a short note counts for more than the same word lost in a long one. The formula that combines them, *BM25*, comes from research on search in the 1990s and is still the usual starting point:

```python
def rank_notes(notes, query, k1=1.2, b=0.75):
    """(score, repair id) for every note with any of the words, best first, by BM25. `notes` is a NoteSearch."""
    count = len(notes.indexed)
    average = sum(found.total() for found in notes.indexed.values()) / max(1, count)
    scores = Counter()
    for word in words(query):
        found = notes.postings.get(word, {})
        rarity = max(1e-6, math.log((count - len(found) + 0.5) / (len(found) + 0.5)))
        for repair, times in found.items():
            length = notes.indexed[repair].total() / average
            scores[repair] += rarity * times * (k1 + 1) / (times + k1 * (1 - b + b * length))
    return sorted(((score, repair) for repair, score in scores.items()), key=lambda pair: (-pair[0], pair[1]))
```

`k1` sets how quickly repeated mentions stop counting, and `b` how strongly length matters. On the seven notes, 1 and 3 share first place at 0.286, note 4 follows with 0.116, and the notes that say only "kettle" score almost zero. Five notes in seven mention a kettle, so the word's rarity is nil. Note 3, a green lamp, ranks as high as the green kettle, which looks absurd until you see that the formula was asked which notes are unusually about *green or kettle*. If both words are wanted, say so: filter with `search`, then order by `rank_notes`.

SQLite's full-text extension, FTS5, uses the same formula with the same two constants, and this function agrees with it to six decimal places on 400 generated notes. That is a good sign that a small shop needs no separate system for search.

## Columns instead of rows

"What was the average repair time per shop last year?" needs two facts about each of 440,000 repairs: the shop and the number of days. A row store must read all of each row to get at them. *Columnar stores*, also called data warehouses, keep each column by itself.

Put 44,000 finished repairs, a tenth of a year, into both layouts:

```python
def closed_repairs(count, seed=2):
    """Invented finished repairs in the order they came in: number, day, shop, item, days taken, status, note."""
    rnd = random.Random(seed)
    items = ["kettle", "toaster", "lamp", "radio", "drill", "food mixer"]
    remarks = "lid hinge cracked fuse replaced tested rang customer element switch cleaned rewired waiting part fits works"
    return [(number, number * 365 // count, f"S{rnd.randrange(1, 41):02d}", rnd.choices(items, [30, 18, 14, 8, 8, 6])[0],
             min(60, 1 + int(rnd.expovariate(1 / 9))), "closed",
             " ".join(rnd.choices(remarks.split(), k=rnd.randrange(8, 40)))) for number in range(count)]


def as_column(values):
    """One column as bytes: whole numbers as they are; text as a list of its different values and a small number a row."""
    kinds = [] if all(isinstance(value, int) for value in values) else sorted(set(values))
    place = {kind: i for i, kind in enumerate(kinds)}
    numbers = [place[value] for value in values] if kinds else values
    width = (max(numbers).bit_length() + 7) // 8 or 1
    return "\n".join(kinds).encode() + b"".join(number.to_bytes(width) for number in numbers)
```

| | Bytes | After general compression |
| --- | --- | --- |
| All rows, one after another | 8,317,836 | 1,344,918 |
| Column: number | 88,000 | 79,482 |
| Column: day | 88,000 | 795 |
| Column: shop | 44,159 | 30,507 |
| Column: item | 44,042 | 16,154 |
| Column: days taken | 44,000 | 28,410 |
| Column: status | 44,006 | 74 |
| Column: note | 7,095,189 | 1,024,973 |

![Left, rows laid end to end with the two needed fields scattered through every row. Right, the same data as columns, where only the shop and days columns are read: 88 KB of 8.3 MB](03-columns.svg)
<p align="center">Figure 10: The same repairs by row and by column. The report needs only the two shaded strips</p>

The report reads the shop and days columns, 88 KB, where the row layout must read 8.3 MB: about a hundredth. That is before compression, and columns compress well, because neighbours are alike. The status column, 44,000 repetitions of "closed", shrinks to 74 bytes. The day column shrinks to under a kilobyte, because repairs were stored in the order they came in and each day's number is repeated about 120 times. Sorting pays twice in a columnar store: it squeezes the sorted column, and lets whole blocks be skipped by a query about March.

Now fetch one repair, number 31,207. The row store reads one place. The column store visits seven, each compressed in blocks, and glues the pieces together. Changing one row is worse. So these stores take in data in batches, thousands of rows at a time, and are fed copies, usually daily. They complement the database that runs the shop and do not replace it.

## Other shapes worth knowing

**Time series.** A *time-series database* specialises in (sensor, time, value). Its trick is a form of the column trick: store each value as its difference from the one before.

```python
def small_bytes(number):
    """A whole number in as few bytes as it needs: seven bits a byte, negatives folded in between positives."""
    number, out = number * 2 if number >= 0 else -number * 2 - 1, bytearray()
    while number > 127:
        out.append(number & 127 | 128)
        number >>= 7
    return bytes(out) + bytes([number])


def pack_series(columns):
    """A block of readings, one list for each thing measured, as differences from the reading before, then compressed."""
    out = bytearray()
    for values in columns:
        out += b"".join(small_bytes(now - before) for before, now in zip([0, *values], values))
    return zlib.compress(bytes(out), 9)
```

A temperature that creeps from 34.8 to 34.9 becomes "one more", a single byte. A timestamp exactly a minute after the last is the same difference every time and compresses to nothing. One of the case studies, on beehives, depends on this. Such databases also thin old data automatically, keeping minutes for a month, hours for a year and days for ever.

**Things made of things.** A kettle has a base, the base has an element, the element has two washers and the base has four screws. How many screws in a kettle? *Graph databases* specialise in following links like these to any depth. Before adding one, know that SQL can follow them too, with a query that feeds on its own results:

```python
KIT = """
create table kit (whole text not null, part text not null, quantity integer not null check (quantity > 0),
                  primary key (whole, part)) without rowid;
"""


def every_part(db, whole):
    """All the parts in something, at every depth, with how many of each."""
    return dict(db.execute("""
        with recursive needed (part, n) as (
            select part, quantity from kit where whole = ?
            union all
            select kit.part, needed.n * kit.quantity from needed join kit on kit.whole = needed.part)
        select part, sum(n) from needed group by part order by part""", (whole,)))
```

With a lid whose hinge takes two more screws, `every_part(db, "kettle")` counts six. A row saying that a hinge contains a kettle would make it run for ever, so check for loops when such a row is written.

A graph database earns its keep when paths themselves are the question, such as the shortest chain between two people, over many millions of links and at a rate that matters. Few products need one.

**Places.** "The nearest shop" has no useful order for an ordinary index, since a map has two directions and a sorted list has one. Databases offer special indexes for it, and a grid of numbered squares does the job with an ordinary one. Exercise 12 builds that.

**In-memory caches** keep hot answers close to the application. Chapter 4, Caching With Care, covers them.

## A way to choose

### The options side by side

| Kind | Shape | Strong at | Weak at | In the repair chain |
| --- | --- | --- | --- | --- |
| Relational | Rows in related tables | Transactions, constraints, joins, new questions | Very high write rates on one machine; large files | Repairs, payments, parts |
| Key-value | Key to opaque value | Lookups by exact key at huge rates; expiry | Any other question | Status by text-message code, sessions |
| Document | Nested records | Reading and writing a whole record; varied shapes | Questions across records; shared data | Job cards, if not kept in a table |
| Wide-column | Rows grouped by partition, sorted within | Huge streams of writes; reads by key and range | Unplanned questions; joins; multi-row transactions | Workshop sensor readings, if any |
| Object storage | Large files by name | Cheap, durable, direct delivery | Small changes; any query | Photos, invoice PDFs |
| Search index | Words to records | Text search and ranking | Being the truth; instant freshness | Searching notes |
| Columnar | Columns stored apart | Totals over millions of rows | Single-row reads and updates | Monthly reports |

The rows describe the shapes, and products blur them. A relational database may offer JSON, text search and columnar tables. A key-value store may offer transactions over a handful of keys. When a product claims to belong to several rows, ask which shape it was built on, because that one decides what it costs when it is busy.

### Six questions, in order

Figure 11 turns the table into a short sequence of questions. Most systems end with a relational database at the centre and one or two specialist stores beside it, each fed from the centre.

![A chain of yes-or-no questions: large files go to object storage, transactions or unknown questions to a relational database, streams to a wide-column store, single-key lookups to a key-value store, text to a search index](03-store-chooser.svg)
<p align="center">Figure 11: Ask in order; the first yes decides, and the default is relational</p>

For the repair chain the answers are: photos are large files, so they go to object storage; repairs and payments need transactions and unplanned questions, so they go to a relational database; nothing else is large or fast enough to need its own store yet. Text search starts as the database's own feature and becomes a separate index fed from the database if it grows.

Ask the questions of each *kind of data*, never of the system as a whole. "Which database should we use?" has no answer for a system that holds photos, payments and sensor readings. And before adding a second store, try to say in one sentence what the first one cannot do, with a number in it. "It cannot take 25,000 claims a second" is a reason. "It will not scale" is a feeling.

## Copying data on purpose

Storing a fact once makes it easy to keep correct. Storing it twice makes some reads faster. If you copy, decide three things: which copy is the truth, how the other one is updated, and how far behind it may fall.

> When two copies disagree and nobody has said which one is right, you do not have a cache. You have a bug that has not been reported yet.

Copying data into the place that reads it, to avoid a join or a second lookup, is called *denormalising*. For the repair chain, the three decisions look like this:

| Copy | The truth | How it is updated | How far behind |
| --- | --- | --- | --- |
| Customer name on each repair row | Customers table | Never: it records the name as given at booking | Deliberately frozen |
| Search index of notes | Repairs table | Changes relayed from an outbox | A few seconds |
| Status for text-message codes | Repairs table | Deleted on change, with a 60-second expiry | Up to 60 seconds |
| Monthly report tables | Repairs and payments | Loaded nightly | One day |

The first row is a reminder that a copy may be frozen on purpose. An invoice should show the name and price as they were on the day, not as they are now. Saying so turns a possible bug into a rule.

## One source, many views

A pattern that ages well is to keep the truth in one transactional database and feed changes from it into other stores: a search index, a reporting store, a cache. Each can be thrown away and rebuilt. That freedom is worth a lot when requirements change.

The feeding is where it goes wrong. The obvious code writes the note to the database and then to the search index. If the process crashes between the two writes, the database has the new note and the search index has the old one, and nothing will ever correct it. Reverse the order and a crash leaves the index describing a note that was never saved. Writing to two systems that do not share a transaction is called a *dual write*, and in a busy system something always crashes at the wrong moment eventually.

The cure is to write the change and a record of it in the same transaction, into an *outbox* table, and have a separate relay copy outbox rows to the other stores. Figure 12 shows the arrangement.

![The repairs table and an outbox are written in one transaction; a relay reads the outbox and feeds the search index, a report store and a cache](03-one-source.svg)
<p align="center">Figure 12: One source of truth, with copies fed from an outbox written in the same transaction</p>

```python
OUTBOX = """
create table if not exists outbox (
    seq       integer primary key,       -- order of the changes
    repair_id integer not null,
    version   integer not null,
    note      text    not null,
    sent      integer not null default 0
);
"""


def save_note(db, repair_id, note):
    """Change a repair's note and record the change for other stores, in the same transaction."""
    with transaction(db):
        changed = db.execute(
            "update repairs set note = ?, version = version + 1 where id = ?",
            (note, repair_id)).rowcount
        if changed != 1:
            raise KeyError(repair_id)
        (version,) = db.execute("select version from repairs where id = ?", (repair_id,)).fetchone()
        db.execute("insert into outbox (repair_id, version, note) values (?, ?, ?)",
                   (repair_id, version, note))


def relay(db, apply, batch=100):
    """Send unsent changes to another store, oldest first. Safe to run again after a crash."""
    rows = db.execute(
        "select seq, repair_id, version, note from outbox where sent = 0 order by seq limit ?",
        (batch,)).fetchall()
    for seq, repair_id, version, note in rows:
        apply(repair_id, version, note)             # a crash here means this change is sent again
        db.execute("update outbox set sent = 1 where seq = ?", (seq,))
    return len(rows)


class SearchView:
    """The search side of the copy: applies each change once, ignoring repeats and old versions."""

    def __init__(self):
        self.index = NoteSearch()
        self.versions = {}

    def apply(self, repair_id, version, note):
        if version <= self.versions.get(repair_id, 0):
            return False
        self.index.put(repair_id, note)
        self.versions[repair_id] = version
        return True


def rebuild(db):
    """Throw the copy away and build a fresh one from the source of truth."""
    view = SearchView()
    for repair_id, version, note in db.execute("select id, version, note from repairs where version > 0"):
        view.apply(repair_id, version, note)
    return view
```

Create the table once with `db.executescript(OUTBOX)`. `save_note` changes the note, bumps the repair's `version`, and adds an outbox row, all inside one transaction: either the note and its outbox row both exist, or neither does. `relay` reads unsent rows in order, applies each, and marks it sent.

The relay can still crash after applying a change but before marking it sent. Then the change is sent again on the next run. Rather than trying to prevent that, the receiving side is made safe to repeat: `SearchView.apply` ignores any change whose version is not newer than the one it already has. An operation that has the same effect however many times it is applied is called *idempotent*, and it is what makes "at least once" delivery good enough. The version check also protects against changes arriving out of order.

`rebuild` shows the other half of the promise. If the search index is lost, corrupted, or needs a new format, throw it away and rebuild it from the repairs table. In tests, the view built through a relay that crashes at random points ends up identical to one rebuilt from scratch.

The same job can be done without an outbox table by reading the database's own change log, which most databases keep for their copies. That is called *change data capture*. The principle is identical: the truth changes in one place, and every copy follows from a record of those changes.

### The change that was skipped

`relay` marks each row it has sent, which costs a write per change. The tempting improvement is to have each reader remember the last `seq` it saw and ask for anything higher. Several readers can then share one outbox, and nothing needs marking. It works perfectly in SQLite, where one transaction writes at a time. In a database with many writers at once it loses changes.

The reason is that a number is handed out when the row is *inserted*, and the row becomes visible when its transaction *commits*, and the two need not happen in the same order.

![Two writers on a time axis. Writer A takes number 41 and commits late; writer B takes 42 and commits early. A reader polls in between, sees 42 and moves its mark past 41, which it will never see](03-gap.svg)
<p align="center">Figure 13: Number 41 commits after 42. A reader that remembers "seen up to 42" never comes back for it</p>

How likely is it? Try every order of two writers, each taking a number and then committing, and a reader who looks twice in between and once at the end:

```python
from itertools import permutations


def skipped_changes(careful):
    """(orders in which a reader that remembers the last number it saw misses a change for good, all orders)"""
    missed = total = 0
    for order in sorted(set(permutations("AABBRR"))):
        number, committed, seen, last = {}, set(), set(), 0
        for who in order + ("R",):
            if who == "R":
                unfinished = [n for n in number.values() if n not in committed]
                limit = min(unfinished, default=len(number) + 1) if careful else len(number) + 1
                fresh = {n for n in committed if last < n < limit}
                seen |= fresh
                last = max(fresh, default=last)
            elif who in number:
                committed.add(number[who])
            else:
                number[who] = len(number) + 1
        total += 1
        missed += seen != committed
    return missed, total
```

`skipped_changes(careful=False)` gives 10 of 90. In the careful version the reader never goes past the lowest number that is still unfinished, and gives 0 of 90. PostgreSQL can tell you which transactions are still running, so the careful version can be written there, though it means one slow transaction holds back every reader. The alternatives are to mark rows as `relay` does, to delete them once sent, or to let change data capture do it, since the database's own log is written in commit order.

This fault is nasty because it is rare, silent and permanent. A copy that is missing one change in fifty thousand passes every test. So assume that some copy, somewhere, has drifted, and go looking.

### Finding the difference

How do you compare four million rows in two stores every night without reading them all across the network? Let each side boil its rows down to a few numbers, compare those, and look closer only where they differ.

```python
def fingerprint(rows, low, high):
    """One number for the (key, version) pairs with low <= key < high. The order of the rows does not matter."""
    mark = 0
    for key, version in rows:
        if low <= key < high:
            mark ^= int.from_bytes(hashlib.blake2b(f"{key}:{version}".encode(), digest_size=8).digest())
    return mark


def differences(left, right, low, high, parts=16):
    """Keys whose versions differ between two stores, and how many fingerprints had to be compared to find them."""
    if fingerprint(left.items(), low, high) == fingerprint(right.items(), low, high):
        return [], 1
    if high - low == 1:
        return [low], 1
    step, found, compared = -(-(high - low) // parts), [], 1
    for start in range(low, high, step):
        keys, count = differences(left, right, start, min(start + step, high), parts)
        found, compared = found + keys, compared + count
    return found, compared
```

A fingerprint combines a hash of each key and its version with exclusive-or, so both sides may read their rows in any order. If two fingerprints agree, the ranges are almost certainly the same. If not, split the range into 16 and ask again. With 65,536 rows and three differences between the stores, `differences` finds them by comparing 161 fingerprints of eight bytes each, where sending every key and version across would be 65,536 pairs. If the stores are the same, one comparison says so.

Real systems keep the fingerprints for each range as they go, so that nothing needs reading at all until something differs, and call the arrangement a *Merkle tree*. For a nightly job, two queries that group by `key / 1000` do nicely. A change made between the reading of the two sides shows up as a difference, so check a suspect again a minute later before believing it. What remains is drift, and each case is worth understanding: a row whose version is behind by one was skipped, and a row the source does not have was not deleted.

## Case study: the medicine cupboards

A hospital keeps controlled medicines in locked cupboards, one on each of 120 wards. Every ampoule put in or taken out is written down with two signatures, so far in a paper book chained to the door. The head pharmacist wants a system. Asked what would make it useless, she does not mention speed. "If the count is wrong, two people stay behind after the shift until they know why. And nobody may ever change what was written, including me."

The numbers are quickly dealt with: 6,000 movements a day, 200 bytes each, under half a gigabyte a year. Any store could hold it. What decides here is the list of rules.

1. A cupboard never holds less than nothing.
2. The quantity shown equals the sum of every movement ever recorded.
3. A movement, once written, is never altered or removed. Mistakes are corrected by a further entry.
4. The witness is somebody else.
5. An inspector can ask what the book said on a certain day, *and* what it said about that day before a later correction.

Rules 2 and 3 describe a *ledger*, a shape bookkeepers settled on centuries ago: the entries are the truth, and the balance is only their sum. The tempting table has a row per cupboard and medicine with a quantity that is updated. It keeps the answer and throws away the reasons.

```python
LEDGER = """
create table movements (
    seq       integer primary key,
    at        text    not null,                 -- when it happened
    noted_at  text    not null,                 -- when it was written down
    cupboard  text    not null,
    medicine  text    not null,
    change    integer not null check (change <> 0),
    reason    text    not null check (reason in ('delivery', 'given', 'returned', 'wasted', 'correction')),
    done_by   text    not null,
    witness   text    not null check (witness <> done_by),
    corrects  integer references movements (seq),
    check ((reason = 'correction') = (corrects is not null))
);
create index movements_by_place on movements (cupboard, medicine, at);
create table balances (
    cupboard  text    not null,
    medicine  text    not null,
    quantity  integer not null check (quantity >= 0),
    primary key (cupboard, medicine)
) without rowid;
create trigger no_edits before update on movements begin select raise(abort, 'movements are never changed'); end;
create trigger no_removals before delete on movements begin select raise(abort, 'movements are never removed'); end;
"""


def move_stock(db, cupboard, medicine, change, reason, done_by, witness, at, noted_at=None, corrects=None):
    """Write one movement and the new balance together. Returns the balance."""
    with transaction(db):
        db.execute("insert into movements (at, noted_at, cupboard, medicine, change, reason, done_by, witness, corrects) "
                   "values (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                   (at, noted_at or at, cupboard, medicine, change, reason, done_by, witness, corrects))
        db.execute("insert into balances values (?, ?, 0) on conflict do nothing", (cupboard, medicine))
        return db.execute("update balances set quantity = quantity + ? where cupboard = ? and medicine = ? "
                          "returning quantity", (change, cupboard, medicine)).fetchone()[0]


def balance_at(db, cupboard, medicine, moment, known_by="9999"):
    """What the cupboard held at a moment, according to everything written down by `known_by`."""
    return db.execute("select coalesce(sum(change), 0) from movements where cupboard = ? and medicine = ? "
                      "and at <= ? and noted_at <= ?", (cupboard, medicine, moment, known_by)).fetchone()[0]
```

On 1 May ward 7 receives 20 ampoules at eight, and records 2 given at half past nine and 1 at eleven. The balance is 17. The next morning the count finds 18: at half past nine one of the two had been put back unopened. The nurse writes a correction of +1 *at* 09:30 on the 1st, *noted at* 10:00 on the 2nd. Now `balance_at(..., "2026-05-01T12:00")` says 18, and the same question limited to what was known that evening says 17. Both are true, and rule 5 needs both. Keeping two times, when something happened and when it was written down, costs one column and cannot be added afterwards.

An attempt to take 50 is refused by the check on the balance, and the movement that was already written is rolled back with it. The triggers stop edits by programs. They do not stop an administrator, who can drop a trigger, so each evening the last movement's number and a hash of the whole book so far are printed and put in the pharmacist's safe. Somebody had proposed a blockchain. The printed line does what was wanted from it, since a book rewritten later would no longer match.

`balances` is a copy, and it is allowed because it changes in the same transaction as the truth. A nightly query adds up every movement and compares. If the two ever differ, the ledger is right and the balance is worked out again from it.

The cupboards must open when the network is down, which was the only hard part. Each cupboard has a small computer with its own SQLite file, writes its movements there first, and sends them on, numbered by itself. The central table has a unique constraint on the pair of cupboard and number, so sending twice is harmless. No two machines can disagree, because each movement happens in exactly one place: one cupboard, one book, one writer. When you can divide data by *who is able to change it*, most of the difficulty of keeping copies in step goes away.

**Decision:** relational at every level, with the invariants in the schema. A second store would add nothing, and the size will not matter within the lifetime of anyone involved.

## Case study: thirty thousand beehives

A beekeepers' association puts a scale and three sensors under the hives of its members: weight, temperature, humidity and the loudness of the hum, once a minute. With 30,000 hives that is 500 readings a second, 43 million a day, 15.8 billion a year. At 40 bytes a row, 631 GB a year. A supplier recommends a cluster of nine machines running a wide-column store.

First, the questions.

| Who asks | Question | How often | Must be fresh to |
| --- | --- | --- | --- |
| Alarm | Has any hive lost more than 1.5 kg in ten minutes? The swarm is leaving | Every reading | Seconds |
| Keeper | The latest reading of each of my hives | 12,000 a day | A minute |
| Keeper | One hive's day, or its last month, as a chart | 9,000 a day | Minutes |
| Researcher | All hives over a winter, one or two measures | Twice a week | Last week will do |

The alarm is not a question for a store at all. It needs ten minutes of weights for each hive, 300,000 numbers, and those fit in the memory of the program that receives the readings. It decides before anything is stored. The keeper's first question wants a tiny table with one row per hive, overwritten each minute. That leaves the charts and the researchers, and they want the data arranged in opposite ways: by hive, and by measure.

For the charts, everything belonging to one hive should lie together. How much of it?

| Rows are kept together by | Rows in one group | Size | Trouble |
| --- | --- | --- | --- |
| Day | 43 million | 1.7 GB | A hive's chart is scattered all through it, and all of today's writes hit one place |
| Hive | 525,600 more each year | 21 MB a year | Never stops growing; old data cannot be dropped without searching for it |
| Hive and month | about 43,000 | 1.7 MB | A chart of one day skips over most of it, which costs little |
| Hive and day | 1,440 | 58 KB | A month's chart needs 30 of them, still quick |

In a wide-column store the third is a good answer. Then somebody looked at the readings themselves. A hive in the evening weighs what it weighed a minute ago, give or take a few grams. Consecutive readings are nearly the same, so `pack_series` should do well on them.

```python
def hive_day(seed):
    """One invented day in a hive: lists of the time, weight in grams, tenths of a degree, tenths of humidity, loudness."""
    rnd, grams, day = random.Random(seed), 41_250, []
    for minute in range(1440):
        sun = max(0.0, math.sin((minute - 360) / 720 * math.pi))         # up at six, down at six
        grams += round(rnd.gauss(1.1 * sun - 0.3, 2))                    # nectar comes in by day, dries by night
        day.append((minute * 60, grams // 5 * 5, round(345 + 6 * sun + rnd.gauss(0, 1)),
                    round(600 - 60 * sun + rnd.gauss(0, 3)), round(48 + 10 * sun + rnd.gauss(0, 1.5))))
    return [list(column) for column in zip(*day)]
```

Thirty such days pack to an average of 2,603 bytes, or 1.8 bytes a reading in place of 40. The readings are invented, and real sensors are noisier or quieter, but the association's own sample came out in the same region. One hive's day is one small block.

That changes the size of the problem. Stored as one row per hive per *day*, holding the packed block, a year is 11 million rows and about 28 GB. That is one ordinary relational database for the next ten years.

![Three boxes in a row. Fourteen daily tables of plain rows, 24 GB, dropped a day at a time; then one packed row per hive per day, 28 GB a year; then a weekly file per measure in object storage for researchers](03-hives.svg)
<p align="center">Figure 14: The same readings in three shapes, each for one kind of question</p>

Figure 14 is what they built. New readings go into plain rows, in one table per day, collected and inserted once a second as a single transaction of 500 rows. The tables of the last 14 days are kept, 24 GB. A nightly job packs the day before. Removing the fifteenth day means dropping one table, which is over at once, where deleting 43 million rows is a long job that leaves the table full of holes. Once a week the finished days are written again as columnar files, one per measure, to object storage, where the researchers read them with their own tools and trouble nobody.

Hives on hillsides lose their signal, and a gateway may deliver Friday's readings on Monday. While the day is still in plain rows, that is an ordinary insert with the pair of hive and minute as its key, so a reading that arrives twice changes nothing. After that the block has to be unpacked, merged and packed again. Fourteen days was chosen by measuring how late readings really were: all but one in 40,000 came within nine.

**Decision:** one relational database with a standby, and object storage. The supplier's cluster would have worked. It would also have needed somebody to run it, and the association has one developer, on Thursdays. At a hundred times the size, 50,000 readings a second, the plain rows would no longer fit one machine's writes, and the wide-column store would be right, with the third row of the table as its key and the same packing inside.

## Case study: no two lots alike

An auction house sells about 900,000 lots a year in 340 categories. Every lot has a number, a title, a sale date and an estimate. Beyond that, nothing is common to all. A violin has a maker, a year and the length of its back in millimetres. A tractor has engine hours. A stamp has a country and a condition. Buyers want to say "violins before 1850 with a back under 356 mm", and the specialists want to add a field on a Monday without waiting for a release.

Four shapes were on the table.

**A column for every field.** Some 2,000 columns, nearly all empty in any row. A new field is a schema change. Rejected in a minute.

**A table for every category.** Clean, and every rule can be enforced, but 340 tables, and "everything in Thursday's sale" must read all of them.

**One row per fact:** lot, name of field, value. It is called *entity–attribute–value*, and it is what people invent when they first meet this problem. Any field can be added without asking.

**The common fields as columns, and the rest as a JSON document in one more column.**

The last two can both take a new field on a Monday, so they were tried with 40,000 lots, of which about 2,000 were violins.

```python
LOTS = """
create table lots (
    id         integer primary key,
    category   text    not null,
    title      text    not null,
    sale_date  text    not null,
    low_pence  integer not null check (low_pence > 0),
    attributes text    not null default '{}' check (json_valid(attributes))
);
create table lot_facts (lot integer not null, name text not null, value text not null, primary key (lot, name)) without rowid;
"""

FIELDS = {
    "violin":  {"year": int, "back_mm": int, "maker": str},
    "tractor": {"year": int, "hours": int},
    "stamp":   {"year": int, "country": str},
}


def problems_with(category, attributes):
    """What is wrong with a lot's extra fields: unknown names, and values of the wrong kind. Missing ones are allowed."""
    fields = FIELDS[category]
    return [f"{name}: not a field of a {category}" for name in attributes if name not in fields] + [
        f"{name}: expected {fields[name].__name__}, got {value!r}" for name, value in attributes.items()
        if name in fields and type(value) is not fields[name]]
```

```text
-- the document                                      -- one row per fact
select id from lots                                  select l.id from lots l
where category = 'violin'                            join lot_facts y on y.lot = l.id and y.name = 'year'
  and attributes ->> 'year' < 1850                   join lot_facts b on b.lot = l.id and b.name = 'back_mm'
  and attributes ->> 'back_mm' < 356                 where l.category = 'violin'
                                                       and cast(y.value as integer) < 1850
                                                       and cast(b.value as integer) < 356
```

| Shape | Index added | Steps |
| --- | --- | --- |
| Document | None | 130,578 |
| One row per fact | None beyond the keys | 433,924 |
| Document | `(category)` | 16,791 |
| One row per fact | `(category)` | 28,990 |
| One row per fact | The same, and `(name, value)` | 222,376 |
| Document | `(category, attributes ->> 'year')` | 7,421 |

Each condition on a fact is a join. The fifth line is the odd one: a second index made the query nearly eight times *slower*. The planner saw that it could now find all the years without touching the table, and started there, with 40,000 facts of which 2,071 were about violins. After `analyze` it starts from the rarer field instead and needs 29,440 steps, no better than without the new index. One table that holds every kind of value for every category gives a planner very little to go on. The casts are needed because `value` has to be text. Leave them out and the comparison is made letter by letter: in the sample, 3,870 tractors have more than 900 hours, and `value > '900'` finds 211 of them, because the text "12000" comes before "900". Nothing reports an error.

The document wins, and gives up something. The database no longer knows what a violin is. So the list of allowed fields, `FIELDS` here and a table in the real system, is itself data that specialists can edit, and `problems_with` is called by every program that saves a lot. A field that turns out to matter to everybody is promoted: the condition of a lot, on a scale of 1 to 5, became a column in the second month, when somebody wanted to forbid a lot being sold without one.

Free text and counts beside each filter, "Maker: Hartley (12)", are the business of a search index, fed from an outbox as in Figure 12. It holds the lots of coming sales, about 40,000, and can be rebuilt over lunch.

**Decision:** relational for lots, bids and money, with a JSON column for what differs; object storage for photographs; a search index as a copy. The varied data pointed towards a document store. The bids pointed the other way, and it was easier to give a table some freedom than to give a document store the rules of an auction.

## Case study: a code under every cap

A drinks company prints a code under 400 million bottle caps. For twelve weeks people type them into an app, and one in 5,000 wins something. Each code may be claimed once. On the last evening, during the final advertisement, everybody claims at the same time. The estimate is 25,000 codes a second for about a minute.

What must be stored? The first design loads all 400 million codes into a table, each with a column that says whether it is used. The load alone takes days, and every wrong guess costs a read. But a code need not be looked up to be recognised, if it is made so that it can be checked by arithmetic:

```python
import hmac

CLEAR = "ACDEFGHJKLMNPQRTUVWXY34679"            # 26 characters that are hard to mistake for one another


def letters(number, count):
    out = ""
    for _ in range(count):
        number, digit = divmod(number, len(CLEAR))
        out = CLEAR[digit] + out
    return out


def cap_code(secret, serial):
    """The code for one bottle cap: seven characters of serial number and four that only we can work out."""
    front = letters(serial, 7)
    return front + letters(int.from_bytes(hmac.digest(secret, front.encode(), "sha256")[:8]), 4)


def cap_serial(secret, code, printed):
    """The serial number in a code, or None if the code was mistyped, guessed or never printed."""
    code = code.upper().replace(" ", "").replace("-", "")
    if len(code) != 11 or not set(code) <= set(CLEAR):
        return None
    serial = 0
    for letter in code[:7]:
        serial = serial * len(CLEAR) + CLEAR.index(letter)
    genuine = hmac.compare_digest(cap_code(secret, serial), code)
    return serial if genuine and serial < printed else None
```

Four characters from an alphabet of 26 make 456,976 endings, and without the secret only one in that many guesses is right. A mistyped or invented code is turned away in a few microseconds without touching any store. And now an *unclaimed* code does not need to be stored at all. The only fact worth keeping is a claim, and only about 60 million of those are expected, some 5 GB.

What does claiming need? One key, and one rule: the first to write it wins.

```python
import threading


class ClaimStore:
    """The one command that matters here, as a key-value store would offer it: store a value only if the key is new."""

    def __init__(self):
        self.values, self.lock = {}, threading.Lock()

    def put_if_absent(self, key, value):
        """Returns the value that is stored afterwards: ours if the key was new, somebody else's if it was not."""
        with self.lock:
            return self.values.setdefault(key, value)


def claim_cap(store, secret, printed, code, person):
    serial = cap_serial(secret, code, printed)
    if serial is None:
        return "not a code"
    return "yours" if store.put_if_absent(serial, person) == person else "already used"
```

Notice what comes back. If the answer to a successful claim is lost on the way to the phone, the person presses the button again. "Already used" would be true, and infuriating. Because the store returns *whose* claim it holds, the second press says "yours", as the first did.

This is the data a key-value store was made for: one question, by exact key, at a rate that is modest for twelve weeks and enormous for a minute. The serial numbers are hashed to places by the store, so neighbours scatter and no machine is favoured. DynamoDB, to take one whose limits are published, handles 1,000 small writes a second on each partition, so 25,000 need the table spread over at least 25, arranged before the evening and not during it. What they must *not* add is a counter of all claims so far, updated with each one. That would be a single key taking 25,000 writes a second. The app shows a total that is counted every ten seconds from the change stream.

Could a relational database do it? For all but one minute, easily. For that minute it would need splitting over several machines, by a team of three, for a promotion that ends on a Sunday. Renting the capacity and handing it back is the better bargain. But the prizes, the winners' addresses and the letters to them stay in the company's relational database, where they need transactions and where the auditors will look. Winning claims reach it through a queue, a few a second.

**Decision:** arithmetic first, a key-value store for claims, relational for everything after a win. In the thirteenth week the claims are exported to one file, and the store is deleted.

## Case study: five months without a shore

A research ship sails for five months with eleven scientists and three laboratories. They log samples, 400 a day at most, and look them up constantly. There is a satellite link, slow and dear. The ministry's standard is a managed cloud database.

At sea the standard is a database that cannot be reached. The whole expedition's records come to 90 MB. They belong in one SQLite file on one small computer in the dry laboratory, served to the other two by a web page, with a copy taken every hour to a second computer at the other end of the ship and every day to a memory stick in the captain's safe. In port, the file goes into the cloud database in one evening. Each sample's key is a random identifier printed on its label before sailing, so nothing collides with what other ships collected.

Everything else in this chapter weighs load, rules and shapes. This case is about a question that comes before them: where will the people be when they need the answer, and what lies between them and it?

## Eight small surprises

Each of these is a line or two that looks right. Cover the right-hand side, say what you expect, and then look. All were run in SQLite.

```text
1  select 0.1 + 0.2, 0.1 + 0.2 = 0.3                               0.30000000000000004   0 (false)
2  insert '0700900123' into a column declared integer; read it     700900123
3  insert null twice into a column declared unique                 both accepted
4  shops are S01, S02 and null: count where shop <> 'S01'          1
5  is 'S09' not in (the same three)?                               neither true nor false: no row
6  'diffuser' like '%fuse%'                                        1 (true)
7  '9/3/2026' < '10/2/2026'                                        0 (false)
8  insert a payment for a repair that does not exist               accepted
```

**One** is why money is stored in pence as a whole number, or in the database's exact decimal type. Three parts at £1.10 kept as fractions add up to 3.3000000000000003, and a report that checks payments against totals finds differences that nobody can explain.

**Two.** A telephone number is not a number. You will never add two of them, and the first zero matters. The same goes for postcodes, part codes and account numbers. If arithmetic on it makes no sense, it is text.

**Three** follows from what null means: unknown. Two unknown values are not known to be equal, so `unique` lets them both in. PostgreSQL does the same unless the index says `nulls not distinct`. If a customer must have an email address, say `not null` as well.

**Four and five** have the same cause. Is an unknown shop different from S01? Unknown, so the row is left out, and the count is 1 and not 2. Is S09 absent from a list with an unknown in it? Also unknown. One null in a subquery makes `not in` return nothing at all, for every row. Write `not exists`, which asks whether a matching row was found and gets a plain answer.

**Six** came from a column named `tags` that held `fuse,hinge,lid`. A list squeezed into one text field can be searched only by looking inside every row, and the search finds words within words. Give a list a table of its own with one row per item.

**Seven.** Dates as text compare correctly only when the largest unit comes first and every part has a fixed width. `2026-03-09` sorts, and even `2026-3-9` does not.

**Eight** is SQLite's own. For the sake of old programs it does not enforce foreign keys unless each connection asks for it, which `open_shop_db` does in its second line. The general point holds for every database: a rule in the schema protects you only while it is switched on. Bulk loads often disable constraints for speed, and somebody must put them back *and* check what came in meanwhile.

## Four incidents

All four are invented, from parts that are common. In each, the interesting line is the one that says what people believed.

### The query that changed its mind

A ski-hire firm has 60 branches and a website. In its bookings table the website counts as branch `WEB`. On the first Saturday of December the morning packing list, which normally takes 2 seconds, does not finish.

| Time | Event |
| --- | --- |
| 02:00 | The yearly job deletes last season's bookings, 1.9 million of them |
| 02:40 | The database, noticing that the table has changed, samples it again on its own |
| 06:30 | The new season's web bookings, held back until now, are loaded: 1.8 million rows for `WEB` |
| 07:00 | The packing list for `WEB` starts. It is still running at 07:20 |
| 07:25 | "Nothing was released this week," says everybody, correctly |
| 08:10 | The database is moved to a machine twice as large. No change |
| 08:50 | Somebody compares the plan's estimate with reality: 90 rows expected, 1.8 million found |
| 08:52 | `analyze bookings`. Eleven seconds later the list takes 2 seconds again |

*Believed:* the database is overloaded. *True:* it was doing exactly what a sensible planner does with 90 rows, which is to look each one up separately in the customers table. It did so 1.8 million times. The statistics had been taken in the four hours when the table was nearly empty. In time the database would have sampled it again unasked, but three larger tables loaded that night were ahead of it.

*Changed afterwards:* every bulk load ends with an `analyze`. The dashboard lists the ten queries whose time changed most since yesterday, by comparing the text of the query and not its plan. And the phrase "nothing was released" was replaced on the incident form with two questions: what code changed, and what *data* changed?

### The backup that opened perfectly

A village theatre sells tickets from a program that keeps everything in one SQLite file, in write-ahead mode. Every night a script copies `tickets.db` to another machine. Every month the manager's nephew opens a copy, runs `pragma integrity_check`, sees `ok`, and signs the sheet. In March the computer dies on a Friday afternoon. The copy from Thursday night is restored. It opens, it is `ok`, and it has no sale in it later than Sunday.

*Believed:* a copy that opens and passes its check is a good copy. *True:* in write-ahead mode, new transactions go to a second file, `tickets.db-wal`, and are moved into the main file when about 4 MB have collected, or when the last program closes the file. This program was never closed, and a small theatre takes days to write 4 MB. The script copied one file of two. What it copied was a perfectly sound database, as of Sunday.

It is easy to repeat. After 900 bookings have been moved to the main file and 75 more have been made:

```python
import os
import shutil


def careless_copy(path, to):
    """What the theatre's script did: copy the file whose name everybody knows."""
    shutil.copyfile(path, to)


def careful_copy(db, to):
    """Ask the database for a copy. It includes everything committed, even while others are writing."""
    if os.path.exists(to):
        os.remove(to)
    target = sqlite3.connect(to)
    db.backup(target)
    target.close()
```

```text
live database      975 bookings
careless_copy      900 bookings, integrity_check says ok
careful_copy       975 bookings, integrity_check says ok
```

*Changed afterwards:* the script asks the database for the copy. And the monthly test no longer asks whether the backup *opens*. It asks when its newest row was written, and compares the count with the live one. A backup has to be tested for being complete and recent, and the file cannot tell you that about itself.

### One column, nine minutes

A botanical garden sells timed entry. At 10:06 on a bank holiday Monday, a developer adds a column to the `visits` table. It has been tried on a copy, where it took 4 milliseconds, since a new empty column needs no rewriting of the rows. The website stops at once.

![A timeline of locks. A report reads the visits table from 10:02 to 10:15. The change to the table asks for an exclusive lock at 10:06 and waits. Every read after 10:06 queues behind it, until the change is cancelled](03-lock-queue.svg)
<p align="center">Figure 15: The change waits for the report, and everybody else waits for the change</p>

*Believed:* the new column has locked the table. *True:* the new column never got its lock. At 10:02 somebody in the office had started a long report, which reads `visits`, and any reader holds a weak lock that says "do not change this table's shape while I am here". Adding a column needs the strongest lock there is, one that conflicts even with readers, so it waited for the report. And then every ordinary read arriving after 10:06 waited behind *it*, since PostgreSQL makes newcomers queue behind a request they would conflict with. A 4-millisecond change held up the whole garden, not while it ran but while it stood in the queue. At 10:15 it was cancelled, and 3,000 waiting requests went through in a rush.

*Changed afterwards:* every schema change begins with `set lock_timeout = '2s'`. If it cannot get the lock in two seconds it gives up, the queue behind it dissolves, and it tries again a minute later. Reports moved to a read copy. And a rehearsal now happens with traffic running, because a change that is instant on an idle copy has only been tested for the part that never goes wrong.

### The members who came back

A federation of swimming clubs lets people search for a club and its officials. When somebody leaves and asks to be forgotten, their row is deleted. In May the search index is moved to a new format: a job builds a fresh one from last night's snapshot of the database, so as not to burden the live one, then applies the changes made since by reading the outbox. It is checked by searching for 200 known people. All are found.

Three weeks later a woman who had been deleted *on the day of the move* writes to ask why her name and her club still come up. So do 11 others.

*Believed:* the index equals the database plus the changes. *True:* the outbox recorded changed rows. Deleting a row had never written anything to it, because on the old index a second program did the deleting directly. So the snapshot still held 12 people who were deleted later that day, and nothing in the stream of changes said that they had gone. The test had searched for people who should be there. Nobody searched for people who should *not*.

*Changed afterwards:* a deletion is a change like any other. It goes through the outbox with a version number, and the copy keeps a small record that says "member 40,211, deleted, version 7", so that a late or old copy cannot bring her back. The nightly comparison now looks both ways, for rows missing from the copy and rows that only the copy has. And because this was personal data, the twelve were written to.

## Living with a database

### A register of what lives where

The most useful document about a system's data fits on a page. The repair chain's looks like this, and a change that adds a store, or a copy, must add a line.

| Data | The truth | Copies, and how they are fed | If the store is lost | Kept for | Who answers for it |
| --- | --- | --- | --- | --- | --- |
| Repairs, payments, parts | Main database | Standby; nightly backup; search index and reports from the outbox | Standby takes over in a minute; up to 5 seconds of changes may be gone | Seven years | Shop systems |
| Photos | Object storage | A second region | Fetch from the second region, slowly | One year after collection | Shop systems |
| Notes, for searching | Main database | This *is* a copy | Rebuild in 20 minutes; search is off meanwhile | As the repair | Search |
| Status codes | Main database | Key-value cache | Texts link to a "please ring us" page | 60 seconds | Shop systems |
| Till receipts not yet sent | The till itself | None | **Lost** | Hours | Nobody, until this table was written |

The last line is what such tables are for. Nobody had listed the tills as a store, and for up to an hour they held the only record of money taken.

### What to watch

| Measure | Why | Look for |
| --- | --- | --- |
| Time per query, 99th percentile, for each kind of query | An average over all queries is dominated by the trivial ones | Twice last week's figure at the same hour |
| Rows read divided by rows returned | The mark of a missing index, long before anybody complains | Above 100 for a query that runs often |
| Age of the oldest open transaction | It blocks schema changes, and keeps old versions of rows from being cleaned up | Over five minutes |
| Connections in use, and waiting for a lock | Waiting looks like idleness on every other graph | Anybody waiting over a second |
| Disk space, *and the days left at this week's rate* | 80% full may be a year away or tomorrow | Under 60 days: plan. Under 14: act |
| Rows unsent in the outbox, and the age of the oldest | How far behind the copies are | Older than the register allows |
| Largest number used in each counter key | A 32-bit counter ends at 2,147,483,647 and then every insert fails | Half way |
| Time since the last backup that was *restored* | The rest is hope | Over a month |

The second row deserves a place on the wall. It turned up in "Weigh each question" as arithmetic, and here it is again as a measurement. A query that reads 440,000 rows to return 25 has a ratio of 17,600.

The seventh is easy to forget, because nothing slows down on the way. A table that gains 40 rows a second uses up a 32-bit counter in $2^{31} / 40 / 86{,}400 \approx 621$ days. Look also at the columns that *refer* to the counter. It is easy to widen the key and leave a narrower column in another table pointing at it.

### Changing a table while it is in use

The repairs table has `item`, free text typed at the counter: "Kettle", "kettle ", "green kettle". Head office wants a `kind` with one of twenty values. The change must happen while 40 shops work, and while, for a few minutes of any release, the old program and the new one run side by side. So no step may break either of them.

| Step | What changes | Old program | New program | Way back |
| --- | --- | --- | --- | --- |
| 1. Add | An empty column `kind`, allowed to be null | Does not notice | Not yet released | Drop the column |
| 2. Write both | The new program fills `kind` on every save, and still reads `item` | Leaves it null | Running | Release the old one |
| 3. Fill | A job fills it for old rows, in batches | No longer running | Running | Stop the job |
| 4. Read | The new column is used where it matters | – | Running | Go back to reading `item` |
| 5. Tighten | `kind` becomes `not null` | – | Running | Loosen it |

The order is add, fill, use, and only then forbid. Removing a column goes the other way: stop reading it, stop writing it, wait a week, drop it. The step people skip is the wait, and it is the only one that lets you undo.

Step 3 must not be one large `update`. That would hold locks on 440,000 rows until it finished, and lose everything if it failed near the end.

```python
def backfill(db, kind_of, after=0, batch=500, pause=lambda: None):
    """Fill repairs.kind for old rows, a batch at a time in order of id. Returns the last id done, to go on from later."""
    while True:
        with transaction(db):
            rows = db.execute("select id, item from repairs where id > ? order by id limit ?", (after, batch)).fetchall()
            for repair_id, item in rows:
                db.execute("update repairs set kind = ? where id = ? and kind is null", (kind_of(item), repair_id))
        if not rows:
            return after
        after = rows[-1][0]
        pause()
```

Each batch is a transaction of its own that lasts perhaps 20 ms. With a pause of 80 ms between batches, the shops hardly feel it, and 880 batches take a minute and a half. If the copies start to lag, `pause` waits longer. `and kind is null` is there for the technician who corrects a kind by hand while the job runs: the job must not overwrite somebody who knows better.

### Backups, and the day you need one

Two questions decide what kind of backup you need, and the owner of the business should answer both. How much work may we lose? How long may we be closed? A nightly copy loses up to a day, which for the chain is 1,200 repairs and the money for them. If the database's log is also sent away continuously, the loss shrinks to seconds, and the database can be put back to *any moment*, such as 14:31, just before somebody ran a `delete` without its `where`. That second ability is needed more often than the first. A standby copy does not provide it, since it repeats the `delete` faithfully within a second.

The time to be back is mostly copying. The chain's database and its indexes come to about 4 GB after five years, and at 100 MB a second that is under a minute. At 2 TB it is nearly six hours, plus the time to replay the day's log, plus the time to find the person with the password. Work this out before the day. If the answer is longer than the business can bear, you need a standby as well as a backup, or less data in the one place.

Then practise. Once a month, restore onto an empty machine, by following the written instructions, with somebody who did not write them. Check the newest row and the counts, as the theatre learned to. Note how long it took, and put the figure in the register.

### Who may see it

The easiest arrangement is one account with every right, used by the website, the reports, the nightly jobs and whoever is on call. It works until one of them has a bug. The chain gives each program an account of its own. The website's cannot change the shape of tables. The report account can only read, and only from the read copy. The search relay sees the outbox and nothing else. When a wrong `delete` runs at 14:31, the log then says who did it, and most programs could not have done it at all.

Mark the columns that hold personal data in the register, and let programs that do not need them read a *view*, a stored query that leaves them out. Two kinds of leak need no burglar at all. One is last night's backup, restored on a developer's laptop "to test with real data"; make up test data instead, as `sample_repairs` does, with the right sizes and the right skew. The other is the log file into which a program wrote the whole record when something failed.

Encrypting the disk is worth turning on, and does less than its name suggests. It protects against a stolen disk. A program that is allowed to ask the database gets everything in plain text, and so does a thief who has its password.

### When it is slow

A page for whoever is on call, in the order in which to look:

| See first | If so | Do now | Then |
| --- | --- | --- | --- |
| Are many sessions waiting for a lock? | Find the one at the front that is not waiting | End that session; if it is a schema change, cancel it | Set a lock timeout for whatever it was |
| Is one query new at the top of the list by total time? | Compare estimated rows with actual | `analyze` its tables; switch off the feature that asks it | Add the index; add the query to the watch list |
| Is one table suddenly larger? | A load, or a purge that has stopped | Stop the load | Load in batches, at night |
| Is the disk busy with writes and reads quiet? | Compaction, a backup, or an index being built | Pause it if you can | Give it a slower limit |
| Is everything a little slower and traffic up? | Honest load | Turn off what the register calls optional | Chapter 6 |

Before ending a session, copy its query and its plan somewhere. It is the only witness, and it will not be there afterwards.

### A fair trial

"We tried it, and it was faster" is said of nearly every database that was later regretted. A trial between two stores is easy to get wrong in the same few ways:

- **Too little data.** With 100,000 rows everything fits in memory and all stores are quick. Load three years of it, generated if need be, with the *skew* of real data: one shop five times as busy as the rest, a few customers with thousands of repairs.
- **An empty store.** Measure after the load has settled and the first compaction has run, then for an hour, not for a minute. Log-structured stores in particular are at their best before the first big merge.
- **One client that waits politely.** A tester who sends the next request when the last is answered never shows a queue. Send requests at the rate you expect, whether or not answers come back.
- **Different promises.** One store that confirms after writing to disk and to a second machine will lose to one that confirms from memory. Set both to what you need first.
- **Only the sunny day.** Pull the plug on one machine while the test runs. Add an index to the full table. Restore a backup. These take up more of your life with a store than its speed does.

Write down in advance what result would make you choose the newcomer. If no result would, save yourselves the week.

## Moving house

Suppose the case is made, and a year's data must move from one store to another while people use it. Chapter 6 moves pieces between machines of one kind. This is harder: the two stores differ in kind, and the programs that use them differ too.

![A timeline of six weeks. Reads and writes go to the old store; first changes are copied to the new one, then history is copied in, then answers are compared, then reads move over in steps, then writes move and the direction of copying is reversed](03-moving.svg)
<p align="center">Figure 16: Six weeks, one change of truth. The old store stays able to take over until the last step</p>

1. **Follow.** Send every change to the new store, from the outbox. It has holes, because it starts from now.
2. **Fill.** Copy the history in batches, while changes go on arriving.
3. **Compare.** Count, take fingerprints, and send a sample of real questions to both, answering from the old one.
4. **Read from the new one,** for one shop, then ten, then all. Writes still go to the old.
5. **Turn round.** In one planned minute, writes go to the new store, and an outbox *there* feeds the old one. Until this moment going back was trivial. After it, going back is still possible, because the old store is kept up to date.
6. **Say goodbye.** When a full month has passed, with a month's end in it, stop feeding the old store and archive it.

The trap is in the second step. A batch is read from the old store, and before it is written to the new one, some of its rows change. The change arrives first, then the batch, carrying older rows. The remedy is known from `SearchView`: keep a version with every row and ignore anything not newer. One case is easily missed.

```python
class NewHome:
    """The store being moved into. Every row carries its version; a deleted row leaves its version behind."""

    def __init__(self, remember_deletes=True):
        self.rows, self.remember_deletes = {}, remember_deletes          # key -> (version, value); None means deleted

    def apply(self, key, version, value):
        if version <= self.rows.get(key, (0, None))[0]:
            return False
        self.rows[key] = (version, value)
        if value is None and not self.remember_deletes:
            del self.rows[key]
        return True

    def live(self):
        return {key: row for key, row in self.rows.items() if row[1] is not None}


def move_in(rows, changes, target, batch=5, seed=1):
    """Copy `rows` in batches while `changes` (key, value or None to delete) go on arriving, in a random order of events.
    Returns what the old store holds at the end, which is what the new one should hold."""
    rnd, old = random.Random(seed), {key: (1, value) for key, value in rows.items()}
    to_copy, to_come, in_hand, outbox = sorted(old), list(changes), [], []
    while to_copy or to_come or in_hand or outbox:
        event = rnd.choice(["read a batch", "write the batch", "change", "follow"])
        if event == "read a batch" and to_copy and not in_hand:
            in_hand = [(key, *old[key]) for key in to_copy[:batch] if old[key][1] is not None]
            to_copy = to_copy[batch:]
        elif event == "write the batch":
            for row in in_hand:
                target.apply(*row)
            in_hand = []
        elif event == "change" and to_come:
            key, value = to_come.pop(0)
            old[key] = (old.get(key, (0, None))[0] + 1, value)
            outbox.append((key, *old[key]))
        elif event == "follow" and outbox:
            target.apply(*outbox.pop(0))
    return {key: row for key, row in old.items() if row[1] is not None}
```

Run a thousand moves of 40 rows, with 60 changes arriving in random order, some of them deletes. With `remember_deletes=True` the two stores agree at the end every time. With `False`, 25 of the thousand end with rows in the new store that no longer exist in the old one. A batch was read, one of its rows was deleted, the delete arrived in the new store and found nothing to delete, and then the batch brought the row in. Since the new store remembered nothing, version 1 of a dead row looked new. It is the federation's incident again, made by a program that handles versions with care. Keep the marks of deleted rows until the copying is over, then sweep them out.

## What it costs

The prices here are illustrative; the shape of the sums is not. A database server is £310 a month, disk attached to it £0.10 a gigabyte, object storage £0.02 a gigabyte. A store that charges by the request, with nothing to rent, takes £1.00 for a million writes and £0.20 for a million reads. A day of an engineer's time is £400.

Start with the photographs, because they show why shape decides price. After a year there are 2.6 TB. In object storage that is £52 a month, copies on several machines included. In the database it is £260 for the main server's disk, the same again for the standby, and more for each backup kept, while every backup and restore takes seven hours longer. The rows that matter would be 0.03% of what is copied every night.

Then rent or requests?

```python
def rented_cost(writes_per_second, peak=4, per_server=2000, server=310):
    """Pounds a month for servers sized for `peak` times the average write rate, kept below 70% busy, plus a standby."""
    return (max(1, math.ceil(writes_per_second * peak / (0.7 * per_server))) + 1) * server


def metered_cost(writes_per_second, reads_per_write=10, per_million_writes=1.00, per_million_reads=0.20):
    """Pounds a month for a store that charges for each request. It follows the average and does not care about the peak."""
    return writes_per_second * 30 * 86_400 / 1e6 * (per_million_writes + reads_per_write * per_million_reads)
```

| Average writes a second, with ten reads each | Rented servers | By the request |
| --- | --- | --- |
| 1 | £620 | £8 |
| 10 | £620 | £78 |
| 80 | £620 | £622 |
| 300 | £620 | £2,333 |
| 1,000 | £1,240 | £7,776 |
| 3,000 | £3,100 | £23,328 |

![Cost per month against average writes a second. By the request the cost rises in a straight line from nothing and crosses the rented line of 620 pounds at about 80 writes a second; at 400 it is more than three times as dear](03-cost.svg)
<p align="center">Figure 17: Paying by the request suits small and spiky work; steady work is cheaper on something you rent</p>

The lines cross near 80 writes a second at these prices. The rule behind the crossing is more use than the number: rented servers are paid for at the peak, requests at the average. The bottle caps, with a minute at 25,000 a second and weeks at almost nothing, are at one extreme. The beehives, 500 a second day and night, are at the other.

And then the people. Each *kind* of store has its own upgrades, backups, alarms, failure drills and on-call knowledge. Put that at a day and a half a month for the first year and a day after that. One extra kind costs £400 to £600 a month in time, more than the servers for many of the systems in this chapter, and it never appears on the invoice. Two people should understand each kind well enough to restore it. A team of four with five kinds of store does not have five stores. It has two, and three risks.

## How the choice changes as you grow

| Stage | Numbers | Where data lives |
| --- | --- | --- |
| One shop | 30 repairs a day; a few hundred photos a week | One relational database, even SQLite on one server; photos in object storage; a nightly backup |
| 40 shops | 1,200 repairs a day; 2.6 TB of photos a year | One managed relational database with a standby copy; object storage; the database's own text search; indexes chosen from the question list |
| 2,000 shops and a customer app | 60,000 repairs a day; a million status checks a day | Read copies of the database; a key-value cache for status codes; a search index fed from an outbox; a warehouse for reports; data split by shop when writes outgrow one machine |

The truth stays in a relational database at every stage. What changes is the number of views fed from it. That is the value of the "one source, many views" pattern: each step adds a copy without moving the truth.

## Failure modes

| Failure | How you notice | What to do |
| --- | --- | --- |
| A query has no index and scans more rows each month | Slow-query log; p95 creeping up; plan says SCAN | Add the index the question needs; check plans for new queries |
| Too many indexes | Writes slow down; disk grows faster than data | Drop indexes no query uses; databases report index usage |
| A good plan turns bad overnight | One query slow, nothing released; estimated and actual rows far apart | Collect statistics after every bulk load; watch the queries whose time changed |
| A copy drifts from the truth | Searches miss recent changes; counts differ | Feed copies from an outbox or change log; compare fingerprints nightly, both ways; rebuild |
| A document grows without limit | Reads slow; size limits hit | Move the growing list into its own collection or table |
| One key gets most of the traffic | One machine busy, the rest idle | Choose a better partition key; cache the hot key (Chapter 6) |
| Orphaned files | Object storage grows faster than rows | Sweep objects with no database row after a day |
| A schema change locks a large table | Writes stall during a release | Set a lock timeout; add nullable columns; fill them in batches; build indexes without locking |
| Compaction falls behind | Reads slow down and disk fills | Leave disk headroom; slow the writers; tune compaction |
| Two transactions break a rule together | A total that should be impossible; found by a nightly query | Give the rule a row; use a constraint; use serialisable and retry |

## A mock interview: lost property

Forty-five minutes, shortened. The comments between the lines say what the interviewer is weighing.

**Interviewer:** A national railway wants one system for lost property. Staff at any station record what they find; passengers report what they've lost. Where would you keep the data?

**Candidate:** Can I start with how much there is, and what would be a disaster?

**Interviewer:** 310 stations. About 1,100 items a day. Passengers send in 2,600 reports a day. Unclaimed things are sold after three months. As for a disaster, you tell me.

**Candidate:** Giving an item to the wrong person, I think. Or giving it out twice, so that the second person travels to a station for something that's gone. Losing a day of records would be bad but survivable, because the things themselves are still on the shelf with labels on them.

> A good opening. The candidate asked for the invariant before the volume was fully known, and noticed that the physical world holds a copy of the data.

**Candidate:** So 1,100 a day is 400,000 a year, but only three months are live, about 100,000 items. Say 2 KB each: 200 MB. If each has two photos of 1.5 MB, that's 300 GB of photos at any time. Two very different piles. The photos go to object storage with the name kept on the item.

**Interviewer:** And the items?

**Candidate:** They're all so different. An umbrella, a wheelchair, a wedding dress, a set of false teeth. A phone has a make and a number, a coat has a size. I'd put them in a document store, so that each kind can have its own fields.

**Interviewer:** All right. A woman comes to the counter at Eastgate for a violin. At the same moment her brother asks for it at the central office, where they can see it on the screen. Both clerks press "hand over".

**Candidate:** The item gets a status... Each clerk's program reads the document, sees "held", and writes it back as "returned". Both could succeed. I need the write to be conditional: change it to "returned" only if it's still "held". A document store can do that on a single document, so it's still possible.

**Interviewer:** It is. What else happens at a handover?

**Candidate:** You'd record who took it, what identification they showed, and close their report. So an item, a handover and a report all change together. That's a transaction over three records. Some document stores offer that. But I picked the document store because the *items* vary, and what's difficult here is the handover. I'd like to change my mind. Relational, with real columns for what every item has, and a JSON column for what differs.

> The turning point, about ten minutes in. The first choice came from the look of the data, the second from the rules. The candidate was led there by a question, but drew the conclusion alone and said plainly that it was a change.

**Interviewer:** Show me what stops the double handover.

**Candidate:** Two things, on purpose. The update says `where id = ? and status = 'held'`, and the program checks that one row changed. And the handovers table has the item's number as its primary key, so a second handover can't be inserted, even by a program somebody writes next year without knowing about the first check.

**Interviewer:** Isn't one enough?

**Candidate:** The constraint is enough to be correct. The condition gives the clerk a decent message instead of an error. If I had to keep one, the constraint.

**Interviewer:** Let's do the matching. I've lost a black umbrella between Monday and Wednesday, somewhere on the coast line.

**Candidate:** How much of what's handed in is umbrellas?

**Interviewer:** Eight per cent.

**Candidate:** So 88 a day, 264 in three days. The clerk picks from a list of kinds, and the index is on kind and then the date found, only for items still held. That finds the 264 in one run. Then colour and line narrow it to perhaps 30, and a person looks at 30 photographs. I don't need a search engine for that. I'd have expected to say "full-text search" here, but free text is the poorest thing we have: one clerk writes "brolly", another "umbrella, dark".

**Interviewer:** Suppose they do type something.

**Candidate:** Then the database's own text search over the live 100,000 is enough. I'd add a small list of synonyms. If it ever got slow or people wanted cleverer matching, a search index fed from the database, and rebuilt from it if it's wrong.

> Arithmetic instead of a product name. Notice "a person looks at 30 photographs": the best component in this step is a human being, and the design leaves room for one.

**Interviewer:** Can passengers search online themselves?

**Candidate:** I'd be careful. If the page says "found: gold ring, engraved 'Anna 1987', platform 2", anyone can come and claim it. So the public form *takes* a description and says "we may have it, come and describe it". The staff see the details and ask the questions. In the data, that means the identifying details are marked, item by item, as not to be shown, and the public side uses an account in the database that can't read that column at all.

**Interviewer:** Some of these items are passports.

**Candidate:** Then the name in it is personal data, and so is everything in the reports. I'd keep the owner's details in a table of their own, with access logged, so that a clerk looking for an umbrella never sees them. They're deleted with the item after three months. That has to reach the photos too, and any search copy. I'd drive it all from the row: mark it, so that nobody sees it any more, delete the photos, then delete the row, and have a nightly job look for photos that have no row.

**Interviewer:** And the backups?

**Candidate:** They still hold deleted rows until they age out. I'd keep them for 30 days and say so in the privacy notice. After a restore, the deletions since the backup have to be done again, so I'd keep a list of deleted numbers somewhere the restore won't overwrite.

> Strong. Restoring a backup brings deleted people back, and few candidates think of it.

**Interviewer:** A small station has no network for the afternoon. Somebody hands in a bag.

**Candidate:** The clerk needs to record it anyway. Each station gets rolls of labels with random codes, so an item has its key before any computer knows about it. The tablet stores the record and sends it later. If it's sent twice, the key is the same, so the second does nothing. What the station can't do offline is hand over an item, because... wait. Actually it can, for things on its own shelf. An item can only be handed over where it physically is. The conflict I was afraid of, two counters and one violin, needs the central office to press the button for something it isn't holding.

**Interviewer:** So?

**Candidate:** So only the place that has the item may hand it over. The central office can *reserve* it, and send for it. That's a better rule than anything I'd do in the database: one item, one place, one writer. The constraint stays, in case I'm wrong.

> The best moment. The candidate went looking for a cleverer mechanism and found that the shelf already provides one.

**Interviewer:** This grows to 25 countries.

**Candidate:** 25 times 1,100 is 27,500 items a day, which is still one every three seconds. The size doesn't force anything. The law might: each country has its own periods, and some will want their citizens' data kept at home. I'd run one database per country with the same schema. When a train crosses a border, a report is sent to the neighbours' systems as a message. I wouldn't build it now, but I'd put the country in the label codes from the first day, since that costs one letter.

**Interviewer:** Last one. What worries you about this design?

**Candidate:** The status on the item, because it's written by many screens. Every night I'd check that each returned item has a handover and each handover has a returned item, and that nothing is "held" at a station that says its shelf is empty. And I haven't said how items move between stations. I'd want a table of movements, with the present place on the item changed in the same transaction. I should have asked about that at the start.

The candidate was not flawless. The document store came too quickly, and the movements came out only at the end. What carried it was that every choice had a reason that could be checked, that the numbers were used to *remove* parts, and that the changes of mind were said aloud.

### What to say in an interview

Start from the question list and the invariants, not from a product name. "Payments and repair status must change together, so they need a transaction, which points to a relational database." Then say where the big files go and why. Name the indexes the main queries need, with column order. If you add a second store, say which copy is the truth, how the second one is fed, and how far behind it may be. If you do that for every copy you draw, you will have answered most follow-up questions before they are asked.

## Questions an interviewer may ask you

**Why not start with a NoSQL store so that it scales later?**
Because scaling is not the problem I have, and the relational features solve problems I do have: transactions for payments, constraints for stock, and unplanned questions from the business. One relational database handles the repair chain's load many times over. If writes outgrow it, I can split the data by shop, and that change is smaller than rebuilding transactions by hand in a store that lacks them.

**How would you find late repairs across all shops quickly?**
Add a second index on `due_date`, or better, a partial index on `due_date` covering only repairs that are not closed, since only those can be late. That keeps the index small: about 12,000 open repairs rather than every repair ever taken in.

**How do you keep the search index in step with the database?**
Write the change and an outbox row in one transaction, relay outbox rows in order, and make the index ignore any change whose version is not newer than what it has. Watch how many outbox rows are unsent and how old the oldest is; alert if it grows. Keep a rebuild job that can recreate the index from the database.

**A customer asks to be forgotten. What has to happen?**
Every copy must be found. The customer's rows in the database, their photos in object storage, their entries in the search index and the warehouse, and any frozen copies of their name. This is easiest if every copy is fed from the source and keyed by customer id, so one deletion in the source flows outwards, plus a check that the copies are clean. Backups age out on their own schedule, which the privacy policy should state.

**Should keys be counters or random identifiers?**
Counters inside one database: small, quick, kind to the index. Random identifiers when devices must create rows without asking, when several databases will be merged, or when the key is shown to the public and should say nothing. If you want both properties, use identifiers that begin with the time, which arrive nearly in order. Whichever you pick, make the column 64 bits or wider from the first day.

**Why not make every transaction serialisable and stop thinking?**
It is a respectable position, especially for a small team. The costs are that some transactions are refused and must be run again, so every one needs a retry loop, and that long transactions suffer most. I would use it where a rule spans several rows and cannot be turned into a constraint, and use conditional updates for the hot, simple cases, where many people change the same row.

**How many indexes are too many?**
The number is the wrong thing to count. An index is too many if no frequent question uses it, or if another index begins with the same columns. Databases keep usage counts for each index, so I would list the unused ones after a full month, including a month's end, and remove them one at a time. On a table that takes in thousands of rows a second I would argue about the third. On one that changes ten times a day I would not mind the tenth.

**One query is fast for every customer except one. Why?**
That customer is probably much larger than the rest. The plan was chosen for the average, or worse, was prepared once for the first customer who asked and reused for all. Fetching 40 rows one at a time is ideal; fetching 400,000 that way is hopeless. Compare the plan and the row counts for a small and a large customer. The cures are better statistics, a covering index that suits both, or treating the giant as a case of its own.

**A JSON column or a document store?**
If most of the record is regular and there are rules across records, the column: I keep transactions and joins, and the irregular part stays free. If the record is always read and written whole, by one key, with no rules reaching outside it, and there is far more of it than one machine can take, the document store earns its place. The variety of the data alone does not decide it, because both handle variety.

**When would you choose a wide-column store?**
When three things are true together: more writes than one machine can absorb, questions that are few and known, and a key that spreads the load and keeps each question inside one partition. Sensor readings by device and day are the usual case. If I cannot write down the full list of questions today, I am not ready for one, because each new question may need the whole data set written again in another order.

**Do you delete rows, or mark them as deleted?**
Mark them if somebody must be able to undo it, or if other systems need to hear about it, and then remove them for good after a fixed time. The mark has costs. Every query must remember to exclude them, so I would hide the table behind a view. And a unique email address stops the same person from signing up again, unless the unique index is partial: `where deleted_at is null`. If the law asks for deletion, a mark is not one.

**How do you store times?**
It depends on what the time means. The moment a payment happened is a point on the world's clock: store it in UTC and convert when showing it. The day a repair is due is a date and has no hour, so do not store midnight, or it will slip to the day before in some time zone. An appointment at 10:00 next June is a promise in local time: store the local time and the name of the zone, because the government may change the clocks before then.

**Finance wants to run its reports on the live database.**
Not on the main server. A long report keeps old versions of rows alive, competes for memory, and can hold up a schema change, as the botanical garden found. A read copy is the first step and costs little. When the reports begin to read years of history, feed a columnar store every night. Then agree in writing how old the figures are, so that nobody compares the two at noon and reports a bug.

**When does SQLite stop being enough?**
When several machines must write to the same data, or when writers queue for longer than people will wait. It allows one writer at a time, but each needs only a millisecond or so, which covers far more applications than its reputation suggests. Its own documentation advises a client–server database when many computers reach the data over a network. Size is rarely the limit. What you give up earlier is a standby that takes over by itself.

**What does "durable" not protect you from?**
Anything the database does correctly. A `delete` with the wrong condition is made durable. So is a bug that writes zeros. It also covers only the machine that made the promise: if the disk burns, the commit burns with it, unless a second machine had confirmed. So: a standby for the machine, continuous log archiving for the mistake, and a copy with another provider or at least another password, for the angry or careless person with access to both.

**Why not keep the photos in the database, so that one transaction covers both?**
For small files in small numbers I might: a few thousand signatures of 20 KB each do no harm, and one backup covers everything. For 2.6 TB a year the photos would be nearly all of every backup, every restore and every standby. The missing transaction is replaced by an order of events: bytes first, then the row, with a sweep for orphans.

**Two services need the same customer data. May they share a database?**
Reading, reluctantly, through a view made for the purpose. Writing, no. Once two programs write the same tables, neither can change a column without the other, and a rule enforced in one is broken by the other. Let one own the data, and give the other an interface or a copy fed from an outbox. If the two always change together, that suggests they are one service.

**You inherit an unfamiliar database. What do you look at first?**
The ten largest tables and how fast they grow. The ten queries that take the most total time. Which tables lack a primary key or foreign keys, since that is where the odd data will be. Whether a backup has been restored lately, and by whom. Then I would ask the people who use it which number they do not trust. There is always one, and it usually leads to a copy that nobody listed.

## Exercises

1. List the five most common questions a parking app asks of its data. Which need a transaction?
2. A table has an index on `(country, city)`. Which of these does it help: finding a city, finding a country, or finding a city within a country?
3. A chain of 300 gyms records about 400 check-ins per gym per day. Members see their last 30 visits; managers see each gym's busiest hours over the past month. Where would you keep check-ins, and with what key or index?
4. A developer writes a note to the database and then to the search index, in two steps. Describe two ways this goes wrong.
5. For a recipe site, should ingredients be embedded in the recipe document? Should comments?
6. With `LogStore(memory_limit=3)`, run `put("x", 1)`, `put("y", 2)`, `put("x", 3)`, `delete("y")`, `put("z", 4)`. What are the runs, what is in memory, and what do `get("x")` and `get("y")` return?
7. A choir's spreadsheet has the columns rehearsal date, hall, hall's address, singer, singer's voice, present (yes or no), and conductor that evening. Say which column decides which, and draw up the tables.
8. A run holds 40 million keys of 100 bytes. How much memory does a Bloom filter need for one wrong "perhaps" in 100? What would keeping all the keys in memory take?
9. A programmer writes `page_after` with only the date as the position: `where shop = ? and due_date > ?`. Which rows does a reader never see? Show it.
10. What does `recover(bytes(32))` return, and why does it matter? Change the format so that it cannot happen.
11. A village hall may not be booked twice for the same hour. Two people check the calendar, both see that Tuesday from 18:00 to 21:00 is free, and both book. Make this impossible with a constraint and no explicit locking.
12. Find the shop nearest to a customer without measuring the distance to every shop, using nothing but lookups by exact key.
13. Loans in a tool library have a member, a tool, a due date, and a return date that is null while the tool is out. The questions: what does this member have out now; which loans are overdue, oldest first; the history of one tool, newest first. Choose the smallest set of indexes.
14. Which of these is safe under read committed? (a) Change my own phone number. (b) Print the total of all the balances, reading each branch's sum with its own query. (c) Sign up for a workshop if fewer than eight people have. (d) Take £20 from a voucher with `update ... where balance >= 20`.

### Answers

**1.** Is this space free now? Book a space for a time. What is this driver's current booking? Extend or end a booking and pay. Which spaces in this car park are free over the next hour? Booking needs a transaction, because a space must not be booked twice for overlapping times, and paying and ending a booking should succeed or fail together. The free-space questions are range queries that can run on a slightly old copy.

**2.** Finding a city within a country: one walk to a short range. Finding a country: the leftmost prefix, also one range. Finding a city alone: the cities are sorted only within each country, so the database must read the whole index or look in every country in turn. A separate index on `city` fixes that.

**3.** About 120,000 check-ins a day, 44 million a year at about 50 bytes each, so 2 GB a year: a relational table copes for years. Index `(member_id, checked_in_at)` for the last 30 visits, which is one short range read backwards. For busiest hours, keep a small summary table of counts per gym per hour, updated as check-ins arrive or rebuilt nightly, rather than counting raw rows each time a manager looks.

**4.** If the process crashes after the database write and before the index write, the index keeps the old note for ever. If the two writes race with another writer's two writes, they can land in different orders, so the index ends with a different version from the database. An outbox written in the same transaction, relayed in order and applied with a version check, fixes both.

**5.** Embed ingredients: they are few, belong to the recipe and are always read with it. Refer to comments: they grow without limit, are paged separately and can be written by many people at once. Embedding them would make the recipe document grow for ever and turn every comment into a write of the whole recipe.

**6.** The limit counts distinct keys, not writes. After the first three calls, memory holds only two keys, `x` (now 3) and `y`, so nothing has flushed. `delete("y")` replaces `y` with a tombstone, still two keys. `put("z", 4)` makes three, and memory flushes as one run: `[("x", 3), ("y", TOMBSTONE), ("z", 4)]`. Memory is then empty, `get("x")` returns 3 and `get("y")` returns `None`. Note that the first value of `x` never reached a run at all: repeated writes to a key while it is still in memory cost no disk space.

**7.** The hall decides its address. The singer decides the voice, unless altos sometimes help out the tenors, which you must ask. The date decides the conductor, and also the hall, if there is never more than one rehearsal a day: ask that too. Date and singer together decide whether the singer was present. So: halls (hall, address), singers (singer, voice), rehearsals (date, hall, conductor), and attendance (date, singer) with a row for each person present. A row that is missing from the last means "absent", so the yes-or-no column disappears.

**8.** Ten bits a key gave 0.8% in the table above, so $40{,}000{,}000 \times 10 / 8 = 50$ MB, and a little under for exactly 1%. The keys themselves take 4 GB. The filter does not care how long the keys are, since it stores only bits chosen by their hashes.

**9.** The rows that share a due date with the last row of a page but did not fit on it.

```python
def page_after_date(db, shop, after="", size=20):
    """The broken version: many repairs share a date, and the position does not say which of them were shown."""
    return db.execute("select due_date, id from repairs where shop = ? and due_date > ? "
                      "order by due_date, id limit ?", (shop, after, size)).fetchall()


def read_all_pages(next_page, start):
    """Every row that a patient reader sees, given a function from a position to a page and the first position."""
    seen, after = [], start
    while page := next_page(after):
        seen += page
        after = page[-1] if isinstance(start, tuple) else page[-1][0]
    return seen
```

For a shop with 300 repairs spread over 60 days, about five to a date, pages of 20 made this way show 267 of the 300. Using `>=` instead repeats rows, and never moves on from a date that has more than 20. The position must be something unique, and adding the id makes it so.

**10.** Four empty entries. Eight zero bytes read as "length 0, checksum 0", and the checksum of nothing *is* 0. A file that was made longer just before a power cut often ends in zeros, so a recovery program would find phantom entries. Include the length in what is checked:

```python
def sealed(payload):
    """A log entry whose checksum covers its length too, so that a stretch of zeros is not an entry."""
    size = struct.pack(">I", len(payload))
    return size + struct.pack(">I", zlib.crc32(size + payload)) + payload


def unseal(log):
    """The whole entries at the front of a log of sealed records."""
    found, at = [], 0
    while at + 8 <= len(log):
        size, check = struct.unpack_from(">II", log, at)
        payload = log[at + 8:at + 8 + size]
        if len(payload) < size or zlib.crc32(log[at:at + 4] + payload) != check:
            break
        found.append(payload)
        at += 8 + size
    return found
```

This also catches a damaged length, which the first format noticed only by luck.

**11.** Give every hour a row of its own, and let the primary key refuse the second.

```python
HALL = "create table hall_hours (hall text, day text, hour integer, booked_by text not null, primary key (hall, day, hour))"


def book_hall(db, hall, day, start, end, who):
    """Book the hours from start up to end. False, with nothing booked, if any of them is taken."""
    try:
        with transaction(db):
            db.executemany("insert into hall_hours values (?, ?, ?, ?)", [(hall, day, hour, who) for hour in range(start, end)])
        return True
    except sqlite3.IntegrityError:
        return False
```

If the second person wants 20:00 to 22:00, the row for 20:00 collides and the whole booking is undone. This works at any isolation level, because uniqueness is checked against what is really there. When times are not whole hours, PostgreSQL can forbid overlapping ranges with an *exclusion constraint*.

**12.** Lay a grid over the map and file each shop under its square. Look in the customer's own square, then the ring around it, then the next ring, until nothing further out can be nearer than what has been found.

```python
class ShopGrid:
    """Shops on a flat map, in kilometres, filed by the square they stand in."""

    def __init__(self, shops, side=10):
        self.side, self.squares = side, defaultdict(list)
        for name, (x, y) in shops.items():
            self.squares[x // side, y // side].append((x, y, name))

    def nearest(self, x, y):
        """(distance, name) of the nearest shop, and how many squares were looked up. There must be at least one shop."""
        column, row, best, ring, looked = x // self.side, y // self.side, None, 0, 0
        while best is None or best[0] > (ring - 1) * self.side:      # unseen squares are at least this far away
            for i in range(-ring, ring + 1):
                for j in range(-ring, ring + 1) if abs(i) == ring else (-ring, ring):
                    looked += 1
                    for sx, sy, name in self.squares.get((column + i, row + j), ()):
                        here = (math.hypot(sx - x, sy - y), name)
                        best = here if best is None else min(best, here)
            ring += 1
        return best, looked
```

Stopping as soon as any shop is found is the usual mistake: one in the far corner of your own square can be 14 km away while another stands 1 km off, just across the line. In a table, the square's two numbers become two indexed columns. On a real map, degrees of longitude shrink towards the poles, so use the database's own geographic index once this has shown you how it works.

**13.** The questions start from three different places, member, date and tool, so three short runs need three indexes: `(member) where returned_at is null`, `(due_date) where returned_at is null`, and `(tool, due_date)`, which is read backwards for "newest first". The first two are tiny, because they hold only what is out now. Can you do with two? An index on `(due_date, member)` for loans that are out would give the overdue list in order, and one member's loans by reading all of it. In a small library with 2,000 tools out, that is 2,000 entries, about a millisecond, and dropping the first index is a fair decision. With two million out it is not.

**14.** (a) and (d) are safe: each is a single statement on one row, and (d) carries its condition with it. (b) can count money twice, or miss it, if a transfer commits between two of the queries. Use one query, or a snapshot. (c) is a count followed by an insert, so two people can both see seven. Give the workshop a row with the number of places left and use a conditional update, or give each place a row, as in exercise 11.

## Summary

Choose where data lives from the questions you will ask, the rules that must always hold, the sizes and the growth, not from fashion. Multiply each question's rate by the rows it reads before deciding which one matters.

A relational database is the default for records that matter, because transactions and constraints enforce your rules whatever program writes. State each fact once. Know which races your isolation level lets through: two transactions that write different rows can break a rule together, so give the rule a row, or a constraint.

Indexes turn scans into short walks, cost a write each, and only help questions that match their leftmost columns: equalities first, then the order, then ranges. If an index is ignored, compare the estimated rows with the actual ones.

Key-value stores serve exact lookups at huge rates; documents suit records read whole; wide-column and log-structured stores take in streams and pay in compaction; object storage holds files; search indexes find words; columnar stores add up. Each gives something up, and each kind you run costs people as well as servers.

Keep one source of truth, feed every other store from a record of its changes written in the same transaction, make the copies safe to apply twice, remember deletes, and keep the ability to rebuild. Compare the copies every night, both ways. Test a backup by asking for its newest row. Then each new view is an addition, not a migration, and when a migration does come, it is six dull weeks with a way back at every step.
