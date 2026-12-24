# 08. A Shared Laundry Room

A block of flats has a few washing machines, and residents book them. It sounds trivial, and that makes it a good exercise. You can finish it, and the interesting decisions still turn up.

This chapter works through the whole design, the way an interview would: agreeing the rules, finding the objects and what each one promises, writing the code, and testing it against real scenarios. Then it pushes on the parts that make the problem harder than it looks: a machine breaking with bookings on it, two residents pressing "book" in the same second, and the requests an interviewer is likely to add once the first version works.

## Agree on the rules

**Interviewer:** A block of forty flats has three washing machines in the basement, and residents book them. Design the booking system.
**Candidate:** Do residents choose the machine, or is any free one fine?
**Interviewer:** Any free one is fine.
**Candidate:** How long is a booking? Can people book half an hour?
**Interviewer:** Whole hours, one to three at a time. The room is open from 07:00 to 22:00, because of the noise.
**Candidate:** Is there a limit on how much one person can book?
**Interviewer:** Two bookings a day for each flat.
**Candidate:** Can people cancel?
**Interviewer:** Yes. A cancelled booking no longer counts towards the limit.
**Candidate:** What happens if a machine breaks?
**Interviewer:** Its bookings move to other machines if there is room. Otherwise the residents are told.
**Candidate:** Who reports breakdowns and repairs?
**Interviewer:** The caretaker.
**Candidate:** How are residents told things?
**Interviewer:** The building has an app that sends messages. You do not need to design that.
**Candidate:** How busy does it get?
**Interviewer:** Weekends are full. Weekday evenings are busy. Mornings are quiet.

Two answers shape the design more than the rest. "Any free one is fine" means the residents book the *room*, and the room picks a machine, so something must look across all three machines at once. And "weekends are full" means the daily limit is not a formality: it is how a scarce resource is shared fairly.

Some rough numbers, which are illustrative rather than measured, confirm that. Three machines open for fifteen hours give 45 machine-hours a day. Forty flats allowed two bookings of up to three hours could ask for 240. Demand can outrun supply more than five times over, so on a Saturday the limit decides who washes. Traffic, on the other hand, is tiny: two bookings a day for every flat is 80 requests, which one small program handles with ease. The hard parts are rules and timing, not volume.

### Use cases

| Actor | Use case | Normal outcome | Refused when |
| --- | --- | --- | --- |
| Resident | Book a slot on a day | the name of a machine, or "full" | over the daily limit, outside opening hours, longer than three hours |
| Resident | See the flat's bookings for a day | each booking with its machine and reference | never |
| Resident | See what is free | how many machines are free in each hour | never |
| Resident | Cancel a booking | the booking is removed and the allowance returns | the booking belongs to another flat |
| Caretaker | Report a machine broken | its bookings move; the ones that did not fit are listed | no such machine |
| Caretaker | Report a machine fixed | the machine takes bookings again | no such machine |

The table separates two kinds of "no". *Full* is a normal answer that happens every Saturday; the resident picks another time. *Refused* means the request broke a rule. Chapter 1, Start From Behaviour, drew the same line: return a value for a normal outcome, raise an error for a broken rule.

## Who does what?

Look for the promises that must hold, and give each to one owner, the object that has the information needed to keep it.

| Promise | Owner | Why there |
| --- | --- | --- |
| Bookings on one machine never clash | `Machine` | it knows its own bookings |
| A broken machine holds no bookings and takes none | `Machine` | it knows whether it works |
| A flat has at most two bookings a day | `LaundryRoom` | no single machine can see all of a flat's bookings |
| A booking keeps its reference for life, and references never repeat | `LaundryRoom` | it hands them out |
| A slot is one to three whole hours, within opening hours | `LaundryRoom` | these are the room's rules, set by the residents |
| Every booking is on a machine, was cancelled, or was handed back | `LaundryRoom` | it is the only object that moves bookings |

The nouns that did not become classes matter as much as the ones that did. A *flat* is just a name such as `"2A"`: the system never asks a flat to do anything. A *resident* is not modelled at all; the app knows which flat a signed-in resident lives in and passes the flat's name. The *caretaker* is a role that calls two methods, and checking that only the caretaker may call them is the app's job. The *allowance* is not stored anywhere: it is counted from the bookings that exist, so it can never disagree with them. And *messages* are not sent by the room at all, for reasons given below.

A *booking* is a small record: a day, a start hour, an end hour, a flat and a reference number. The reference is what gives it identity. Without it, two bookings by flat 3B for Saturday 13:00 to 14:00, on two different machines, would be indistinguishable, and "cancel my booking" would be ambiguous. With it, a booking can be moved from one machine to another and still be the same booking, which is exactly what a resident expects after a breakdown.

