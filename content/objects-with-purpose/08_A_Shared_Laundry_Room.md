# 08. A Shared Laundry Room

A block of flats has a few washing machines, and residents book them. It sounds trivial, and that makes it a good exercise. You can finish it, and the interesting decisions still turn up.

## Agree on the rules

**Interviewer:** Residents book a machine for a slot on a given day.
**Candidate:** Do they choose the machine, or is any free one fine?
**Interviewer:** Any free one is fine.
**Candidate:** Is there a limit on how much one person can book?
**Interviewer:** Two bookings a day for each flat.
**Candidate:** What happens if a machine breaks?
**Interviewer:** Its bookings move to other machines if there is room. Otherwise the residents are told.

## Who does what?

Look for the promises that must hold, and give each to one owner:

- *Bookings on one machine never clash.* The machine can check this, because it knows its own bookings.
- *A flat has at most two bookings a day.* No single machine can check this, so it belongs to the room.
- *A broken machine takes no bookings.* This belongs to the machine again.

### Python
```python
class Machine:
    def __init__(self, name):
        self.name = name
        self.working = True
        self.bookings = []  # (day, start, end, flat)

    def is_free(self, day, start, end):
        return self.working and all(
            day != d or end <= s or e <= start for d, s, e, _ in self.bookings
        )

class LaundryRoom:
    DAILY_LIMIT = 2

    def __init__(self, machines):
        self.machines = machines

    def book(self, flat, day, start, end):
        if not start < end:
            raise ValueError("a slot must end after it starts")
        booked = sum(b[0] == day and b[3] == flat for m in self.machines for b in m.bookings)
        if booked >= self.DAILY_LIMIT:
            raise ValueError("this flat has used its bookings for the day")
        return self._place((day, start, end, flat))

    def _place(self, booking):
        for machine in self.machines:
            if machine.is_free(*booking[:3]):
                machine.bookings.append(booking)
                return machine.name
        return None

    def report_broken(self, name):
        """Move the bookings elsewhere and return the ones that did not fit."""
        broken = next(m for m in self.machines if m.name == name)
        broken.working = False
        moving, broken.bookings = broken.bookings, []
        return [booking for booking in moving if self._place(booking) is None]
```

### TypeScript
```typescript
type Booking = { day: string; start: number; end: number; flat: string };

class Machine {
  working = true;
  bookings: Booking[] = [];
  readonly name: string;

  constructor(name: string) {
    this.name = name;
  }

  isFree({ day, start, end }: Booking): boolean {
    return this.working && this.bookings.every((b) => b.day !== day || end <= b.start || b.end <= start);
  }
}

class LaundryRoom {
  static readonly DAILY_LIMIT = 2;
  private machines: Machine[];

  constructor(machines: Machine[]) {
    this.machines = machines;
  }

  book(booking: Booking): string | null {
    if (!(booking.start < booking.end)) throw new Error("a slot must end after it starts");
    const booked = this.machines
      .flatMap((m) => m.bookings)
      .filter((b) => b.day === booking.day && b.flat === booking.flat).length;
    if (booked >= LaundryRoom.DAILY_LIMIT) throw new Error("this flat has used its bookings for the day");
    return this.place(booking);
  }

  private place(booking: Booking): string | null {
    const machine = this.machines.find((m) => m.isFree(booking));
    machine?.bookings.push(booking);
    return machine?.name ?? null;
  }

  /** Move the bookings elsewhere and return the ones that did not fit. */
  reportBroken(name: string): Booking[] {
    const broken = this.machines.find((m) => m.name === name);
    if (!broken) throw new Error(`no machine called ${name}`);
    broken.working = false;
    const moving = broken.bookings;
    broken.bookings = [];
    return moving.filter((booking) => this.place(booking) === null);
  }
}
```

## Why these choices?

**Broken bookings skip the daily limit.** They go through `_place`, not `book`. The resident has already used up an allowance, and a repair should not count against them.

**"No machine is free" is not an error.** It happens every day, so it is a normal result. Breaking a rule raises an error, because the caller should not have tried.

**The room returns bookings that did not fit.** It does not send messages. Whether residents are told by email or by a note on the door is somebody else's decision.

## What would change next?

- *Dryers as well as washers.* Give each machine a kind and filter on it. Two subclasses with no difference in behaviour would add nothing.
- *Choosing the fairest machine.* `_place` takes the first free one. That single line could become a swappable rule.
- *Two residents booking at the same instant.* In one process, a lock around `book` is enough. With a database, use a constraint that prevents overlaps.

## Try it

1. Add a waiting list for a full slot. Which class owns it?
2. Residents want the same slot every week. Do you store one repeating booking or many separate ones?
