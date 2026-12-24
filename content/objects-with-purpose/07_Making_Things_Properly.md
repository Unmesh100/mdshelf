# 07. Making Things Properly

An object that exists should be ready to use. If callers have to create it, then set four fields, then call `init`, somebody will forget a step. Good construction makes the half-finished state impossible.

## Refuse bad values at the door

Check once, when the object is made. After that, nobody else needs to.

### Python
```python
from dataclasses import dataclass

@dataclass(frozen=True)
class TimeSlot:
    start: int  # minutes after midnight
    end: int

    def __post_init__(self):
        if not 0 <= self.start < self.end <= 24 * 60:
            raise ValueError(f"not a valid slot: {self.start} to {self.end}")

    @classmethod
    def parse(cls, text):
        """Read a slot such as "09:30-11:00"."""
        def minutes(clock):
            hours, mins = clock.split(":")
            if not 0 <= int(mins) < 60:
                raise ValueError(f"not a valid time: {clock}")
            return int(hours) * 60 + int(mins)

        start, end = text.split("-")
        return cls(minutes(start), minutes(end))

    def clashes_with(self, other):
        return self.start < other.end and other.start < self.end
```

### TypeScript
```typescript
class TimeSlot {
  readonly start: number; // minutes after midnight
  readonly end: number;

  constructor(start: number, end: number) {
    if (!(0 <= start && start < end && end <= 24 * 60)) {
      throw new RangeError(`not a valid slot: ${start} to ${end}`);
    }
    this.start = start;
    this.end = end;
  }

  /** Read a slot such as "09:30-11:00". */
  static parse(text: string): TimeSlot {
    const match = /^(\d{1,2}):([0-5]\d)-(\d{1,2}):([0-5]\d)$/.exec(text);
    if (!match) throw new RangeError(`not a valid slot: ${text}`);
    const [h1, m1, h2, m2] = match.slice(1).map(Number);
    return new TimeSlot(h1 * 60 + m1, h2 * 60 + m2);
  }

  clashesWith(other: TimeSlot): boolean {
    return this.start < other.end && other.start < this.end;
  }
}
```

A function that accepts a `TimeSlot` has nothing left to check. Compare that with passing two loose numbers, where every function has to wonder whether they are in order, and whether they are minutes or hours.

## Named ways to create

`parse` is a second way to make a slot, and its name says where the value comes from. Named creators are clearer than one constructor that tries to guess what it was given.

## Values and things

Two slots from 9 to 10 are the same slot. Two customers called Sam are not the same customer. That is the difference between a *value* and an *entity*.

| | Value | Entity |
| --- | --- | --- |
| Equal when | All parts match | The identity matches |
| Changes over time | No, make a new one | Yes |
| Examples | Money, date, colour | Customer, order, bike |

Make values unchangeable. They can then be shared freely, used as keys and passed around without anyone wondering who might alter them.

## When there are many options

If creating something takes ten settings, most of them optional, use named arguments or a single options object with sensible defaults. A separate *builder* class is worth having only when the steps depend on each other or the language has no named arguments.

## One of something

Sometimes there should be only one, such as a pool of connections. Create one when the program starts and pass it to whatever needs it. A global that anyone can reach is quicker to write, but it hides who depends on it, and tests begin to affect each other.

## Try it

1. Design a `Money` value. What should happen when you add euros to yen?
2. An email address is stored as text in thirty places. What would you gain by making it a type?
