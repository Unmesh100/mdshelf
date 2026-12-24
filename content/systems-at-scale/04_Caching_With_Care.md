# 04. Caching With Care

A cache is a bet that something you just looked up will be needed again soon. When the bet pays off, it removes both waiting and work. When it does not, you have added a second place for data to be wrong.

## Is it worth it?

If a cache answers a fraction $h$ of requests in time $c$, and the rest take a further time $d$ from the database, the average is:

$$T = c + (1 - h) \cdot d$$

With a 1 ms cache and a 50 ms database, a 90% hit rate gives 6 ms. At 99% it is 1.5 ms. Look at it from the database's side too: going from 90% to 99% cuts its load by ten times. The other direction is the danger. If the hit rate falls from 99% to 90%, the database suddenly gets ten times the traffic.

## The usual arrangement

1. Look in the cache.
2. If the item is missing, read it from the database.
3. Store it in the cache with an expiry time.
4. When the item changes, write to the database and then delete it from the cache.

Delete instead of updating. If two writers update the cache in a different order from the database, the older value can win and stay there. A deleted entry is simply fetched again.

Even so, a slow reader can put back an old value just after the delete. An expiry time limits how long that mistake lasts, which is why every entry should have one.

## When everyone misses at once

A popular item expires, and a thousand requests go to the database for the same row. Three remedies work well together:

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

## Things that should not be cached

- Anything that must be exactly right at the moment of a decision, such as the last seat on a train.
- Private pages in a shared cache, unless the key includes who is asking.
- Results that are different for almost every request.

## Try it

1. A cache takes 2 ms, the database takes 40 ms and the hit rate is 95%. What is the average?
2. Your cache restarts empty at the busiest time of day. What stops the database from failing?
