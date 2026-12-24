# 04. Caching With Care

A cache is a bet that something you just looked up will be needed again soon. When the bet pays off, it removes both waiting and work. When it does not, you have added a second place for data to be wrong.

The running example is the online catalogue of a county library service: 60 branches and 1.2 million titles. A title page shows the book's details, authors, subjects and how many copies each branch has on the shelf. Building it takes five queries and about 50 ms, and on a Saturday morning the catalogue serves about 3,000 title reads a second. The numbers are illustrative.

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

For the library, `database_load(3000, 0.9)` is 300 reads a second and `database_load(3000, 0.99)` is 30. Suppose the database is comfortable up to about 800 title reads a second. At a 90% hit rate it is fine; below about 73% it is past its limit; with the cache gone it receives 3,000 and falls over. Once that is true, the cache is no longer an optimisation. It is part of the database's capacity, and it needs a spare, a warm-up plan and an alarm on its hit rate, just like the database.

Two more effects are easy to miss. A cache improves the average far more than the slow end: with a 95% hit rate the average is 3.5 ms, but one read in twenty is a 51 ms miss, so the 99th percentile is a miss. And a lightly loaded database answers faster than a busy one, as the queueing curve in Chapter 2, Rough Numbers, shows, so a cache often makes the misses faster too.

## What is worth caching

Four questions decide whether something belongs in a cache:

1. Is it read much more often than it changes?
2. Can a slightly old answer be shown, and for how long?
3. Is it expensive to produce, in time or in work?
4. Are some items far more popular than others, so a small cache catches most reads?

For the library's data the answers vary a lot:

| Data | Reads vs changes | May be old by | Decision |
| --- | --- | --- | --- |
| Title details | Read all day; changed a few times a year | Minutes | Cache the assembled record for an hour; delete on change |
| Cover images | Read constantly; never change | For ever, if a new image gets a new name | Cache in browsers and at the edge for a year |
| Copies on the shelf | Change with every loan | Seconds when browsing; not at all when reserving | 30 seconds on the title page; the database when reserving |
| A member's loans | Read weekly by one person | Not at all after a renewal | Keep out of the shared cache |
| Search results | Mostly unique | A minute | Cache only popular queries, briefly |

Notice what is cached: not the five raw rows behind a title page but the assembled record, the result of all five queries. That saves the most work per hit. The price is bookkeeping: a change to an author's name must remove every title record that includes it.

Some things should not be cached at all:

- Anything that must be exactly right at the moment of a decision, such as the last copy of a book being reserved. Show a cached count on the page if you like, but make the decision against the database.
- Private pages in a shared cache, unless the key includes who is asking. A shared cache keyed only by page address will show one member's loans to the next person who asks for that address.
- Results that are different for almost every request. They cost memory and a write, and are almost never hit.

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

The browser and the edge cost you nothing per hit, but you lose control once an answer is out there. The application's own memory is the fastest layer, but with 20 servers it holds 20 copies: each item misses 20 times, uses 20 times the memory, and must be removed from 20 places when it changes. A shared cache holds one copy that every server sees, for about half a millisecond per read.

A common arrangement uses two tiers: each server keeps a few thousand very hot items for 5 seconds, in front of the shared cache that holds everything for an hour. The short local lifetime bounds how stale a local copy can be, since no delete reaches it. Underneath it all, the database keeps its own most-read pages in memory, which is why a database that fits in memory often needs no cache at all.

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

Deleting on write is not quite enough. A reader can put back an old value just after the delete:

| Time | Reader | Writer | Database | Cache |
| --- | --- | --- | --- | --- |
| 1 | Misses in the cache | | v1 | empty |
| 2 | Reads v1 from the database | | v1 | empty |
| 3 | Pauses (a slow query, a garbage collection) | Writes v2 | v2 | empty |
| 4 | | Deletes the entry | v2 | empty |
| 5 | Stores v1 in the cache | | v2 | v1 |

The writer did everything right, and the cache still holds the old value. Figure 2 shows the race and the fix.

