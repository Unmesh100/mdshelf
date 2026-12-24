# 07. When Things Fail

With enough machines, something is always broken. A good design does not prevent every failure. It decides in advance what each one will look like to the user.

## Always set a time limit

A call without a time limit can wait forever, and while it waits it holds a connection. When a dependency becomes slow, those held connections pile up until the healthy parts of your service cannot work either. Slow is often worse than down.

Give each request a total budget and pass on what is left. If the user gives up after 2 seconds, there is no point in a database query that runs for 10.

## Retry politely

Many failures last a moment, so trying again makes sense. But if every client retries at once, they can keep a struggling service on its knees. Three habits prevent that:

1. Wait longer after each failure.
2. Add randomness, so clients do not return in step.
3. Stop after a few attempts.

### Python
```python
import random

def wait_times(attempts, base=0.1, cap=5.0, rng=random.random):
    """Seconds to wait before each retry: a random part of a doubling limit."""
    return [rng() * min(cap, base * 2 ** n) for n in range(attempts)]
```

### TypeScript
```typescript
/** Seconds to wait before each retry: a random part of a doubling limit. */
function waitTimes(attempts: number, base = 0.1, cap = 5, rng: () => number = Math.random): number[] {
  return Array.from({ length: attempts }, (_, n) => rng() * Math.min(cap, base * 2 ** n));
}
```

Retry in one layer only. If three layers each make three attempts, one click can turn into 27 calls at the bottom.

## Only repeat what is safe to repeat

Reading twice is harmless. Paying twice is not. When a payment call times out, you do not know whether it worked. Let the client attach a unique key to each intended payment, and have the server return the first result for any repeat of that key.

## Stop calling for a while

If a dependency has failed for the last twenty calls, the next one will probably fail too. A circuit breaker notices this and fails immediately for a short period, then lets one trial call through. Users get a quick answer, and the dependency gets time to recover.

## Do less instead of nothing

Decide which parts of a page are essential. If recommendations are unavailable, show the product without them. If the exact stock level is unknown, say "check availability". Write these choices down with the product team before the outage, not during it.

## Contain the damage

- **Separate the pools.** Give each dependency its own limited set of connections, so one cannot use them all.
- **Roll out slowly.** Many outages come from a change, so send new versions to a small share of traffic first.
- **Practise.** Turn something off on a quiet afternoon. A backup that has never been restored is only a hope.

## Try it

1. A page calls four services. Decide for each one whether the page can do without it.
2. A client retries 5 times with waits of up to 0.1, 0.2, 0.4, 0.8 and 1.6 seconds. What is the longest it can wait in total?