![Class diagram: LaundryRoom holds one or more Machines; each Machine holds zero or more Bookings](08-laundry-classes.svg)
<p align="center">Figure 1: the room keeps the promises that span machines; each machine keeps its own</p>

The room is the only way in. Residents and the caretaker never talk to a machine directly, because a change made to one machine alone could break a promise that spans all three, such as the daily limit. An object that guards a group of objects like this, and through which every change must pass, is sometimes called an *aggregate root*.

## The code

### Python
```python
from typing import NamedTuple


class Booking(NamedTuple):
    """One flat's use of a machine. The ref stays the same if the booking moves."""
    day: str
    start: int  # hour of the day, 0 to 24
    end: int
    flat: str
    ref: int = 0

    def overlaps(self, day, start, end):
        return self.day == day and start < self.end and self.start < end


class Machine:
    """One washing machine. It keeps its own promise: its bookings never clash."""

    def __init__(self, name):
        self.name = name
        self._working = True
        self._bookings = []

    @property
    def working(self):
        return self._working

    @property
    def bookings(self):
        return tuple(self._bookings)

    def is_free(self, day, start, end):
        return self._working and not any(b.overlaps(day, start, end) for b in self._bookings)

    def take(self, booking):
        if not self.is_free(booking.day, booking.start, booking.end):
            raise ValueError(f"machine {self.name} is not free then")
        self._bookings.append(booking)

    def release(self, ref):
        for booking in self._bookings:
            if booking.ref == ref:
                self._bookings.remove(booking)
                return booking
        return None

    def break_down(self):
        """Stop taking bookings, and hand back the ones it had."""
        self._working = False
        moving, self._bookings = self._bookings, []
        return moving

    def repair(self):
        self._working = True


class LaundryRoom:
    DAILY_LIMIT = 2
    LONGEST = 3  # hours

    def __init__(self, machines, opens=0, closes=24):
        names = [machine.name for machine in machines]
        if not names or len(set(names)) != len(names):
            raise ValueError("a room needs at least one machine, each with its own name")
        if not 0 <= opens < closes <= 24:
            raise ValueError("opening hours must lie within one day")
        self.machines = tuple(machines)
        self.opens, self.closes = opens, closes
        self._next_ref = 1

    def book(self, flat, day, start, end):
        """Return the name of the machine booked, or None if every machine is taken."""
        if not (type(start) is int and type(end) is int and start < end):
            raise ValueError("a slot is whole hours and must end after it starts")
        if start < self.opens or end > self.closes:
            raise ValueError(f"the room is open from {self.opens} to {self.closes}")
        if end - start > self.LONGEST:
            raise ValueError(f"a booking is at most {self.LONGEST} hours")
        if len(self.bookings_for(flat, day)) >= self.DAILY_LIMIT:
            raise ValueError("this flat has used its bookings for the day")
        name = self._place(Booking(day, start, end, flat, self._next_ref))
        if name is not None:
            self._next_ref += 1
        return name

    def bookings_for(self, flat, day):
        """This flat's bookings on one day, earliest first, each with its machine's name."""
        found = [(m.name, b) for m in self.machines for b in m.bookings if b.flat == flat and b.day == day]
        return sorted(found, key=lambda pair: pair[1].start)

    def cancel(self, flat, ref):
        """Remove a booking and return it, or return None if it is already gone."""
        for machine in self.machines:
            for booking in machine.bookings:
                if booking.ref == ref:
                    if booking.flat != flat:
                        raise ValueError("a flat can cancel only its own bookings")
                    return machine.release(ref)
        return None

    def free_machines(self, day, start, end):
        return [m.name for m in self.machines if m.is_free(day, start, end)]

    def free_hours(self, day):
        """For each opening hour, how many machines are free for that hour."""
        return {hour: len(self.free_machines(day, hour, hour + 1)) for hour in range(self.opens, self.closes)}

    def report_broken(self, name):
        """Move the bookings elsewhere and return the ones that did not fit."""
        moving = self._machine(name).break_down()
        return [booking for booking in moving if self._place(booking) is None]

    def report_fixed(self, name):
        self._machine(name).repair()

    def _place(self, booking):
        for machine in self.machines:
            if machine.is_free(booking.day, booking.start, booking.end):
                machine.take(booking)
                return machine.name
        return None

    def _machine(self, name):
        for machine in self.machines:
            if machine.name == name:
                return machine
        raise ValueError(f"no machine called {name}")
```

