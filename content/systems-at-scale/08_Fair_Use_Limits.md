# 08. Fair Use Limits

One customer writes a loop with a bug in it and sends your service ten thousand requests a second. Everyone else gets slower. A limit protects the many from the few, and sometimes a customer from their own mistake.

## Decide what is being shared

Limits are only fair if they count the right thing.

- **Who?** An account is usually better than a network address, because a whole office can share one address.
- **What?** A search might cost fifty times more than a profile lookup. Give each action a price and limit the total spent.
- **How much, and over how long?** "Ten a second" and "600 a minute" allow the same total but very different bursts.

## A jar of tokens

Give each customer a jar that holds a fixed number of tokens and refills at a steady rate. Each request takes one out. If the jar is empty, the request is refused.

The size of the jar sets the largest burst, and the refill rate sets the long-term average. There is no need for a timer that tops up millions of jars. Work out the refill when the next request arrives.

### Python
```python
class TokenJar:
    def __init__(self, size, per_second, now=0.0):
        self.size = size
        self.per_second = per_second
        self.tokens = size
        self.updated = now

    def take(self, now, cost=1):
        """Return 0 if allowed, or how many seconds to wait."""
        earned = (now - self.updated) * self.per_second
        self.tokens = min(self.size, self.tokens + earned)
        self.updated = now
        if self.tokens >= cost:
            self.tokens -= cost
            return 0
        return (cost - self.tokens) / self.per_second
```

### TypeScript
```typescript
class TokenJar {
  private tokens: number;
  private updated: number;
  private size: number;
  private perSecond: number;

  constructor(size: number, perSecond: number, now = 0) {
    this.size = size;
    this.perSecond = perSecond;
    this.tokens = size;
    this.updated = now;
  }

  /** Return 0 if allowed, or how many seconds to wait. */
  take(now: number, cost = 1): number {
    const earned = (now - this.updated) * this.perSecond;
    this.tokens = Math.min(this.size, this.tokens + earned);
    this.updated = now;
    if (this.tokens >= cost) {
      this.tokens -= cost;
      return 0;
    }
    return (cost - this.tokens) / this.perSecond;
  }
}
```

Returning the waiting time lets you tell the client when to come back, which is far kinder than a bare refusal.

## Many servers, one jar

If ten servers each keep their own jar, a customer can spend ten times the limit. There are two common answers:

| Approach | Accuracy | Cost |
| --- | --- | --- |
| One shared store holds the jars | Exact | A network call for every request |
| Each server takes a batch of tokens at a time | Slightly loose | A call every so often |

With a shared store, reading the jar and writing it back must be a single step. Otherwise two servers can both see the last token and both spend it.

## If the limiter itself breaks

Suppose the shared store is down. You can let everything through, which risks overload, or refuse everything, which turns a small failure into a complete one. For most products, let requests through and fall back to a rough limit on each server. For something like login attempts, be stricter.

## Tell people

Publish the limits, include the remaining allowance in each response, and show usage in the account page. A limit that nobody knows about looks like an outage.

## Try it

1. A jar holds 20 tokens and refills at 5 per second. A client sends 30 requests at once. How many succeed, and when could the 30th go through?
2. How would you give paying customers priority when the whole service is overloaded?
