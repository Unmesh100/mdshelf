# 04. Caching With Care

A cache is a bet that something you just looked up will be needed again soon. When the bet pays off, it removes both waiting and work. When it does not, you have added a second place for data to be wrong.

The running example is the online catalogue of a county library service: 60 branches and 1.2 million titles. A title page shows the book's details, authors, subjects and how many copies each branch has on the shelf. Building it takes five queries and about 50 ms, and on a Saturday morning the catalogue serves about 3,000 title reads a second. The numbers are illustrative, as are all the organisations and incidents in this chapter. Output shown from code is real: it comes from running the listings printed here.

## How to read this chapter

The chapter runs from one cache in front of one database to the work of keeping a large one healthy. It falls into five stretches, and each can be read alone.

| Stretch | Sections | You will be able to |
| --- | --- | --- |
| Deciding | From "Is it worth it?" to "A page that needs forty keys" | Say whether a cache helps, by how much, and what to put in it |
| Staying right | From "Every order of events, counted" to "One change, forty pages" | Prove which way of writing leaves old data behind, and fix each hole |
| Staying up | From "Choosing what to throw out" to "Caching in browsers and at the edge" | Size a cache from a log; survive expiry, restarts and crowds |
| Judgement | Five case studies, six small bugs, four incidents | Choose different designs for different organisations |
| Practice | Running, testing, costs, a mock interview, questions, exercises | Operate one, defend one and explain one |

On a first reading, take the first stretch, "Keeping copies honest", "When everyone misses at once" and two of the case studies. Come back for the simulations and the incidents when you have a cache of your own to worry about. The night before an interview, read "Failure modes", the mock interview and the questions, and work exercises 1, 3, 7 and 9 with a pen.

## Is it worth it?

If a cache answers a fraction $h$ of requests in time $c$, and the rest take a further time $d$ from the database, the average is:

$$T = c + (1 - h) \cdot d$$

With a 1 ms cache and a 50 ms database, a 90% hit rate gives 6 ms. At 99% it is 1.5 ms. Look at it from the database's side too: going from 90% to 99% cuts its load by ten times. The other direction is the danger. If the hit rate falls from 99% to 90%, the database suddenly gets ten times the traffic.

```python
def average_time(hit_rate, cache_ms, database_ms):
    """Average milliseconds per read: every read asks the cache, and misses also ask the database."""
    return cache_ms + (1 - hit_rate) * database_ms


def database_load(reads_per_second, hit_rate):
    """Reads per second that get past the cache and reach the database."""
    return reads_per_second * (1 - hit_rate)
```

For the library, `database_load(3000, 0.9)` is 300 reads a second and `database_load(3000, 0.99)` is 30. The database has 40 processor cores and a page costs about 50 ms of one core, so it can build $40 / 0.05 = 800$ pages a second. At a 90% hit rate it is fine; below about 73% it is past its limit; with the cache gone it receives 3,000 and falls over. Once that is true, the cache is no longer an optimisation. It is part of the database's capacity, and it needs a spare, a warm-up plan and an alarm on its hit rate, just like the database.

Two more effects are easy to miss. A cache improves the average far more than the slow end: with a 95% hit rate the average is 3.5 ms, but one read in twenty is a 51 ms miss, so the 99th percentile is a miss. And a lightly loaded database answers faster than a busy one, as the queueing curve in Chapter 2, Rough Numbers, shows, so a cache often makes the misses faster too.

### The remedies to try first

A cache hides a slow query without curing it, and the misses still pay full price. The library's page did not always take 50 ms. It took 140, of which 90 went on finding a title's subjects by reading a whole table. Adding one index removed those 90 ms, and it did three things a cache could not have done. Every read became faster, including the first. The database's limit rose from $40 / 0.14 \approx 285$ pages a second to 800. And no second copy of anything was created.

The index also changed the size of the bet. At 285 pages a second, the peak of 3,000 would have needed a hit rate above 90% merely to survive. At 800, 73% will do. Work through the list in this order: remove queries that are not needed, add the missing index, fetch in one query what the page now fetches in ten, and then see how far traffic still exceeds what is left. If the answer is "not at all", stop there. "A rota that needs no cache", later in this chapter, is about a team who did.

## What is worth caching

Four questions decide whether something belongs in a cache:

1. Is it read much more often than it changes?
2. Can a slightly old answer be shown, and for how long?
3. Is it expensive to produce, in time or in work?
4. Are some items far more popular than others, so a small cache catches most reads?

For the library's data the answers vary a lot:

| Data | Reads vs changes | May be old by | Decision |
| --- | --- | --- | --- |
| Title details | Read all day; changed a few times a year | Seconds as a rule; about an hour if a delete is lost | Cache the assembled record for an hour; delete on change |
| Cover images | Read constantly; never change | For ever, if a new image gets a new name | Cache in browsers and at the edge for a year |
| Copies on the shelf | Change with every loan | Seconds when browsing; not at all when reserving | 30 seconds on the title page; the database when reserving |
| A member's loans | Read weekly by one person | Not at all after a renewal | Keep out of the shared cache |
| Search results | Mostly unique | A minute | Cache only popular queries, briefly |

Some things should not be cached at all:

- Anything that must be exactly right at the moment of a decision, such as the last copy of a book being reserved. Show a cached count on the page if you like, but make the decision against the database.
- Private pages in a shared cache, unless the key includes who is asking. A shared cache keyed only by page address will show one member's loans to the next person who asks for that address.
- Results that are different for almost every request. They cost memory and a write, and are almost never hit.

### Ingredients, dishes or the whole table

The same page can be cached at three depths, and the choice decides both how much work a hit saves and how often a change spoils it. Take a title page made from a title row, an author row, subject rows, shelf counts and the reader's own reservation status.

| What is stored | A hit saves | Spoiled by |
| --- | --- | --- |
| The raw rows, one entry per query | The five queries, but not the assembly | A change to that row only |
| The assembled record, without anything personal | The queries and the assembly: about 50 ms | Any change to the title, its author, its subjects or a loan |
| The finished page in HTML, for this reader | Everything | All of the above, a change of design, and each reader needs their own |

The deeper the dish, the shorter its life. Loans happen all day, so if the shelf counts are inside the assembled record, a popular title's entry is spoiled every few minutes by data that has nothing to do with the other 95% of it. The library therefore stores two entries: the assembled record without the counts, kept for an hour, and the counts alone, kept for 30 seconds. The page asks for both in one round trip.

That gives a working rule: **split an entry where the rates of change differ, and nowhere else.** A record whose parts all change a few times a year is one entry. A record with one restless field is two. Splitting further only adds keys to fetch, and the reservation status, which belongs to one person, is read straight from the database by a separate small request.

The price of storing assembled records is bookkeeping: a change to an author's name must remove every title record that includes it. "One change, forty pages" shows how to do that without a list.

## Where caches live

Figure 1 shows the places where an answer to a title-page request could be kept.