### TypeScript
```typescript
type Slot = Readonly<{ day: string; start: number; end: number }>; // hours of the day, 0 to 24
type Request = Slot & Readonly<{ flat: string }>;
type Booking = Request & Readonly<{ ref: number }>; // the ref stays the same if the booking moves

const overlaps = (a: Slot, b: Slot): boolean => a.day === b.day && a.start < b.end && b.start < a.end;

class Machine {
  // One washing machine. It keeps its own promise: its bookings never clash.
  readonly name: string;
  private isWorking = true;
  private taken: Booking[] = [];

  constructor(name: string) {
    this.name = name;
  }

  get working(): boolean {
    return this.isWorking;
  }

  get bookings(): readonly Booking[] {
    return [...this.taken];
  }

  isFree(slot: Slot): boolean {
    return this.isWorking && !this.taken.some((b) => overlaps(b, slot));
  }

  take(booking: Booking): void {
    if (!this.isFree(booking)) throw new Error(`machine ${this.name} is not free then`);
    this.taken.push(booking);
  }

  release(ref: number): Booking | null {
    const index = this.taken.findIndex((b) => b.ref === ref);
    return index < 0 ? null : this.taken.splice(index, 1)[0];
  }

  /** Stop taking bookings, and hand back the ones it had. */
  breakDown(): Booking[] {
    this.isWorking = false;
    const moving = this.taken;
    this.taken = [];
    return moving;
  }

  repair(): void {
    this.isWorking = true;
  }
}

class LaundryRoom {
  static readonly DAILY_LIMIT = 2;
  static readonly LONGEST = 3; // hours
  readonly opens: number;
  readonly closes: number;
  private readonly machines: readonly Machine[];
  private nextRef = 1;

  constructor(machines: readonly Machine[], opens = 0, closes = 24) {
    if (machines.length === 0 || new Set(machines.map((m) => m.name)).size !== machines.length) {
      throw new Error("a room needs at least one machine, each with its own name");
    }
    if (!(0 <= opens && opens < closes && closes <= 24)) throw new Error("opening hours must lie within one day");
    this.machines = [...machines];
    this.opens = opens;
    this.closes = closes;
  }

  /** Return the name of the machine booked, or null if every machine is taken. */
  book({ flat, day, start, end }: Request): string | null {
    if (!(Number.isInteger(start) && Number.isInteger(end) && start < end)) {
      throw new Error("a slot is whole hours and must end after it starts");
    }
    if (start < this.opens || end > this.closes) throw new Error(`the room is open from ${this.opens} to ${this.closes}`);
    if (end - start > LaundryRoom.LONGEST) throw new Error(`a booking is at most ${LaundryRoom.LONGEST} hours`);
    if (this.bookingsFor(flat, day).length >= LaundryRoom.DAILY_LIMIT) {
      throw new Error("this flat has used its bookings for the day");
    }
    const name = this.place({ day, start, end, flat, ref: this.nextRef });
    if (name !== null) this.nextRef += 1;
    return name;
  }

  /** This flat's bookings on one day, earliest first, each with its machine's name. */
  bookingsFor(flat: string, day: string): { machine: string; booking: Booking }[] {
    return this.machines
      .flatMap((m) => m.bookings.map((booking) => ({ machine: m.name, booking })))
      .filter(({ booking }) => booking.flat === flat && booking.day === day)
      .sort((a, b) => a.booking.start - b.booking.start);
  }

  /** Remove a booking and return it, or return null if it is already gone. */
  cancel(flat: string, ref: number): Booking | null {
    for (const machine of this.machines) {
      const booking = machine.bookings.find((b) => b.ref === ref);
      if (booking === undefined) continue;
      if (booking.flat !== flat) throw new Error("a flat can cancel only its own bookings");
      return machine.release(ref);
    }
    return null;
  }

  freeMachines(slot: Slot): string[] {
    return this.machines.filter((m) => m.isFree(slot)).map((m) => m.name);
  }

  /** For each opening hour, how many machines are free for that hour. */
  freeHours(day: string): Map<number, number> {
    const free = new Map<number, number>();
    for (let hour = this.opens; hour < this.closes; hour++) {
      free.set(hour, this.freeMachines({ day, start: hour, end: hour + 1 }).length);
    }
    return free;
  }

  /** Move the bookings elsewhere and return the ones that did not fit. */
  reportBroken(name: string): Booking[] {
    const moving = this.machine(name).breakDown();
    return moving.filter((booking) => this.place(booking) === null);
  }

  reportFixed(name: string): void {
    this.machine(name).repair();
  }

  private place(booking: Booking): string | null {
    const machine = this.machines.find((m) => m.isFree(booking));
    machine?.take(booking);
    return machine?.name ?? null;
  }

  private machine(name: string): Machine {
    const found = this.machines.find((m) => m.name === name);
    if (found === undefined) throw new Error(`no machine called ${name}`);
    return found;
  }
}
```