![Timeline: a reader misses and loads v1; meanwhile a writer saves v2 and deletes the entry; the reader then stores v1. With a lease, the delete cancels the reader's token and the store is refused](04-stale-race.svg)
<p align="center">Figure 2: A slow reader puts back an old value after the delete. A lease lets the cache refuse it</p>

An expiry time limits how long that mistake lasts, which is why every entry should have one. When that is not good enough, the cache can refuse the late store. On a miss, it hands the reader a *lease*: a token that says "you may fill this key". A delete cancels any outstanding lease, and the cache stores the reader's value only if its token is still valid.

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

`LeasedCache` wraps any store with `get`, `put` and `delete`, such as the LRU cache later in this chapter. `get` returns the value and no token on a hit, or no value and a fresh token on a miss, remembered as the key's current lease. `fill` stores only if the reader's token is still the current one: a delete since then has removed it, and a newer miss has replaced it. `read_aside` is the usual arrangement written with leases; `write_then_delete` is the writer's half.

Replay the race. At time 1 the reader gets token 7. At time 4 the delete removes lease 7. At time 5, `fill` finds no lease and returns `False`, so the cache stays empty and the next reader loads v2. A real cache server applies each command as one indivisible step; this toy is driven by one thread, which is how the tests run it through hundreds of random orderings of readers and writers. With leases, the cache never ends up disagreeing with the database. Without them, about one random ordering in twelve leaves a stale value.

Leases are worth their complexity where staleness hurts and writes are frequent. For a summary that changes a few times a year, a delete on write plus a one-hour TTL is enough.

### Other ways to stay honest

**Names that change with the data.** Put a version in the key, `title:812:v7`. When the title changes, readers ask for `title:812:v8`, which misses and loads fresh, and the old entry ages out unread. Readers must learn the current version first, usually from a cheap lookup. For bulk changes, keep a *generation number*: when a branch closes for refurbishment, every key that depends on its shelf counts includes the branch's generation, and raising it from 14 to 15 makes them all unreachable in one write. Covers use the same idea in the browser: `cover-812-a1b2c3.jpg` carries a fingerprint of the file, so a new cover gets a new name.

**Deletes driven by the change log.** Deletes are easy to forget: an author's name is edited in another team's tool, and nobody remembers that 40 title records include it. Drive deletes from the outbox of Chapter 3, Choosing Where Data Lives, and no code path that changes data can forget the cache.

**Remembering that something is missing.** A mistyped catalogue number, or a crawler trying numbers in sequence, misses both the cache and the database every time. *Negative caching* stores "not found" for a short time, such as 60 seconds; delete that entry when the item is created, or a new title stays invisible until it expires.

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

Both versions rely on a map that remembers order. Python's `OrderedDict` can move a key to the end in constant time; a JavaScript `Map` keeps keys in insertion order, so deleting and re-inserting a key moves it to the end. The front of the order is always the least recently used entry.

`get` treats an expired entry like a missing one, deletes it, and counts a miss; on a hit it moves the key to the end. `put` stores the value with its expiry time, moves the key to the end, and evicts from the front until the size is within capacity. The optional `ttl` gives one entry a different lifetime, such as 60 seconds for a "not found" answer. Every operation takes constant time.

Trace a cache with capacity 2: `put("a")`, `put("b")`, `get("a")`, `put("c")`. After the puts the order is a, b. Reading `a` moves it to the end: b, a. Putting `c` evicts the front, `b`, leaving a, c. `b` was stored after `a`, but `a` was *used* more recently.

LRU has one well-known weakness. A nightly job that reads every title once pulls 1.2 million titles through the cache and pushes out every popular entry. Keep batch jobs away from the shared cache, or use a *segmented* LRU, which admits new keys to a small probationary area and promotes them only on a second read.

## How big should the cache be?

The size a cache needs depends on how lopsided popularity is. A common model is *Zipf's law*: the item of popularity rank $k$ is read in proportion to $1/k^s$, with $s$ around 1. The second most popular title gets half the reads of the first, the tenth a tenth. With $s = 1$, the top 1% of the library's titles would take about two-thirds of all reads. A short simulation shows what an LRU cache of each size would achieve.

```python
import random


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

`popularity_stream` builds the running total of the weights $1/(k+1)^s$ and lets `random.choices` draw item numbers in proportion to them; item 0 is the most popular, and a fixed seed makes runs repeatable. `lru_hit_rates` feeds the stream through an `LruCache` that never expires anything, so only size matters, and reports the hit rate for each window of reads. `warm` loads some items first, which the section on failures uses.

On 1.2 million titles with $s = 1$ and three million reads, measured after the first million, it gives Figure 3 and the table below. "Best possible" is a cache holding exactly the most popular titles, which needs perfect knowledge of the future.

![A curve of hit rate against cache size on a logarithmic axis: it rises steeply at first and then flattens, with LRU a few points below the best possible](04-hit-curve.svg)
<p align="center">Figure 3: Hit rate against cache size for 1.2 million titles. Each tenfold increase buys less</p>

| Cache holds | Titles | Best possible | LRU, measured |
| --- | --- | --- | --- |
| 0.1% | 1,200 | 53% | 41% |
| 1% | 12,000 | 68% | 59% |
| 5% | 60,000 | 79% | 72% |
| 10% | 120,000 | 84% | 78% |
| 25% | 300,000 | 91% | 86% |

The curve flattens fast. Going from 1% to 10% of the titles buys 19 points; from 10% to 25%, 8. For this library there is a simpler answer: 1.2 million records of about 2 KB, plus about 100 bytes of overhead each, come to roughly 2.5 GB, which fits in one ordinary cache server. When the whole working set fits, cache all of it and let the TTL decide what leaves. Measure your own: log a sample of reads for a day, count reads per key, and sort.

## When everyone misses at once

A popular item expires, and a thousand requests go to the database for the same row. The page listing new arrivals is read 2,000 times a second and takes 50 ms to build. When its entry expires, every read in the next 50 ms misses: about 100 identical queries. They slow the database, the next ones take 200 ms, and now 400 reads miss. This *cache stampede* feeds on itself. Three remedies work well together:

- **Share the work.** Let the first request fetch the item while the others wait for its result.
- **Spread the expiry times.** Add a random amount so that items stored together do not expire together.
- **Serve the old value for a moment** while a fresh one is being fetched.

The first remedy is short enough to show in full.

### Python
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

### TypeScript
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

In Python, `_running` maps each key being loaded to a record: an event to wait on, and a slot for the value or the error. Under the lock, a caller either finds a record, meaning someone is already loading, or creates one and becomes the loader. The loader runs the load outside the lock, so other keys are not held up, stores the result or error, removes the record, and only then sets the event. Waiters wake and return the same value or raise the same error. Because the record is removed first, a later call starts a fresh load, so a failure is retried rather than remembered. In TypeScript a promise already is "a result some callers are waiting for": later callers get the first caller's promise, and `finally` removes it when it settles.

Both work within one process, so with 20 application servers a stampede becomes 20 loads instead of 400, which is usually enough. If not, leases can do the same job across servers: the cache gives a token to one server per key, and the others wait briefly and look again.

The second remedy is one line. Suppose the library warms its cache at 08:00 with the 50,000 most popular titles, each with a one-hour TTL. At 09:00 all 50,000 expire at once. A lifetime chosen at random within 10% of an hour spreads those misses over 12 minutes, about 70 a second.

```python
def jittered_ttl(base, spread=0.1, rng=random.random):
    """A lifetime within plus or minus `spread` of `base`, so entries stored together expire apart."""
    return base * (1 - spread + 2 * spread * rng())
```

With `spread=0.1`, `rng()` between 0 and 1 maps to a lifetime between 0.9 and 1.1 times the base: 54 to 66 minutes for an hour. Pass it as the `ttl` argument of `LruCache.put`.

The third remedy gives each entry two ages. Until it is *fresh*, serve it. After that, during a *grace* period, still serve it, but start one refresh in the background. Only when it is older than both does a caller wait for a load. Figure 4 shows the three phases.

![An entry's life: fresh from 0 to 60 seconds, served at once; stale from 60 to 90 seconds, served at once while one background refresh runs; after 90 seconds the caller waits for a load](04-soft-expiry.svg)
<p align="center">Figure 4: Soft expiry. Readers never wait while a usable copy exists</p>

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

`get` works out the entry's age under the lock. A fresh entry is returned at once. So is a stale one, and if no refresh for that key is running, one is started through `run`, which starts a thread by default; tests pass a function that queues the task so they control when it runs. The `refreshing` set makes a thousand stale reads start one refresh, not a thousand. Only a missing or too-old entry makes the caller wait. If a refresh fails, the old value is served until the grace period runs out, and the failure is counted for the dashboard. So soft expiry is a resilience feature too: when the database has a bad minute, readers get slightly old pages instead of errors.

The remedies combine: pass a `SharedLoader`'s `get` as the `load` of a `SoftExpiryCache`, and the waiting path is shared too.

## When the cache itself fails

### Starting empty at the busiest time

Your cache restarts empty at the busiest time of day, after a crash or a release. Running the simulation above with a cache big enough for everything, starting empty, at 3,000 reads a second:

| After | Hit rate | Reads reaching the database |
| --- | --- | --- |
| 1 second | 37% | about 1,900 a second |
| 10 seconds | 60% | about 1,200 a second |
| 1 minute | 73% | about 820 a second |
| 5 minutes | 84% | about 490 a second |
| Warm, one-hour TTL | 93% | about 200 a second |

A database comfortable at 800 reads a second is overloaded for the first minute, and an overloaded database answers more slowly, which keeps misses in flight longer. Several defences work together:

- **Warm up before taking traffic.** Load yesterday's most-read titles first. In the simulation, warming with the top 50,000 makes the first second's hit rate 78%: about 660 database reads a second instead of 1,900. The top 200,000 gives 88%, about 370.
- **Replace cache servers one at a time,** so only a fraction of keys is cold at once. Chapter 6, Splitting and Copying, shows how to assign keys so that only the replaced server's keys move.
- **Limit the load on the database.** Let a fixed number of loads run at once and make the rest wait briefly or fail fast. Some pages are slow, but the database stays up and the cache fills.
- **Share loads,** so a cold popular key costs one query per server.

### The cache is down

If the shared cache stops answering, reads should give up on it within a few milliseconds and go to the database. If the database cannot take the full load, shed some: serve title pages without shelf counts, or ask some users to try again shortly. Chapter 7, When Things Fail, covers the timeouts and circuit breakers involved.

### One key on one machine

A large cache is several servers, each holding a share of the keys, which splits the load nicely until one key gets most of it. The day a book is chosen for a television book club, its page might be read 50,000 times a second, all on one cache server. Two fixes are common. A small in-process tier holding the hot key for a few seconds means each application server asks for it once every few seconds. Or store copies under `title:812#0` to `title:812#7`, which land on different servers, and let each reader pick one at random; a delete must then remove all eight.

## Caching in browsers and at the edge

For public pages and files, the cheapest cache is the one you do not run. HTTP lets the server tell browsers and edge caches what they may keep:

| Response | Header | Effect |
| --- | --- | --- |
| Cover image with a fingerprint in its name | `Cache-Control: public, max-age=31536000, immutable` | Kept for a year and never re-checked; a new cover gets a new name |
| Public title page | `Cache-Control: public, max-age=60` | Browsers and edge caches may reuse it for a minute |
| Branch opening hours | `Cache-Control: public, max-age=3600` plus an `ETag` | Reused for an hour, then re-checked cheaply |
| A member's loans page | `Cache-Control: private, no-cache` | Only the member's own browser may keep it, and must re-check before each use |

An `ETag` is a fingerprint of the response. When a stored copy is too old, the browser sends it back in an `If-None-Match` header, and if nothing has changed the server answers `304 Not Modified` with no body: still a round trip, but no page.

Two rules prevent the worst accidents. Personal pages are marked `private`, and responses that set a login cookie are not cached at all. And a response that varies with a request header, such as the reader's language, must say so with a `Vary` header, or one reader's Welsh page is served to the next reader who asked for English.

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

## Common mistakes

**Caching before measuring.** Find the slow query first; an index may remove the need for a second system.

**No TTL.** An entry without a lifetime is a promise that every delete will arrive. One will not.

**One hit rate for everything.** A 95% overall rate can hide 20% on the pages that matter. Measure by kind of key.

**Caching decisions.** Show cached counts if you like, but reserve, sell and charge against the database.

## What to say in an interview

Say what you would cache and why, and for how long it may be old. Name the arrangement, usually cache-aside with a delete on write and a TTL. Give the arithmetic: hit rate, time saved, and the database's load without the cache. Then name the failure modes, each with its remedy: racing readers, stampedes, cold starts, hot keys and private data. Finally, say what you would not cache, which is usually the moment of decision.

## Questions an interviewer may ask you

**How do you pick a TTL?**
From how old an answer may be when a delete goes missing, and how often the key is read. One key's hit rate is $\lambda T/(1 + \lambda T)$, so the TTL must be well above the gap between reads. For title records an hour gives 93% at the library's traffic; for shelf counts, 30 seconds is the most a reader will tolerate.

**A cache server dies. What happens to the database?**
Its keys now miss. With `hash(key) % servers`, removing one server reassigns nearly every key and the whole cache goes cold. With rendezvous hashing, from Chapter 6, only the lost server's keys move. Either way the database must survive that fraction, so limit concurrent loads and warm a replacement before it takes traffic.

**How would you know the cache is working?**
Watch the hit rate per kind of key, evictions, the cache's latency and the database's load. Also measure staleness: sample a few hundred cached entries an hour, compare them with the database, and count disagreements older than the TTL. That number should be zero; if not, some write path is missing its delete.

## Exercises

1. A cache takes 2 ms, the database takes 40 ms and the hit rate is 95%. What is the average? At 1,000 reads a second, how many reach the database?
2. Your cache restarts empty at the busiest time of day. What stops the database from failing?
3. A title is read six times an hour. What hit rate does a 10-minute TTL give for it? A one-hour TTL?
4. An `LruCache` has capacity 3. Run `put("a")`, `put("b")`, `put("c")`, `get("a")`, `put("d")`, `get("b")`, `put("e")`. Which keys remain, and which reads hit?
5. A developer caches each member's loans page in the shared cache under the key `page:/my-loans`. What goes wrong, and how would you fix it?

### Answers

**1.** $2 + 0.05 \times 40 = 4$ ms. The database receives $1{,}000 \times 0.05 = 50$ reads a second.

**2.** Warm the new cache with yesterday's most popular keys before it takes traffic, which for the library cuts the first second's database load from about 1,900 reads to about 660. Limit concurrent loads, share loads for the same key, replace cache servers one at a time, and decide in advance what to leave out of pages if the database still struggles.

**3.** Six reads an hour is $\lambda = 1/600$ a second. With $T = 600$ s, $\lambda T = 1$ and the hit rate is $1/2$. With $T = 3{,}600$ s, $\lambda T = 6$ and the hit rate is $6/7$, about 86%.

**4.** After three puts the order is a, b, c. `get("a")` hits and moves `a` to the end: b, c, a. `put("d")` evicts `b`: c, a, d. `get("b")` misses. `put("e")` evicts `c`: a, d, e. The keys left are a, d and e. Only the first read, of `a`, hit.

**5.** The key does not say whose page it is, so the first member's loans are shown to every member who opens the page until the entry expires: a privacy breach, not just a bug. Either keep the page out of the shared cache, or key it by member, as in `loans:member:40211`, delete it on every loan, return and renewal, and send `Cache-Control: private` so edge caches never store it.

## Summary

A cache trades memory and a second copy of the truth for speed and a lighter database; work out the time saved, the database load at the expected hit rate, and the load if the hit rate collapses. Cache what is read far more than it changes, may be slightly old, and is expensive to build; never cache the moment of decision, or private data under a shared key. Use cache-aside, delete on write and a TTL on everything, with leases or versioned keys where staleness hurts. Size the cache from the popularity curve, or cache everything when it fits. Guard the database against stampedes with shared loads, jitter and soft expiry, and against cold starts with warm-up and limits. Once the database depends on the cache, give the cache the same care.
