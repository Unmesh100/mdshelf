# 01. Start From Behaviour

Many object designs begin with a list of nouns. *Customer, order, product* become three classes full of data, and the actual work ends up in one large class called something like `OrderManager`. It is more useful to begin with what has to happen.

## Write the conversation first

Describe one real use as a short script, with no classes in it:

1. A member asks to borrow a bike from the dock at the station.
2. The dock checks that a bike is available and unlocks one.
3. The ride begins.
4. The member returns the bike to a different dock.
5. The ride ends and a price is worked out.

Now look at the verbs: *unlock, begin, end, price*. Each one needs an owner. The question that produces good designs is: **who has the information needed to do this?**

## Tell, do not ask

Compare two ways to end a ride. In the first, other code pulls out the data and makes the decision. In the second, the ride does it.

### Python
```python
from dataclasses import dataclass
from typing import Optional

@dataclass
class Ride:
    started_at: int  # minutes
    ended_at: Optional[int] = None

    def end(self, now):
        if self.ended_at is not None:
            raise ValueError("this ride has already ended")
        if now < self.started_at:
            raise ValueError("a ride cannot end before it starts")
        self.ended_at = now

    def minutes(self):
        if self.ended_at is None:
            raise ValueError("this ride is still going")
        return self.ended_at - self.started_at
```

### TypeScript
```typescript
class Ride {
  private endedAt: number | null = null;
  private readonly startedAt: number; // minutes

  constructor(startedAt: number) {
    this.startedAt = startedAt;
  }

  end(now: number): void {
    if (this.endedAt !== null) throw new Error("this ride has already ended");
    if (now < this.startedAt) throw new Error("a ride cannot end before it starts");
    this.endedAt = now;
  }

  minutes(): number {
    if (this.endedAt === null) throw new Error("this ride is still going");
    return this.endedAt - this.startedAt;
  }
}
```

If the end time were a plain public field, every caller would need to remember those two checks. Here nobody can forget them, because there is no other way in.

## What an object should promise

A useful class makes a promise that is always true from the outside. For `Ride`, it is "the end is never before the start, and it is set only once". Rules like this are called invariants. If you cannot name one for a class, it may only be a bundle of data. That is fine, as long as you treat it as one.

## Signs of trouble

- A class whose name ends in *Manager*, *Helper* or *Processor* and keeps growing.
- Code that reads three fields from an object and then sets a fourth.
- Methods that must be called in a certain order, with nothing to enforce it.

## Try it

1. Write the script for returning a library book late. Who should work out the fine?
2. Find a class in your own code with only getters and setters. Which decision about its data is being made somewhere else?