### Reading the code

`Booking` is an unchangeable record. In Python it is a `NamedTuple`, which gives it named fields, equality and a tuple's ability to be unpacked, in a few lines. Its `overlaps` method uses the half-open test from Chapter 7, Making Things Properly: a booking from 9 to 10 and one from 10 to 11 do not clash, so one resident can collect her washing as the next arrives. In TypeScript, a booking is a read-only type built from two smaller ones, `Slot` and `Request`, because a request is a booking that has not yet been given a reference.

`Machine` keeps its list private. Outside code can read `bookings`, but receives a copy, so nobody can append a clashing booking behind the machine's back. `take` checks again even though the room has just asked `is_free`. That looks redundant, but the machine's promise then holds whoever calls it, and later that second check catches a race between two threads. `break_down` does two things that must happen together: the machine stops working and empties itself, so there is no moment when a broken machine holds bookings.

`LaundryRoom.book` checks the rules in order, from the cheapest to the most expensive: the shape of the slot, the opening hours, the length, and then the flat's allowance, which needs a look at every machine. Only when all four pass does it make a booking and try to place it. A reference is used up only when a booking is placed, so references run 1, 2, 3 with no gaps, which makes them easy to read out over the phone.

`_place` is shared by booking and by moving. When a machine breaks, its bookings go through `_place`, not `book`, because moving is not booking again. The booking keeps its reference, and the resident's choices are not checked a second time; if the residents' association has shortened the opening hours since the booking was made, the broken machine is not the moment to enforce that.

`cancel` returns `None` for a reference that no longer exists, and raises only when a flat tries to cancel someone else's booking. The difference is deliberate. A booking can be gone for innocent reasons: the resident pressed "cancel" twice on a slow connection, or the booking was handed back after a breakdown and the message has not yet arrived. Both should end quietly with the booking gone. Cancelling another flat's booking is never innocent.

## Walking through a Saturday

The room is built with opening hours from 7 to 22: `LaundryRoom([Machine("A"), Machine("B"), Machine("C")], opens=7, closes=22)`. Here is Saturday morning, request by request.

| Step | Request | What the room does | Result |
| --- | --- | --- | --- |
| 1 | 2A books 9–11 | A is free | machine A, ref 1 |
| 2 | 3B books 9–10 | A is busy at 9; B is free | machine B, ref 2 |
| 3 | 4D books 9–10 | A and B are busy | machine C, ref 3 |
| 4 | 1C books 10–12 | A is busy until 11; B is free from 10 | machine B, ref 4 |
| 5 | 5A books 9–10 | all three are busy at 9 | `None`: full, no ref used |
| 6 | 2A books 13–15 | A is free | machine A, ref 5 |
| 7 | 2A books 18–19 | 2A already has two bookings today | refused: "this flat has used its bookings for the day" |
| 8 | 3B books 13–14 | A is busy; B is free | machine B, ref 6 |

At this point `free_hours("sat")` gives 3 machines free at 7 and 8, none at 9, one at 10, two at 11, three at 12, one at 13, two at 14, and three from 15 until closing. The app draws that as a row of coloured hours, and 5A, who was told "full" at step 5, can see at a glance that 12:00 is wide open.

### A machine breaks

At noon the caretaker finds machine B leaking and calls `report_broken("B")`. B holds three bookings, and the room tries to move each one, in the order they were made.

| Booking | Moving it | Result |
| --- | --- | --- |
| ref 2: 3B, 9–10 | A is busy 9–11; C is busy 9–10 | does not fit, handed back |
| ref 4: 1C, 10–12 | A is busy until 11; C is free from 10 | moved to C, still ref 4 |
| ref 6: 3B, 13–14 | A is busy 13–15; C is free | moved to C, still ref 6 |

`report_broken` returns a list with one booking in it, 3B's 9–10, and the app tells 3B. Flat 1C's booking moved without 1C having to do anything; if the app shows the machine, 1C sees "machine C" instead of "machine B" next to the same reference. Flat 3B now has only one booking today, so the allowance has room, and 3B can book again at once: 11–12 is free on A, and becomes ref 7.

