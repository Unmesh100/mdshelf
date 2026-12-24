# 03. Choosing Where Data Lives

Services can be rewritten in a week. Data stays for years. Choose its home by looking at the questions you will ask of it, not at which database is popular.

A wrong choice is expensive to undo. Moving a live system to another database means copying years of records while the old store keeps changing, and switching every reader and writer over without a gap. This chapter shows how to describe what your data needs, what each kind of store does well and badly, how indexes really work, and how to keep several copies of the same facts from drifting apart.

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

## What each kind is good at

- **Relational** databases handle related records, transactions and questions you have not thought of yet. They are a sound default.
- **Key-value** stores answer "give me the thing with this name" at very high rates, and little else.
- **Document** stores keep a nested record in one place, which suits data that is read and written as a whole.
- **Wide-column** stores take in huge volumes of writes, provided you know your queries up front.
- **Object storage** keeps large files cheaply. Put photos there and their details in a database.
- **Search indexes** find words and rank results. Treat them as a copy that can be rebuilt.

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

Databases also offer *isolation levels*, settings for how much of each other's work concurrent transactions may see. The common default, *read committed*, prevents reading half-finished changes but not the lost update above. *Serialisable*, the strictest, makes transactions behave as if they ran one after another, at some cost in throughput and retries. Knowing which level you are on, and writing conditional updates like `take_part` where it matters, prevents most surprises.

Relational databases have limits. Writes go through one primary machine, so a very high write rate needs splitting, which Chapter 6, Splitting and Copying, covers. Changing the schema of a table with a billion rows takes planning. And large files do not belong in rows. None of these limits is close for the repair chain.

## Indexes are a trade

An index is a second, sorted copy of some columns. It turns a scan of every row into a short walk, and it makes every write a little slower because the copy needs updating too.

Most databases keep indexes as *B-trees*: trees whose nodes are disk pages holding a few hundred sorted keys each. With 500 keys per page, three levels cover $500^3$, about 125 million rows, and four levels cover tens of billions. Finding one key means reading three or four pages, and the top levels are almost always in memory. Finding a range means finding its start and then reading along the sorted keys until the range ends.

For an index on several columns, order matters. An index on `(shop, due_date)` answers "late repairs in this shop" quickly. It is little help for "late repairs everywhere", because the dates are only sorted within each shop.