![A request passes the browser cache, an edge cache, the application's own memory, a shared cache and finally the database, each slower and more authoritative than the last](04-cache-layers.svg)
<p align="center">Figure 1: Layers a request passes on its way to the truth, with rough times to answer</p>

| Layer | Answers in | Shared between | Removing an entry | Good for |
| --- | --- | --- | --- | --- |
| Browser | No request at all | One person | Impossible: rely on short lifetimes or new names | Covers, scripts, styles |
| Edge cache (content delivery network) | 5 to 30 ms | Everyone near one edge site | A purge, taking seconds | Public pages and images |
| Application memory | Under 0.001 ms | One server process | On each server separately | A few very hot items |
| Shared cache, such as Redis or Memcached | 0.5 to 1 ms | All servers | One delete | Assembled records; sessions |
| Database's own memory | Part of the query | Every query | Automatic | Whatever it reads often |

The browser and the edge cost you nothing per hit, but you lose control once an answer is out there. The application's own memory is the fastest layer, but with 20 servers it holds 20 copies: each item misses 20 times, uses 20 times the memory, and must be removed from 20 places when it changes. Count processes, not machines. If each server runs eight worker processes, there are 160 private caches, and a title must be read at least 160 times before all of them have it. A shared cache holds one copy that every server sees, for about half a millisecond per read.

A common arrangement uses two tiers: each server keeps a few thousand very hot items for 5 seconds, in front of the shared cache that holds everything for an hour. Underneath it all, the database keeps its own most-read pages in memory, which is why a database that fits in memory often needs no cache at all.

### Lifetimes add up

Two tiers raise a question that catches people out. If the local copy lives 5 seconds and the shared copy an hour, how old can the page be? The answer is an hour and 5 seconds, because the local tier may pick up the shared copy in the last instant of its life and then keep it for its own full term. Each layer that starts a fresh lifetime when it stores a copy adds its lifetime to the total.

![Three bars laid end to end in time: a shared copy kept from 0 to 60 minutes, an edge copy taken at 59 minutes 59 seconds and kept a further minute, and a browser copy taken at the end of that and kept another minute, so the reader sees data up to 62 minutes old](04-lifetimes-add.svg)
<p align="center">Figure 2: Each layer picks up a copy at the last moment and starts its own clock. The worst case is the sum</p>

Figure 2 stacks an edge cache and a browser on top of the shared one. For the library the worst case, if a delete goes missing and every layer counts from zero, is 60 minutes plus 1 plus 1. If the reader has the page open and it refreshes itself every 5 minutes, add 5 more. Write this sum down for every kind of data and compare it with the "may be old by" column above. People usually set each lifetime by looking at one layer, and are surprised by the total.

HTTP has a cure for its own layers. A cache that passes on a stored response adds an `Age` header saying how many seconds old it already is, and the next cache counts from there instead of from zero. So with `max-age=60`, the edge and the browser *together* keep the page for 60 seconds. You can do the same in your own code: store the time at which the value was read from the database beside the value, pass it along with every copy, and let each tier compare its limit with that time and not with the time it received the copy. It costs eight bytes an entry, and it lets the page print "correct at 10:42", which turns out to be useful in several of the case studies.

What about telling each server to drop its local copy when something changes? A publish-and-subscribe channel can do it, and it shortens the usual delay to milliseconds. It cannot replace the short lifetime, because such channels generally promise little. Redis documents its own as at most once: a server that was disconnected at that moment never hears the message. Treat the broadcast as an improvement to the average and the lifetime as the guarantee, and empty the local tier whenever the connection is re-established.

## Reading and writing around a cache

### The usual arrangement

1. Look in the cache.
2. If the item is missing, read it from the database.
3. Store it in the cache with an expiry time.
4. When the item changes, write to the database and then delete it from the cache.

This is called *cache-aside*: the application keeps the cache beside the database and manages both. Only items someone asked for enter the cache, and a cache failure only makes reads slower. Other arrangements move the work elsewhere:

| Arrangement | A read that misses | A write | Strength | Risk |
| --- | --- | --- | --- | --- |
| Cache-aside | The application loads and stores | Database, then delete from the cache | Simple; the cache can fail safely | Reader and writer races, below |
| Read-through | The cache loads from the database | As cache-aside | One interface for the application | The cache must know how to load everything |
| Write-through | As read-through | Cache and database together | Fresh reads straight after a write | Slower writes; unread values fill the cache |
| Write-behind | As read-through | Cache now, database later in batches | Very fast writes | A cache crash loses confirmed writes |
| Write-around | As cache-aside | Database only; entry left to expire | Writes never disturb the cache | Old values until expiry |

For records that matter, cache-aside with a delete on write is the sound default. Write-behind makes the cache the store of record for a while, which suits only data where losing a few seconds of writes is acceptable, such as page-view counters.

### Delete instead of updating

Why delete the entry on a write rather than store the new value? Because two writers can update the cache in a different order from the database, and then the older value wins and stays. Two librarians correct the same summary at nearly the same moment:

| Time | Librarian A | Librarian B | Database | Cache |
| --- | --- | --- | --- | --- |
| 1 | Writes "v2" to the database | | v2 | v1 |
| 2 | | Writes "v3" to the database | v3 | v1 |
| 3 | | Sets the cache to "v3" | v3 | v3 |
| 4 | Sets the cache to "v2" | | v3 | v2 |

The cache says v2 until the entry expires. If both writers delete instead, the order does not matter: the entry is gone, and the next reader fetches v3.

There is a second reason. The code that saves a summary knows the summary; it does not know the assembled record, with its authors and subjects. To update the cache it would have to build a page that perhaps nobody will read before the next change. Deleting is cheap and leaves the building to whoever needs it.

### Write-behind, when losing a little is allowed

The library would like to know how often each title is viewed. Three thousand views a second would be 3,000 updates a second, more writing than everything else the database does. Nobody will be hurt if a few views are never counted, so this is the rare case for write-behind: count in memory, and add the totals to the database now and then.

```python
import threading
import time


class BatchedCounter:
    """Counts in memory and adds the totals to the database every `every` seconds. A crash loses at most that much."""

    def __init__(self, add_totals, every, clock=time.monotonic):
        self.add_totals, self.every, self.clock = add_totals, every, clock
        self.counts, self.lock = {}, threading.Lock()
        self.last_flush = clock()

    def hit(self, key, amount=1):
        with self.lock:
            self.counts[key] = self.counts.get(key, 0) + amount
            due = self.clock() - self.last_flush >= self.every
        if due:
            self.flush()

    def flush(self):
        with self.lock:
            batch, self.counts = self.counts, {}           # new hits go to a new batch at once
            self.last_flush = self.clock()
        try:
            if batch:
                self.add_totals(batch)                     # one statement: views = views + n, for every key
        except Exception:
            with self.lock:
                for key, amount in batch.items():          # keep them for next time
                    self.counts[key] = self.counts.get(key, 0) + amount
```

Two details carry the design. The database is told to *add* the amounts and is never sent a new total, so 20 servers can flush in any order without overwriting each other. And a failed flush puts its batch back. That choice can count twice, if the database did the work and only the answer was lost. Dropping the batch instead can lose views. You have to pick one of the two errors, or give each batch a number that the database remembers and refuses to apply again. Notice too that only a new view triggers a flush here. A timer should also call `flush`, and so should an orderly shutdown.

How much does it save? Less than most people expect. Simulating the library's popularity, 180,000 views in a minute fall on about 62,000 different titles. So even one counter shared by all servers, flushed once a minute, still updates 1,000 rows a second. Batching merges repeats, and a long tail has few. The gain is in the form: one statement a minute carrying 62,000 rows, sent in pieces of a thousand, costs far less than 180,000 statements, each with its own transaction.

## A page that needs forty keys

So far a page has meant one key. A page of search results shows 40 titles, each cached under its own key, and three things change.

The first is round trips. Forty separate reads at 0.5 ms each take 20 ms, most of it spent waiting for the network. Caches offer a command that takes many keys at once, and one round trip brings all 40 back in about a millisecond. When the cache is split over six servers, the client sends six smaller requests in parallel and waits for the slowest.

The second is that a high hit rate per key is not a high hit rate per page. If each title hits 93% of the time, independently, all 40 hit together with probability

$$0.93^{40} \approx 0.055$$

Only about one page in eighteen avoids the database altogether. The typical page is missing $40 \times 0.07 = 2.8$ titles. This is why a service can report a splendid hit rate while most of its pages still contain a slow step. To have half the pages miss nothing, each key would need a hit rate of $0.5^{1/40} \approx 98.3\%$.

The third follows from the second: load the missing ones together. A loop that asks the cache, finds a miss and queries the database, title by title, turns 2.8 misses into 2.8 queries in a row.

```python
def read_many(cache, keys, load_many):
    """Values for all keys, in order: one batch from the cache and at most one query for whatever is missing."""
    found = {key: cache.get(key) for key in dict.fromkeys(keys)}       # a real client sends these as one request
    missing = [key for key, value in found.items() if value is None]
    if missing:
        for key, value in load_many(missing).items():
            cache.put(key, value)
            found[key] = value
    return [found[key] for key in keys]
```

`load_many` runs one query, such as `WHERE title_id IN (...)`, and returns a dictionary. Keys the database does not know stay `None`. With a batch read and a single query for the misses, a results page takes about 1 ms for the 5% of pages with no miss, and one query's time for the rest, whether two titles are missing or six.

You could instead cache the whole results page under the query, and for the few hundred most common searches that is worth doing. The two combine well: store the *list of 40 title numbers* per query for a minute, and the title records under their own keys. A corrected summary then shows up in every list at once, because the list never contained it.

## Every order of events, counted

The race between the two librarians came from one unlucky order. Are there others? With two or three actors and a handful of steps, you do not need to wonder. You can try them all.

Give a reader three steps: look in the cache, load from the database, store the result. Give a writer two: save to the database, delete from the cache. One reader and one writer can interleave in $\binom{5}{2} = 10$ ways; two of each, in 25,200. The program below plays every one and looks at the end state. An ending is bad if the cache holds something and it is not what the database holds, because then every later reader gets the old value.

```python
def orderings(*steps):
    """Every order in which actors with this many steps each can take their turns."""
    if not any(steps):
        yield ()
    for who, left in enumerate(steps):
        if left:
            rest = steps[:who] + (left - 1,) + steps[who + 1:]
            for tail in orderings(*rest):
                yield (who,) + tail


class World:
    """One key: its row in the database, its cached copy, and the ticket of the latest load in progress."""

    def __init__(self, cached):
        self.row, self.copy, self.ticket = 1, cached, None


def reading(world, leases):
    if world.copy is not None:
        return                                 # a hit: nothing more to do
    ticket = world.ticket = object()
    yield
    value = world.row
    yield
    if not leases or world.ticket is ticket:
        world.copy = value


def writing(world, version, order):
    for step in order:
        if step == "save":
            world.row = version
        elif step == "delete":
            world.copy = world.ticket = None
        elif step == "update":
            world.copy = version
        yield


def stale_endings(order, readers=1, writers=1, cached=None, leases=False):
    """(orders of events that leave an old copy in the cache, all orders)."""
    stale = total = 0
    for turns in orderings(*[3] * readers, *[2] * writers):
        world = World(cached)
        actors = [reading(world, leases) for _ in range(readers)]
        actors += [writing(world, 2 + w, order) for w in range(writers)]
        for who in turns:
            next(actors[who], None)
        total += 1
        stale += world.copy is not None and world.copy != world.row
    return stale, total
```

Each actor is a generator that pauses at `yield`, so `next` runs exactly one step. `orderings` lists whose turn it is; a reader that hits has nothing left to do, and its remaining turns pass quietly. Here is what the four ways of writing give, starting from an empty cache except in the last column.

| How a write treats the cache | 1 reader, 1 writer | 2 readers, 1 writer | 1 reader, 2 writers | The same, starting with v1 cached |
| --- | --- | --- | --- | --- |
| Delete, then save | 6 of 10 | 340 of 560 | 144 of 210 | 84 of 210 |
| Save, then update | 1 of 10 | 74 of 560 | 68 of 210 | 70 of 210 |
| Save, then delete | 1 of 10 | 70 of 560 | 24 of 210 | 2 of 210 |
| Save, then delete, with leases | 0 of 10 | 0 of 560 | 0 of 210 | 0 of 210 |

![Two panels of ten rows, one row per order of events. With delete then save, six of the ten rows end with an old copy in the cache; with save then delete, only the row look, load, save, delete, store does](04-ten-orders.svg)
<p align="center">Figure 3: All ten orders of one reader and one writer, for both orders of writing. Marked rows end with an old copy in the cache</p>

The counts are not probabilities, since real steps take different times and some orders are far rarer than others. They are a proof about which holes exist. "Delete, then save" is the worst by a wide margin: after the delete, the new value is not in the database yet, so any reader who comes along during the save puts the old value straight back. People choose it because it looks careful, and because if the save fails nothing is lost. It is the wrong way round.

"Save, then update" looks as good as deleting until a second writer appears, and then a third of all orders go wrong even when the cache started full: these are the two librarians. "Save, then delete" leaves one hole, visible in Figure 3 as the single marked row on the right: the reader loads before the save and stores after the delete. The next section closes it.

The method is worth more than the table. Whenever a design depends on two parties touching two stores, write the steps down as a small program and enumerate. It takes twenty minutes, and an interviewer who asks "is there a race there?" is asking whether you have done it in your head.

## Keeping copies honest

### How long to keep an entry

Even with deletes on write, give every entry a *time to live*, or TTL: a lifetime after which it is dropped regardless. The TTL is the safety net for every delete that is lost or raced. A longer TTL means more hits but a longer worst case when a delete goes missing.

How much does a TTL buy for one key? Suppose it is read at random moments, $\lambda$ times a second on average. A miss loads it, and the copy then lives for $T$ seconds, during which about $\lambda T$ reads arrive and hit. After it expires, the next read misses and the cycle starts again. Each cycle has one miss and $\lambda T$ hits:

$$\text{hit rate} = \frac{\lambda T}{1 + \lambda T}$$

```python
def ttl_hit_rate(reads_per_second, ttl):
    """Share of one key's reads that hit, if it is cached on a miss and kept for `ttl` seconds."""
    per_life = reads_per_second * ttl          # reads expected while one cached copy lives
    return per_life / (1 + per_life)
```

A title read once a minute with a one-hour TTL has $\lambda T = 60$, a hit rate of 60/61, about 98%. Read once an hour, it gets 50%; read once a day, 4%. **A TTL only helps keys read more often than once per lifetime.** The long tail of rarely read items mostly misses whatever you do.

Summing over the whole catalogue, with popularity shaped as in the section on cache size below, gives at 3,000 reads a second:

| TTL | Hit rate | Reads reaching the database |
| --- | --- | --- |
| 1 minute | 69% | about 940 a second |
| 5 minutes | 79% | about 620 a second |
| 1 hour | 93% | about 200 a second |
| 1 day | 99.6% | about 13 a second |

A day looks tempting, but a missed delete would then leave a wrong summary up for a day. The library chooses one hour, with a delete on every change.

### The slow reader

This is the one bad order left in the counting exercise, with the reasons filled in:

| Time | Reader | Writer | Database | Cache |
| --- | --- | --- | --- | --- |
| 1 | Misses in the cache | | v1 | empty |
| 2 | Reads v1 from the database | | v1 | empty |
| 3 | Pauses (a slow query, a garbage collection) | Writes v2 | v2 | empty |
| 4 | | Deletes the entry | v2 | empty |
| 5 | Stores v1 in the cache | | v2 | v1 |

The writer did everything right, and the cache still holds the old value. Figure 4 shows the race and the fix.

![Timeline: a reader misses and loads v1; meanwhile a writer saves v2 and deletes the entry; the reader then stores v1. With a lease, the delete cancels the reader's token and the store is refused](04-stale-race.svg)
<p align="center">Figure 4: A slow reader puts back an old value after the delete. A lease lets the cache refuse it</p>

An expiry time limits how long that mistake lasts, which is why every entry should have one. When that is not good enough, the cache can refuse the late store. On a miss, it hands the reader a *lease*: a token that says "you may fill this key". A delete cancels any outstanding lease, and the cache stores the reader's value only if its token is still valid. The idea was described for a very large Memcached installation by Nishtala and others in "Scaling Memcache at Facebook" (2013).

```python
import itertools


class LeasedCache:
    """Cache-aside with leases: a value read before the latest delete of its key is never stored."""

    def __init__(self, store):
        self.store = store                     # anything with get(key), put(key, value) and delete(key)
        self.leases = {}                       # key -> token of the latest reader that missed
        self.tokens = itertools.count(1)

    def get(self, key):
        """(value, None) on a hit; (None, token) on a miss. Pass the token back to fill()."""
        value = self.store.get(key)
        if value is not None:
            return value, None
        token = next(self.tokens)
        self.leases[key] = token
        return None, token

    def fill(self, key, value, token):
        """Store a value loaded after a miss, unless the key was deleted or leased again since."""
        if self.leases.get(key) != token:
            return False
        del self.leases[key]
        self.store.put(key, value)
        return True

    def delete(self, key):
        self.store.delete(key)
        self.leases.pop(key, None)             # a reader still loading now holds a dead token


def read_aside(cache, key, load):
    """Look in the cache; on a miss, load from the source and fill the cache if nothing changed meanwhile."""
    value, token = cache.get(key)
    if token is None:
        return value
    value = load(key)
    cache.fill(key, value, token)
    return value


def write_then_delete(cache, key, value, save):
    """Change the source of truth first, then remove the cached copy."""
    save(key, value)
    cache.delete(key)
```

`LeasedCache` wraps any store with `get`, `put` and `delete`, such as the LRU cache later in this chapter. `fill` stores only if the reader's token is still the current one: a delete since then has removed it, and a newer miss has replaced it. `read_aside` is the usual arrangement written with leases; `write_then_delete` is the writer's half.

Replay the race. At time 1 the reader gets token 7. At time 4 the delete removes lease 7. At time 5, `fill` finds no lease and returns `False`, so the cache stays empty and the next reader loads v2. A real cache server applies each command as one indivisible step; this toy is driven by one thread. A real server would also give each lease a short life of its own, a few seconds. Here a reader that dies in the middle of its load leaves its token behind for ever, which does no harm to correctness but slowly fills `leases` with keys nobody finished.

Why do leases work in *every* order, as the row of zeros says? Suppose the cache ends up holding an old value. Some reader stored it, and loaded it before the last save. That save was followed by a delete. If the reader's store came before the delete, the delete removed it. If it came after, the reader's token was issued before its load, so before the save, so before the delete, and the delete cancelled it. Both cases contradict the assumption. The proof leans on one fact worth noticing: the token is taken *before* the load. Take it afterwards and the argument, and the protection, fall apart.

Leases are worth their complexity where staleness hurts and writes are frequent. For a summary that changes a few times a year, a delete on write plus a one-hour TTL is enough.

### Other ways to stay honest

**Names that change with the data.** Put a version in the key, `title:812:v7`. When the title changes, readers ask for `title:812:v8`, which misses and loads fresh, and the old entry ages out unread. Readers must learn the current version first, usually from a cheap lookup. Covers use the same idea in the browser: `cover-812-a1b2c3.jpg` carries a fingerprint of the file, so a new cover gets a new name.

**Deletes driven by the change log.** Deletes are easy to forget: an author's name is edited in another team's tool, and nobody remembers that 40 title records include it. A delete can also fail, or the process can stop between the save and the delete. Drive deletes from the outbox of Chapter 3, Choosing Where Data Lives, and no code path that changes data can forget the cache. A little arithmetic shows how much this matters. If the library makes 4,000 changes a day and one delete in 5,000 is lost to a timeout or a restart, then on average 0.8 entries a day go stale until their TTL ends. With an hour's TTL that is at most 48 minutes of one wrong page a day, and nobody notices. With a week's TTL, up to five or six wrong pages are on show at any moment.

**Remembering that something is missing.** A mistyped catalogue number, or a crawler trying numbers in sequence, misses both the cache and the database every time. *Negative caching* stores "not found" for a short time, such as 60 seconds; delete that entry when the item is created, or a new title stays invisible until it expires.

## Refilling from a copy that lags

Leases close the race between a reader and a writer who share one database. The library, like most services that outgrow one machine, sends its reads to a *follower*: a copy of the database that replays the leader's changes a moment later. Chapter 6, Splitting and Copying, explains how followers fall behind. For a cache they open a new hole, and this time no step needs to be slow.

![Timeline with five lanes. The writer saves v2 on the leader and deletes the cache entry about 20 ms later. A reader misses at 60 ms, loads v1 from the follower and stores it at 110 ms. The follower only receives v2 at 200 ms, and the cache keeps v1 for the rest of the hour](04-lagging-refill.svg)
<p align="center">Figure 5: The delete works, and the next reader refills the cache from a follower that has not heard the news</p>

The reader in Figure 5 missed after the delete, so its lease is perfectly valid. It loaded after the save. It simply asked a copy that did not know yet, and stored the old value for an hour. How likely is that? If reads of the key arrive at random at $\lambda$ a second and the follower is $L$ seconds behind, the chance that at least one arrives in the gap is

$$1 - e^{-\lambda L}$$

| The key is read | Lag 20 ms | Lag 200 ms | Lag 2 s |
| --- | --- | --- | --- |
| Once a minute | 0.03% | 0.3% | 3% |
| Once a second | 2% | 18% | 86% |
| Ten times a second | 18% | 86% | 100% |
| A hundred times a second | 86% | 100% | 100% |

So the pages most likely to be left wrong are the ones most people are looking at. A test on a quiet staging system will never show it, because there $\lambda$ is almost zero. In production it presents as "changes to popular titles don't stick", with everything else fine.

Three remedies work, in rising order of effort. You can delete twice: once at once and again a few seconds later, longer than the lag usually lasts. You can drive the delete from the *follower's* change log, so that by the time the entry goes, the copy that will refill it already has the new value; this is the tidiest if your followers offer such a log. Or the delete can leave a note behind.

```python
class HoldOffCache:
    """After a delete, reads of that key go to the leader and are not stored for `hold` seconds."""

    def __init__(self, store, hold):
        self.store, self.hold = store, hold    # choose `hold` above the followers' worst usual lag

    def delete(self, key):
        self.store.delete(key)
        self.store.put(("held", key), True, ttl=self.hold)

    def read(self, key, from_follower, from_leader):
        value = self.store.get(key)
        if value is not None:
            return value
        if self.store.get(("held", key)):
            return from_leader(key)            # correct, and deliberately not stored
        value = from_follower(key)
        self.store.put(key, value)
        return value
```

While the note stands, readers get the right answer from the leader and leave the cache empty. After `hold` seconds the note expires by itself, the follower has caught up, and the next miss fills the cache normally. The price is that a hot key costs the leader its full read rate for those seconds. If one title is read 500 times a second and the hold is 5 seconds, that is 2,500 reads of the leader per change: acceptable for a summary changed twice a year, painful for a record changed every minute. For such a record, let one reader at a time go to the leader and store the result with a TTL as short as the hold.

The note does nothing about a slow reader who missed *before* the delete, so it is used together with leases and not instead of them. And there is still a gap at the edges. If a follower falls a minute behind because it is running a report, a 5-second hold is not enough. The hour's TTL remains underneath, and the staleness sampler in "Running a cache" tells you when the assumption breaks.

## Names for cached things

A key is a claim: everything that affects the answer is in this name. Most of the bad days in caching are a false claim. Something affected the answer and was left out of the key, so two different answers shared one name. The opposite mistake costs only money: something in the key does *not* affect the answer, so one answer is stored under many names and the hit rate suffers.

Take the library's search. The page depends on the words typed, the page number, the language of the interface and the branch the reader has chosen as home, since the results show its shelf counts. It does not depend on the order in which the parameters appear in the address, on capital letters, or on the tag a newsletter adds to its links. So `?q=Tide+Tables&page=1&from=newsletter` and `?page=1&q=tide+tables` should be one entry, while the same query from a reader whose home is Eastgate and one whose home is Millbrook should be two.

```python
import hashlib
from urllib.parse import quote


def cache_key(kind, version, **parts):
    """One spelling per answer: named parts, sorted and quoted, after the record's format version."""
    body = "&".join(f"{name}={quote(str(value), safe='')}" for name, value in sorted(parts.items()))
    key = f"{kind}:v{version}:{body}"
    if len(key) <= 200:
        return key
    return f"{kind}:v{version}:sha256-{hashlib.sha256(body.encode()).hexdigest()}"
```

`cache_key("search", 3, q="tide tables", page=1, lang="en", home="eastgate")` gives:

```text
search:v3:home=eastgate&lang=en&page=1&q=tide%20tables
```

Each detail prevents a particular accident.

The parts are named and sorted, so two programmers who list them in different orders share entries. Values are quoted, because without quoting a branch called `a&page=2` could imitate another key. This is a real concern whenever part of a key comes from outside: joining raw values with a separator that may occur inside them lets two different inputs collide. A very long key is replaced by a fingerprint of its body, so that a reader who pastes a paragraph into the search box does not create a kilobyte of name.

The version is the format of the stored *record*, not of the data. When a release changes what the assembled record contains, old and new servers run side by side for a while, and each must find only entries it can read. Raising 3 to 4 in the new release separates them completely. One of the incidents later in this chapter happened for want of that number. Remember what it costs: the moment the new version goes live, its cache is empty, so a version bump is a cold start and needs the same precautions.

Two decisions belong above this function, where the parts are chosen. First, *normalise*: lower-case the words, trim spaces, drop parameters you do not use. Do it with a list of parameters that count, never a list of ones to ignore, because the next newsletter will invent another. Second, *bound the variety*. If any visitor can ask for page 7,341 or a home branch that does not exist, any visitor can fill your cache with rubbish and push out everything useful. Refuse impossible values before looking anything up, and cache only the first few pages.

## One change, forty pages

The author of 40 books marries and changes her name. Forty title records now contain the old one. The writer could look up the 40 titles and delete each, and for one author this is fine. For a branch that closes for refurbishment, the list is every title with a copy there, perhaps 90,000. And the list itself can be wrong: a title added between the lookup and the deletes is missed.

*Tags* turn the problem round. Each entry records which things it depends on, and the current *generation number* of each. To spoil every entry that depends on an author, raise that author's number by one. Nothing is searched and nothing is deleted; the old entries simply no longer match.

```python
class TaggedCache:
    """Entries remember the generation of every tag they depend on; raising a tag turns them all into misses."""

    def __init__(self, store):
        self.store = store
        self.generation = {}                   # tag -> number; in production, small keys in the same cache

    def _now(self, tags):
        return tuple(self.generation.get(tag, 0) for tag in tags)

    def get(self, key):
        entry = self.store.get(key)
        if entry is None:
            return None
        value, tags, seen = entry
        return value if seen == self._now(tags) else None

    def begin(self, tags):
        """Call before loading: the generations the loaded value will be stored under."""
        return tuple(tags), self._now(tags)

    def put(self, key, value, started):
        tags, seen = started
        self.store.put(key, (value, tags, seen))

    def raise_tag(self, tag):
        self.generation[tag] = self.generation.get(tag, 0) + 1
```

The title page for number 812 is stored with the tags `author:77` and `title:812`. When the author changes, `raise_tag("author:77")` runs once, after the save.

Look at `begin`. Why not read the generations at the moment of storing? Because of the slow reader again. A reader that loads the old name, pauses while the tag is raised, and then asks for the current number would stamp an old value with a new generation, and it would pass every check for an hour. Noting the numbers *before* the load gives the same protection as a lease taken before the load, and for the same reason. The tests for this chapter run a few thousand random orders of readers, title changes and author changes against `TaggedCache` and compare every read that starts after a change has finished with the database; none is stale. Moving the call to after the load makes them fail within a few dozen orders.

Tags cost a second round trip per read, because the entry has to arrive before you know which numbers to ask for. If that half millisecond matters, let each server remember the generation numbers for a second or two, and accept that much extra delay after a change. Keep the number of tags per entry small, two or three. And give generation numbers a TTL far longer than any entry's, or none, with one precaution: if a number is evicted it restarts at zero, and an entry stored long ago under generation zero would come back to life. Starting a missing number from the current time instead of zero removes that risk.

What about simply deleting by pattern, everything that begins `title:`? Cache servers are hash tables. They find one key at once but can only find a pattern by walking through every key, which on a server with millions of entries takes seconds, and with some commands blocks everyone else meanwhile. If you find yourself wanting a pattern, you wanted a tag.

## Choosing what to throw out

A cache has less memory than the data behind it, so when it is full, something must go. The rule for choosing is called the *eviction policy*.

| Policy | Throws out | Strength | Weakness |
| --- | --- | --- | --- |
| Least recently used (LRU) | The entry unused for longest | Simple; adapts quickly when popularity shifts | One large scan can flush everything useful |
| Least frequently used (LFU) | The entry used least often | Keeps steady favourites | Slow to forget yesterday's favourite; needs counts |
| First in, first out | The oldest entry | Very cheap | Ignores use entirely |
| Random | Any entry | No bookkeeping | Occasionally throws out the hottest item |
| Expiry only | Nothing until entries expire | Predictable | Memory can run out |

Most caches use LRU or a close approximation. Here is an exact LRU with expiry; a clock can be passed in so that tests control time.

### Python
```python
import time
from collections import OrderedDict


class LruCache:
    """At most `capacity` entries, each kept for at most `ttl` seconds; the least recently used goes first."""

    def __init__(self, capacity, ttl, clock=time.monotonic):
        self.capacity, self.ttl, self.clock = capacity, ttl, clock
        self.entries = OrderedDict()           # key -> (value, expires_at), least recently used first
        self.hits = self.misses = 0

    def get(self, key, default=None):
        entry = self.entries.get(key)
        if entry is None or entry[1] <= self.clock():
            if entry is not None:
                del self.entries[key]          # expired: forget it now
            self.misses += 1
            return default
        self.entries.move_to_end(key)          # it is now the most recently used
        self.hits += 1
        return entry[0]

    def put(self, key, value, ttl=None):
        expires_at = self.clock() + (self.ttl if ttl is None else ttl)
        self.entries[key] = (value, expires_at)
        self.entries.move_to_end(key)
        while len(self.entries) > self.capacity:
            self.entries.popitem(last=False)   # evict the least recently used

    def delete(self, key):
        self.entries.pop(key, None)
```

### TypeScript
```typescript
/** At most `capacity` entries, each kept for at most `ttl` seconds; the least recently used goes first. */
class LruCache<V> {
  private entries = new Map<string, { value: V; expiresAt: number }>(); // least recently used first
  private capacity: number;
  private ttl: number;
  private clock: () => number;
  hits = 0;
  misses = 0;

  constructor(capacity: number, ttl: number, clock: () => number = () => performance.now() / 1000) {
    this.capacity = capacity;
    this.ttl = ttl;
    this.clock = clock;
  }

  get(key: string): V | undefined {
    const entry = this.entries.get(key);
    if (entry === undefined || entry.expiresAt <= this.clock()) {
      if (entry !== undefined) this.entries.delete(key); // expired: forget it now
      this.misses++;
      return undefined;
    }
    this.entries.delete(key); // a Map keeps insertion order, so re-inserting
    this.entries.set(key, entry); // makes this the most recently used
    this.hits++;
    return entry.value;
  }

  put(key: string, value: V, ttl: number = this.ttl): void {
    this.entries.delete(key);
    this.entries.set(key, { value, expiresAt: this.clock() + ttl });
    for (const oldest of this.entries.keys()) {
      if (this.entries.size <= this.capacity) break;
      this.entries.delete(oldest); // evict from the least recently used end
    }
  }

  delete(key: string): void {
    this.entries.delete(key);
  }
}
```

Both versions rely on a map that remembers order. Python's `OrderedDict` can move a key to the end in constant time; a JavaScript `Map` keeps keys in insertion order, so deleting and re-inserting a key moves it to the end. The front of the order is always the least recently used entry. The optional `ttl` of `put` gives one entry a different lifetime, such as 60 seconds for a "not found" answer. Every operation takes constant time.

Trace a cache with capacity 2: `put("a")`, `put("b")`, `get("a")`, `put("c")`. After the puts the order is a, b. Reading `a` moves it to the end: b, a. Putting `c` evicts the front, `b`, leaving a, c. `b` was stored after `a`, but `a` was *used* more recently.

### Scans, fashions and better policies

LRU has one well-known weakness. A nightly job that reads every title once pulls 1.2 million titles through the cache and pushes out every popular entry on the way. LRU believes that being read is evidence of being wanted. For a key read once, it is weak evidence, and better policies ask for more. Three ways of asking are worth knowing, because the caches and libraries you meet use one of them or a mixture.

*Segmented LRU* divides the space. New keys enter a small part on probation, and only a second read there promotes them to a larger protected part. A scan reads everything once, so it washes through probation and never touches the rest.

*SIEVE*, published by Zhang and others in 2024, keeps a single queue in order of arrival and one "visited" bit per key. A hit sets the bit and moves nothing, which makes hits very cheap. To evict, a hand walks from the oldest towards the newest: a key with the bit set is spared and its bit cleared, and the first one without it goes.

An *admission gate* changes the question from "who leaves?" to "is the newcomer better than the one it would replace?" It keeps approximate read counts for all keys, cached or not, in a small table called a *count sketch*, and turns away a newcomer with a lower count than its victim. The best-known design, TinyLFU by Einziger, Friedman and Manes, works this way; the version here is a bare one.

```python
import zlib


class SegmentedLru:
    """New keys start on probation; a second read there promotes them to a protected part."""

    def __init__(self, capacity, protected_share=0.8):
        self.capacity = capacity
        self.protected_size = int(capacity * protected_share)
        self.probation, self.protected = OrderedDict(), OrderedDict()

    def read(self, key):
        """True if the key was there; if not, it is brought in. All the policies here share this method."""
        if key in self.protected:
            self.protected.move_to_end(key)
            return True
        if key in self.probation:
            del self.probation[key]
            self.protected[key] = True
            if len(self.protected) > self.protected_size:
                demoted, _ = self.protected.popitem(last=False)
                self.probation[demoted] = True             # a second chance, at the young end
            return True
        if len(self.probation) + len(self.protected) >= self.capacity:
            (self.probation or self.protected).popitem(last=False)
        self.probation[key] = True
        return False


class Sieve:
    """One queue, one bit per key, and a hand that moves from the oldest key towards the newest."""

    def __init__(self, capacity):
        self.capacity = capacity
        self.visited = {}                      # key -> read since the hand last passed it?
        self.newer, self.older = {}, {}        # each key's neighbours in the queue
        self.newest = self.oldest = self.hand = None

    def read(self, key):
        if key in self.visited:
            self.visited[key] = True           # nothing moves on a hit
            return True
        if len(self.visited) >= self.capacity:
            self._evict()
        self.visited[key] = False
        self.older[key], self.newer[key] = self.newest, None
        if self.newest is None:
            self.oldest = key
        else:
            self.newer[self.newest] = key
        self.newest = key
        return False

    def _evict(self):
        key = self.oldest if self.hand is None else self.hand
        while self.visited[key]:
            self.visited[key] = False          # spared, once
            key = self.oldest if self.newer[key] is None else self.newer[key]
        self.hand = self.newer[key]            # carry on from here next time
        older, newer = self.older.pop(key), self.newer.pop(key)
        if older is None:
            self.oldest = newer
        else:
            self.newer[older] = newer
        if newer is None:
            self.newest = older
        else:
            self.older[newer] = older
        del self.visited[key]


class CountSketch:
    """Approximate read counts in fixed memory. All counts are halved now and then, so old fame fades."""

    def __init__(self, width, fade_after):
        self.width, self.fade_after, self.added = width, fade_after, 0
        self.rows = [[0] * width for _ in range(4)]

    def _cells(self, key):
        text = str(key).encode()
        for salt, row in enumerate(self.rows):
            yield row, zlib.crc32(text, salt * 0x9E3779B1 & 0xFFFFFFFF) % self.width

    def add(self, key):
        for row, i in self._cells(key):
            row[i] += 1
        self.added += 1
        if self.added >= self.fade_after:
            self.rows = [[n // 2 for n in row] for row in self.rows]
            self.added //= 2

    def count(self, key):
        return min(row[i] for row, i in self._cells(key))      # collisions only ever add, so take the least


class GatedLru:
    """LRU with a gate: a newcomer gets in only if it has been read more often than the key it would replace."""

    def __init__(self, capacity):
        self.capacity, self.keys = capacity, OrderedDict()
        self.sketch = CountSketch(width=8 * capacity, fade_after=10 * capacity)

    def read(self, key):
        self.sketch.add(key)
        if key in self.keys:
            self.keys.move_to_end(key)
            return True
        if len(self.keys) >= self.capacity:
            victim = next(iter(self.keys))
            if self.sketch.count(key) <= self.sketch.count(victim):
                return False                   # not worth a place
            del self.keys[victim]
        self.keys[key] = True
        return False
```

To compare them, take 100,000 titles with the popularity curve described in the next section, a cache holding 5,000 of them, and three situations: a steady day; the same day with a job reading every title once, one read of the job for every two of the public's; and a sudden change of fashion, in which the curve keeps its shape but every title gets a new, random place on it. The table shows the public's hit rate only.

| Policy | Steady day | During the scan | First 20,000 reads after the change | Next 80,000 |
| --- | --- | --- | --- | --- |
| First in, first out | 62.8% | 56.3% | 60.3% | 62.8% |
| LRU | 66.7% | 60.7% | 62.3% | 66.6% |
| Segmented LRU | 72.8% | 71.8% | 57.6% | 65.6% |
| SIEVE | 72.8% | 72.7% | 44.0% | 59.3% |
| Admission gate | 70.2% | 67.8% | 57.3% | 66.3% |

![Hit rate over 400,000 reads in three stretches. When the favourites change all three drop; LRU recovers within 10,000 reads, while SIEVE stays below 50 percent for 40,000 before overtaking it. During the scan LRU sags to 60 percent and the other two stay near 70](04-policies.svg)
<p align="center">Figure 6: Three of the policies through a steady stretch, a change of favourites and a scan</p>

Six points on a steady day is a large gain for a change of policy: the misses fall from 33.3% to 27.2%, so the database does 18% less work with the same memory. The last two columns show the bill. Every policy that resists scans does it by trusting old favourites over strangers, and on the day the favourites change, that trust is misplaced. LRU, which believes anything, adapts first. SIEVE suffers most in Figure 6 because its hand spares each old favourite once, and cannot come back to it until it has walked the rest of the queue. The two properties are one property seen from two sides, and no amount of cleverness removes the trade; it can only be tuned.

So choose by asking what your traffic does. A library's favourites move slowly and its jobs scan often: a scan-resistant policy suits it. A news site's favourites are born and die within hours, and LRU's gullibility is a virtue. Before either, do the simplest thing: point batch jobs at the database and not at the cache, and the scan never happens.

### Close enough to LRU

An exact LRU moves an entry on every hit, so every *read* changes a shared list. In a busy multi-threaded server that list becomes a queue at a lock. Several real caches avoid it by being slightly wrong. Redis, with an LRU policy chosen, keeps a time of last use on each key and, when it needs room, looks at a few random keys and evicts the one idle longest. The number it samples is a setting, `maxmemory-samples`, and the default is 5. It also remembers good candidates from earlier samples, which the sketch below leaves out.

```python
import random


class SampledLru:
    """Evicts the least recently used of a few keys picked at random, instead of the true oldest."""

    def __init__(self, capacity, samples=5, seed=1):
        self.capacity, self.samples = capacity, samples
        self.rng, self.now = random.Random(seed), 0
        self.last_read = {}                    # key -> when it was last read
        self.keys, self.place = [], {}         # a list, so that a random key can be picked cheaply

    def read(self, key):
        self.now += 1
        if key in self.last_read:
            self.last_read[key] = self.now     # one number changes; nothing is reordered
            return True
        if len(self.keys) >= self.capacity:
            picked = (self.keys[self.rng.randrange(len(self.keys))] for _ in range(self.samples))
            victim = min(picked, key=self.last_read.get)
            hole, moved = self.place.pop(victim), self.keys.pop()
            if moved != victim:
                self.keys[hole], self.place[moved] = moved, hole
            del self.last_read[victim]
        self.place[key] = len(self.keys)
        self.keys.append(key)
        self.last_read[key] = self.now
        return False
```

On the steady day, where exact LRU scores 66.7%, sampling one key, which is random eviction, scores 62.8%. Two keys give 65.1%, five give 66.3% and ten give 66.5%. The first comparison buys more than all the later ones together, because the thing to avoid is evicting a favourite, and a favourite is rarely the idler of even two random keys. When you cannot afford a perfect choice, a small random contest is often nearly as good.

One warning about that same setting's neighbours. In open-source Redis the default *policy* is `noeviction`: when the memory limit is reached, writes fail with an error and nothing is thrown out. That is right for a store and wrong for a cache, so set the policy on purpose. The fourth incident below is about choosing the wrong one.

## How big should the cache be?

The size a cache needs depends on how lopsided popularity is. A common model is *Zipf's law*: the item of popularity rank $k$ is read in proportion to $1/k^s$, with $s$ around 1. The second most popular title gets half the reads of the first, the tenth a tenth. With $s = 1$, the top 1% of the library's titles would take about two-thirds of all reads. A short simulation shows what an LRU cache of each size would achieve.

```python
def popularity_stream(n_items, requests, s=1.0, seed=1):
    """Item numbers for `requests` reads, where item k is read in proportion to 1 / (k + 1) ** s."""
    cumulative = list(itertools.accumulate(1 / (k + 1) ** s for k in range(n_items)))
    return random.Random(seed).choices(range(n_items), cum_weights=cumulative, k=requests)


def lru_hit_rates(capacity, stream, window, warm=()):
    """Hit rate of an LRU cache, for each `window` reads of the stream in turn. `warm` is loaded first."""
    cache = LruCache(capacity, ttl=float("inf"), clock=lambda: 0)
    for item in warm:
        cache.put(item, True)
    rates = []
    for start in range(0, len(stream), window):
        hits_before = cache.hits
        chunk = stream[start:start + window]
        for item in chunk:
            if cache.get(item) is None:
                cache.put(item, True)
        rates.append((cache.hits - hits_before) / len(chunk))
    return rates
```

`popularity_stream` builds the running total of the weights and lets `random.choices` draw item numbers in proportion to them; item 0 is the most popular, and a fixed seed makes runs repeatable. `lru_hit_rates` feeds the stream through an `LruCache` that never expires anything, so only size matters. `warm` loads some items first, which the section on failures uses.

On 1.2 million titles with $s = 1$ and three million reads, measured after the first million, it gives Figure 7 and the table below. "Best possible" is a cache holding exactly the most popular titles, which needs perfect knowledge of the future.

![A curve of hit rate against cache size on a logarithmic axis: it rises steeply at first and then flattens, with LRU a few points below the best possible](04-hit-curve.svg)
<p align="center">Figure 7: Hit rate against cache size for 1.2 million titles. Each tenfold increase buys less</p>

| Cache holds | Titles | Best possible | LRU, measured |
| --- | --- | --- | --- |
| 0.1% | 1,200 | 53% | 41% |
| 1% | 12,000 | 68% | 59% |
| 5% | 60,000 | 79% | 72% |
| 10% | 120,000 | 84% | 78% |
| 25% | 300,000 | 91% | 86% |

The curve flattens fast. Going from 1% to 10% of the titles buys 19 points; from 10% to 25%, 8. For this library there is a simpler answer: 1.2 million records of about 2 KB, plus about 100 bytes of overhead each, come to roughly 2.5 GB, which fits in one ordinary cache server. When the whole working set fits, cache all of it and let the TTL decide what leaves.

### One pass over the log

That curve came from a model of popularity. Your traffic is not a model. It has bursts, crawlers, and titles that are read ten times in a minute and then never again. The honest curve comes from your own log of reads, and there is an old trick for getting the whole of it, for *every* cache size, in one pass.

For each read, count how many *different* keys were read since the last read of the same key. Call it the *reuse distance*.

![Seven reads in a row, A B C B B D A, with the reuse distance under each: none for the first A, B and C, 1 for the second B, 0 for the third, none for D and 3 for the final A, whose bracket spans the distinct keys B, C and D](04-reuse-distance.svg)
<p align="center">Figure 8: The reuse distance counts distinct keys in between. The last A returns after B, C and D, so its distance is 3</p>

An LRU cache holds the most recently read distinct keys. In Figure 8, when A returns, three other keys have been read more recently than it. So A is still in the cache if there is room for more than three, that is, for four or more, and gone otherwise. In general **a read with reuse distance $d$ hits in every LRU cache with room for more than $d$ entries, and misses in all smaller ones**. Collect the distances once, sort them, and the hit rate at size $n$ is the share of distances below $n$. A by-product is a proof that an LRU cache never does worse by being bigger. That sounds obvious, but it is not true of every policy: first in, first out can miss *more* with more room. The idea of getting all sizes from one pass goes back to Mattson and colleagues at IBM in 1970.

```python
from bisect import bisect_left


def reuse_distances(stream):
    """For each read: how many different keys were read since the last read of this one (None if never)."""
    marks = [0] * (len(stream) + 1)            # a Fenwick tree with a 1 at each key's latest position
    last, distances = {}, []

    def add(i, amount):
        while i < len(marks):
            marks[i] += amount
            i += i & -i

    def upto(i):
        total = 0
        while i:
            total += marks[i]
            i -= i & -i
        return total

    for position, key in enumerate(stream, 1):
        if key in last:
            distances.append(len(last) - upto(last[key]))       # latest positions after the previous read
            add(last[key], -1)
        else:
            distances.append(None)
        add(position, 1)
        last[key] = position
    return distances


def sample_keys(stream, rate):
    """Every read of about `rate` of the keys. A key is in or out by its hash, so all its reads are kept."""
    limit = int(rate * 2 ** 32)
    return [key for key in stream if zlib.crc32(f"k{key}".encode()) < limit]


def hit_curve(distances, sizes, rate=1.0, reads=None):
    """Hit rate of an LRU cache of each size. For a sample, give its rate and the full number of reads."""
    known = sorted(d for d in distances if d is not None)
    expected = len(distances) if reads is None else reads * rate
    extra = expected - len(distances)          # hot keys missing from the sample, or too many of them in it
    return [min(1.0, max(0.0, (bisect_left(known, size * rate) + extra) / expected)) for size in sizes]
```

`marks` is a *Fenwick tree*, a structure that adds to one position and sums a prefix, each in about $\log_2 n$ steps. Every key has a single 1, at its latest read, so the ones after a key's previous read are exactly the distinct keys read since. Without the tree the count would need a walk through the gap, and a day's log would take a day.

Three million reads take about ten seconds in plain Python, and a busy service logs billions. The way out is to keep a sample of the *keys*. Sampling reads at random would destroy the distances, since a key's next read would usually be thrown away. Choosing keys by hash keeps every read of the chosen ones, and distances simply shrink in proportion: with 1% of the keys, a true distance of 5,000 shows up as about 50. Waldspurger and colleagues published this in 2015 under the name SHARDS. The `extra` term is their correction: whether the few hottest keys land in the sample is luck, and the difference between the reads expected and the reads found belongs to keys that always hit.

| Cache size | Every read, exact | 1% of keys, as found | 1% of keys, corrected |
| --- | --- | --- | --- |
| 1,200 | 41.0% | 34.4% | 38.6% |
| 12,000 | 59.0% | 55.3% | 58.1% |
| 60,000 | 71.9% | 70.2% | 72.1% |
| 120,000 | 77.3% | 75.9% | 77.5% |
| 300,000 | 83.2% | 82.3% | 83.4% |

With 28,097 of the 3,000,000 reads, half a second of work gives an answer within a point at every size you would consider. (The exact column is lower than the earlier table because it includes the first million reads, when nothing was cached yet.) This is cheap enough to run every night on yesterday's log, one curve for each kind of key, and it settles arguments. If the curve is flat where you stand, more memory buys nothing. If it is steep, you know what the next gigabyte is worth. And because the distances come from real traffic, the nightly scan, the crawler and the school-holiday reading list are all in them.

## What an entry weighs

Sizing in entries is half the job; memory is bought in bytes. The library's record was estimated at 2 KB. Where do they go? The next listing builds records of the right shape out of invented words, so nothing depends on real books, and stores them four ways.

```python
import json


def made_up_words(count, seed=1):
    """Invented words, so that no real text is needed."""
    rng = random.Random(seed)
    parts = "ba cor dell en fi gar hol is kep lin mor ne os pel ra sto tur um ver wy".split()
    return ["".join(rng.choice(parts) for _ in range(rng.randint(1, 4))) for _ in range(count)]


def title_record(number, words):
    """An assembled title record with its shelf counts, about what the five queries return."""
    rng = random.Random(number)

    def text(length):
        return " ".join(rng.choices(words, weights=[1 / (k + 1) for k in range(len(words))], k=length))

    return {
        "title_id": number, "title": text(4), "language": "en", "published": rng.randint(1950, 2025),
        "authors": [{"author_id": rng.randrange(400_000), "name": text(2)}],
        "subjects": [text(2) for _ in range(3)], "summary": text(90),
        "copies": [{"branch_id": b, "on_shelf": rng.randrange(3)} for b in sorted(rng.sample(range(60), 14))],
    }


def packed(record, typical=b""):
    """The record as compact JSON, compressed. `typical` is text that most records share."""
    raw = json.dumps(record, separators=(",", ":")).encode()
    squeeze = zlib.compressobj(zdict=typical) if typical else zlib.compressobj()
    return squeeze.compress(raw) + squeeze.flush()


def unpacked(data, typical=b""):
    loosen = zlib.decompressobj(zdict=typical) if typical else zlib.decompressobj()
    return json.loads(loosen.decompress(data) + loosen.flush())
```

Averaged over 1,000 records:

| Stored as | Bytes | Share of the first row |
| --- | --- | --- |
| Indented JSON | 1,770 | 100% |
| Compact JSON | 1,323 | 75% |
| Compact JSON, compressed | about 490 | 28% |
| Compressed with a dictionary made of 16 typical records | about 300 | 17% |

A quarter of the first version was spaces and line breaks. Compression then removes most of the repetition: field names such as `"on_shelf"` appear 14 times in each record. The last row is the interesting one. A single small record gives a compressor little to learn from, because most of the repetition is *between* records, and each is compressed alone. A *dictionary* supplies that shared experience in advance: 20 KB of typical records, which every server must have, and which must be exactly the same for packing and unpacking. Treat it like the record format and put its number in the key.

Do not copy these ratios. Real summaries use a richer vocabulary than my 3,000 invented words, and the numbers will differ. Copy the experiment: an hour spent running a thousand of your own records through the four rows tells you whether 2.5 GB could be 0.7.

It is not free. In this Python, unpacking a compressed record takes about 20 millionths of a second, much of it reading the JSON. At 3,000 reads a second that is 6% of one core. The network gains too: 40 records for a results page fall from 53 KB to 12. And there is a floor. Every entry carries its key and the server's own bookkeeping, commonly 50 to 100 bytes, so shrinking a 40-byte value is pointless, and splitting one record into 14 small entries, one per branch, can take *more* memory than keeping it whole.

## When everyone misses at once

A popular item expires, and a thousand requests go to the database for the same row. The page listing new arrivals is read 2,000 times a second and takes 50 ms to build. When its entry expires, every read in the next 50 ms misses: about 100 identical queries. They slow the database, the next ones take longer, and more reads miss. This *cache stampede* feeds on itself.

### Why it does not stop by itself

How bad can one entry be? The database has cores to share, and a load needs 50 ms of one core. While at most 10 loads run, each has a core to itself. When 100 run on 10 cores, each gets a tenth of one and moves at a tenth of the speed. The refill that would end the stampede is one of those loads, slowed by all the others.

```python
import math


def stampede(reads_per_second, load_ms=50, cores=10, pool=None, servers=None):
    """A hot entry has just expired. Returns (ms until a fresh copy is stored, loads started by then)."""
    gap = 1000 / reads_per_second              # ms between one read and the next
    clock = done = 0.0                         # `done` is the work finished on the very first load
    for reads in itertools.count(1):           # every read so far has missed
        loads = min(reads, servers or reads)   # with sharing, at most one load per server
        running = min(loads, pool or loads)    # with a pool, the rest wait in its queue
        speed = min(1.0, cores / running)      # the cores are divided equally between running loads
        if done + gap * speed >= load_ms - 1e-9:
            return clock + (load_ms - done) / speed, loads
        done += gap * speed
        clock += gap
```

The model follows the first load, which finishes first because it started first. With 10 cores free for this page:

| Reads a second | Work arriving, compared with what 10 cores can do | Time until a fresh copy | Identical loads by then |
| --- | --- | --- | --- |
| 200 | 1 times | 50 ms | 10 |
| 400 | 2 times | 70 ms | 29 |
| 800 | 4 times | 263 ms | 211 |
| 1,200 | 6 times | 1.3 s | 1,559 |
| 1,600 | 8 times | 7.2 s | 11,519 |
| 2,000 | 10 times | 42.6 s | 85,114 |

![Time to refill on a logarithmic axis against reads per second: flat at 50 ms up to 200 a second, then climbing in a nearly straight line to over 40 seconds at 2,000 a second; the line for a pool of 10 stays at 50 ms throughout](04-refill-time.svg)
<p align="center">Figure 9: Refill time for one 50 ms page on 10 cores. Beyond the cores' capacity it grows exponentially; with a pool of 10 it does not grow</p>

A page that takes 50 ms takes 43 seconds to rebuild. The straight line on a logarithmic axis in Figure 9 is the signature of exponential growth, and a short calculation shows where it comes from. Let $\rho$ be the ratio in the second column: work arriving divided by work the cores can do. If one read arrives every $g$ milliseconds, the cores are all busy after $t_0 = 10g$. From then on, at time $t$, there are $t/g$ loads and the first one's speed is $10g/t = t_0/t$. Its progress is the sum of those shrinking speeds, which is $t_0 \ln(t/t_0)$. Setting the total equal to the work and solving gives

$$t_{\text{refill}} \approx t_0 \, e^{\rho - 1}$$

Each extra unit of overload multiplies the wait by about 2.7. That explains a common experience: the new-arrivals page expired every hour for a year without anyone noticing, traffic grew by half, and one morning the same expiry took the site down. At a ratio of 4, nobody sees a quarter of a second. At 8, everyone sees seven.

The last two parameters show the escape. With `pool=10`, only 10 loads may run at once and the rest queue, so the first keeps its core and finishes in 50 ms: `stampede(2000, pool=10)` returns 50 ms and 100 loads. The other 90 still run afterwards and waste half a second of the database, but the fire is out. **A queue in front of the database is kinder than a crowd inside it.** Most applications already have such a limit in the size of their connection pool, and raising it "to help with the slowness" removes the protection at the worst moment. With `servers=20`, each of 20 servers runs one shared load, and the result is 93 ms and 20 loads.

Three remedies attack the cause, and work well together:

- **Share the work.** Let the first request fetch the item while the others wait for its result.
- **Spread the expiry times.** Add a random amount so that items stored together do not expire together.
- **Refresh before it is needed,** or serve the old value for a moment while a fresh one is being fetched.

### Share the work

#### Python
```python
import threading


class SharedLoader:
    """Callers that ask for the same key at the same time share one load."""

    def __init__(self, load):
        self._load = load
        self._lock = threading.Lock()
        self._running = {}

    def get(self, key):
        with self._lock:
            entry = self._running.get(key)
            first = entry is None
            if first:
                entry = {"done": threading.Event(), "value": None, "error": None}
                self._running[key] = entry
        if first:
            try:
                entry["value"] = self._load(key)
            except Exception as error:
                entry["error"] = error
            finally:
                with self._lock:
                    del self._running[key]
                entry["done"].set()
        else:
            entry["done"].wait()
        if entry["error"]:
            raise entry["error"]
        return entry["value"]
```

#### TypeScript
```typescript
/** Callers that ask for the same key at the same time share one load. */
class SharedLoader<T> {
  private running = new Map<string, Promise<T>>();
  private load: (key: string) => Promise<T>;

  constructor(load: (key: string) => Promise<T>) {
    this.load = load;
  }

  get(key: string): Promise<T> {
    let pending = this.running.get(key);
    if (!pending) {
      pending = this.load(key).finally(() => this.running.delete(key));
      this.running.set(key, pending);
    }
    return pending;
  }
}
```

In Python, `_running` maps each key being loaded to a record: an event to wait on, and a slot for the value or the error. Under the lock, a caller either finds a record, meaning someone is already loading, or creates one and becomes the loader. The loader runs the load outside the lock, so other keys are not held up, stores the result or error, removes the record, and only then sets the event. Because the record is removed first, a later call starts a fresh load, so a failure is retried rather than remembered. In TypeScript a promise already is "a result some callers are waiting for": later callers get the first caller's promise, and `finally` removes it when it settles.

Both work within one process. If one load per server is still too many, leases can do the same job across servers: the cache gives a token to one server per key, and the others wait briefly and look again. Memcached's "meta" commands have this built in: one client is told it has won the right to refill, and the others are told that someone else has.

A shared load is also a shared fate. If the one load hangs, everyone waiting on it hangs too, so give the wait a time limit, and let a caller who runs out of patience fail or show a page without that part.

### Spread the expiry times

Suppose the library warms its cache at 08:00 with the 50,000 most popular titles, each with a one-hour TTL. At 09:00 all 50,000 expire at once. A lifetime chosen at random within 10% of an hour spreads those misses over 12 minutes, about 70 a second.

```python
def jittered_ttl(base, spread=0.1, rng=random.random):
    """A lifetime within plus or minus `spread` of `base`, so entries stored together expire apart."""
    return base * (1 - spread + 2 * spread * rng())
```

Pass the result as the `ttl` argument of `LruCache.put`. Jitter helps when *many keys* expire together. It does nothing for one hot key, whose crowd arrives whenever it expires, so it goes with the other remedies and does not replace them.

### Refresh before it is needed

If somebody rebuilt the entry just before it expired, no reader would ever miss. A scheduled job can do that for a known list of pages. For everything else there is a pretty trick that needs no list, no lock and no coordination: let each reader toss a biased coin.

```python
def refresh_early(left, load_time, beta=1.0, rng=random.random):
    """Should this reader reload now, `left` seconds before expiry? Rarely when early, almost surely near the end."""
    return -load_time * beta * math.log(1 - rng()) >= left


def early_refresh(reads_per_second, load_time=0.050, beta=1.0, seed=1):
    """One expiry. Returns (seconds left at the first reload, reloads started, reads that found it expired)."""
    rng, gap = random.Random(seed), 1 / reads_per_second
    left, first, started, missed = 40 * load_time * beta, None, 0, 0
    while first is None or left > first - load_time:       # until the first reload has been stored
        if left <= 0:
            missed += 1
        if left <= 0 or refresh_early(left, load_time, beta, rng.random):
            started += 1
            first = left if first is None else first
        left -= gap
    return first, started, missed
```

The probability that a read with `left` seconds to go triggers a reload is $e^{-\text{left}/(\beta \cdot \text{load time})}$. A minute before expiry it is nil. One load time before, it is 37%. At 2,000 reads a second, with a 50 ms load, a thousand simulated expiries give this: the first reload begins 254 ms before expiry on average, 2.9 readers do the work, and not one read in any of the thousand runs finds the entry expired. The rule adapts by itself, because a busier key tosses more coins and so refreshes a little earlier, and a slower load stretches the whole curve. Vattani, Chierichetti and Lowenstein published it in 2015, with a proof that the exponential shape is the best choice.

It needs traffic to work. At 100 reads a second, 12% of expiries still caught someone out; at 10 a second, 85% did, because too few coins were tossed in the last quarter of a second. That is no great loss, since a key read 10 times a second does not stampede.

### Serve the old value while refreshing

The other way gives each entry two ages. Until it is *fresh*, serve it. After that, during a *grace* period, still serve it, but start one refresh in the background. Only when it is older than both does a caller wait for a load. Figure 10 shows the three phases.

![An entry's life: fresh from 0 to 60 seconds, served at once; stale from 60 to 90 seconds, served at once while one background refresh runs; after 90 seconds the caller waits for a load](04-soft-expiry.svg)
<p align="center">Figure 10: Soft expiry. Readers never wait while a usable copy exists</p>

```python
def in_background(task):
    threading.Thread(target=task, daemon=True).start()


class SoftExpiryCache:
    """Fresh for `fresh` seconds; then served stale for up to `grace` more while one refresh runs."""

    def __init__(self, load, fresh, grace, clock=time.monotonic, run=in_background):
        self.load, self.fresh, self.grace = load, fresh, grace
        self.clock, self.run = clock, run
        self.entries = {}                      # key -> (value, loaded_at)
        self.refreshing = set()
        self.failed_refreshes = 0
        self.lock = threading.Lock()

    def get(self, key):
        with self.lock:
            entry = self.entries.get(key)
            age = self.clock() - entry[1] if entry else None
            if entry and age < self.fresh:
                return entry[0]                # fresh: serve it
            if entry and age < self.fresh + self.grace:
                if key not in self.refreshing: # stale: serve it, and refresh once
                    self.refreshing.add(key)
                    self.run(lambda: self._refresh(key))
                return entry[0]
        value = self.load(key)                 # missing or too old: this caller waits
        with self.lock:
            self.entries[key] = (value, self.clock())
        return value

    def _refresh(self, key):
        try:
            value = self.load(key)
        except Exception:
            with self.lock:
                self.failed_refreshes += 1     # keep serving the old value, and count it
                self.refreshing.discard(key)
            return
        with self.lock:
            self.entries[key] = (value, self.clock())
            self.refreshing.discard(key)
```

The `refreshing` set makes a thousand stale reads start one refresh, not a thousand. If a refresh fails, the old value is served until the grace period runs out, and the failure is counted for the dashboard. So soft expiry is a resilience feature too: when the database has a bad minute, readers get slightly old pages instead of errors.

The remedies combine: pass a `SharedLoader`'s `get` as the `load` of a `SoftExpiryCache`, and the waiting path is shared too.

## When the cache itself fails

### Starting empty at the busiest time

Your cache restarts empty at the busiest time of day, after a crash or a release. Running `lru_hit_rates` with a cache big enough for everything, starting empty, at 3,000 reads a second:

| After | Hit rate | Reads reaching the database |
| --- | --- | --- |
| 1 second | 37% | about 1,900 a second |
| 10 seconds | 60% | about 1,200 a second |
| 1 minute | 73% | about 820 a second |
| 5 minutes | 84% | about 490 a second |
| Warm, one-hour TTL | 93% | about 200 a second |

A database comfortable at 800 reads a second is overloaded for the first minute. Several defences work together:

- **Warm up before taking traffic.** Load yesterday's most-read titles first. In the simulation, warming with the top 50,000 makes the first second's hit rate 78%: about 660 database reads a second instead of 1,900. The top 200,000 gives 88%, about 370.
- **Replace cache servers one at a time,** so only a fraction of keys is cold at once. Chapter 6, Splitting and Copying, shows how to assign keys so that only the replaced server's keys move.
- **Limit the load on the database.** Let a fixed number of loads run at once and make the rest wait briefly or fail fast. Some pages are slow, but the database stays up and the cache fills.
- **Share loads,** so a cold popular key costs one query per server.

### A cold cache that never warms

That table is too kind. It assumes every miss is answered and stored. Now add two ordinary facts: the database answers 800 loads a second and no more, and a caller gives up after one second and throws the late answer away.

```python
from collections import deque


def cold_cache(rule, seconds=120, reads=3000, capacity=800, patience=1.0, titles=1_200_000, warm=0, seed=1):
    """A cache that starts with the `warm` most popular titles. What happens to a load that is late?
    "abandon": its answer is thrown away.  "keep": it is still stored.  "shed": such loads are refused at the door.
    Returns, for each second, (hit rate, loads answered while somebody was still waiting)."""
    stream = iter(popularity_stream(titles, reads * seconds, seed=seed))
    cached, queue, free_at = set(range(warm)), deque(), 0.0
    history = []
    for second in range(seconds):
        hits = useful = 0
        for i in range(reads):
            now, title = second + i / reads, next(stream)
            while queue and queue[0][0] <= now:            # loads the database has finished by now
                finished, asked, loaded = queue.popleft()
                on_time = finished - asked <= patience
                useful += on_time
                if on_time or rule == "keep":
                    cached.add(loaded)
            if title in cached:
                hits += 1
                continue
            free_at = max(free_at, now)                    # when the database could start on this load
            if rule == "shed" and free_at - now > patience / 2:
                continue
            free_at += 1 / capacity
            queue.append((free_at, now, title))
        history.append((hits / reads, useful))
    return history
```

![Hit rate over two minutes from an empty cache under three rules. With late answers thrown away the line stays flat at 40 percent; with late answers stored, or excess loads refused, it climbs past 73 percent after about 90 seconds](04-cold-cache.svg)
<p align="center">Figure 11: The same cold start under three rules. Above the dashed line the database can keep up</p>

| After | Late answers thrown away | Late answers stored | Excess loads refused |
| --- | --- | --- | --- |
| 1 second | 30% hits, 799 useful answers | 30%, 799 | 31%, 799 |
| 5 seconds | 41%, none | 49%, none | 50%, 800 |
| 30 seconds | 40%, none | 63%, none | 64%, 800 |
| 2 minutes | 41%, none | 76%, none | 77%, 706 |

Read the first column again. The hit rate reaches 41% and stays there *for ever*. The queue in front of the database is longer than one second, so every answer arrives after its caller has left. The database works flat out, 800 loads a second, and not one of them does anybody any good. Nothing is stored, so the hit rate cannot rise, so the misses keep coming. Nothing is broken, either: the restart that caused it is long over. Chapter 7, When Things Fail, calls this a *metastable* failure, one that keeps itself going after its trigger has passed, and shows it with retries. Here there is not a single retry. The cache is enough by itself, because the refill depends on the thing the misses are choking.

Storing late answers breaks the loop with one changed line. The work is useful even though its caller has gone, so finish it and fill the cache. The hit rate climbs, and after a minute and a half the misses fall below what the database can do. But look at the second number: while the old queue lasts, still nobody gets an answer in time.

Refusing excess loads does better on both counts. A load that would wait more than half a second is turned away at once, so the queue stays short, every answer the database gives is on time, and all of them are stored. About half of the misses are refused in the first seconds, and those readers see "please try again in a moment". That is a worse answer than a page and a far better one than a minute of nothing.

One more experiment shows how narrow the edge is. Start with the 50,000 most popular titles already in place, and even the "thrown away" rule is safe: the first second has 77% hits and the database never falls behind. This gives warm-up its true purpose. It is not there to make the first minute faster. It decides which side of the cliff the system starts on.

### The cache is down

If the shared cache stops answering, reads should give up on it within a few milliseconds and go to the database. If the database cannot take the full load, shed some: serve title pages without shelf counts, or ask some users to try again shortly. Chapter 7 covers the timeouts and circuit breakers involved.

*Slow* is worse than down. A cache that refuses connections costs nothing to skip. A cache that answers in 400 ms holds every request for 400 ms, and the 5 ms limit you meant to set turns out to be the library's default of several seconds. Set the time limit on every cache call explicitly, and count how often it is hit.

### One key on one machine

A large cache is several servers, each holding a share of the keys, which splits the load nicely until one key gets most of it. The day a book is chosen for a television book club, its page might be read 50,000 times a second, all on one cache server. Two fixes are common. A small in-process tier holding the hot key for 5 seconds means each of 20 application servers asks for it once in that time: four reads a second instead of 50,000. Or store copies under `title:812#0` to `title:812#7`, which land on different servers, and let each reader pick one at random; a delete must then remove all eight.

Either way somebody must notice which key is hot, and at 50,000 reads a second you have less than a minute to do it. Each application server can work it out for itself. Count a sample of reads in the `CountSketch` from earlier, and treat a key as hot when it passes a threshold.

```python
class HotKeys:
    """Counts one read in `sample` and says which keys are being read more than `per_second` times a second here."""

    def __init__(self, per_second, sample=100, window=10.0, clock=time.monotonic, rng=random.random):
        self.least = per_second * window / sample          # sampled reads in a window that make a key hot
        self.sample, self.window, self.clock, self.rng = sample, window, clock, rng
        self._start()

    def _start(self):
        self.sketch, self.began = CountSketch(width=4096, fade_after=math.inf), self.clock()

    def is_hot(self, key):
        if self.clock() - self.began >= self.window:
            self._start()
        if self.rng() * self.sample < 1:
            self.sketch.add(key)
        return self.sketch.count(key) >= self.least
```

With a threshold of 200 reads a second per server, a key must turn up in 20 samples. The book-club title reaches each server 2,500 times a second, so it is recognised in just under a second. The answer is only ever "keep this one locally for 5 seconds", so a wrong yes costs a slot of memory and 5 seconds of staleness, which is why an approximate count is good enough.

And if you know the hour, use it. The programme is announced a week ahead. Load the title into every server's local tier at five to eight, and there is nothing to detect.

## Caching in browsers and at the edge

For public pages and files, the cheapest cache is the one you do not run. HTTP lets the server tell browsers and edge caches what they may keep:

| Response | Header | Effect |
| --- | --- | --- |
| Cover image with a fingerprint in its name | `Cache-Control: public, max-age=31536000, immutable` | Kept for a year and not re-checked; a new cover gets a new name |
| Public title page | `Cache-Control: public, max-age=60` | Browsers and edge caches may reuse it for a minute |
| Branch opening hours | `Cache-Control: public, max-age=3600` plus an `ETag` | Reused for an hour, then re-checked cheaply |
| A member's loans page | `Cache-Control: private, no-cache` | Only the member's own browser may keep it, and must re-check before each use |

An `ETag` is a fingerprint of the response. When a stored copy is too old, the browser sends it back in an `If-None-Match` header, and if nothing has changed the server answers `304 Not Modified` with no body: still a round trip, but no page.

### What each instruction really permits

The names mislead. `no-cache` does not forbid keeping a copy; it forbids *using* one without asking the server first. The instruction that forbids keeping is `no-store`. `max-age` counts from when the origin produced the response, which is why the `Age` header matters. `s-maxage` is a separate lifetime for shared caches such as the edge, and overrides `max-age` there. Two more, defined in RFC 5861, are the soft expiry of the previous section written as headers: `stale-while-revalidate=30` lets a cache serve an old copy for up to 30 seconds past its lifetime while it fetches a new one, and `stale-if-error=600` lets it do so for 10 minutes when the origin is failing.

The rules fit in a short function, which is a good way to check your understanding of a header before you ship it.

```python
def directives(cache_control):
    """'public, max-age=60' becomes {'public': None, 'max-age': 60}."""
    found = {}
    for part in cache_control.lower().split(","):
        name, _, value = part.strip().partition("=")
        if name:
            found[name] = int(value) if value.isdigit() else None
    return found


def http_reuse(cache_control, age, shared, origin_down=False):
    """What may a cache do with a stored response of this age? Covers the directives this chapter uses."""
    rules = directives(cache_control)
    if "no-store" in rules or (shared and "private" in rules):
        return "must not store"
    if "no-cache" in rules:
        return "ask first"
    lifetime = rules.get("s-maxage") if shared and "s-maxage" in rules else rules.get("max-age")
    if lifetime is None:
        return "cache may guess"
    if age < lifetime:
        return "reuse"
    strict = "must-revalidate" in rules or (shared and ("proxy-revalidate" in rules or "s-maxage" in rules))
    if not strict and age < lifetime + (rules.get("stale-while-revalidate") or 0):
        return "reuse, refresh behind"
    if not strict and origin_down and age < lifetime + (rules.get("stale-if-error") or 0):
        return "reuse, origin is down"
    return "ask first"
```

![A decision diagram: a stored response with no-store, or private in a shared cache, should not be there; no-cache means ask first; otherwise compare age with the lifetime, then with the stale-while-revalidate window, then, if the origin is down, with the stale-if-error window](04-http-reuse.svg)
<p align="center">Figure 12: How a cache decides whether a stored response may be used</p>

Three lines in it deserve a comment.

"Cache may guess" is the branch that surprises people. If you send no lifetime at all, the standard lets a cache invent one, and suggests a tenth of the time since the page was last modified. A page last changed 50 days ago may be kept for 5 days. Leaving the header out is therefore a decision, and usually the wrong one: put an explicit `Cache-Control` on every response, including the ones you do not want kept.

`strict` hides a trap. In the HTTP caching standard, RFC 9111, `s-maxage` also tells a shared cache not to serve the response once it is stale. Read strictly, that cancels `stale-while-revalidate` at the edge in the popular combination `s-maxage=60, stale-while-revalidate=30`. Some edge providers honour the second directive anyway, and some do not. Test yours. A cleaner way to give the edge its own rules is the `CDN-Cache-Control` header of RFC 9213, which carries ordinary directives meant only for content delivery networks: `CDN-Cache-Control: max-age=60, stale-while-revalidate=30`, beside a `Cache-Control` for everyone else. Again, check that your provider reads it.

And support in browsers varies. At the time of writing, `stale-while-revalidate` works in Chrome, Firefox and Safari, but `stale-if-error` in none of them, so for browsers it is only useful at the edge. `immutable`, which tells a browser not to re-check a file even when the reader presses reload, is honoured by Firefox and Safari and ignored by Chrome. The year-long lifetime does most of the work without it.

### Keys and leaks at the edge

An edge cache builds its key for you, normally from the address of the page. Everything in "Names for cached things" applies, except that now the false claims are made on your behalf.

A response that varies with a request header, such as the reader's language, must say so with a `Vary` header, or one reader's Welsh page is served to the next reader who asked for English. `Vary: Accept-Language` is safe but wasteful, because browsers send that header in thousands of slightly different forms, and each becomes its own entry. Better to put the language in the address, `/cy/titles/812`, and let the key tell the truth in plain sight.

Personal pages are marked `private`. That word is needed more often than people think, because the usual warning signs do not stop a cache. A response that sets a cookie *may* be stored and reused under the standard, cookie and all, unless you say otherwise. Many edge services decline to store such a response by default, but a rule someone adds later, "cache everything under /events", can switch that caution off. The second incident below begins with a rule of that kind.

The same looseness can be exploited. Suppose the application builds the links on a page from a request header that names the host, and the edge does not include that header in its key. An attacker sends one request with a false host at the moment the page has expired. The response, full of links to the attacker's site, is stored and served to everybody for the next minute. This is called *cache poisoning*, and the hole is always the same: an input that changes the answer and is missing from the key. Go through the headers your pages read, and for each one either add it to the key, or remove it at the edge before the request goes on, or stop using it. A related trick goes the other way. If your site answers `/my-loans/x.css` with the loans page, ignoring the extra piece, and the edge keeps everything ending in `.css`, a member lured to that address leaves her page where the attacker can fetch it. Answer unknown addresses with "not found", and decide what may be kept by the response's own header and never by how the address ends.

An edge cache also has an answer to the stampede. The standard allows it to *collapse* simultaneous misses for one address into a single request to the origin, and many do. With 30 edge sites, one expiry still means up to 30 requests. If that is too many, providers offer a second layer, one site that the others ask before asking you.

Finally, do not count on other people's caches. It was once good advice to load a common script from a well-known public address, because the visitor would already have it from another site. Browsers now keep a separate cache for each site the visitor is on, to stop sites from discovering where else you have been, so nothing is shared. Chrome has done so since version 86, and Safari for much longer. Serve such files yourself.

### Reading what happened

When a page is wrong or slow, the response itself often says why. `Age: 47` says that a cache answered and that the copy is 47 seconds old. A missing `Age` suggests that the origin did. Some services add `Cache-Status`, standardised in RFC 9211, which names each cache on the way and says whether it hit, missed or found something stale. Ask for the same address twice from the command line and compare the two. If the age does not rise, something is preventing storage, and the header that prevents it is in front of you.

## Case study: departures in a storm

A ferry company runs nine ships between 14 island ports. Its website has one page that matters: the departures board for a port. On a calm day the boards are read 40 times a second and a dozen sailings change. On a stormy morning 90,000 people have a board open at once, and 600 changes arrive in three hours, about one every 18 seconds. The operations manager adds the requirement that decides everything: "If we cancel the 07:10, I need people to know within half a minute, because some of them are about to drive an hour to the harbour."

Notice what is unusual. In the library, load and change have nothing to do with each other. Here the same event causes both: the storm that brings the readers also spoils the data. Any design that relies on "rarely changes" is right on every day except the one that counts.

**First idea: the usual arrangement.** Keep each board in a shared cache and delete it on every change. A board takes 80 ms to build from the operations database. With 14 boards and a change every 18 seconds, each board is rebuilt every four minutes or so, which is nothing. The database is safe. The trouble is in front of it. An open page asks for news every 15 seconds, so 90,000 pages make 6,000 requests a second. At 400 a second per web server that is 15 servers, for a company that needs one on every other day, all sitting in the same building as the operations staff and sharing their internet connection.

**Second idea: let the edge carry the crowd.** Board data is public and the same for everybody, so a content delivery network can answer for it. How much then reaches the company? However many people ask, each edge site needs a new copy of each board only when its own has expired:

$$\text{origin requests} \le \frac{\text{edge sites} \times \text{boards}}{\text{lifetime}} = \frac{25 \times 14}{10} = 35 \text{ a second}$$

The number of readers has vanished from the formula. Ninety thousand people or nine million, one small server is enough. That is the property to look for in a crowd-shaped problem: not a cache that answers *most* requests, but an arrangement in which the load behind it does not depend on the size of the crowd.

The lifetime of 10 seconds comes from the manager's half minute, spent like a budget in Figure 13.

![A bar 30 seconds long divided into publishing 2 seconds, edge lifetime up to 10 seconds, page asks again after up to 15 seconds, and 3 seconds spare](04-storm-budget.svg)
<p align="center">Figure 13: Thirty seconds from the cancellation to the reader, and who may spend them</p>

The browser is given no lifetime of its own, or it would add to the sum. The headers are `Cache-Control: max-age=0` for browsers and `CDN-Cache-Control: max-age=10, stale-if-error=600` for the edge. The team had looked at the other way of doing it, an hour's lifetime and a purge at each change, which would cut 35 requests a second to almost none. They turned it down, because then a cancellation is only seen if 25 distant sites all receive a message, sent from an office whose connection is at its worst during a storm. A lifetime needs nothing to be delivered. It fails towards the truth.

**Publishing instead of querying.** The board is built when something changes, not when somebody asks. The operations system writes a finished 3 KB file per port to storage that the edge reads from, and rewrites every file once a minute regardless, as a heartbeat. The database never meets the public at all.

**When the origin is unreachable,** `stale-if-error` lets the edge go on serving the last board for 10 minutes. An old board is dangerous here: it says "07:10, on time" about a ship tied to the quay. So every board carries the time it was made, and the page itself checks. Up to two minutes old, it is shown normally. After that, a band across the top reads "Last updated 08:42. Please ring the harbour before travelling", with the number. The heartbeat makes this possible, since without it nobody could tell a quiet board from a dead one.

**The one thing that would ruin it.** Marketing asked for "Hello, Morag" and her next booking at the top of the page. In the same response, that makes every page different, and the edge can answer nobody: 6,000 requests a second reach the company again. The booking is therefore fetched by a second, private request, only for people who are signed in, and only once per visit. The rule is to keep the shared part of a page truly shared, whatever is laid around it.

What would change the design? If each sailing showed the number of car spaces left, the number would change with every sale, and ten seconds old would be a broken promise to somebody. Show "spaces", "few" and "full" from the board, and let the booking system decide.

## Case study: a price for every customer

A wholesaler sells clay, glazes and tools to 6,500 potteries and schools. Its catalogue has 38,000 products, and each customer has agreed prices: a discount for some groups of products, sometimes better than the quantity discount and sometimes not. Prices come from an old pricing system that takes 120 ms a call and copes with about 60 calls a second. A catalogue page shows 40 products, and customers complain that it takes five seconds.

At the busiest time six pages a second are opened, which is 240 prices a second, four times what the pricing system can do. The site already queues.

The first proposal was the obvious one: cache each answer under the customer and the product for a day. Before building it, somebody counted one day's log. There were 2.6 million price lines, and 1.95 million *different* pairs of customer and product among them. That one ratio settles the matter. A cache can only hit on a repeat, so the best conceivable hit rate, with endless memory and no expiry, is

$$1 - \frac{\text{different keys}}{\text{reads}} = 1 - \frac{1.95}{2.6} = 25\%$$

The peak would fall from 240 calls a second to 180, still three times too many. Counting distinct keys takes ten minutes with a log and a sort, and it is the cheapest test in this chapter. Do it before writing any cache.

Why is the ratio so bad, when products are popular and customers return? Because the key multiplies the two. There are 38,000 products and 6,500 customers, but 247 million pairs. The answers fan out at the last step, when a discount meets a list price. So cache *before* the step where they fan out:

| Ingredient | Entries | Size | Changes |
| --- | --- | --- | --- |
| List price, group and floor price per product | 38,000 | about 2.3 MB | Nightly |
| Agreed discounts per customer | 6,500 customers, 25 groups each | about 6.5 MB | 30 customers a day |
| Quantity breaks per group | 900 tables | under 1 MB | Monthly |

Ten megabytes hold everything needed to price every product for every customer. Each web server loads all three tables into its own memory when it starts, and computes:

```python
def line_price(list_pence, group, quantity, terms, breaks, floor_pence=0):
    """Unit price in pence: the better of the customer's discount and the quantity break, not below the floor.
    Discounts are in tenths of a percent; `breaks` holds (at least this many, discount) pairs."""
    agreed = terms.get(group, 0)
    by_quantity = max((cut for least, cut in breaks if quantity >= least), default=0)
    cut = max(agreed, by_quantity)
    return max(floor_pence, (list_pence * (1000 - cut) + 500) // 1000)       # half a penny rounds up
```

`line_price(1250, "stoneware", 12, {"stoneware": 125}, [(10, 80), (50, 150)])` gives 1094: the agreed 12.5% beats the 8% for ten or more, and 1,093.75 pence rounds to 1,094. At 60 of the same, the 15% break wins and the price is 1063. Forty lines take a few dozen microseconds, so the whole page is built in the time the old call spent on the network.

No cached price ever goes stale here, because no price is cached. What can go stale is an ingredient. Each server asks every 10 seconds whether the generation number of any table has moved, and reloads that table if so. Reloading 10 MB from the database a few times a night on each server is not worth optimising.

There is a cost, and it is of a different kind. The company now has *two* programs that know how to work out a price. They will disagree some day, and the customer will be shown one price and charged another. Three decisions contain it. The basket and the invoice always use the pricing system, so it stays the truth. Every order line is compared with what the page showed, and differences are counted by reason. And the page says "price confirmed at checkout". In the first week, in this invented account, one line in 9,000 differed, and every one belonged to discontinued stock, for which the old system had a rule that no document mentioned.

Compare this with the ferry company. There one answer served everybody, and the finished board was the right thing to store, as far out as possible. Here almost every answer is unique, so storing answers is hopeless and storing ingredients, as far *in* as possible, is nearly free. The question that separates them is where the answers fan out.

## Case study: dashboards for a water company

A water company has 52,000 sensors on pumps, valves and reservoirs. Each sends a reading every 15 minutes, about 58 a second in all. Nine hundred engineers watch 14 kinds of chart, for any of 9 districts, over any of 4 periods from a day to two years: $14 \times 9 \times 4 = 504$ different views. Each view adds up millions of raw readings and takes 20 seconds.

Somebody adds a cache with a 5-minute lifetime, and the figures look superb. On an ordinary morning about 60 of the views are in use, and the hit rate is 96%. The engineers go on complaining. Why?

Every five minutes, for every view, one person waits 20 seconds. Worse, on the afternoon a main bursts, the engineers do what engineers do in an emergency: they flick from chart to chart and district to district, looking for the edge of the trouble. Each click is a view nobody has opened lately, so each is a miss. The 4% of slow requests are precisely the ones made by someone in a hurry. A hit rate averages over requests, and requests are not equally important.

Two repairs to the cache suggest themselves, and the arithmetic disposes of both. Refreshing in the background only helps views that somebody already has open. Refreshing *all* 504 views every five minutes means

$$\frac{504 \times 20 \text{ s}}{300 \text{ s}} \approx 34$$

heavy queries running at every moment, day and night, mostly for views nobody will look at.

The real waste is elsewhere. Every one of those queries adds up the same old readings again. Last Tuesday's total for the northern district has not changed since last Tuesday. What the company needs is not a store of finished answers but a store of *partly finished work*: a summary table with one row per district, per measure, per quarter of an hour, holding the count, the sum, the least and the greatest. A new reading touches one row in it. Fifty-eight readings a second mean 58 small updates a second, which one database barely notices. A day's chart then reads 96 rows, and a two-year chart reads 730 from a second table with one row per day, itself added up from the first. Both take under 50 ms, first time, every time, for any of the 504 views.

Two details make the summary trustworthy. Readings arrive late or are corrected after a sensor is recalibrated, so an update does not *add* the new value to the row; it recomputes that quarter of an hour from its raw readings. Doing it twice then does no harm. And some figures cannot be built from parts. You can add sums and take the greatest of greatest values, but you cannot combine two medians into the median of both. For the pressure chart, which shows the 95th percentile, the table stores counts in 40 bands of pressure, which do add up, and the percentile is read off the bands with a small error the engineers were asked about and accepted.

Is the summary table a cache? It is a second copy of the truth, derived from the first and able to be rebuilt, so it deserves the same suspicion. But it differs in the way that matters here. A cache remembers *questions* that were asked, and helps when they are asked again. A summary remembers *work*, and helps with questions nobody has asked yet. When the misses are what hurts, a higher hit rate is the wrong target. Make the miss cheap.

The five-minute cache was removed the week after. With every view under 50 ms, it had become a source of old numbers and nothing else.

## Case study: an archive of birdsong

A natural history archive lets anybody play its 60,000 field recordings. The files live in object storage that charges for every gigabyte sent out, taken here as £0.07. Listeners start five million plays a month, 23 terabytes, so about £1,600. The archive has a small server with a 40 GB disk near most of its listeners, and the recordings come to 296 GB. Which should be on the disk?

Until now one entry was as good as another. Here they differ enormously: half the recordings are under 3 MB, one in a hundred is over 30, and the dawn choruses reach 80. Keeping one dawn chorus means giving up 25 single calls. LRU knows nothing of this. It evicts the idlest file, whatever its size.

A better rule gives each file a score for how much good it does per byte. The method below is from a family called *Greedy-Dual-Size-Frequency*, developed in the late 1990s for web proxies by Cao and Irani and then by Cherkasova: the score is the number of reads times what a hit is worth, divided by the size, plus an *age* that rises as things are evicted, so that a file popular last year does not hold its place for ever.

```python
import heapq


class ByteLru:
    """Least recently used, with room for so many bytes instead of so many entries."""

    def __init__(self, room):
        self.room, self.used, self.sizes = room, 0, OrderedDict()

    def read(self, key, size):
        if key in self.sizes:
            self.sizes.move_to_end(key)
            return True
        if size <= self.room:
            while self.used + size > self.room:
                self.used -= self.sizes.popitem(last=False)[1]
            self.sizes[key] = size
            self.used += size
        return False


class SizeAwareCache:
    """Evicts the lowest score, where score = age + reads * worth(size) / size. The age rises as entries leave."""

    def __init__(self, room, worth=lambda size: 1.0):
        self.room, self.used, self.worth, self.age = room, 0, worth, 0.0
        self.entries = {}                      # key -> (score, size, reads)
        self.heap = []                         # (score, key); out-of-date pairs are skipped when met

    def read(self, key, size):
        hit = key in self.entries
        reads = self.entries[key][2] + 1 if hit else 1
        if not hit:
            if size > self.room:
                return False
            while self.used + size > self.room:
                score, victim = heapq.heappop(self.heap)
                if victim in self.entries and self.entries[victim][0] == score:
                    self.used -= self.entries.pop(victim)[1]
                    self.age = score           # newcomers start from here, so old favourites can be overtaken
            self.used += size
        score = self.age + reads * self.worth(size) / size
        self.entries[key] = (score, size, reads)
        heapq.heappush(self.heap, (score, key))
        return hit


def requests_and_bytes(cache, stream, sizes):
    """(share of requests served from the cache, share of bytes served from it)."""
    hits = hit_bytes = total = 0
    for key in stream:
        size = sizes[key]
        total += size
        if cache.read(key, size):
            hits += 1
            hit_bytes += size
    return hits / len(stream), hit_bytes / total
```

What is a hit worth? The code leaves it open, because there are two honest answers. If you care about listeners waiting, every hit is worth the same, one, and small files win. If you care about the bill, a hit is worth its bytes, and the sizes cancel. A simulation of 300,000 plays, after 300,000 to warm up, compares them:

| Rule | Plays that start at once | Bytes not paid for | Monthly bill |
| --- | --- | --- | --- |
| LRU by bytes | 51.6% | 48.5% | about £830 |
| Score, every hit worth 1 | 66.9% | 50.4% | about £800 |
| Score, a hit worth its bytes | 55.5% | 52.4% | about £765 |

![Paired bars for three rules. Plays that start at once: 51.6, 66.9 and 55.5 percent. Bytes saved: 48.5, 50.4 and 52.4 percent](04-birdsong.svg)
<p align="center">Figure 14: What each rule achieves with the same 40 GB. The gap in plays is wide, the gap in bytes narrow</p>

Each rule wins the contest it was built for, which is no surprise. The useful finding in Figure 14 is that the contests are not equally close. Choosing for listeners rather than for the bill costs £35 a month and lets 11 more plays in every 100 start at once. Put like that, it took the archive's committee one minute to decide. Measuring in two currencies is what made the choice easy; "the hit rate" alone would have hidden that there was one.

Then somebody asked who pays. Under the winning rule, recordings over 20 MB hit 34% of the time, against 49% under LRU. The people who come for a forty-minute dawn chorus would now wait more often, so that people who want one blackbird wait less.

The answer came from looking at how a recording is played. Nobody hears it all at once. A player needs the first few seconds to begin, and then has plenty of time to fetch the rest. The first 256 KB of a recording, at the archive's 128 kbit/s, is 16 seconds of sound, and the first 256 KB of *every* recording is only 15.4 GB. So the disk now holds the opening of all 60,000, for ever, and uses the remaining 24.6 GB for whole files, scored by bytes. Every play starts at once, about 47% of the bytes are still saved, and no listener is worse off for having long tastes. When the values you cache are big, ask whether the thing you are caching is really one thing.

## Case study: a rota that needs no cache

A mountain rescue team of 340 volunteers keeps its on-call rota on a small website. During a call-out perhaps five people a second look at it. The page takes 8 ms, and the database is idle. A new volunteer who does this for a living offers to put Redis in front.

Work it through. The saving is 7 ms on a page whose journey over a mobile network takes 60. The database's load would fall from 4% of one core to almost nothing, freeing capacity nobody wants. Against that stands a second server to patch, monitor and restart, run by volunteers, and a new way to be wrong: two people swap a night shift, one of them sees the old rota, and for a minute each believes the other is on call. The benefit cannot be noticed and the harm can.

What the team did instead took an afternoon. The page is sent with `Cache-Control: private, no-cache` and an `ETag`, so a phone that already has the current rota gets a 304 with no body, which does help on a weak signal. And they wrote down when to look again: if the page ever takes more than 100 ms, or the database more than half a core at its busiest, start with the query plan. "No cache, and here is what would change my mind" is a complete design decision, and in an interview it is a strong one.

## Six small bugs

Each of these passed its tests and was found later. Cover the explanation, read the code, and say what input or what timing breaks it.

**One.** A function adds a total to the shelf counts before the page is drawn.

```text
def shelf_rows(title):
    rows = local_cache.get(title)
    if rows is None:
        rows = load_rows(title)            # a list of (branch, count)
        local_cache.put(title, rows)
    rows.append(("Total", sum(count for _, count in rows)))
    return rows
```

The second reader sees two totals, the second one double. An in-process cache hands out *the object itself*, so whoever changes it changes the cache. The same is true of Python's own `functools.lru_cache` when the function returns a list or a dictionary. Build a new list, `rows + [("Total", ...)]`, or store something that cannot be changed, such as a tuple. A shared cache on another machine hides this bug, because each read arrives as a fresh copy. It appears on the day somebody adds a local tier for speed.

**Two.** To keep keys short, a programmer uses a fingerprint.

```text
key = "search:" + str(hash(query))
```

Every process computes a different key for the same query, so nothing stored by one is ever found by another. Python deliberately varies `hash` for strings from one process to the next, as a defence against an attack on dictionaries. A key must be computed the same way everywhere, for ever: use a digest from `hashlib`, as `cache_key` does.

**Three.** This one is slow only for some branches.

```text
count = cache.get(key)
if not count:
    count = count_on_shelf(title, branch)
    cache.put(key, count)
```

When the answer is zero, `not count` is true, and the cached zero is thrown away and counted again on every read. Titles with no copies on the shelf are common, and are the ones people keep checking. Compare with `None`. The same trap waits for empty lists, empty strings and `False`, and for a value that really is "nothing": store a marker of your own for that, as in exercise 13.

**Four.** The recommendations service is sometimes down.

```text
try:
    books = recommendations(title)
except ServiceError:
    books = []
cache.put(key, books, ttl=3600)
```

A failure lasting one second is remembered for an hour, for every title read during that second. Store the result only on success. If the failing service needs protecting from repeated calls, store the empty answer with a TTL of a few seconds, under the same reasoning as negative caching.

**Five.** The delete is in the right order, almost.

```text
with database.transaction():
    database.save(title)
    cache.delete(key(title))
    database.save(audit_entry)
```

Until the transaction commits, other connections still read the old row. A reader who misses between the delete and the commit puts v1 back. In the terms of "Every order of events, counted", this is "delete, then save", the worst row of the table, wearing the clothes of the best one. Delete after the commit. If the process might die in between, let the outbox do it.

**Six.** A view counter is kept with a one-day lifetime, and one day the server runs out of memory.

```text
SET  views:812  0  EX 86400
...
n = GET views:812
SET  views:812  n+1
```

In Redis a plain `SET` replaces the value *and discards its remaining lifetime*, so after the first update the counter lives for ever. `SET` with `KEEPTTL` keeps the lifetime, and `INCR` both keeps it and avoids losing counts when two servers do this at once. The general lesson is to look for keys without a lifetime from time to time. In a cache there should be none.

## Four incidents

These four are invented, but each is assembled from things that commonly go wrong. In each, compare what people believed with what was true.

### The release that could not be undone

A theatre costume hire firm caches each costume's record. In the old format, `sizes` is a list of numbers. The new release stores a list of small records, with a chest and a waist measurement.

| Time | Event |
| --- | --- |
| 14:00 | The new release goes to 2 of 10 servers |
| 14:03 | Errors on about one page in five. All on the *old* servers |
| 14:06 | The team stops the release. Errors continue |
| 14:10 | The team rolls back both servers. Errors get no better |
| 14:25 | Somebody restarts the old servers. No change |
| 14:40 | Somebody notices that the errors are for particular costumes, on every server |
| 14:44 | All costume entries are deleted. Errors stop; the database is at 95% for six minutes |

*Believed:* the new code is broken, so remove it. *True:* the new code worked. It had written new-format entries into the shared cache, and the old code could not read them. A cache shared between versions is an interface between them, and it had been changed without anybody treating it as one. Rolling back made things worse in a precise way: it left only servers that could not read what was there, and the entries had up to an hour to live. The new servers had the opposite trouble, meeting old entries, but their author had tested that case.

![Lanes for old servers, new servers and the shared cache. New servers write format 4 entries from 14:00 to 14:10; old servers fail on them from 14:03 until the entries are deleted at 14:44, long after the rollback](04-rollback.svg)
<p align="center">Figure 15: The rollback removed the code but not what it had written. Errors outlast it by 34 minutes</p>

*Changed afterwards:* the format's version is part of every key, as in `cache_key`. A test in the build stores a sample record with the previous release and reads it with the new one, and fails if the shape changed without the number. And because a new number means a cold cache, releases that raise it send traffic to the new servers a tenth at a time.

### Somebody else's bus stop

A county's school transport site shows parents their child's bus route after signing in. Before the September rush, an engineer adds a rule at the edge: cache everything under `/routes` for 10 minutes.

At 07:50 on the first day of term, a parent writes to say that the site greeted her by another name and showed a different child's stop. The support team asks her to clear her browser. At 08:20 there are eleven such messages. Somebody signs in, sees the right page, and reports that it cannot be reproduced.

*Believed:* a mix-up in the login system. *True:* the public timetable and the personal page both lived under `/routes`. The first parent to open `/routes/mine` in each area had her page stored at the edge and served to everybody after her for 10 minutes. The response also set a session cookie, and the rule had switched off the edge's usual reluctance to store such responses, so some people received *another parent's session* with the page. That is why the greeting was wrong on the following pages too, which were not cached at all.

The staff could not reproduce it because their office reached a different edge site, where the first visitor of the day had been a member of staff.

*Fix, in this order:* remove the rule; purge the whole site, not only the path; end every session issued that morning; then find out who was shown what. In the United Kingdom a breach of personal data that is likely to put people at risk must be reported to the regulator within 72 hours of becoming aware of it, and the location of children is as clear a case as there is. So "becoming aware" needs a name and a time in the log, and the edge's access log, which the team had planned to stop keeping, turned out to be the only record of who had received what.

*Changed afterwards:* every response from the application carries `Cache-Control: private, no-store` unless a page explicitly asks for something else. Edge rules may shorten a lifetime but not create one. And a test signs in as two people, one after the other, through the real edge, and compares what they see.

### The cache that was up

A seed merchant's shop slows down one Tuesday in March, its busiest month. Pages that took 80 ms take 1.4 seconds. The dashboard shows the cache's hit rate at 97% and its processor nearly idle. The database looks tired, so for an hour everybody works on the database.

*Believed:* the database is slow. *True:* the cache was slow, in a way its own figures did not show. The home page reads one entry called `featured`. It had begun as a list of 12 product numbers. In January someone stored whole products there, to save a second lookup. On Monday the marketing team, meaning no harm, had raised the number of featured products from 12 to 400. The entry was now 6 MB. At 200 home pages a second that is 1.2 GB a second, about 9.6 Gbit/s, and the cache server's network card was a 10 Gbit/s one. Every *other* read waited behind these giants. The processor was idle because it was waiting too. The database looked tired because timed-out cache reads had started falling through to it.

What gave it away was a graph nobody had looked at for months: bytes sent by the cache server, which had been a flat line at the top since Monday at 16:10.

*Fix:* go back to a list of numbers, 3 KB. *Changed afterwards:* the code that writes to the cache refuses values over 256 KB and logs the key, so the person who makes a big value finds out from a failing test. The dashboard shows the cache's network use beside its hit rate, and the largest keys are listed once a day by the tool that comes with the server. And "hit rate 97%" was moved off the top of the dashboard, because it had been true and useless all morning.

### The students who were signed out

An adult-education college keeps two kinds of thing in one cache server: course pages, and the sessions of people who are signed in. On enrolment day, students complain that they are asked to sign in again and again, sometimes in the middle of paying.

*Believed:* a bug in last week's change to the login page. It is rolled back at 11:00, and nothing improves. *True:* the server had a memory limit and evicted the least recently used key, whichever it was. On a normal day it was two-thirds full and never evicted anything. On enrolment day thousands of people browsed thousands of course pages, each a new 30 KB entry, and by 09:40 the server was full. To make room it threw out the idlest keys, and a student who had spent four minutes filling in a form was very idle.

The course pages could be rebuilt in 40 ms. A session could not be rebuilt at all. Two things with opposite needs had been given one rule.

*Fix on the day:* give the server more memory, which took a minute. *Changed afterwards:* sessions moved to a server of their own, which is set never to evict and which raises an alarm at 70% full. A cache may lose anything at any time; that is what makes it a cache. If losing a key would hurt somebody, it is not in a cache, whatever the product is called.

The number that would have warned them is one few people watch: how long ago the *evicted* entries were last used. For weeks there had been none. By 09:40 it was 50 minutes, by 10:30 four. When that figure falls below the longest pause you expect a person to make, sessions start to die.

### What the four have in common

None was a failure of the cache server. In each, the cache did precisely what it had been told, and the mistake lay in a belief about it: that only one version reads it, that everything under a path is public, that a high hit rate means health, that entries stay until they expire. When you inherit a cache, write down the sentences that must be true for it to be safe, and check them one at a time.

## Running a cache

### One page about your cache

Before measuring anything, write down what is supposed to be true. The library keeps one table, and a change that adds a kind of entry must add a row.

| Kind of entry | Key made from | Lifetime | Removed by | Oldest a reader may see | If all of it vanished |
| --- | --- | --- | --- | --- | --- |
| Title record | Format, title number, language | 1 hour, give or take 10% | Tag for the title; tag for each author | 61 minutes, with the edge and the browser counting together | 1,900 loads a second; limit holds them at 700 |
| Shelf counts | Title number | 30 seconds | Nothing | 30 seconds: fetched apart from the page, so not kept at the edge | Page shows "ask at the desk" |
| "No such title" | Title number | 60 seconds | Creating the title | 60 seconds | Crawlers reach the database |
| Popular searches | Format, normalised words, page, language, home branch | 60 seconds | Nothing | 60 seconds | Searches slower, limit of 20 at once |
| Generation numbers | Tag | None | Never | Not shown | All tagged entries become misses |

Each column has caught something. "Removed by: nothing" is a fair answer, but only beside a lifetime short enough to live with. The "oldest" column is where the added-up lifetimes go, and filling it in showed that shelf counts inside a page kept at the edge for a minute were up to 90 seconds old, three times the limit. The browser now asks for them separately. The last column is the one people have to go away and think about, and its last cell found a surprise: losing five thousand tiny numbers would empty the whole cache in effect, so they were moved to a server that does not evict.

### What to measure

| Measure | Why | Look for |
| --- | --- | --- |
| Hit rate, *for each kind of key* | An overall rate hides a kind that never hits | A change from the same hour last week |
| Loads a second at the database caused by misses | The number the database feels | Closeness to its limit |
| Time per cache call, at the 99th percentile, *seen from the application* | Includes the network and the queue; the server's own figure does not | Above 5 ms |
| Time limits hit on cache calls | A slow cache looks healthy from inside | Anything but zero |
| Bytes in and out | Big values and hot keys | Half the network card's capacity |
| Evictions, and the idle time of what is evicted | Whether memory is really short | Idle time falling below the TTL |
| Memory used, against the limit | Obvious, but only useful with the row above | Above 80% on a server that must not evict |
| Disagreements with the database | The only measure of being *right* | Any older than allowed |

The last row needs code, because no server reports it. Take a few hundred cached keys an hour, compare each with the database, and keep the ones that differ for longer than they should.

```python
def disagreements(keys, cached, current, changed_at, now, allowed):
    """Cached keys that differ from the source, and whose last change is more than `allowed` seconds old."""
    wrong = []
    for key in keys:
        copy = cached(key)
        if copy is not None and copy != current(key) and now - changed_at(key) > allowed:
            wrong.append((key, now - changed_at(key)))
    return sorted(wrong, key=lambda pair: -pair[1])


def lowest_safe_hit_rate(reads_per_second, database_capacity):
    """Below this hit rate the misses are more than the database can answer."""
    return max(0.0, 1 - database_capacity / reads_per_second)
```

The time test matters. A difference that is two seconds old is a delete on its way; one that is 20 minutes old is a write path that forgot its delete, and the age tells you roughly when it happened. Read the cached value before the current one, as the code does. The other way round, a change in between looks like a disagreement.

### Alarms that mean something

An alarm at "hit rate below 90%" is a number somebody liked. Derive it instead. The library's database handles 800 loads a second, and at 3,000 reads `lowest_safe_hit_rate(3000, 800)` is 73%. The normal rate is 93%. The alarm belongs between them, near enough to normal to give warning and far enough to stay quiet on an ordinary day.

Look at it in loads. Normally 210 a second; the limit is 800. Wake somebody at 560, which is 70% of the limit and corresponds to 81% hits at peak traffic. Below that, during the day, put a message in the team's channel at 350. In the small hours, with 200 reads a second, the hit rate may drop to 60% and the database will not care: the alarm on *loads* is silent, where one on the rate would have woken someone every night until they switched it off.

So alarm on what hurts, the load, and keep the hit rate for explaining why. Two others deserve to wake a person: cache calls hitting their time limit for more than a minute, and any disagreement older than twice the longest TTL, since that means your picture of the system is wrong.

### A runbook

The person on call at 03:00 did not design this. Write down what to do in the order in which to do it. Figure 16 is the library's page for "too many loads".

![A decision tree. Too many loads at the database: has traffic risen? If yes, find the new traffic. If not, is one kind of key responsible? If yes, check for a release or a changed key format. If not, are entries evicted early? If yes, look for a scan or big values; if not, check restarts and time limits](04-runbook.svg)
<p align="center">Figure 16: Three questions separate the usual causes of a falling hit rate</p>

Below the diagram stand the actions, from the safest to the most drastic:

1. Lower the number of loads the application may run at once. The database recovers within seconds, and some readers see a "try again" page.
2. Turn off the optional parts of the page that miss most: the shelf counts first, then the recommendations.
3. Lengthen the TTL of title records from one hour to six. It helps only entries stored from now on, so expect the effect to build up over the next hour. Correct pages stay correct; wrong ones stay wrong for longer. Note the time, so that it is undone.
4. Add memory or a server, warmed before it takes traffic.

And one line in capitals: DO NOT FLUSH THE CACHE TO SEE IF IT HELPS. An empty cache at peak is the worst state this system has, and the wish to start clean is strongest just when it would do most harm. If wrong entries must go, raise the tag or the key version for that one kind, off-peak if it can wait.

## Proving it before the day

### A load test worth running

A test that reads random titles proves nothing, because a random title is nearly always a miss, or, if the test's list is short, always a hit. The result depends on the list you invented. Replay a real log instead, an hour from a Saturday, at one, two and three times its speed. Speeding it up changes how many reads fall within each TTL, as the formula for one key predicts, so expect a slightly better hit rate than the future will give you.

Then break things on purpose, one at a time, with the replay running:

| Test | Expected, from this chapter's arithmetic | What it would mean if not |
| --- | --- | --- |
| Stop one of six cache servers | A sixth of keys cold: loads rise from 210 to about 675 a second, then fall within minutes | Keys are assigned with `hash % n`, and nearly all of them moved |
| Restart the whole cache, empty | Loads held at the limit; some pages refused; recovery in about 90 seconds | No limit on loads, or late answers are being thrown away |
| Make the cache answer in 500 ms | Pages 5 ms slower, then the cache is skipped | A time limit is missing somewhere |
| Expire the new-arrivals page at 3 times peak | One load per server | Loads are not shared |
| Write to 1,000 popular titles while reading them | No disagreement older than the hold time | A race, or a follower that lags further than you thought |

The figure in the first row is $210 + 3{,}000 \times 0.93 / 6 = 675$. Work out what you expect *before* each test. A test without a prediction only tells you that something happened.

The second row is the one teams postpone. Do it first on the replay, then in production on a quiet morning with everyone watching, and then every few months. A cache that has not been restarted for two years is one nobody knows how to restart.

### Moving to a shared cache without a bad day

The library began with a private cache in each of its 20 servers and grew into a shared one. The change took five weeks. Each step had something to check and a way back.

| Step | What happens | Move on when | Way back |
| --- | --- | --- | --- |
| 1. Delete in both | Every write deletes from the private caches as before and also sends a delete to the shared cache, still empty | Deletes sent equal changes made, for a week | Remove the call |
| 2. Fill quietly | On a private miss, load as before and also store in the shared cache. Nobody reads it | Its size and evictions match the forecast from the log | Switch off the store |
| 3. Read and compare | For 1% of requests, also read the shared copy, compare it with what was served, and serve the old answer | Differences are explained; none is older than allowed | Switch off the comparison |
| 4. Serve a little | 1% of requests are served from the shared cache, then 10%, then 50% | Time per page and loads at the database are as predicted at each stage | Turn the percentage back to zero |
| 5. Shorten the private tier | The private caches drop from an hour to 5 seconds and become the first tier | A week with one peak in it | Lengthen it again |

The order matters more than the steps. Deletes come first, because the moment a shared entry exists, something must be able to remove it. A team that fills first and adds deletes later spends step 3 staring at differences of its own making. Comparing before serving finds the forgotten write paths while they are harmless. In this story it found two: a night import of new titles and a tool for merging duplicate authors.

The percentage switch is by *title*, not by request. If it were by request, a reader pressing reload could see the new summary, then the old, then the new again.

## What it costs

A cache is bought with money, memory and attention, and the third is the one left out of proposals. The prices here are illustrative. Put in your own.

```python
def monthly_cost(reads_per_second, hit_rate=None, per_database=800, database=620, per_cache=60_000, cache=60, day=400):
    """(machines, people) in pounds a month. A database is run at 70% at most; each kind has one spare."""
    loads = reads_per_second * (1 - (hit_rate or 0))
    databases = max(1, math.ceil(loads / (0.7 * per_database))) + 1
    caches = max(1, math.ceil(reads_per_second / per_cache)) + 1 if hit_rate is not None else 0
    days = 1.0 + (1.5 if hit_rate is not None else 0)      # looking after the database, then the cache
    return databases * database + caches * cache, days * day
```

A database server costs £620 a month here and a cache server £60, a day of an engineer's time is £400, and looking after a cache properly, with its upgrades, alarms, tests and the occasional incident, is put at a day and a half a month.

| Peak reads a second | Without a cache: machines + people | With a cache at 93% | Difference |
| --- | --- | --- | --- |
| 300 | £1,240 + £400 | £1,360 + £1,000 | The cache costs £720 more |
| 1,000 | £1,860 + £400 | £1,360 + £1,000 | £100 more |
| 3,000 | £4,340 + £400 | £1,360 + £1,000 | £2,380 less |
| 10,000 | £11,780 + £400 | £1,980 + £1,000 | £9,200 less |

![Two cost lines against reads per second. Without a cache the cost climbs in steps from 1,640 to over 12,000 pounds; with a cache it stays between 2,360 and 2,980; they cross a little above 1,000 reads a second](04-costs.svg)
<p align="center">Figure 17: Monthly cost with and without a cache, at this section's prices. They cross near 1,000 reads a second</p>

Below about 1,000 reads a second, a cache here is a way of paying more. It might still be worth it for speed, but then say so, and compare it with the index. Notice what the fourth column hides, too. The saving at 3,000 is real only if you can lose the cache and survive. A database sized for 210 loads a second cannot carry 3,000, so part of the money saved belongs to the things that make the loss bearable: a spare, limits on loads, the tests above.

The other question is how long an item earns its keep. It was asked about disks in 1987, in a well-known paper by Gray and Putzolu that arrived at a "five-minute rule" for the prices of the day. The method outlives the prices. Keeping an item costs its size times the price of memory, for as long as you keep it. Dropping it costs one load the next time it is wanted. The two are equal at a certain gap between reads.

```python
def break_even_seconds(size_bytes, load_price, memory_gb_month):
    """Keep an item in memory if it is read again sooner than this; otherwise loading it again is cheaper."""
    month = 30 * 86_400
    return load_price / (size_bytes / 1e9 * memory_gb_month / month)
```

A database server at £620 a month that can do 800 loads a second makes a load cost at best $620 / (800 \times 2.6 \times 10^6) \approx 3 \times 10^{-7}$ pounds. For a 2.1 KB record, at £6 a month for a gigabyte of memory, the break-even gap is about 17 hours. So any title read at least once a day or so is worth holding, which agrees with the earlier decision to keep the whole catalogue. For a 5 MB recording, whose load costs the £0.07 a gigabyte of sending it, memory breaks even at a little over 8 hours, and a disk at £0.08 a gigabyte a month at 26 days. That is why the birdsong lives on a disk and the titles in memory.

## How the design grows

| Stage | Numbers | Caching |
| --- | --- | --- |
| One library's website | A few reads a second | None; indexes first |
| The county service | 3,000 reads a second at peak | One shared cache with a standby; cache-aside, delete on write, jittered one-hour TTL; covers at the edge; warm-up on restart |
| A national catalogue | 100,000 reads a second | A cache cluster split by key; an in-process tier for hot keys; public pages at the edge with purges; deletes from the change log; staleness on the dashboard |

At every stage the database stays the truth; what grows is the number of copies in front of it.

## Failure modes

| Failure | How you notice | What to do |
| --- | --- | --- |
| Stale data after a change | Complaints; sampled cache entries disagree with the database | Delete on write; leases; deletes from the change log; shorter TTL |
| A stampede when a popular entry expires | Regular database spikes of identical queries | Share loads; jitter TTLs; soft expiry |
| Overload after a cache restart | Database load jumps after a deploy or crash | Warm up; replace servers one at a time; limit concurrent loads |
| Hit rate slowly falling | Database load rising while traffic is flat | Check evictions, key formats changed by a release, new uncacheable traffic |
| One hot key | One cache server busy, the others idle | In-process tier; several copies of the key |
| Someone sees another person's data | A support ticket or security report | Key by user; `private` headers; tests that fetch as two users |

### Common mistakes

**Caching before measuring.** Find the slow query first; an index may remove the need for a second system.

**No TTL.** An entry without a lifetime is a promise that every delete will arrive. One will not.

**One hit rate for everything.** A 95% overall rate can hide 20% on the pages that matter. Measure by kind of key.

**Caching decisions.** Show cached counts if you like, but reserve, sell and charge against the database.

## A mock interview: today's school lunch

Forty-five minutes, shortened. The comments between the lines say what the interviewer is weighing.

**Interviewer:** A service shows parents what their child's school is serving today. There are 4,000 schools. It's slow in the mornings. How would you use caching?

**Candidate:** Before I put anything in front of it, may I ask what "slow" is, and how many people look?

**Interviewer:** About a million parents use it. Most look between half past seven and half past eight. The page takes around 200 ms at eight o'clock and 40 at midday.

**Candidate:** Say 660,000 of them in that hour. That's about 180 a second on average, and I'd guess four times that at the worst minute: 750 a second. What does one page cost the database?

**Interviewer:** Three queries, 30 ms of processor time altogether, on a machine with 16 cores.

**Candidate:** Then it can build 16 divided by 0.03, about 530 pages a second. At 750 it's overloaded, which fits 200 ms at eight and 40 at midday. Can the queries be made cheaper?

> The first good sign. The candidate has turned "slow" into a capacity and a peak, and has asked about the query before offering a cache.

**Interviewer:** Assume that's been done.

**Candidate:** All right. How often do menus change, and does it matter if a parent sees an old one?

**Interviewer:** Kitchens enter them a week ahead. On the day, perhaps one school in a hundred swaps something because a delivery didn't come. The page also shows allergens.

**Candidate:** So 40 changes a day, mostly in the same hour as the reading. An old menu saying "pasta" instead of "rice" is a nuisance. An old menu that doesn't mention sesame is dangerous. I'd like to come back to that, because I don't think one rule will do for both.

> The awkward requirement has been spotted and parked aloud. Many candidates first notice allergens when the interviewer raises them for the second time.

**Candidate:** My first design is the usual one. The key is school and date, the value is the assembled menu with its allergens. Look in a shared cache, load on a miss, store it for a minute, delete it when the kitchen saves. With 750 reads a second over 4,000 schools, each key is read about once every five seconds. A minute's lifetime gives λT of about 11, so around 92% hits, and the database sees 60 pages a second instead of 750.

**Interviewer:** The page says "Suitable for Aisha". It takes her allergies into account. Is that in your key?

**Candidate:** No, and I wouldn't put it there. If the key includes the child, almost every page is unique and nothing is ever hit twice. I'd cache the menu, which is the same for everyone at the school, and compare it with Aisha's allergies when the page is built. That's a few comparisons. It also keeps health information about children out of a shared cache.

> Worth several points at once: the key stays honest, the hit rate survives, and private data stays out, without being asked.

**Interviewer:** At five past eight a kitchen swaps the dessert, and the new one contains nuts. At six minutes past, a parent opens the page. What do they see?

**Candidate:** Normally the new one. The save deletes the entry and the next reader loads it again.

**Interviewer:** Normally?

**Candidate:** There are two ways to see the old one. The delete could be lost, and then it stays for up to a minute. Or a slow reader loads the old menu just before the save and stores it just after the delete. A lease closes the second. For the first, a shorter lifetime helps. Ten seconds would give λT of 1.9 and 65% hits, so 260 loads a second. The database can carry that.

**Interviewer:** So the answer to "can a parent see an out-of-date allergen" is "for ten seconds".

**Candidate:** On our side, yes. And then the parent leaves the page open and packs the bag. I don't think any lifetime makes a web page a safe way to warn someone. If a swap adds an allergen, I'd send a message to the parents of children registered with that allergy, driven by the change itself, and the kitchen would still check at the counter. The page can print the time it was correct. I'd rather take the page out of the safety path than pretend a cache can be made perfect.

> The best moment of the interview. The interviewer was pushing towards ever shorter lifetimes, and the candidate questioned the premise. A cache cannot decide safety, and here nothing downstream depends on it doing so.

**Interviewer:** Fine. The cache server dies at eight o'clock.

**Candidate:** Then 750 a second reach a database that can do 530, so I need a limit on loads and... hang on. How big is a menu?

**Interviewer:** Three kilobytes, say.

**Candidate:** Four thousand of them is 12 MB. That's the entire data set for today. I've been treating this as a cache problem, and it fits in the memory of every web server. How many are there?

**Interviewer:** Six.

**Candidate:** Then I could keep a private cache in each, but that would be worse. Each server sees a sixth of the reads, so with ten seconds the hit rate would be about 24%, and the database gets 570 loads a second, more than it can do. What I'd do is not wait for misses at all. Each server loads all of today's menus when it starts, and every five seconds asks for "everything changed since the last number I saw". That's one small query per server per five seconds, about one a second in total. Every read is a hit. A change shows within five seconds. And no delete exists that could be lost.

> A change of mind, twenty-five minutes in, caused by one number. Interviewers like this. It only looks bad when the candidate hides it.

**Interviewer:** That's quite different from your first design.

**Candidate:** Yes. The first one was right for millions of keys. With 4,000 small ones, copying everything is simpler than caching some of it. I should have multiplied that out before drawing anything.

**Interviewer:** What's wrong with the new one?

**Candidate:** Three things. If the database is unreachable, the servers carry on with what they have, which is good, but nobody would know, so each copy needs a "last refreshed" time, and after a minute the page should say so. A server that has just started has nothing, so it mustn't take traffic until its first load is done. And it depends on that change number being right: if a kitchen's save doesn't raise it, the change is never seen. So I'd reload everything every ten minutes as well.

**Interviewer:** And if this grows to every school in Europe?

**Candidate:** A few hundred thousand schools is about a gigabyte a server. That still fits, but starting gets slow, and most servers would hold menus nobody near them reads. Around there I'd go back to a shared cache, or give each region its own copy. I'd decide with the numbers, and I'd expect to move when starting a server took more than a minute.

**Interviewer:** Last one. How would you know, a month later, that it's working?

**Candidate:** The time from a kitchen pressing save to the last server showing it: I'd measure that every few minutes with a test school. Page time at eight o'clock at the 99th percentile. The age of each server's copy. And once an hour, compare 50 menus in memory with the database. That last one should always be zero, so I'd have it wake someone.

> Four measures, each tied to something that could go wrong in *this* design. Hit rate is not among them, because in this design it is always 100% and says nothing.

The candidate was not flawless. The first design came a little fast, and the size of the data should have been asked for in the first five minutes. What carried the interview was arithmetic at each fork, an honest account of what remains stale, and a willingness to throw the drawing away.

### What to say in an interview

Say what you would cache and why, and for how long it may be old. Name the arrangement, usually cache-aside with a delete on write and a TTL. Give the arithmetic: hit rate, time saved, and the database's load without the cache. Then name the failure modes, each with its remedy: racing readers, stampedes, cold starts, hot keys and private data. Finally, say what you would not cache, which is usually the moment of decision.

## Questions an interviewer may ask you

**How do you pick a TTL?**
From how old an answer may be when a delete goes missing, and how often the key is read. One key's hit rate is $\lambda T/(1 + \lambda T)$, so the TTL must be well above the gap between reads. For title records an hour gives 93% at the library's traffic; for shelf counts, 30 seconds is the most a reader will tolerate.

**A cache server dies. What happens to the database?**
Its keys now miss. With `hash(key) % servers`, removing one server reassigns nearly every key and the whole cache goes cold. With rendezvous hashing, from Chapter 6, only the lost server's keys move. Either way the database must survive that fraction, so limit concurrent loads and warm a replacement before it takes traffic.

**How would you know the cache is working?**
Watch the hit rate per kind of key, evictions, the cache's latency and the database's load. Also measure staleness: sample a few hundred cached entries an hour, compare them with the database, and count disagreements older than the TTL. That number should be zero; if not, some write path is missing its delete.

**What is a good hit rate?**
There is no such number in general. Work out the rate below which the database cannot cope, and the rate at which more memory stops helping, from the curve in "One pass over the log". A 40% rate on searches that each cost two seconds may be the most valuable cache in the building, while 99% on a lookup that takes a millisecond saves almost nothing.

**Can the database and the cache be changed in one transaction?**
Not by ordinary means. They are two systems, and a crash between the two steps leaves one changed. You can bring them close: write the change and a note about it in one database transaction, and have a relay deliver the delete until it succeeds. That makes the delete certain but not simultaneous, so readers may still see the old value for a moment. If a reader must not, send that reader to the database.

**An editor opens a form to change a record. Should the form be filled from the cache?**
No. The editor would be correcting an old version, and saving would undo somebody's newer change. Read from the leader, and send the record's version number with the form, so that a save based on an old version is refused. The page shown to the public may come from the cache in the same second. Reading in order to look and reading in order to write are different acts.

**You doubled the number of application servers and the database got busier. Why?**
Private, in-process caches. Each new server starts empty and sees half as many reads per key as before, so $\lambda T$ per server halves and so does the usefulness of its cache. With a hit rate of 50% per server at $\lambda T = 1$, doubling the servers gives $0.5/1.5 = 33\%$, and the misses rise by a third. Move the common items to a shared cache, or send each key's requests to the same server.

**May permissions be cached?**
For a few seconds, usually, but decide in terms of the worst case: for how long may somebody who has just been dismissed go on reading documents? If the answer is 30 seconds, that is the TTL, and the check for deleting data or moving money goes to the source every time. Cache "allowed" and "refused" with care for the second as well, or a person given access will be told no until it expires.

**How do you cache a list, such as the newest arrivals?**
Store the list of identifiers and the items separately. The list has a short TTL, because its membership changes; the items have a long one and are deleted when they change. Then an edited item is right in every list at once. The cost is two steps per page: the list, then one batch read for its items.

**What about pages 2, 3 and 400 of that list?**
Cache the first few. A new arrival pushes every item along by one, so all pages change together. Pages cached at different moments then repeat an item or lose one between them. Page by position in the order, "the 20 before item 88213", and a page's content no longer depends on what was added in front. Deep pages are read almost only by crawlers and can go to the database, slowly and with a limit.

**Two regions, each with its own cache. How do you keep them honest?**
Let each region delete from its own cache when its *own* copy of the database receives the change. A delete sent directly across the world can arrive before the data does, and the next reader refills the cache from a copy that has not heard, as in Figure 5. Accept that the regions differ for as long as the data takes to travel, and send reads that cannot tolerate that to the region with the leader.

**Can a cache give you strong consistency, where every read sees the latest write?**
Not while it answers on its own. To be sure the copy is the latest, somebody must ask the source, or the source must hold back each write until every copy has been cancelled. The first gives up part of the speed, though asking "is version 7 still current?" is far cheaper than fetching the record. The second makes writes wait for the slowest cache. Most systems settle for old by at most so many seconds, and take the decisions that matter to the database.

**When would you remove a cache?**
When it no longer pays: the query has become fast, the data now fits in the database's memory, or the hit rate for that kind of key is low and nobody misses it when it is switched off for an hour. Try exactly that, at a quiet time. Each cache removed is one store fewer to keep right.

**A page says "open now" or "ends today". How long may it be cached?**
Not for a fixed time, because the answer changes at a moment known in advance. A branch that closes at five is wrongly "open" for up to an hour if the page was stored at 16:59 with a one-hour TTL. Either cache the facts, which are the opening hours, and work out "open now" each time the page is drawn, or in the browser; or store the finished answer with the shorter of the usual TTL and the time left until the next change. With the second, leave out the jitter that would lengthen it, and expect every such entry to expire at the same second, so share the loads.

**Redis or Memcached?**
Both answer in well under a millisecond, and for plain cached records either will do. Memcached is a cache and nothing else: strings, several threads, eviction as a matter of course. Redis also offers counters, sets, sorted lists, optional persistence and copies on other machines, which is useful and also tempting, since a cache with persistence slowly becomes a database nobody planned. Choose the one your team already runs, and set the memory limit and the eviction policy on the first day.

**A value is 5 MB. What do you do?**
Ask who needs all of it. Usually the reader wants a part, so store the parts under their own keys, or a list of identifiers. If the whole is really needed, compress it, keep it in object storage or at the edge, and cache its address. In a shared cache a big value slows every other key on the same server, because they wait behind it on the network.

**How would you test for races like the slow reader?**
Not by running the system and hoping. Write the steps of each actor as a small program that can be paused, and run every order, or thousands of random ones, checking at the end that the cache and the database agree. Then break the code on purpose, for example by taking the lease after the load, and make sure that the test fails. A race test that has never failed has not been tested.

## Exercises

1. A cache takes 2 ms, the database takes 40 ms and the hit rate is 95%. What is the average? At 1,000 reads a second, how many reach the database?
2. Your cache restarts empty at the busiest time of day. What stops the database from failing?
3. A title is read six times an hour. What hit rate does a 10-minute TTL give for it? A one-hour TTL?
4. An `LruCache` has capacity 3. Run `put("a")`, `put("b")`, `put("c")`, `get("a")`, `put("d")`, `get("b")`, `put("e")`. Which keys remain, and which reads hit?
5. A developer caches each member's loans page in the shared cache under the key `page:/my-loans`. What goes wrong, and how would you fix it?
6. A price is cached for 10 minutes in a shared cache, for 30 seconds in each server's memory, and for 60 seconds in browsers, all by hand-written code without `Age`. The shop promises "prices are never more than 10 minutes old". Is that true? Give two ways to make it true.
7. A page takes 40 ms of one core. The database can give it 12 cores. It is read 1,500 times a second, and its entry expires with no protection. Roughly how long until it is refilled? What does a connection pool of 12 change?
8. A page needs 25 cached items. What hit rate must each item have for 90% of pages to need no database query?
9. Write the caching headers for these responses of a town swimming pool: (a) the timetable, changed weekly, where an hour's delay is fine; (b) "lanes free right now", updated every 20 seconds; (c) a member's booking history; (d) the site's script file, named `app-91c2.js`; (e) the page shown after a payment.
10. Using `hit_curve`, write a function that returns the smallest of a list of cache sizes that reaches a target hit rate, or `None`. Why is it enough to compute the reuse distances once?
11. A service has a local tier in front of a shared cache. On a write it saves to the database, deletes the shared entry, and then deletes the local one. Another developer swaps the two deletes. Find the order of events that now leaves an old value behind.
12. Write a two-tier cache in which the total age of a value is bounded by one number, however the copies are passed along.
13. `LeasedCache` treats `None` as "not in the cache", so it cannot remember that a title does not exist. Without changing the class, write a function that adds negative caching with its own short TTL.
14. One day's log of a service has 9.0 million reads of 7.2 million different keys. A colleague wants to buy a large cache. What do you say?

### Answers

**1.** $2 + 0.05 \times 40 = 4$ ms. The database receives $1{,}000 \times 0.05 = 50$ reads a second.

**2.** Warm the new cache with yesterday's most popular keys before it takes traffic, which for the library cuts the first second's database load from about 1,900 reads to about 660. Refuse loads that would wait too long, store late answers instead of discarding them, share loads for the same key, replace cache servers one at a time, and decide in advance what to leave out of pages if the database still struggles.

**3.** Six reads an hour is $\lambda = 1/600$ a second. With $T = 600$ s, $\lambda T = 1$ and the hit rate is $1/2$. With $T = 3{,}600$ s, $\lambda T = 6$ and the hit rate is $6/7$, about 86%.

**4.** After three puts the order is a, b, c. `get("a")` hits and moves `a` to the end: b, c, a. `put("d")` evicts `b`: c, a, d. `get("b")` misses. `put("e")` evicts `c`: a, d, e. The keys left are a, d and e. Only the first read, of `a`, hit.

**5.** The key does not say whose page it is, so the first member's loans are shown to every member who opens the page until the entry expires: a privacy breach, not just a bug. Either keep the page out of the shared cache, or key it by member, as in `loans:member:40211`, delete it on every loan, return and renewal, and send `Cache-Control: private` so edge caches never store it.

**6.** No. Each layer starts its own clock, so the worst case is $600 + 30 + 60 = 690$ seconds, 11.5 minutes. Either shorten the shared lifetime to 510 seconds, so that the three add up to 600; or carry the time at which the price was read from the database with every copy, and let each layer refuse anything older than 600 seconds by that clock. The second keeps the promise when somebody adds a fourth layer.

**7.** The work arriving is $1{,}500 \times 0.04 = 60$ cores' worth on 12, so $\rho = 5$. One read arrives every 0.67 ms, so the cores fill after $t_0 = 12 \times 0.67 = 8$ ms, and the refill takes about $8 \times e^{4} \approx 437$ ms. The simulation, `stampede(1500, load_ms=40, cores=12)`, says 455 ms and 683 identical loads. With a pool of 12 the first load runs at full speed and finishes in 40 ms, by which time 60 loads have been asked for.

**8.** $h^{25} = 0.9$, so $h = 0.9^{1/25} \approx 0.9958$: 99.6%. At 95% each, only $0.95^{25} \approx 28\%$ of pages would avoid the database. For pages with many parts, design for the missing ones: fetch them in one query, or cache the assembled page.

**9.** (a) `public, max-age=3600`, with an `ETag` for a cheap re-check. (b) `public, max-age=10`: with updates every 20 seconds, nobody sees a figure more than about 30 seconds old, and a crowd costs the server one request every ten seconds per edge site. (c) `private, no-cache`, or `no-store` if members use the shared computer in the foyer. (d) `public, max-age=31536000, immutable`, since a new version gets a new name. (e) `no-store`: it is personal, and pressing "back" should not show an old confirmation.

**10.** The distances describe the traffic and not the cache, so each size only needs one binary search in the same sorted list.

```python
def smallest_size(distances, sizes, target):
    """The smallest of `sizes` whose LRU hit rate reaches `target`, or None if none does."""
    for size, rate in sorted(zip(sizes, hit_curve(distances, sizes))):
        if rate >= target:
            return size
    return None
```

For the stream in Figure 8 the distances are none, none, none, 1, 0, none and 3. A target of 2/7 needs 2 entries, 3/7 needs 4, and 1/2 is beyond any size, because four of the seven reads are first reads.

**11.** With the local delete first: the writer saves v2 and deletes the local entry. A reader on the same server misses locally, finds v1 still in the *shared* cache, and stores it locally again. The writer then deletes the shared entry. The local tier holds v1 for its whole lifetime. Delete from the outside in: the tier nearest the database first, the tier nearest the reader last. This does nothing for the other servers' local copies, which is why their lifetime has to be short in any case.

**12.** Store the moment at which the value left the source, and compare against that everywhere.

```python
class TwoTier:
    """A small local tier before a shared one. No value is served more than `max_age` seconds after it was loaded."""

    def __init__(self, local, shared, max_age, clock=time.monotonic):
        self.local, self.shared, self.max_age, self.clock = local, shared, max_age, clock

    def get(self, key, load):
        """(value, its age in seconds)"""
        now = self.clock()
        for tier in (self.local, self.shared):
            entry = tier.get(key)
            if entry is not None and now - entry[1] < self.max_age:
                if tier is self.shared:
                    self.local.put(key, entry)             # the copy keeps its original time
                return entry[0], now - entry[1]
        entry = (load(key), now)                           # the time *before* the load, to be on the safe side
        self.shared.put(key, entry)
        self.local.put(key, entry)
        return entry[0], self.clock() - now
```

Between machines, use the wall clock and allow for a second or so of difference between them. A monotonic clock, the default here, only makes sense within one process.

**13.** Store a marker that means "known to be missing", and translate it on the way out.

```python
MISSING = ("missing",)                         # a value no real record can equal


def read_or_missing(cache, key, load, missing_ttl=60):
    """Like read_aside, but remembers for a short time that the source has no such key. Returns None for those."""
    value, token = cache.get(key)
    if token is not None:
        value = load(key)
        if value is None:
            value = MISSING
        if cache.fill(key, value, token) and value == MISSING:
            cache.store.put(key, MISSING, ttl=missing_ttl)
    return None if value == MISSING else value
```

It compares with `==` and not `is`, because a value that has been to another machine and back is an equal copy and not the same object. The code that *creates* a title must call `cache.delete`, exactly as a change does, or the new title stays invisible for up to a minute.

**14.** At least 7.2 million of the 9.0 million reads are the first of their key that day, so no cache that starts the day empty can exceed $1 - 7.2/9.0 = 20\%$. Before buying anything, look at which keys repeat, since a small cache for one kind may catch most of that 20%, and look for something shared underneath: 7.2 million different answers may be built from a few thousand common ingredients.

## Summary

A cache trades memory and a second copy of the truth for speed and a lighter database. Work out the time saved, the load at the expected hit rate, and the load if the cache is lost. Try the missing index first.

Cache what is read far more than it changes, may be slightly old, and is expensive to build. Never cache the moment of decision, or private data under a shared key. Store answers when many people share them, ingredients when the answers fan out, and partly finished work when it is the misses that hurt.

Use cache-aside: save, then delete, with a TTL on everything. Enumerating the orders shows that this leaves one race, which leases close, and refilling from a lagging follower opens another, which a short hold closes. Put everything that affects the answer in the key, including the record's format, and use tags when one change spoils many entries. Lifetimes in separate layers add up.

Size the cache from your own log, with reuse distances, or keep everything when it fits. LRU adapts fast and suffers from scans; policies that resist scans adapt slowly.

Guard the database. An unprotected expiry gets exponentially worse with overload, and a cold cache whose late answers are discarded never warms. Limits on concurrent loads, shared loads, jitter, soft expiry and warm-up prevent both.

Watch loads at the database, network use, idle time at eviction and disagreements with the source, and not the hit rate alone. Rehearse losing the cache. Once the database depends on it, give it the same care.