![Two timelines of Saturday for machines A, B and C: before the breakdown and after, with 1C and 3B's afternoon booking moved to C and 3B's morning booking handed back](08-breakdown.svg)
<p align="center">Figure 2: when B breaks, two of its bookings fit on C; the third is handed back so the resident can be told</p>

In a real building the breakdown would be reported at noon, after the morning bookings had happened. The room has no clock in this listing, so it tries to move past bookings too; the real system would pass the current time in, as Chapter 1 recommends, and move only bookings that have not started. That one-line filter is worth mentioning before the interviewer does.

### Cancelling

In the afternoon, flat 2A no longer needs its 13–15 slot and calls `cancel("2A", 5)`. The room finds ref 5 on machine A and removes it. 2A has one booking left today, so `book("2A", "sat", 18, 19)`, refused at step 7, now succeeds. If 2A's phone sends the cancel twice, the second call returns `None` and changes nothing. If flat 4D, by mistake or mischief, calls `cancel("4D", 1)`, the room raises, because ref 1 is 2A's.

## Why these choices?

**Broken bookings skip the booking checks.** They go through `_place`, not `book`. The resident made a valid booking once, and a repair is not a reason to judge it again or to give it a new reference.

**"No machine is free" is not an error.** It happens every Saturday, so it is a normal result. Breaking a rule raises an error, because the caller should not have tried.

**The room returns bookings that did not fit.** It does not send messages. Whether residents are told by app, by email or by a note on the door is somebody else's decision, and the room can be tested without any of them. Chapter 6, Letting Others Know, shows how to announce an event such as "booking handed back" to whoever is listening, if the app grows several ways to tell people.

**The allowance is counted, not stored.** A stored counter would have to be updated on every booking, cancellation and move, and one forgotten update would leave it wrong for good. Counting takes a few microseconds for three machines.

## Alternatives rejected

| Alternative | Why it is tempting | Why it was rejected |
| --- | --- | --- |
| One central list of bookings with a machine field | simple to store and search | the no-clash promise has no single owner, so every method that changes the list must remember it |
| A grid `free[day][hour][machine]` of true and false | very fast lookups | bakes whole hours into the data; no references, so bookings cannot be cancelled or moved as themselves |
| Residents choose the machine | gives control | the interviewer said any machine is fine, and choice makes breakdowns harder to absorb |
| `Washer` and `Dryer` subclasses | looks like modelling the real world | they would differ in no behaviour; a `kind` field is enough |
| The room sends messages itself | one call does everything | ties the room to one way of telling people, and to a network that tests do not have |
| A `Resident` class with a list of bookings | residents feel central | the bookings would live in two places, and could disagree |

## Two residents at the same moment

Bookings for the coming week open on Saturday at 07:00, and on a busy weekend several phones press "book" within the same second. Suppose machine C is the only one free from 10 to 12, and flats 2A and 3B both ask for it. If two threads run `book` at once, both can ask "is C free?", both hear yes, and both take it.

![Two requests interleave: without a lock both see C free and both take it; with a lock the second waits, then finds nothing free and is told the room is full](08-race.svg)
<p align="center">Figure 3: check-then-act is safe only if nothing can happen between the check and the act</p>

This is a *check-then-act* race: the answer to the check is out of date by the time the act happens. In the listing above, `Machine.take` checks again, so the second thread is usually refused with "machine C is not free then". That protects the promise, but the resident gets a confusing error instead of "full", and in a Python build without the global interpreter lock, or with a database underneath, even `take`'s own check and append could interleave.

In one process, the fix is a lock that lets one request at a time into the room.

```python
import threading


class LockedRoom:
    """Lets many threads share one room: each call runs while holding one lock."""

    def __init__(self, room):
        self._room = room
        self._lock = threading.Lock()

    def __getattr__(self, name):
        attribute = getattr(self._room, name)
        if not callable(attribute):
            return attribute

        def locked(*args, **kwargs):
            with self._lock:
                return attribute(*args, **kwargs)

        return locked
```

`__getattr__` is called for any attribute the wrapper does not have itself, so `LockedRoom(room).book(...)` finds the room's `book`, and returns a version of it that holds the lock for the whole call. Reading methods go through the same lock, so nobody sees a list of bookings half-way through a breakdown. One lock for the whole room is the simplest correct choice, and costs nothing here: a booking takes microseconds. A lock per machine would allow more parallel work but cannot protect the daily limit, which spans machines.

TypeScript on Node.js runs one piece of code at a time, so the in-memory room above cannot be interleaved: `book` contains no `await`, and nothing else runs until it returns. The race comes back the moment storage becomes asynchronous. If `book` reads the bookings from a database, awaits the answer, and then writes, another request can run in between, exactly as in Figure 3. The fix is then the same as for many servers: let the database decide.