![Index entries sorted by shop then date; one shop's late repairs sit together, while late repairs across all shops are scattered](03-composite-index.svg)
<p align="center">Figure 1: In an index on (shop, due date), one shop's late repairs are one short run; everyone's are scattered</p>

Figure 1 shows why. Entries are sorted by shop first and by date only within a shop. All of shop S02's repairs due before today sit together in one run, so the database jumps to its start and reads to its end. Repairs due before today in every shop are spread through the whole index, one patch per shop, and the database must read everything. The same idea in plain Python, with a counter of entries read:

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

One more line is worth knowing. If the query asks only for `id`, the plan says `USING COVERING INDEX`: every column it needs is already in the index, because SQLite keeps each row's id there, so it never visits the table. A *covering index* saves one lookup per row, which adds up for queries that return thousands.

### What indexes cost

Every index is written on every insert, and on every update that touches its columns. A table with six indexes does seven writes for each new row. Indexes also take space, often 20% to 100% of the table's size. And an index on a column with few distinct values, such as `status` with three, rarely helps: a third of the table still has to be read. Choose indexes from the question list. Each frequent question should have one that serves it, and each index should serve a question someone actually asks.

## Key-value stores

A key-value store keeps values under unique keys and offers little more than get, put and delete. Without joins or constraints to check, it can answer each request in well under a millisecond and spread keys across many machines with ease. Many also let a key expire after a set time.

That suits data that is only ever fetched by one exact name: login sessions, shopping baskets, feature switches, rate-limit counters, and cached answers. If the repair chain grew into a national service whose customers checked status through a short code in a text message, a key-value store could hold `R-7Q2K → "ready for collection"` and serve millions of checks a day. The repairs table would remain the truth.

The weakness is every other question. "Which repairs are late?" cannot be asked of a key-value store at all unless you build and maintain the answer yourself under another key.

## Document stores

A document store keeps each record as a nested document, often JSON, and reads or writes it whole. A repair's job card is a natural document:

```json
{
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

Notes on one repair are few and belong to it: embed them. A customer's history across years of repairs grows without bound: refer to it. A document that keeps growing, such as a chat stored as one document with every message inside, eventually hits size limits and makes every read fetch megabytes. Many relational databases now store JSON in a column too, so you can keep a flexible job card inside a table and still have transactions around it.

## Wide-column and log-structured stores

Some data arrives as a fast, endless stream of small facts that are rarely changed: Chapter 2's bike positions at 800 a second, meter readings, clicks. Wide-column stores are built for this. You choose a *partition key*, which decides which machine holds a row, and a *clustering key*, which sorts rows within a partition. For bike positions, partition by bike and day and cluster by time: "where was bike 3,071 between 14:00 and 15:00?" becomes one sorted read on one machine. A question the keys do not serve, such as "which bikes were in the park at noon?", needs another table organised for it.

Underneath, these stores usually use a *log-structured* design, often called an LSM tree. Rather than finding a record's place on disk and changing it, which costs a random disk write, every write is appended to a log for safety and placed in a sorted table in memory. When that table fills, it is written out in one go as a sorted file, a *run*, which is never changed again. A read checks memory first, then the runs from newest to oldest. In the background, *compaction* merges runs, keeping only the newest value of each key. Figure 2 shows both paths.

![Writes go to memory and are flushed as sorted runs; reads check memory then runs from newest to oldest; compaction merges runs](03-log-store.svg)
<p align="center">Figure 2: A log-structured store: cheap writes, reads that may check several places</p>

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

The trade against a B-tree:

| | B-tree | Log-structured |
| --- | --- | --- |
| A write | Find the page and change it in place | Append to a log and to memory; flush in bulk |
| A read | One path down the tree | Memory, then perhaps several runs |
| Space | Pages kept partly empty for inserts | Old versions linger until compaction |
| Background work | Little | Compaction, which uses disk and processor time |
| Suits | Mixed reads and writes; range queries | Heavy streams of writes; time-ordered data |

Real stores soften the read cost with a small summary per run, a *Bloom filter*, that answers "definitely not here" for most missing keys, so a read rarely opens more than one or two runs.

## Object storage

Object storage keeps files, called objects, under names in large flat buckets. It is cheap per gigabyte, spreads copies across machines and sites for you, and serves files directly to browsers. Objects are written whole and replaced whole; you cannot change a few bytes in the middle, and you cannot ask "which photos show a kettle?".

The repair chain's 2.6 TB of photos a year belong here, never in database rows, where they would bloat backups and slow every query that touches the table. The usual pattern: the app asks the server for permission to upload; the server returns a short-lived signed address; the app uploads straight to object storage; and the server records the object's name, size and owner in the database. The database holds the facts about the file; object storage holds the bytes. If the upload succeeds but the row is never written, the object is an orphan, so a nightly sweep deletes objects with no row that are more than a day old.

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

## Other shapes worth knowing

**Columnar stores**, also called data warehouses, store each column separately. "Average repair time per shop per month" reads two or three columns out of thirty across millions of rows, and a columnar store reads only those columns, compressed. They are poor at fetching or changing single rows, so they are fed copies, usually daily.

**Time-series databases** specialise in (series, time, value) data, with built-in rolling averages and automatic thinning of old points. **Graph databases** answer questions several hops deep across relationships; few products need one.

**In-memory caches** keep hot answers close to the application. Chapter 4, Caching With Care, covers them.

## Comparing the options

| Kind | Shape | Strong at | Weak at | In the repair chain |
| --- | --- | --- | --- | --- |
| Relational | Rows in related tables | Transactions, constraints, joins, new questions | Very high write rates on one machine; large files | Repairs, payments, parts |
| Key-value | Key to opaque value | Lookups by exact key at huge rates; expiry | Any other question | Status by text-message code, sessions |
| Document | Nested records | Reading and writing a whole record; varied shapes | Questions across records; shared data | Job cards, if not kept in a table |
| Wide-column | Rows grouped by partition, sorted within | Huge streams of writes; reads by key and range | Unplanned questions; joins; multi-row transactions | Workshop sensor readings, if any |
| Object storage | Large files by name | Cheap, durable, direct delivery | Small changes; any query | Photos, invoice PDFs |
| Search index | Words to records | Text search and ranking | Being the truth; instant freshness | Searching notes |
| Columnar | Columns stored apart | Totals over millions of rows | Single-row reads and updates | Monthly reports |

## A way to choose

Figure 3 turns the table into a short sequence of questions. Most systems end with a relational database at the centre and one or two specialist stores beside it, each fed from the centre.

![A chain of yes-or-no questions: large files go to object storage, transactions or unknown questions to a relational database, streams to a wide-column store, single-key lookups to a key-value store, text to a search index](03-store-chooser.svg)
<p align="center">Figure 3: Ask in order; the first yes decides, and the default is relational</p>

For the repair chain the answers are: photos are large files, so they go to object storage; repairs and payments need transactions and unplanned questions, so they go to a relational database; nothing else is large or fast enough to need its own store yet. Text search starts as the database's own feature and becomes a separate index fed from the database if it grows.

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

The cure is to write the change and a record of it in the same transaction, into an *outbox* table, and have a separate relay copy outbox rows to the other stores. Figure 4 shows the arrangement.

![The repairs table and an outbox are written in one transaction; a relay reads the outbox and feeds the search index, a report store and a cache](03-one-source.svg)
<p align="center">Figure 4: One source of truth, with copies fed from an outbox written in the same transaction</p>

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
| A copy drifts from the truth | Searches miss recent changes; counts differ | Feed copies from an outbox or change log; compare counts nightly; rebuild |
| A document grows without limit | Reads slow; size limits hit | Move the growing list into its own collection or table |
| One key gets most of the traffic | One machine busy, the rest idle | Choose a better partition key; cache the hot key (Chapter 6) |
| Orphaned files | Object storage grows faster than rows | Sweep objects with no database row after a day |
| A schema change locks a large table | Writes stall during a release | Add nullable columns; fill them in batches; build indexes without locking |
| Compaction falls behind | Reads slow down and disk fills | Leave disk headroom; slow the writers; tune compaction |

## What to say in an interview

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

## Exercises

1. List the five most common questions a parking app asks of its data. Which need a transaction?
2. A table has an index on `(country, city)`. Which of these does it help: finding a city, finding a country, or finding a city within a country?
3. A chain of 300 gyms records about 400 check-ins per gym per day. Members see their last 30 visits; managers see each gym's busiest hours over the past month. Where would you keep check-ins, and with what key or index?
4. A developer writes a note to the database and then to the search index, in two steps. Describe two ways this goes wrong.
5. For a recipe site, should ingredients be embedded in the recipe document? Should comments?
6. With `LogStore(memory_limit=3)`, run `put("x", 1)`, `put("y", 2)`, `put("x", 3)`, `delete("y")`, `put("z", 4)`. What are the runs, what is in memory, and what do `get("x")` and `get("y")` return?

### Answers

**1.** Is this space free now? Book a space for a time. What is this driver's current booking? Extend or end a booking and pay. Which spaces in this car park are free over the next hour? Booking needs a transaction, because a space must not be booked twice for overlapping times, and paying and ending a booking should succeed or fail together. The free-space questions are range queries that can run on a slightly old copy.

**2.** Finding a city within a country: one walk to a short range. Finding a country: the leftmost prefix, also one range. Finding a city alone: the cities are sorted only within each country, so the database must read the whole index or look in every country in turn. A separate index on `city` fixes that.

**3.** About 120,000 check-ins a day, 44 million a year at about 50 bytes each, so 2 GB a year: a relational table copes for years. Index `(member_id, checked_in_at)` for the last 30 visits, which is one short range read backwards. For busiest hours, keep a small summary table of counts per gym per hour, updated as check-ins arrive or rebuilt nightly, rather than counting raw rows each time a manager looks.

**4.** If the process crashes after the database write and before the index write, the index keeps the old note for ever. If the two writes race with another writer's two writes, they can land in different orders, so the index ends with a different version from the database. An outbox written in the same transaction, relayed in order and applied with a version check, fixes both.

**5.** Embed ingredients: they are few, belong to the recipe and are always read with it. Refer to comments: they grow without limit, are paged separately and can be written by many people at once. Embedding them would make the recipe document grow for ever and turn every comment into a write of the whole recipe.

**6.** The limit counts distinct keys, not writes. After the first three calls, memory holds only two keys, `x` (now 3) and `y`, so nothing has flushed. `delete("y")` replaces `y` with a tombstone, still two keys. `put("z", 4)` makes three, and memory flushes as one run: `[("x", 3), ("y", TOMBSTONE), ("z", 4)]`. Memory is then empty, `get("x")` returns 3 and `get("y")` returns `None`. Note that the first value of `x` never reached a run at all: repeated writes to a key while it is still in memory cost no disk space.

## Summary

Choose where data lives from the questions you will ask, the rules that must always hold, the sizes and the growth, not from fashion. A relational database is the default for records that matter, because transactions and constraints enforce your rules whatever program writes. Indexes turn scans into short walks, cost a write each, and only help questions that match their leftmost columns. Key-value stores serve exact lookups at huge rates; documents suit records read whole; wide-column and log-structured stores take in streams; object storage holds files; search indexes find words. Keep one source of truth, feed every other store from a record of its changes written in the same transaction, make the copies safe to apply twice, and keep the ability to rebuild them. Then each new view is an addition, not a migration.