### When the bookings live in a database

Once the bookings live in a database and several server processes handle requests, a lock in one process protects nothing; the promises must be kept where the data is. Whole-hour slots allow a neat trick: store one row for every machine-hour a booking uses, and make the machine, the day and the hour together the row's *primary key*, which the database guarantees is unique. "No two bookings overlap on one machine" then becomes "no two rows share a key", which the database enforces even if the code has a bug. The daily limit becomes a counter per flat and day with a check that it never exceeds two.

```python
import sqlite3

LAUNDRY_TABLES = """
create table if not exists bookings (
    ref integer primary key, flat text not null, day text not null,
    start_hour integer not null, end_hour integer not null, machine text);
create table if not exists machine_hours (
    machine text, day text, hour integer, ref integer not null,
    primary key (machine, day, hour));
create table if not exists allowances (
    flat text, day text, used integer not null check (used <= 2),
    primary key (flat, day));
"""


def book_in_database(db, machine_names, flat, day, start, end):
    """Return the machine's name, or None if all are taken. Open db with isolation_level=None."""
    db.execute("begin immediate")  # take the write lock before reading anything
    try:
        machine = _claim(db, machine_names, flat, day, start, end)
    except BaseException:
        db.execute("rollback")
        raise
    db.execute("commit" if machine else "rollback")  # nothing free: undo the allowance too
    return machine


def _claim(db, machine_names, flat, day, start, end):
    try:
        db.execute("insert into allowances values (?, ?, 1) "
                   "on conflict (flat, day) do update set used = used + 1", (flat, day))
    except sqlite3.IntegrityError:
        raise ValueError("this flat has used its bookings for the day") from None
    ref = db.execute("insert into bookings (flat, day, start_hour, end_hour) values (?, ?, ?, ?)",
                     (flat, day, start, end)).lastrowid
    for machine in machine_names:
        db.execute("savepoint attempt")
        try:
            db.executemany("insert into machine_hours values (?, ?, ?, ?)",
                           [(machine, day, hour, ref) for hour in range(start, end)])
        except sqlite3.IntegrityError:  # one of those hours is taken on this machine
            db.execute("rollback to attempt")
            continue
        finally:
            db.execute("release attempt")
        db.execute("update bookings set machine = ? where ref = ?", (machine, ref))
        return machine
    return None
```

The transaction does the work and the constraints stand guard. `begin immediate` takes SQLite's write lock before anything is read, so two processes cannot both count the allowance and then both add to it; the second waits until the first commits. Within the transaction, each machine is tried inside a *savepoint*, a marker that can be rolled back to without abandoning the whole transaction: if one of the three hours is already taken on machine A, the rows written for A are undone and B is tried. If no machine fits, the whole transaction is rolled back, so the allowance increment disappears too, and "full" costs the resident nothing.

This is the same design as the in-memory room, with the same answers: the first free machine in the order given, a limit of two, `None` for full. The tests for this chapter run the same random requests through both and check that they choose the same machines every time, and run twelve threads with separate connections against one database file to check that three machines are never booked four times. With a larger database such as PostgreSQL, the hour rows could be replaced by a single *exclusion constraint* that forbids overlapping time ranges on the same machine, which also works for slots that are not whole hours.

Notice that the database *stores* the allowance, which the room deliberately does not, because a constraint can only check a number that exists. The price is the one warned about earlier: cancelling must delete the booking's rows and lower the allowance in the same transaction, and so must every future path that removes a booking.

## Edge cases

| Case | What happens | Why |
| --- | --- | --- |
| A slot from 9 to 9 | refused | a slot must end after it starts |
| 21 to 23, when the room closes at 22 | refused | outside opening hours |
| 9 to 13 | refused | longer than three hours |
| 9.5 to 11 | refused | whole hours only |
| 9–11 next to 11–13 on one machine | both allowed | half-open slots do not clash |
| All three machines broken | `book` returns `None` | correct, but the app should say "no machines working", not "full"; it can tell by asking whether any machine is working |
| `report_broken` on a broken machine | returns an empty list | it holds nothing, so nothing moves |
| `report_fixed` on a working machine | no change | repairing a working machine is harmless |
| `report_broken("D")` | refused | there is no machine D |
| Two machines both called `"A"` | the room refuses to be built | names must identify machines |
| Cancelling twice | the second returns `None` | the booking is already gone |
| A machine breaks while someone's washing is inside | the booking in progress is moved or handed back like any other | the app should treat a booking already in progress as a special case and tell the caretaker |

The last row is a reminder that the model is not the world: a list of bookings can be emptied in a microsecond, a drum full of wet towels cannot. Interviewers like candidates who notice where the software stops and people take over.

## Extensions an interviewer might ask for

**"Add dryers."** Give each machine a kind, `"washer"` or `"dryer"`, and let `book` take the kind and pass it to `_place`, which skips machines of the other kind. Two subclasses with no difference in behaviour would add nothing. The interesting follow-up is "book a wash at 9 and a dry at 10, or neither". That needs both placements to succeed or both to be undone. In memory, place the wash, try the dry, and release the wash if the dry fails; in the database, put both inside one transaction.

**"Choose the machine more fairly."** `_place` takes the first free machine, so machine A wears out first. The choice is one line, and it can become a rule passed to the room: least used this month, or round robin. Chapter 4, Rules You Can Swap, shows how to give a rule like this a place of its own. Whatever the rule, it must choose only among free machines, so it receives the free ones and returns one of them.

**"Release no-shows."** If a resident has not started a machine fifteen minutes into the booking, the booking should be released so someone else can use it. A booking now has states, such as booked, in use, finished and released, and moves between them on events from the machine or from a timer. Chapter 5, Things That Change State, shows how to write that down as a table before writing any code.

**"Run it for a hundred buildings."** Each building gets its own room, and nothing crosses between buildings, so the rooms never need to talk to each other. In the database, every table gains a building column, and the primary keys include it. The lock in `begin immediate` covers a whole SQLite file, so a hundred busy buildings would move to a database with row-level locking, such as PostgreSQL, and lock per building. The classes do not change.

**"Let residents swap bookings."** Flat 2A has Saturday 9–11 and 3B has Sunday 9–11, and they agree to swap. Both flats must agree, both bookings must still exist, both flats must stay within their limits on both days, and the swap must happen completely or not at all. That makes it a method on the room, which sees both bookings and both allowances, and in the database a single transaction.

## How to test the design

Each promise has one owner, so each can be tested on its own. `Booking.overlaps` gets a table of pairs, including the touching case. `Machine` gets tests that it refuses a clashing `take`, that `break_down` empties it, and that `release` of an unknown reference returns `None`. `LaundryRoom` gets the Saturday above as a scenario test, step by step, including the exact results of `free_hours`.

Then comes the test that finds the bugs nobody thought of. Generate a few hundred random actions (bookings, cancellations, breakdowns and repairs) and, after every single action, check that every promise in the table still holds.

```python
import itertools
import random


def check_promises(room, flats, days):
    """Raise AssertionError if any promise of the design is broken."""
    for machine in room.machines:
        assert machine.working or not machine.bookings, "a broken machine holds bookings"
        for a, b in itertools.combinations(machine.bookings, 2):
            assert not a.overlaps(b.day, b.start, b.end), "two bookings clash on one machine"
    for flat in flats:
        for day in days:
            assert len(room.bookings_for(flat, day)) <= LaundryRoom.DAILY_LIMIT, "a flat is over its limit"
    refs = [b.ref for m in room.machines for b in m.bookings]
    assert len(refs) == len(set(refs)), "two bookings share a ref"


def random_weekend(seed, steps=300):
    rng = random.Random(seed)
    flats, days = ["1A", "1B", "2A", "2B", "3A"], ["sat", "sun"]
    room = LaundryRoom([Machine(name) for name in "ABC"], opens=7, closes=22)
    held = handed_back = 0
    for _ in range(steps):
        roll = rng.random()
        if roll < 0.7:
            start = rng.randint(7, 21)
            try:
                end = min(22, start + rng.randint(1, 3))
                held += room.book(rng.choice(flats), rng.choice(days), start, end) is not None
            except ValueError:
                pass  # over the limit: refusing is the right answer
        elif roll < 0.85:
            existing = [(b.flat, b.ref) for m in room.machines for b in m.bookings]
            if existing:
                held -= room.cancel(*rng.choice(existing)) is not None
        else:
            machine = rng.choice(room.machines)
            if machine.working:
                handed_back += len(room.report_broken(machine.name))
            else:
                room.report_fixed(machine.name)
        check_promises(room, flats, days)
        assert held - handed_back == sum(len(m.bookings) for m in room.machines), "a booking vanished"
    return room
```

The last assertion is the one that catches the worst bug: a booking that disappears. Every booking ever placed must be on a machine, or cancelled, or handed back to be reported. If a change to `report_broken` ever drops a booking without returning it, a resident would turn up to find someone else's washing in the machine, and this line fails within a few dozen steps. Run it with a few hundred seeds and it explores more orderings than a person could write by hand.

The concurrency test is different, because a race may not show up on every run. Make it likely by slowing down `is_free` in a test-only machine, so that two threads are almost certain to check before either takes. Without `LockedRoom`, the race then shows up on every run, mostly as refusals from `take`; with it, every request gets a clean answer, a machine or `None`, and nothing clashes. A test that proves the danger is real is what stops a well-meaning colleague from removing the lock later because "it never seems to matter".

## Interview questions

**Why does the room, not the machine, enforce the daily limit?**
Because no machine can see all of a flat's bookings. Machine A knows about 2A's booking on A, but not about 2A's booking on C. The promise has to live with the object that sees everything it depends on.

**Why return `None` for a full room instead of raising an exception?**
Because a full room is an ordinary answer, and the caller should handle it every time, usually by showing other times. Exceptions are for a caller who broke a rule, such as booking a third time, and who should have checked or been stopped earlier.

**What if two residents book the last machine at the same instant?**
In one process, a lock makes each `book` call run alone, so the second sees the machine taken and gets `None`. With several servers and a database, the transaction makes check-and-take atomic, and a uniqueness constraint on machine-hours makes a clash impossible even if the code is wrong.

**How would you store this in a database?**
A table of bookings, a table of machine-hours keyed by machine, day and hour, and an allowance per flat and day with a check constraint, all changed in one transaction. Store the reference as the booking's key so it survives moves between machines.

**What happens to bookings that cannot be moved after a breakdown?**
They are removed from the room and returned to the caller, which tells the residents. They are not kept anywhere as "orphans", because a booking with no machine would break the promise that every booking is on a machine.

## Try it

1. Add a waiting list for a full slot. Which class owns it?
2. Residents want the same slot every week. Do you store one repeating booking or many separate ones?
3. The association wants no flat to book more than six hours in a week. Where does that rule go?

### Worked answers

**1. A waiting list.** The room owns it, because offering a freed slot needs everything the room knows: which machines are free, and whether the waiting flat is still within its limit. A flat joins the list for a day and slot. When a slot frees up, through a cancellation or a repair, the room looks at the waiting entries for that day in the order they joined, and for each one asks the normal question: is a machine free for that slot, and is the flat under its limit *now*? The first entry that passes is booked through the ordinary `book` path, so every rule still applies, and the room returns the new booking so that the app can tell the resident. Two decisions are worth raising in an interview. Should a freed slot be booked automatically, or offered for fifteen minutes? Offering is kinder to someone who has changed plans, but needs a hold that expires, which is a small state machine of its own. And should waiting entries be limited? The daily limit still holds when a booking is made, but a flat that joins ten waiting lists crowds everyone else out of every freed slot. Allowing two waiting entries a day per flat, counted like bookings, keeps the queue fair.

**2. Repeating bookings.** Store the rule once, for example "flat 4D, Tuesdays, 18–20, starting 3 March", and create ordinary bookings from it for the coming week, when the week opens. A single repeating booking that is never turned into real bookings makes every question harder: "is a machine free on 17 March?" means checking single bookings and every repeating rule, and cancelling one Tuesday needs a list of exceptions. Creating real bookings a week ahead keeps the room's code unchanged, and a holiday is just one cancellation. The cost is that a repeating booking can lose its slot if somebody else booked it first; the association has to decide whether repeating bookings are placed before the week opens to everyone, which is a fairness question to ask, not to assume.

**3. Six hours a week.** It is a promise that spans machines and days, so it belongs to the room, next to the daily limit. It needs the dates of a week, so the day labels in this chapter's listing would become real dates. Then `book` checks it in the same place as the daily limit: count the hours of the flat's bookings in that week, add the new one, and refuse if the total is over six. Like the daily limit, it is counted, not stored.

## Summary

Start by agreeing the rules, and notice which answers shape the design: "any free machine" means something must look across all machines, and "weekends are full" means the daily limit is how a scarce resource is shared. List the promises and give each to the object that has the information to keep it: a machine keeps its own bookings from clashing, and the room keeps the promises that span machines, such as the daily limit, unique references, and the rule that no booking vanishes. Make the room the only way in, so no change can go around it.

Distinguish normal outcomes from broken rules: a full room returns `None`, a third booking raises. Return the bookings that could not be moved rather than sending messages, and count derived numbers such as the allowance rather than storing them. When requests can arrive together, close the gap between check and act: a lock in one process, a transaction and constraints in a database. Finally, test with random sequences that check every promise after every step, because that is how you find the orderings nobody thought to write down.
