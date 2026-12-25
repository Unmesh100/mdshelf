# 08. A Shared Laundry Room

A block of flats has a few washing machines, and residents book them. It sounds trivial, and that makes it a good exercise. You can finish it, and the interesting decisions still turn up.

This is the first of three chapters that each follow one design all the way. The ideas of Chapters 1 to 6 are assumed and pointed to, so the space goes to what happens when they meet: a first version that would do for an interview, then six rounds of requests from the people who live with it, then storage, races, a move from one set of tables to another, and the mornings when it went wrong.

## How to read this chapter

| Part | Sections | What you get |
| --- | --- | --- |
| The interview answer | from "Agree on the rules" to "Alternatives rejected" | a room and its machines, complete and small, in Python and TypeScript |
| Growing up | versions two to seven, and what each cost | machines named on arrival, the clock, dryers, a waiting list, a fair draw, standing orders |
| Under pressure | from "Two residents at the same moment" to "Changing the tables while people book" | threads, transactions, repeated requests, moving live data and moving it back |
| In the building | from "What the app asks" to "Edge cases" | messages, the paper sheet, privacy, three invented incidents |
| Judgement | from "Extensions" to the end | what to leave out, tests, two mock interviews, questions and exercises |

On a first reading, take the interview answer and version two, then try exercises 1, 4 and 6, which need nothing else. On a second, read the other versions in order, because each one breaks something in the one before. The night before an interview, read "Who does what?", "Two residents at the same moment", the first mock interview and the questions. All the code is one program, so later listings use names from earlier ones.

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

### Four questions that were not asked

The candidate did well, and still left gaps. Nobody mentioned the time of day at which any of this happens, how far ahead people may book, what a resident should do when the answer is "full", or whether the three-hour slot that the screen shows as free can really be had. In an interview that is fine as long as you say so: "I'm assuming that bookings are for later today or for the coming days, and I'd like to come back to the clock." Writing the assumption down costs one line. Each of the four comes back later in this chapter as a version of its own, and each time the first design has to give a little.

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

Keep an eye on the first row of the table. "Bookings on one machine never clash" looks like the safest line in the design, and it is the one that version two will take away from its owner.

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

`Machine` keeps its list private. Outside code can read `bookings`, but receives a copy, so nobody can append a clashing booking behind the machine's back. `take` checks again even though the room has just asked `is_free`. That looks redundant, but the machine's promise then holds whoever calls it. `break_down` does two things that must happen together: the machine stops working and empties itself, so there is no moment when a broken machine holds bookings.

`LaundryRoom.book` checks the rules in order, from the cheapest to the most expensive: the shape of the slot, the opening hours, the length, and then the flat's allowance, which needs a look at every machine. Only when all four pass does it make a booking and try to place it. A reference is used up only when a booking is placed, so references run 1, 2, 3 with no gaps, which makes them easy to read out over the phone.

`_place` is shared by booking and by moving. When a machine breaks, its bookings go through `_place`, not `book`, because moving is not booking again. The booking keeps its reference, and the resident's choices are not checked a second time; if the residents' association has shortened the opening hours since the booking was made, the broken machine is not the moment to enforce that.

`cancel` returns `None` for a reference that no longer exists, and raises only when a flat tries to cancel someone else's booking. The difference is deliberate. A booking can be gone for innocent reasons: the resident pressed "cancel" twice on a slow connection, or the booking was handed back after a breakdown and the message has not yet arrived. Both should end quietly with the booking gone. Cancelling another flat's booking is never innocent.

One thing here is a small mistake, and it is worth finding before you read on. What does a resident need in order to cancel, and what does `book` give her? She needs the reference. She gets the name of a machine. The app has to call `bookings_for` straight afterwards and guess which entry is the new one. It works, because the newest booking has the highest reference, but a method that makes something should hand back the thing it made. Version three puts this right, at a price: every caller has to change.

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

Read that again with a clock in your hand. It is noon. The room has just told 3B that there is no machine for a wash that finished two hours ago, and it has carefully moved 1C's washing, which has been dry since the end of the morning, to machine C. The room has no clock in this version, so it treats every booking as something still to come. In an interview, say so before the interviewer does. Version three repairs it, and it takes more than the one-line filter that most people propose.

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
| `Washer` and `Dryer` subclasses | looks like modelling the real world | they would differ in no behaviour; a `kind` field, or a pool for each kind, is enough |
| The room sends messages itself | one call does everything | ties the room to one way of telling people, and to a network that tests do not have |
| A `Resident` class with a list of bookings | residents feel central | the bookings would live in two places, and could disagree |

One row in that table is about to turn round. The first alternative was thrown out because nobody would own the no-clash promise. Version two keeps one central list after all, and the promise has an owner, because it becomes a different promise.

## Version two: a machine free every hour, and nowhere to wash

Say that the block is called Tannery Court, and that the room above replaced a sheet of paper on the basement door. The building and everybody in it are invented. Three weeks later the interviewer, who now speaks for the residents' association, has a complaint.

**Interviewer:** Flat 6B wanted a machine on Saturday from two to five, for a duvet. The app showed one machine free at two, one at three and one at four. When he pressed "book" it said that the room was full.
**Candidate:** Could the screen have been out of date?
**Interviewer:** He tried for ten minutes. Always one free, always full.
**Candidate:** Do you have that day's bookings?

She does. Five were made before his, in this order, and the room gave each one the first machine that was free.

| Ref | Flat | Hours | Machine |
| --- | --- | --- | --- |
| 1 | 5B | 12–14 | A |
| 2 | 7D | 13–15 | B |
| 3 | 9A | 15–17 | A |
| 4 | 2C | 16–18 | B |
| 5 | 8B | 14–16 | C |

At 14:00 the free machine is A. At 15:00 it is B, and at 16:00 it is C. No machine is free for all three hours, so `book` is right to say "full", and `free_hours` is right to show one machine free in each. Both methods do what they promise, and together they mislead: 6B reads the row of ones as "I can wash here", because what else would it be for?

![Two timelines of the same five bookings. Above, as the room placed them: A is free at two, B at three, C at four, and a booking from two to five fits nowhere. Below, the same five placed on A and B alone, with C free all afternoon](08-fragments.svg)
<p align="center">Figure 3: the same five bookings leave room for a duvet, or do not, depending on who was sent where</p>

The lower half of the figure is the annoying part. Two machines are enough for those five bookings, one starting as another ends. The room could not know that when it placed 9A on machine A, since 8B had not asked yet.

Three repairs come to mind. The display could show only starts that work, which is honest and leaves the duvet dirty. The room could reshuffle bookings when it needs a gap, and then tell 8B that machine C is now machine A. Or the candidate can ask one more question.

**Candidate:** When does a resident need to know which machine is hers?
**Interviewer:** When she's standing in front of it with a basket, I suppose.
**Candidate:** Then I'd like to stop telling her earlier. A booking promises *a* machine from two to five. Which one is decided when she arrives, by the screen next to the door.

### The promise changes hands

If no booking has a machine beforehand, "bookings on one machine never clash" has nothing left to hold on to. Something else must be promised instead, and it had better be enough. The new promise is about hours: *in no hour are there more bookings than working machines*.

Is that enough? It says nothing about anybody getting a single machine for the whole of three hours, and the complaint shows that a free machine in every hour is not the same as one machine for all of them. The argument has to be made.

Take the moment when somebody arrives for a booking, at some hour that it covers. Call that hour $h$. Which machines are occupied? Exactly those that were given to other bookings that also cover $h$, one each. Bookings that cover $h$ and have not turned up yet occupy nothing. By the promise, the bookings that cover $h$ number at most as many as the working machines, and hers is one of them. So the others occupy at least one machine too few to fill the room, and there is a machine for her.

Will she keep it to the end? A machine is only ever given away in an hour when no running booking has it. So nobody is sent to hers before her last hour is over. That is the whole proof, and two things in it are worth pointing at. It never uses the order in which people arrive: 8B may come forty minutes late and after 6B, and the argument is the same. And it never needs anything to *happen* at the full hour, so no timer has to go off at two o'clock to hand out machines.

What the first version did differently was to name machines in the order in which people *asked*. Going through them in the order in which they *start* would have worked too. The next listing does that for a whole day at once. It is useful on its own, for printing a list, and it will return in two unexpected places.

### Python
```python
def name_in_order(bookings, names):
    """Give all the bookings of one day a machine, in the order in which they start. Returns ref -> name."""
    free_from = dict.fromkeys(names, 0)
    given = {}
    for booking in sorted(bookings, key=lambda b: (b.start, b.ref)):
        name = next((name for name in names if free_from[name] <= booking.start), None)
        if name is None:
            raise ValueError(f"more bookings than machines at {booking.start}:00")
        free_from[name] = booking.end
        given[booking.ref] = name
    return given
```

### TypeScript
```typescript
/** Give all the bookings of one day a machine, in the order in which they start. Returns ref to name. */
function nameInOrder(bookings: readonly Booking[], names: readonly string[]): Map<number, string> {
  const freeFrom = new Map(names.map((name) => [name, 0]));
  const given = new Map<number, string>();
  for (const { ref, start, end } of [...bookings].sort((a, b) => a.start - b.start || a.ref - b.ref)) {
    const name = names.find((candidate) => (freeFrom.get(candidate) ?? 0) <= start);
    if (name === undefined) throw new Error(`more bookings than machines at ${start}:00`);
    freeFrom.set(name, end);
    given.set(ref, name);
  }
  return given;
}
```

Give it the five bookings and 6B's, and it finds A, B, A and C for the ones that start at 12, 13 and 14, and B and A for the last two. It raises an error only when some hour really holds more bookings than there are machines, by the same argument as above. In the language of graphs, these are intervals to be coloured so that overlapping ones differ, and for intervals the number of colours needed is the largest number that overlap at one point. That is a special property of intervals. The first mock interview shows how easily it is lost.

### The pool

The class that keeps the new promise is not a machine and not the whole room. It is a *pool*: some machines that are as good as each other.

### Python
```python
def hour_at(day, hour):
    """A whole hour as text, such as "2027-03-06T09". These texts sort in the order of time."""
    return f"{day}T{hour:02d}"


def hours_of(booking):
    return [hour_at(booking.day, hour) for hour in range(booking.start, booking.end)]


def covers(booking, hour):
    day, clock = hour.split("T")
    return booking.day == day and booking.start <= int(clock) < booking.end


class Pool:
    """Machines that are as good as each other. A booking gets its hours now and its machine on arrival."""

    def __init__(self, names):
        if not names or len(set(names)) != len(names):
            raise ValueError("a pool needs at least one machine, each with its own name")
        self.names = tuple(names)
        self._bookings = {}    # ref -> Booking
        self._machine_of = {}  # ref -> machine name, once somebody has come to use it
        self._out = {}         # machine name -> (since, until), while it is out of use

    @property
    def bookings(self):
        return tuple(self._bookings.values())

    def working(self, hour):
        out = {name for name, (since, until) in self._out.items() if since <= hour < until}
        return [name for name in self.names if name not in out]

    def spare(self, hour):
        """How many more bookings this hour can take."""
        return len(self.working(hour)) - sum(covers(b, hour) for b in self.bookings)

    def fits(self, booking):
        return all(self.spare(hour) > 0 for hour in hours_of(booking))

    def add(self, booking):
        if booking.ref in self._bookings or not self.fits(booking):
            raise ValueError(f"booking {booking.ref} cannot be added")
        self._bookings[booking.ref] = booking

    def get(self, ref):
        return self._bookings.get(ref)

    def remove(self, ref):
        self._machine_of.pop(ref, None)
        return self._bookings.pop(ref, None)

    def machine_for(self, ref, hour):
        """The machine for a booking that covers this hour, chosen the first time anybody asks."""
        booking = self.get(ref)
        if booking is None or not covers(booking, hour):
            return None
        if ref not in self._machine_of:
            busy = {self._machine_of.get(b.ref) for b in self.bookings if covers(b, hour)}
            self._machine_of[ref] = next(name for name in self.working(hour) if name not in busy)
        return self._machine_of[ref]

    def take_out(self, name, since, until, gives_way=lambda booking: booking.ref):
        """Stop using a machine from this hour. Returns the bookings that no longer fit, now removed."""
        if name not in self.names:
            raise ValueError(f"no machine called {name}")
        self._out[name] = (since, until)
        interrupted = [b.ref for b in self.bookings if covers(b, since) and self._machine_of.get(b.ref) == name]
        for ref in interrupted:
            del self._machine_of[ref]
        lost = []
        for hour in sorted({h for b in self.bookings for h in hours_of(b)}):
            if self.spare(hour) < 0:  # one machine fewer, so at most one booking too many
                movable = [b for b in self.bookings if covers(b, hour) and b.ref not in self._machine_of]
                lost.append(self.remove(max(movable, key=gives_way).ref))
        for ref in interrupted:
            self.machine_for(ref, since)  # still here: it goes on at another machine
        return lost

    def bring_back(self, name):
        self._out.pop(name, None)

    def shorten(self, ref, end):
        """Give back the hours from `end` on. A booking of no hours still counts as a booking."""
        self._bookings[ref] = self._bookings[ref]._replace(end=end)

    def has_arrived(self, ref):
        return ref in self._machine_of
```

### TypeScript
```typescript
/** A whole hour as text, such as "2027-03-06T09". These texts sort in the order of time. */
const hourAt = (day: string, hour: number): string => `${day}T${String(hour).padStart(2, "0")}`;

const hoursOf = ({ day, start, end }: Slot): string[] =>
  Array.from({ length: end - start }, (_, i) => hourAt(day, start + i));

const covers = (slot: Slot, hour: string): boolean =>
  hourAt(slot.day, slot.start) <= hour && hour < hourAt(slot.day, slot.end);

class Pool {
  // Machines that are as good as each other. A booking gets its hours now and its machine on arrival.
  readonly names: readonly string[];
  private readonly byRef = new Map<number, Booking>();
  private readonly machineOf = new Map<number, string>(); // ref to machine, once somebody has come to use it
  private readonly out = new Map<string, { since: string; until: string }>(); // while it is out of use

  constructor(names: readonly string[]) {
    if (names.length === 0 || new Set(names).size !== names.length) {
      throw new Error("a pool needs at least one machine, each with its own name");
    }
    this.names = [...names];
  }

  get bookings(): readonly Booking[] {
    return [...this.byRef.values()];
  }

  working(hour: string): string[] {
    return this.names.filter((name) => {
      const out = this.out.get(name);
      return out === undefined || hour < out.since || hour >= out.until;
    });
  }

  /** How many more bookings this hour can take. */
  spare(hour: string): number {
    return this.working(hour).length - this.bookings.filter((b) => covers(b, hour)).length;
  }

  fits(slot: Slot): boolean {
    return hoursOf(slot).every((hour) => this.spare(hour) > 0);
  }

  add(booking: Booking): void {
    if (this.byRef.has(booking.ref) || !this.fits(booking)) throw new Error(`booking ${booking.ref} cannot be added`);
    this.byRef.set(booking.ref, booking);
  }

  get(ref: number): Booking | undefined {
    return this.byRef.get(ref);
  }

  remove(ref: number): Booking | undefined {
    const booking = this.byRef.get(ref);
    this.machineOf.delete(ref);
    this.byRef.delete(ref);
    return booking;
  }

  /** The machine for a booking that covers this hour, chosen the first time anybody asks. */
  machineFor(ref: number, hour: string): string | null {
    const booking = this.get(ref);
    if (booking === undefined || !covers(booking, hour)) return null;
    const known = this.machineOf.get(ref);
    if (known !== undefined) return known;
    const busy = new Set(this.bookings.filter((b) => covers(b, hour)).map((b) => this.machineOf.get(b.ref)));
    const name = this.working(hour).find((candidate) => !busy.has(candidate));
    if (name === undefined) throw new Error("more bookings than machines"); // the proof says never
    this.machineOf.set(ref, name);
    return name;
  }

  /** Stop using a machine from this hour. Returns the bookings that no longer fit, now removed. */
  takeOut(name: string, since: string, until: string, givesWay = (b: Booking): number => b.ref): Booking[] {
    if (!this.names.includes(name)) throw new Error(`no machine called ${name}`);
    this.out.set(name, { since, until });
    const interrupted = this.bookings.filter((b) => covers(b, since) && this.machineOf.get(b.ref) === name);
    for (const { ref } of interrupted) this.machineOf.delete(ref);
    const lost: Booking[] = [];
    for (const hour of [...new Set(this.bookings.flatMap(hoursOf))].sort()) {
      if (this.spare(hour) >= 0) continue; // one machine fewer, so at most one booking too many
      const movable = this.bookings.filter((b) => covers(b, hour) && !this.machineOf.has(b.ref));
      const loser = movable.reduce((worst, b) => (givesWay(b) > givesWay(worst) ? b : worst));
      this.remove(loser.ref);
      lost.push(loser);
    }
    for (const { ref } of interrupted) this.machineFor(ref, since); // still here: it goes on at another machine
    return lost;
  }

  bringBack(name: string): void {
    this.out.delete(name);
  }

  /** Give back the hours from `end` on. A booking of no hours still counts as a booking. */
  shorten(ref: number, end: number): void {
    const booking = this.byRef.get(ref);
    if (booking !== undefined) this.byRef.set(ref, { ...booking, end });
  }

  hasArrived(ref: number): boolean {
    return this.machineOf.has(ref);
  }
}
```

`hour_at` writes an hour as text, `2027-03-06T14`. Such texts sort in the order of time as long as the date is written year first with two digits for month and day, so "from this hour until that one" becomes a comparison of two strings. That will matter more when the clock arrives.

`spare` is the promise in one line: machines that work in this hour, minus bookings that cover it. `fits` asks it for every hour of a booking, and `add` refuses whatever does not fit. A slot now fits exactly when each of its hours shows at least one free machine, so the row of numbers on the screen has become true in the sense in which 6B read it.

`machine_for` is the arrival. It looks up the machine if there already is one, so asking twice gives the same answer, and otherwise takes the first working machine that no running booking has. Nothing in it can fail while the promise holds, and the TypeScript version says so where the compiler insists on an answer for the impossible case.

### When a machine breaks, somebody has to be chosen

In version one, the bookings that lost their place after a breakdown were those that happened to be on the broken machine. Nobody had chosen them. In the pool, a booking for this evening is not on any machine, so when B breaks there may be three bookings for an hour with two machines, and *one of them has to go*. Which?

**Candidate:** This decision was there all along. The first version made it by accident.
**Interviewer:** Then the last one to book should give way. They've had the slot for the shortest time.
**Candidate:** And somebody whose washing is already turning in machine A?
**Interviewer:** You can't take a machine away from someone who's using it.
**Candidate:** Until when do we clear the bookings? Today the room empties the broken machine for good. If B breaks on a Saturday, next Friday's booking goes too.
**Interviewer:** The caretaker usually knows when the engineer is coming.

So `take_out` receives the time from which the machine is out and the time when it is expected back, and touches nothing beyond that. It goes through the hours in order and, wherever there are more bookings than machines, removes the newest one that nobody has turned up for. The rule is a parameter, `gives_way`, because the association will change its mind; Chapter 4, Rules You Can Swap, has plenty to say about rules that rank people. The person who was using the broken machine is a special case. Her booking loses its machine, competes like the ones that have not begun, and if it survives she is sent to another machine at once.

If all three machines were running, there is no other machine, and the interrupted booking is the only one in that hour that has no machine, so it is the one that goes. That follows from the loop without being mentioned in it.

![Bookings stacked by the hour against a line that shows the working machines. Before, six bookings reach the line of three between two and five. After B breaks at one, the line drops to two until six, and booking 6, the newest, falls out](08-heights.svg)
<p align="center">Figure 4: a breakdown lowers the line; wherever the stack is higher than the line, the newest booking gives way</p>

In the figure, B breaks just after 13:00 with 7D's washing in it, and the engineer is expected at 18:00. The hours from 14 to 17 now hold three bookings for two machines. The newest is 6B's duvet. One removal settles all three hours. 7D is told to carry on with machine C.

### What did it buy?

It is tempting to say "a lot". Here is a way to find out. The function sends the same invented requests to both designs: a day of one to three-hour washes, most of them wanted around noon.

```python
import random
from collections import Counter


def one_saturday(seed, requests):
    """The same invented requests to a room that names machines at once and to a pool that waits."""
    rng = random.Random(seed)
    room, pool = LaundryRoom([Machine(name) for name in "ABC"], opens=7, closes=22), Pool("ABC")
    seen = Counter()
    for ref in range(1, requests + 1):
        hours = rng.randint(1, 3)
        start = min(22 - hours, max(7, round(rng.gauss(12, 3.5))))
        booking = Booking("sat", start, start + hours, f"flat {ref}", ref)
        by_the_hour = min(room.free_hours("sat")[hour] for hour in range(start, start + hours))
        in_room = room.book(booking.flat, "sat", start, start + hours) is not None
        if pool.fits(booking):
            pool.add(booking)
            seen["hours in the pool"] += hours
        seen["hours in the room"] += hours * in_room
        seen["full, one free every hour"] += not in_room and by_the_hour > 0
        seen["full"] += not in_room
    return seen
```

Averages over 300 invented Saturdays:

| Requests in a day | Hours washed, machine named at once | Hours washed, named on arrival | Told "full" | of these, with a machine free in every hour |
| --- | --- | --- | --- | --- |
| 10 | 17.6 | 17.8 | 0.9 | 0.1 |
| 20 | 26.8 | 27.3 | 5.7 | 0.4 |
| 30 | 31.3 | 31.9 | 12.9 | 0.6 |
| 40 | 34.0 | 34.5 | 21.0 | 0.7 |

The gain in washing is half an hour a day, on a day when three machines run for some thirty. If somebody had proposed this change in order to get more out of the machines, the right answer would have been no. What does change is the last column: on a busy Saturday, about every second time, somebody like 6B is told something that the screen contradicts. That stops completely.

Breakdowns come out much the same as well. Take the days with twenty requests, give both designs exactly the bookings that the first one had accepted, with the running ones on the same machines, and let B fail at noon for the rest of the day. The first design hands back 2.2 bookings on average, and the pool 2.1 when the newest gives way. If the pool removes the booking that *ends last* instead, it is 1.9. Exercise 4 asks why that rule can never lose more bookings than any other, and why the association might still not want it.

So the case for version two rests on being understandable. The screen, the booking and the breakdown all follow from one sentence about hours. The database will like it too: later in the chapter, a loop over machines with savepoints shrinks to one statement.

It costs something. Nobody can be told on Friday "you have machine B", and an old gentleman on the second floor, who has always used B because it stands next to the bench, is unhappy. Somebody must ask at the door, so there has to be a screen in the basement, or a signal for the phones. And both classes of version one are gone. `Machine` has no job left: a machine is a name again.

## Version three: the room learns the time

**Interviewer:** Three things this week, and I think they're one thing. People can book last Tuesday. They can cancel a wash after they've done it, and get their allowance back. And they book months ahead: 10A has every Saturday until Christmas.
**Candidate:** They are one thing: the room doesn't know what time it is. How far ahead should people be able to book?
**Interviewer:** The coming week. It opens on Saturday morning at seven, when everybody's at home.
**Candidate:** Monday to Sunday?
**Interviewer:** Yes.
**Candidate:** It's twenty past nine and machine C is empty. May I book from nine to eleven and lose the twenty minutes?
**Interviewer:** Why not? If you're standing there.
**Candidate:** And if I've booked until eleven and I'm done at ten?
**Interviewer:** It would be nice if you told us.

The rules about time are not the pool's business. A pool knows machines and hours. Who may book, how much, how far ahead and until when are the rules of the *house*, and in version one they sat in `LaundryRoom`. They move to a new object in front of the pool, the *desk*, which is the only way in from now on.

How does the desk know the time? It is told. Every method that depends on the time takes `now` as an argument, as Chapter 1, Start From Behaviour, recommends, so a test can ask what happens on Saturday at 06:59 without waiting for Saturday. `now` is text again, `2027-03-06T09:20`, in the *building's* local time. It is made in one place, at the outer edge, from the server's clock and the building's time zone. A mistake in that one place comes up again under "Three bad mornings".

The comparison `hour_at(day, start) <= now` deserves a second look, because it compares `2027-03-06T09` with `2027-03-06T09:20`. A text that is the beginning of another sorts before it, so nine o'clock is earlier than 09:20, and also counts as reached at `09:00` exactly. The tests pin both down.

### Python
```python
from dataclasses import dataclass
from datetime import date, datetime, timedelta


class Refused(ValueError):
    """The request breaks a house rule. `rule` is for programs, the message is for the resident."""

    def __init__(self, rule, words):
        super().__init__(words)
        self.rule = rule


def is_date(text):
    try:
        return date.fromisoformat(text).isoformat() == text
    except ValueError:
        return False


@dataclass(frozen=True)
class HouseRules:
    opens: int = 7
    closes: int = 22
    longest: int = 3        # hours of washing in one booking
    washes_a_day: int = 2
    week_opens: int = 7     # from this hour on Saturday, the next week can be booked
    longest_dry: int = 2    # used from version four on
    in_the_basket: int = 1  # hours that wet washing may wait for a dryer
    grace: int = 15         # minutes to turn up; used from version five on

    def last_day(self, now):
        """The last day that can be booked: this Sunday or, from Saturday morning on, the next."""
        today = date.fromisoformat(now[:10])
        sunday = today + timedelta(days=6 - today.weekday())
        opened = now >= hour_at((sunday - timedelta(days=1)).isoformat(), self.week_opens)
        return (sunday + timedelta(days=7 if opened else 0)).isoformat()


class Load(NamedTuple):
    """What a flat has booked: a wash and, from version four on, perhaps a dry. One ref for both."""
    wash: Booking
    dry: Booking | None = None


class Desk:
    """The only way in. It knows the rules and is told the time; each pool knows its machines."""

    def __init__(self, washers, rules=HouseRules(), dryers=None):
        self.rules, self.washers, self.dryers = rules, washers, dryers
        self._pools = [washers, dryers] if dryers else [washers]
        self._next_ref = 1

    def check_slot(self, day, start, end, now, dry=0):
        rules = self.rules
        if not (type(start) is int and type(end) is int and start < end and is_date(day)):
            raise Refused("shape", "a slot is a date and whole hours, and must end after it starts")
        if start < rules.opens or end > rules.closes:
            raise Refused("hours", f"the room is open from {rules.opens} to {rules.closes}")
        if end - start > rules.longest or dry not in range(rules.longest_dry + 1):
            raise Refused("length", f"at most {rules.longest} hours of washing and {rules.longest_dry} of drying")
        if hour_at(day, start) < now[:13]:
            raise Refused("past", "that time has gone")
        if day > rules.last_day(now):
            raise Refused("early", f"bookings are open until {rules.last_day(now)}")

    def washes_of(self, flat, day):
        return sorted((b for b in self.washers.bookings if b.flat == flat and b.day == day), key=lambda b: b.start)

    def book(self, flat, day, start, end, now, dry=0):
        """Return the Load, or None if there is no room for all of it."""
        self.check_slot(day, start, end, now, dry)
        if len(self.washes_of(flat, day)) >= self.rules.washes_a_day:
            raise Refused("limit", "this flat has used its bookings for the day")
        load = Load(Booking(day, start, end, flat, self._next_ref))
        if dry:
            load = load._replace(dry=self._dry_after(load.wash, dry))
        if not self.washers.fits(load.wash) or (dry and load.dry is None):
            return None
        self.washers.add(load.wash)
        if load.dry:
            self.dryers.add(load.dry)
        self._next_ref += 1
        if hour_at(day, start) == now[:13]:
            self.washers.machine_for(load.wash.ref, now[:13])  # booking the running hour is arriving
        return load

    def _dry_after(self, wash, hours):
        """The first dryer slot of that length that starts soon enough after the wash, or None."""
        for start in range(wash.end, wash.end + self.rules.in_the_basket + 1):
            dry = wash._replace(start=start, end=start + hours)
            if self.dryers and dry.end <= self.rules.closes and self.dryers.fits(dry):
                return dry
        return None

    def load(self, ref):
        wash = self.washers.get(ref)
        return wash and Load(wash, self.dryers.get(ref) if self.dryers else None)

    def _own(self, flat, ref):
        load = self.load(ref)
        if load and load.wash.flat != flat:
            raise Refused("owner", "a flat can change only its own bookings")
        return load

    def cancel(self, flat, ref, now):
        """Remove a load that has not begun and return it. None if it is already gone."""
        load = self._own(flat, ref)
        if load and hour_at(load.wash.day, load.wash.start) <= now:
            raise Refused("begun", "it has begun: finish early instead")
        for pool in self._pools if load else []:
            pool.remove(ref)
        return load

    def machine_for(self, flat, ref, now):
        """What the screen in the basement says when a resident arrives. None if nothing of theirs is on."""
        self._own(flat, ref)
        return next((name for pool in self._pools if (name := pool.machine_for(ref, now[:13]))), None)

    def finish(self, flat, ref, now):
        """Give back the hours that have not begun. The load still counts for the day."""
        self._own(flat, ref)
        for pool in self._pools:
            part = pool.get(ref)
            if part and covers(part, now[:13]):
                pool.shorten(ref, int(now[11:13]) + 1)

    def report_broken(self, name, now, until):
        """Returns what had to give way, as ("wash" or "dry", booking) pairs."""
        if until <= now[:13]:
            raise ValueError("say when the machine is expected back")
        pool = self._pool_of(name)
        lost = []
        for booking in pool.take_out(name, now[:13], until):
            lost.append(("wash" if pool is self.washers else "dry", booking))
            if pool is self.washers and self.dryers and self.dryers.get(booking.ref):
                lost.append(("dry", self.dryers.remove(booking.ref)))
        return lost

    def report_fixed(self, name):
        self._pool_of(name).bring_back(name)

    def _pool_of(self, name):
        for pool in self._pools:
            if name in pool.names:
                return pool
        raise ValueError(f"no machine called {name}")

    def free_hours(self, day):
        return {hour: self.washers.spare(hour_at(day, hour)) for hour in range(self.rules.opens, self.rules.closes)}

    def release_no_shows(self, now):
        """Washes that nobody came for give back all their hours, and the dryer."""
        missing = [b for b in self.washers.bookings if covers(b, now[:13]) and not self.washers.has_arrived(b.ref)
                   and now >= f"{hour_at(b.day, b.start)}:{self.rules.grace:02d}"]
        for booking in missing:
            self.washers.shorten(booking.ref, booking.start)
            if self.dryers:
                self.dryers.remove(booking.ref)
        return missing

    def tidy(self, now):
        """Forget the days that are over. Today stays: the daily limit is counted from it."""
        for pool in self._pools:
            for booking in pool.bookings:
                if booking.day < now[:10]:
                    pool.remove(booking.ref)
```

### TypeScript
```typescript
type Rule = "shape" | "hours" | "length" | "past" | "early" | "limit" | "owner" | "begun" | "waiting" | "standing";

class Refused extends Error {
  // The request breaks a house rule. `rule` is for programs, the message is for the resident.
  readonly rule: Rule;
  constructor(rule: Rule, words: string) {
    super(words);
    this.rule = rule;
  }
}

/** Moves a date such as "2027-03-06" by some days. Refuses text that is no date. */
function addDays(day: string, days: number): string {
  const date = new Date(day + "T00:00:00Z");
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day) throw new Error(`${day} is not a date`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function isDate(text: string): boolean {
  try {
    return addDays(text, 0) === text;
  } catch {
    return false;
  }
}

const HOUSE_RULES = {
  opens: 7,
  closes: 22,
  longest: 3, // hours of washing in one booking
  washesADay: 2,
  weekOpens: 7, // from this hour on Saturday, the next week can be booked
  longestDry: 2, // used from version four on
  inTheBasket: 1, // hours that wet washing may wait for a dryer
  grace: 15, // minutes to turn up; used from version five on
};
type HouseRules = Readonly<typeof HOUSE_RULES>;

/** The last day that can be booked: this Sunday or, from Saturday morning on, the next. */
function lastDay(now: string, rules: HouseRules): string {
  const today = now.slice(0, 10);
  const weekday = (new Date(today + "T00:00:00Z").getUTCDay() + 6) % 7; // 0 is Monday
  const sunday = addDays(today, 6 - weekday);
  const opened = now >= hourAt(addDays(sunday, -1), rules.weekOpens);
  return addDays(sunday, opened ? 7 : 0);
}

// What a flat has booked: a wash and, from version four on, perhaps a dry. One ref for both.
type Load = Readonly<{ wash: Booking; dry: Booking | null }>;
type Lost = Readonly<{ what: "wash" | "dry"; booking: Booking }>;

class Desk {
  // The only way in. It knows the rules and is told the time; each pool knows its machines.
  readonly rules: HouseRules;
  readonly washers: Pool;
  readonly dryers: Pool | null;
  private readonly pools: readonly Pool[];
  private nextRef = 1;

  constructor(washers: Pool, rules: HouseRules = HOUSE_RULES, dryers: Pool | null = null) {
    this.rules = rules;
    this.washers = washers;
    this.dryers = dryers;
    this.pools = dryers === null ? [washers] : [washers, dryers];
  }

  checkSlot({ day, start, end }: Slot, now: string, dry = 0): void {
    const { opens, closes, longest, longestDry } = this.rules;
    if (!(Number.isInteger(start) && Number.isInteger(end) && start < end && isDate(day))) {
      throw new Refused("shape", "a slot is a date and whole hours, and must end after it starts");
    }
    if (start < opens || end > closes) throw new Refused("hours", `the room is open from ${opens} to ${closes}`);
    if (end - start > longest || !(Number.isInteger(dry) && dry >= 0 && dry <= longestDry)) {
      throw new Refused("length", `at most ${longest} hours of washing and ${longestDry} of drying`);
    }
    if (hourAt(day, start) < now.slice(0, 13)) throw new Refused("past", "that time has gone");
    const last = lastDay(now, this.rules);
    if (day > last) throw new Refused("early", `bookings are open until ${last}`);
  }

  washesOf(flat: string, day: string): Booking[] {
    return this.washers.bookings.filter((b) => b.flat === flat && b.day === day).sort((a, b) => a.start - b.start);
  }

  /** Return the Load, or null if there is no room for all of it. */
  book({ flat, day, start, end }: Request, now: string, dryHours = 0): Load | null {
    this.checkSlot({ day, start, end }, now, dryHours);
    if (this.washesOf(flat, day).length >= this.rules.washesADay) {
      throw new Refused("limit", "this flat has used its bookings for the day");
    }
    const wash: Booking = { day, start, end, flat, ref: this.nextRef };
    const dry = dryHours > 0 ? this.dryAfter(wash, dryHours) : null;
    if (!this.washers.fits(wash) || (dryHours > 0 && dry === null)) return null;
    this.washers.add(wash);
    if (dry !== null) this.dryers?.add(dry);
    this.nextRef += 1;
    const hour = now.slice(0, 13);
    if (hourAt(day, start) === hour) this.washers.machineFor(wash.ref, hour); // booking the running hour is arriving
    return { wash, dry };
  }

  /** The first dryer slot of that length that starts soon enough after the wash, or null. */
  private dryAfter(wash: Booking, hours: number): Booking | null {
    for (let start = wash.end; start <= wash.end + this.rules.inTheBasket; start++) {
      const dry = { ...wash, start, end: start + hours };
      if (dry.end <= this.rules.closes && this.dryers?.fits(dry)) return dry;
    }
    return null;
  }

  load(ref: number): Load | null {
    const wash = this.washers.get(ref);
    return wash === undefined ? null : { wash, dry: this.dryers?.get(ref) ?? null };
  }

  private own(flat: string, ref: number): Load | null {
    const load = this.load(ref);
    if (load !== null && load.wash.flat !== flat) throw new Refused("owner", "a flat can change only its own bookings");
    return load;
  }

  /** Remove a load that has not begun and return it. Null if it is already gone. */
  cancel(flat: string, ref: number, now: string): Load | null {
    const load = this.own(flat, ref);
    if (load === null) return null;
    if (hourAt(load.wash.day, load.wash.start) <= now) throw new Refused("begun", "it has begun: finish early instead");
    for (const pool of this.pools) pool.remove(ref);
    return load;
  }

  /** What the screen in the basement says when a resident arrives. Null if nothing of theirs is on. */
  machineFor(flat: string, ref: number, now: string): string | null {
    this.own(flat, ref);
    for (const pool of this.pools) {
      const name = pool.machineFor(ref, now.slice(0, 13));
      if (name !== null) return name;
    }
    return null;
  }

  /** Give back the hours that have not begun. The load still counts for the day. */
  finish(flat: string, ref: number, now: string): void {
    this.own(flat, ref);
    for (const pool of this.pools) {
      const part = pool.get(ref);
      if (part !== undefined && covers(part, now.slice(0, 13))) pool.shorten(ref, Number(now.slice(11, 13)) + 1);
    }
  }

  /** Returns what had to give way. */
  reportBroken(name: string, now: string, until: string): Lost[] {
    if (until <= now.slice(0, 13)) throw new Error("say when the machine is expected back");
    const pool = this.poolOf(name);
    const lost: Lost[] = [];
    for (const booking of pool.takeOut(name, now.slice(0, 13), until)) {
      lost.push({ what: pool === this.washers ? "wash" : "dry", booking });
      const dry = pool === this.washers ? this.dryers?.remove(booking.ref) : undefined;
      if (dry !== undefined) lost.push({ what: "dry", booking: dry });
    }
    return lost;
  }

  reportFixed(name: string): void {
    this.poolOf(name).bringBack(name);
  }

  private poolOf(name: string): Pool {
    const pool = this.pools.find((candidate) => candidate.names.includes(name));
    if (pool === undefined) throw new Error(`no machine called ${name}`);
    return pool;
  }

  freeHours(day: string): Map<number, number> {
    const free = new Map<number, number>();
    for (let hour = this.rules.opens; hour < this.rules.closes; hour++) {
      free.set(hour, this.washers.spare(hourAt(day, hour)));
    }
    return free;
  }

  /** Washes that nobody came for give back all their hours, and the dryer. */
  releaseNoShows(now: string): Booking[] {
    const grace = String(this.rules.grace).padStart(2, "0");
    const missing = this.washers.bookings.filter((b) =>
      covers(b, now.slice(0, 13)) && !this.washers.hasArrived(b.ref) && now >= `${hourAt(b.day, b.start)}:${grace}`);
    for (const { ref, start } of missing) {
      this.washers.shorten(ref, start);
      this.dryers?.remove(ref);
    }
    return missing;
  }

  /** Forget the days that are over. Today stays: the daily limit is counted from it. */
  tidy(now: string): void {
    for (const pool of this.pools) {
      for (const { ref, day } of pool.bookings) if (day < now.slice(0, 10)) pool.remove(ref);
    }
  }
}
```

The listing shows the desk as it stood after version five. Everything about dryers belongs to version four and the no-shows to version five; for the moment, `dryers` is `None` and nobody calls `release_no_shows`.

`book` now returns a `Load`, a small record that holds the booking with its reference. The mistake of version one is repaired, and because the answer is a record instead of a bare name, it will be able to carry a dryer too without another change for its callers.

`Refused` carries two things: words for the resident and a `rule` for programs. The app shows the words, and it uses the rule to decide what to do next, so that rewording a sentence never breaks it.

### Which days are open?

`last_day` answers with the Sunday of this week until Saturday 07:00, and with the Sunday after that from then on.

| Now | Last day that can be booked |
| --- | --- |
| Friday 5 March, 18:00 | Sunday 7 March |
| Saturday 6 March, 06:59 | Sunday 7 March |
| Saturday 6 March, 07:00 | Sunday 14 March |
| Sunday 7 March, 22:00 | Sunday 14 March |
| Monday 8 March, 00:00 | Sunday 14 March |

![A calendar strip from Monday 1 March to Sunday 14 March with three rows for three moments; the open days are shaded and jump by a week on Saturday at seven](08-window.svg)
<p align="center">Figure 5: the open days shrink from the left all week and grow by seven on Saturday at 07:00</p>

The picture shows a consequence that nobody had asked for. On Friday evening only the weekend is left to book, and on Saturday at 07:00 there are nine open days. A window that always reaches seven days ahead would grow by one day each midnight, and the rush would be spread over seven small ones. The association prefers Saturday, for a reason a program would not find: the caretaker is in the building then. Write that kind of reason next to the rule. The next person will otherwise "improve" it.

### Four washes on one Saturday

The first draft of `tidy` ran once an hour and removed every booking that was over. Why keep them? The pool only cares about hours to come.

On the next Saturday, flat 8C washed from 7 to 8 and from 8 to 9, and then booked two more, for the afternoon. The desk let it. The daily limit is counted from the bookings that exist, and at 9:00 no bookings of 8C existed any more. The sentence "counted, not stored, so it can never be wrong" was still in the design notes. It was only true while nobody deleted what was being counted.

A derived number moves the responsibility from *updating the total* to *keeping the evidence*. So `tidy` now keeps the whole of today, because the longest rule that looks back looks back to this morning. If the association ever adds a limit per week, `tidy` has to keep the week, and nothing in the code will remind anybody of that except a test. Exercise 3 walks into this one on purpose.

### Cancelling, and finishing early

After the first change, 5D found the next gap within days. She booked 9 to 11, washed, and pressed "cancel" at 10:50. The booking was removed, the allowance came back, and she booked the afternoon.

A cancellation says "this will not happen", and a wash that has begun has happened. So `cancel` refuses once the first hour has started and points to a different method. `finish` gives back the hours that have not begun and leaves the booking on the books, a little shorter, where it still counts. People do press it. Somebody who is done at ten hands an hour to a neighbour and loses nothing.

Notice that one of the two is not a weaker form of the other. They differ in what they do to the *day's allowance*, and that is the only thing 5D cared about.

### What did it cost?

Every method that changes a booking gained an argument, and every caller had to be changed. Compared with version one the desk also knows more: opening days, begun and not begun, over and not over. That is a fair amount of machinery for a basement. Each rule is there because somebody did the thing it forbids.

What it did *not* cost is any change to the pool. The desk uses `add`, `remove`, `fits`, `shorten` and `take_out`, and the pool has never heard of Saturday.

## Version four: a wash and a dry, or neither

**Interviewer:** The association has bought two dryers. People want to book them.
**Candidate:** On their own, or after a wash?
**Interviewer:** After a wash. There's no point in booking a dryer if you couldn't get a machine.
**Candidate:** And a wash without a dryer?
**Interviewer:** That's fine. Some people have a balcony.
**Candidate:** If I ask for both and there's a machine but no dryer?
**Interviewer:** Then I'd want to know before I've got a basket of wet sheets. Both or neither.
**Candidate:** Must the dryer follow at once?
**Interviewer:** Wet washing can sit in the basket for an hour. Not longer, it smells.
**Candidate:** Does a dry count towards the two bookings a day?
**Interviewer:** No. One load, one booking.

The tempting model gives each booking a kind and adds a link from the dry to the wash. Then every method has to follow the link: cancelling, moving, listing, counting. The last answer offers something simpler. *One load, one booking* means one reference. The dryers are a second pool, made by the same class, and the same reference is entered in both. The reference is the link. Cancelling reference 12 removes 12 from every pool, whatever it was in.

"Both or neither" is the interesting requirement. The version most people write first books the wash, tries the dryer, and takes the wash out again if there is no dryer. In between, a booking exists that will vanish, and every way out of the method has to remember to undo it. `Desk.book` avoids the undoing. It *asks* both pools first, which changes nothing, and *acts* on both only when both have said yes. As long as nobody can slip in between the asking and the acting, that is the same as doing both at once. The condition is the subject of "Two residents at the same moment".

| Request for Saturday | Washers | Dryers X and Y | Answer |
| --- | --- | --- | --- |
| 2A: 9–11, one hour of drying | fits | free at 11 | ref 1, dryer 11–12 |
| 3B: 9–11, one hour | fits | one free at 11 | ref 2, dryer 11–12 |
| 4D: 10–11, two hours | fits | both busy at 11; one free from 12 | ref 3, dryer 12–14 |
| 7C: 11–12, two hours | fits | one free from 12 | ref 4, dryer 12–14 |
| 8A: 11–12, one hour | fits | both busy at 12, both busy at 13 | none: no reference used |
| 8A again, no dryer | fits | not asked | ref 5 |

![Two bands of machines, washers above and dryers below. Each load is a pair of bars with the same number; loads 1 and 2 dry at once, load 3 waits an hour in the basket, and the fifth request finds a washer but no dryer and leaves nothing behind](08-wash-and-dry.svg)
<p align="center">Figure 6: one reference in two pools; the request that finds only half of what it needs leaves no trace</p>

`_dry_after` takes the first start that fits, straight after the wash or an hour later. Could it be better to take the later one and leave the earlier for somebody else? Perhaps, if we knew who was coming. We do not, and the resident in front of us would like to go home. Not every choice needs a strategy.

### When half of it breaks

A breakdown now has two shapes. If a *washer* breaks and a load gives way, its dryer hours are pointless, so the desk gives them back too. If a *dryer* breaks, the wash is still worth having, so it stays, and the resident is told that only the drying has gone. On that Saturday, X breaks at 9:20 and is expected back on Monday. Loads 1 to 4 have two dries at 11 and two at 12, with one dryer left. The newest of each pair gives way: 3B and 7C will need a clothes line, and their washes stand.

`report_broken` therefore returns pairs, *what* was lost and the booking. In version one it returned bookings only. That is the second return type to change, and the reason is the same as the first time: the answer had been written for what the room knew that week.

### Why not a third pool, and a fourth?

A pool holds machines that are as good as each other. When the association buys a large washer for duvets, does it join the washers? Anybody may use it, but 6B *needs* it. Suddenly the machines are not interchangeable, and the proof of version two no longer covers them. A separate pool for the large machine keeps the proof and wastes the machine whenever nobody has a duvet. A shared pool needs a different argument. The candidate in the first mock interview meets the same question with pianos, and finds out what it costs.

## Version five: waiting for a slot

**Interviewer:** When Saturday is full, people open the app every few minutes and press "book" again. Can't they just wait in line?
**Candidate:** For any time on Saturday, or for one time?
**Interviewer:** For the time they want.
**Candidate:** When it comes free, do I book it for them, or ask?
**Interviewer:** Ask. By then they may be at the swimming pool. But don't wait for ever. Half an hour, I'd say.
**Candidate:** And during that half hour, may somebody else take it?
**Interviewer:** No, that would be mean.
**Candidate:** So it's held for them. Does it count towards their two bookings?
**Interviewer:** If they get it, yes.

A held slot sounds like a new kind of thing, somewhere between free and booked. The usual next step is a third state in the pool, a check for it in `spare`, an exception for it in the daily limit, and a rule about what a breakdown does to it. Look at what "held" has to mean, though. Nobody else can have the hours. The flat must be within its limit. If a machine breaks, the hold has to compete with the bookings. That is a booking.

So an offer *is* a booking, made in the flat's name, together with a time by which the flat must say yes. If it does, the time is forgotten and nothing else changes. If it does not, the booking is cancelled in the ordinary way. The desk and the pool never learn that offers exist.

### Python
```python
class Wish(NamedTuple):
    flat: str
    day: str
    start: int
    end: int
    dry: int = 0


def minutes_later(now, minutes):
    return (datetime.fromisoformat(now) + timedelta(minutes=minutes)).isoformat(timespec="minutes")


class WaitingList:
    """Stands in front of a desk and uses only its public methods. An offer is a booking with a deadline."""
    MINUTES_TO_ANSWER = 30
    PER_FLAT = 2
    FROM, UNTIL = 8, 21  # no offers at night

    def __init__(self, desk):
        self._desk = desk
        self.wishes = []  # first come, first served
        self.offers = {}  # ref -> (flat, answer by)

    def join(self, wish, now):
        """Wait for a time. If it happens to be free, the next tick offers it."""
        self._desk.check_slot(wish.day, wish.start, wish.end, now, wish.dry)
        if sum(other.flat == wish.flat for other in self.wishes) >= self.PER_FLAT:
            raise Refused("waiting", f"a flat can wait for {self.PER_FLAT} times at once")
        self.wishes.append(wish)

    def accept(self, flat, ref):
        """True if the offer still stood. The booking then stays, like any other."""
        if ref not in self.offers or self.offers[ref][0] != flat:
            return False
        del self.offers[ref]
        return True

    def tick(self, now):
        """Run every minute and after every change. Late or twice does no harm. Returns the new offers."""
        self._desk.release_no_shows(now)
        for ref, (flat, answer_by) in list(self.offers.items()):
            if now >= answer_by:
                del self.offers[ref]
                try:
                    self._desk.cancel(flat, ref, now)
                except Refused:
                    pass  # we are late and it has begun: a no-show now, not an offer
        return self._make_offers(now)

    def _make_offers(self, now):
        """Try every wish in order. Returns the new offers as (load, answer by) pairs."""
        self.wishes = [wish for wish in self.wishes if hour_at(wish.day, wish.start) > now]
        made = []
        for wish in list(self.wishes) if self.FROM <= int(now[11:13]) < self.UNTIL else []:
            try:
                load = self._desk.book(wish.flat, wish.day, wish.start, wish.end, now, wish.dry)
            except Refused:
                continue  # over the daily limit just now: the wish keeps its place
            if load:
                self.wishes.remove(wish)
                answer_by = min(minutes_later(now, self.MINUTES_TO_ANSWER), hour_at(wish.day, wish.start) + ":00")
                self.offers[load.wash.ref] = (wish.flat, answer_by)
                made.append((load, answer_by))
        return made
```

### TypeScript
```typescript
type Wish = Request & Readonly<{ dry: number }>;
type MadeOffer = Readonly<{ load: Load; answerBy: string }>;

function minutesLater(now: string, minutes: number): string {
  // The text has no time zone. Reading it as UTC and writing it back as UTC keeps it that way.
  return new Date(Date.parse(now + ":00Z") + minutes * 60_000).toISOString().slice(0, 16);
}

class WaitingList {
  // Stands in front of a desk and uses only its public methods. An offer is a booking with a deadline.
  static readonly MINUTES_TO_ANSWER = 30;
  static readonly PER_FLAT = 2;
  static readonly FROM = 8; // no offers at night
  static readonly UNTIL = 21;
  private readonly desk: Desk;
  private queue: Wish[] = []; // first come, first served
  private readonly open = new Map<number, { flat: string; answerBy: string }>(); // by ref

  constructor(desk: Desk) {
    this.desk = desk;
  }

  get wishes(): readonly Wish[] {
    return [...this.queue];
  }

  /** Wait for a time. If it happens to be free, the next tick offers it. */
  join(wish: Wish, now: string): void {
    this.desk.checkSlot(wish, now, wish.dry);
    if (this.queue.filter((other) => other.flat === wish.flat).length >= WaitingList.PER_FLAT) {
      throw new Refused("waiting", `a flat can wait for ${WaitingList.PER_FLAT} times at once`);
    }
    this.queue.push(wish);
  }

  /** True if the offer still stood. The booking then stays, like any other. */
  accept(flat: string, ref: number): boolean {
    return this.open.get(ref)?.flat === flat && this.open.delete(ref);
  }

  /** Run every minute and after every change. Late or twice does no harm. Returns the new offers. */
  tick(now: string): MadeOffer[] {
    this.desk.releaseNoShows(now);
    for (const [ref, { flat, answerBy }] of [...this.open]) {
      if (now < answerBy) continue;
      this.open.delete(ref);
      try {
        this.desk.cancel(flat, ref, now);
      } catch (error) {
        if (!(error instanceof Refused)) throw error; // refused: we are late and it has begun, so it is a no-show now
      }
    }
    return this.makeOffers(now);
  }

  /** Try every wish in order. Returns the new offers. */
  private makeOffers(now: string): MadeOffer[] {
    this.queue = this.queue.filter((wish) => hourAt(wish.day, wish.start) > now);
    const made: MadeOffer[] = [];
    const hour = Number(now.slice(11, 13));
    if (hour < WaitingList.FROM || hour >= WaitingList.UNTIL) return made;
    for (const wish of [...this.queue]) {
      let load: Load | null = null;
      try {
        load = this.desk.book(wish, now, wish.dry);
      } catch (error) {
        if (!(error instanceof Refused)) throw error; // over the daily limit just now: the wish keeps its place
      }
      if (load === null) continue;
      this.queue.splice(this.queue.indexOf(wish), 1);
      const times = [minutesLater(now, WaitingList.MINUTES_TO_ANSWER), hourAt(wish.day, wish.start) + ":00"];
      const answerBy = times.sort()[0];
      this.open.set(load.wash.ref, { flat: wish.flat, answerBy });
      made.push({ load, answerBy });
    }
    return made;
  }
}
```

The waiting list knows a desk and calls four of its methods: `check_slot`, `book`, `cancel` and `release_no_shows`. It cannot promise anything about machines or limits, and does not have to. Everything it does goes through the same door as a resident, so there is nothing it could do that a resident could not.

### Nobody has to say what became free

What can free an hour? More things than one would guess.

| What happened | What it frees |
| --- | --- |
| A load is cancelled | its hours on both pools |
| An offer runs out | the same, since it was a booking |
| Somebody finishes early | the hours that had not begun |
| Nobody turns up within 15 minutes | all of the wash, and the dryer |
| A machine comes back sooner than expected | one place in every hour until the time that had been announced |
| A breakdown takes a wash away | the dryer hours that belonged to it |
| A flat cancels its own afternoon wash | perhaps no hour that anybody wants, but the flat itself is below its limit again |

The last row is the one that breaks clever designs. A list that is told "10 to 12 is free now" and looks for wishes that overlap will miss it, because what changed was not an hour. `_make_offers` does something plainer. After every change, and once a minute, it tries every wish in the order in which they joined. With 40 flats and at most two wishes each there are never more than 80, and a full round over a well-booked week took about 24 milliseconds on one laptop. Being clever would save those, and cost a bug for every row that somebody forgets.

`tick` is written so that running it twice does nothing the second time, and running it late does only what is still sensible. If the server was down from 8:20 to 9:10 and an offer for 9:00 ran out in between, `cancel` refuses, because the booking has begun. The listing accepts that: if nobody turns up, a few minutes later it is treated like any other wash that nobody came for.

### An evening in March

Saturday from 9 to 11 is full with 2A, 3B and 4D. Three flats are waiting: 1C for 9–11, 5A for 9–12 and 6B for 10–11.

| Friday | What happens | Who is asked |
| --- | --- | --- |
| 18:00 | 2A cancels | 1C, until 18:30 |
| 18:30 | 1C has not answered: its booking is cancelled | 5A, until 19:00 |
| 18:40 | 5A says yes | nobody |
| 18:45 | 3B cancels | 6B, until 19:15 |
| 18:50 | 6B says yes. 1C answers at last, and is told that the offer has gone | nobody |

![Three rows for flats 1C, 5A and 6B along Friday evening. 1C holds an offer from 18:00 to 18:30, which runs out; 5A gets one at 18:30 and has said yes by 18:40; after 3B cancels at 18:45, 6B is asked and says yes at 18:50](08-offers.svg)
<p align="center">Figure 7: an offer is a booking with an end; when it runs out, the next in line is asked</p>

At the end, washer number three is free from 9 to 10, one hour that nobody on the list had asked for. If 1C had joined again after missing its turn, it could not have had 9–11 now, although two hours became free at 18:45. 6B took one of them. A list that serves whoever fits will always be kinder to short wishes. The alternative, keeping an hour empty until the other half of somebody's long wish turns up, leaves a machine standing still for a maybe. Exercise 7 asks what else could be done.

### Two features that were each right

Version five asked the desk for the washes that nobody had come for. How does the desk know? Nobody presses a button that says "I am here". But the pool gives a booking its machine when somebody asks at the door, so a booking without a machine, a quarter of an hour after it began, is one that nobody came for. Naming late, which was invented for a duvet, turns out to have recorded arrivals all along.

`release_no_shows` does not delete the booking. It shortens it to no hours at all, 9 to 9. Such a booking takes no machine and still counts towards the day's two, so ignoring a booking costs a flat something, and the neighbours get the time.

Then came two surprises, both from features that had been correct on their own.

In the first draft of `take_out`, a booking that was interrupted by a breakdown lost its machine and could ask for another at the door. That was fine in version two. In version five, a booking that has begun and has no machine is a no-show. B breaks at 9:40 with 7D's washing in it, 7D goes upstairs to fetch a bucket, and at 9:41 the desk gives her booking away. The repair is the last loop of `take_out`: whoever was interrupted and still fits is sent to a new machine in the same step.

The second one came from the rule that you may book the hour that is running. 7C stands in the basement at 9:20, sees an empty machine and books 9 to 11. At 9:21 the grace period of fifteen minutes after nine o'clock is long over, and she is a no-show, one minute after booking. The repair is in `book`: whoever books the running hour is there, and gets a machine at once.

Neither feature had a mistake in it. The mistake was in the space between them, where "has no machine" had quietly become a word with two meanings. Whenever you let one fact stand for another, as "no machine yet" stands for "has not come", go through every place that writes the fact and ask whether it still means that there. Here that means one careful look at every line that touches `_machine_of`, and there are not many.

## Version six: who gets Saturday morning?

By September the system works, and the complaints are of a different kind.

**Interviewer:** The nurse in 9D says she hasn't had a Saturday wash since spring. At seven on Saturday mornings she is on the bus.
**Candidate:** And the others?
**Interviewer:** The first floor always gets one. They've got good reception.
**Candidate:** So the rule is "first come, first served", and it has become "whoever is free at seven, with a fast phone". What would people call fair?
**Interviewer:** Everybody gets a turn. But not a rota, nobody wants to be told that their Saturday is the third of the month.
**Candidate:** Then I'd draw lots. Until Friday evening, each flat may hand in up to three times it would like, best first. On Saturday at seven we go through the flats in a drawn order, and each gets the first of its choices that still fits. What's left is open to everybody at seven, as now.
**Interviewer:** People will say that the draw is rigged.
**Candidate:** Then it has to be a draw they can check.

A draw is easy to code and hard to be believed. Shuffling the flats with the language's random generator gives an order that nobody outside the server can repeat, and in Python not even the server may be able to later: the documentation of `random` promises that `random()` itself keeps producing the same sequence for the same seed, and leaves everything else in the module free to change between versions.

So the order is computed from something public. Each flat's name is written behind a *seed*, a hash is taken of the two together, and the flats are sorted by their hashes. SHA-256 is the same function in every language, so the grandson in 6C can check the caretaker with four lines of code. The seed itself is made in the entrance hall at five past eight on Friday, when the list has closed: the caretaker rolls five dice in front of whoever cares to watch, and writes the numbers on the notice board.

![Four boxes in a row: entries until Friday 20:00, five dice in the hall at 20:05, anybody computes the order, and the draw on Saturday at 07:00](08-draw-week.svg)
<p align="center">Figure 8: the seed is made after the entries close and before anybody has computed anything</p>

The order of the first two steps carries the whole weight. A seed that is known while the list is still open lets people see whether they are going to win. A seed that is chosen in private *afterwards* is worse, because whoever chooses it can try seeds until he likes the result.

### Python
```python
from hashlib import sha256


class Entry(NamedTuple):
    flat: str
    choices: tuple  # (day, start, end) triples, the best first


def drawn_order(flats, seed, waited=None):
    """An order that anybody can work out again: more weeks without a win first, then the smaller hash."""
    waited = waited or {}
    return sorted(flats, key=lambda flat: (-waited.get(flat, 0), sha256(f"{seed} {flat}".encode()).hexdigest()))


def hold_draw(desk, entries, seed, now, waited=None):
    """In the drawn order, each flat gets the first of its choices that still fits. Returns flat -> Load or None."""
    choices = {entry.flat: entry.choices for entry in entries}
    result = {}
    for flat in drawn_order(choices, seed, waited):
        result[flat] = None
        for day, start, end in choices[flat]:
            try:
                result[flat] = desk.book(flat, day, start, end, now)
            except Refused:
                continue  # one impossible choice must not stop the draw for everybody
            if result[flat]:
                break
    return result


def weeks_without(flats, before, result):
    """For every flat, the weeks since it last won. A flat that did not enter waits like the others."""
    return {flat: 0 if result.get(flat) else before.get(flat, 0) + 1 for flat in flats}
```

### TypeScript
```typescript
import { createHash } from "node:crypto";

type Entry = Readonly<{ flat: string; choices: readonly Slot[] }>; // the best choice first
type Waited = ReadonlyMap<string, number>; // flat to weeks since it last won

/** An order that anybody can work out again: more weeks without a win first, then the smaller hash. */
function drawnOrder(flats: readonly string[], seed: string, waited: Waited = new Map()): string[] {
  const hash = (flat: string): string => createHash("sha256").update(`${seed} ${flat}`).digest("hex");
  const tickets = flats.map((flat) => ({ flat, weeks: waited.get(flat) ?? 0, hash: hash(flat) }));
  tickets.sort((a, b) => b.weeks - a.weeks || a.hash.localeCompare(b.hash));
  return tickets.map((ticket) => ticket.flat);
}

/** In the drawn order, each flat gets the first of its choices that still fits, or null. */
function holdDraw(
  desk: Desk, entries: readonly Entry[], seed: string, now: string, waited?: Waited,
): Map<string, Load | null> {
  const choices = new Map(entries.map((entry) => [entry.flat, entry.choices]));
  const result = new Map<string, Load | null>();
  for (const flat of drawnOrder([...choices.keys()], seed, waited)) {
    result.set(flat, null);
    for (const slot of choices.get(flat) ?? []) {
      try {
        const load = desk.book({ flat, ...slot }, now);
        result.set(flat, load);
        if (load !== null) break;
      } catch (error) {
        if (!(error instanceof Refused)) throw error; // one impossible choice must not stop the draw
      }
    }
  }
  return result;
}

/** For every flat, the weeks since it last won. A flat that did not enter waits like the others. */
function weeksWithout(flats: readonly string[], before: Waited, result: ReadonlyMap<string, Load | null>): Map<string, number> {
  return new Map(flats.map((flat) => [flat, result.get(flat) ? 0 : (before.get(flat) ?? 0) + 1]));
}
```

`hold_draw` uses the desk through `book`, like everyone else, so a draw cannot hand out a slot that breaks a rule. It also must not stop halfway. An entry with an impossible choice, say from 21 to 23, makes `book` raise, and in the first draft one such entry ended the draw with nineteen flats served and twenty-one not. Entries are checked when they are handed in; the `try` is there for the day when that check has a gap.

A small draw by hand, for one machine and the seed `3 1 6 6 2`. The hashes begin with `3d2f` for 4D, `93f1` for 1C, `9e93` for 2A and `efb0` for 3B, so that is the order.

| Turn | Flat | Choices | Gets |
| --- | --- | --- | --- |
| 1 | 4D | 11–13 | 11–13 |
| 2 | 1C | 9–11, then 11–13 | 9–11 |
| 3 | 2A | 9–11, then 14–16 | 14–16 |
| 4 | 3B | 10–12, then 9–11 | nothing |

### Should you tell the truth?

People who enter a draw start to calculate. If everybody wants 9–11, is it not smarter to put 11–13 first?

Not in this draw. Your place in the order comes from the hash and has nothing to do with what you asked for. When your turn comes, some times are gone, and you get the first one on your list that is not. Putting them in any order other than your real one can only make you end up with something you like less. Economists call this rule *random serial dictatorship*, an ugly name for a kind property: nobody can gain by lying, so nobody has to think about it. The limit of three choices leaves one calculation over, namely *which* three to write down. Allow a longer list and that goes too.

It is easy to lose. Suppose the association decides instead to "serve all first choices first", which sounds more generous. Three flats want 9–11, and all three would take 11–13 as second best. One of them wins 9–11. A fourth flat, who put 11–13 first, gets that. The two losers would have done better by pretending that 11–13 was their favourite. From then on, the entries describe what people think their neighbours will write.

### Half a year of Saturdays

Forty invented flats want two hours every Saturday. Each has a favourite hour, most of them in the late morning, and would accept two hours later or earlier. Three policies hand out the slots for 26 weeks: the rush at seven, where each flat has a habit of being quick or slow; the draw; and the draw with a memory, which serves first those who have gone longest without a win.

```python
FLATS = [f"{floor}{side}" for floor in range(1, 11) for side in "ABCD"]


def half_a_year(policy, weeks=26, seed=7):
    """Forty invented flats want two hours on every Saturday. Returns flat -> a list of won or lost, week by week."""
    rng = random.Random(seed)
    habit = {flat: rng.uniform(0, 30) for flat in FLATS}  # how many seconds after 07:00 they usually tap
    favourite = {flat: min(18, max(9, round(rng.gauss(11, 2)))) for flat in FLATS}
    record, waited = {flat: [] for flat in FLATS}, {}
    now, saturday = "2027-09-04T07:00", "2027-09-11"  # the same two dates serve for every week
    for week in range(weeks):
        entries = [Entry(flat, tuple((saturday, start, start + 2) for start in (hour, hour + 2, hour - 2)))
                   for flat, hour in favourite.items()]
        desk = Desk(Pool("ABC"))
        if policy == "rush":
            entries.sort(key=lambda entry: habit[entry.flat] + rng.uniform(0, 10))
            result = {entry.flat: next(filter(None, (desk.book(entry.flat, *choice, now) for choice in entry.choices)), None)
                      for entry in entries}
        else:
            result = hold_draw(desk, entries, f"week {week}", now, waited if policy == "draw with memory" else None)
        waited = weeks_without(FLATS, waited, result)
        for flat, load in result.items():
            record[flat].append(load is not None)
    return record
```

| Saturday washes in 26 weeks | Rush at seven | Draw | Draw with memory |
| --- | --- | --- | --- |
| In the whole building | 388 | 384 | 385 |
| The flat with the fewest | 0 | 1 | 8 |
| The flat in the middle | 6 | 9 | 9 |
| The flat with the most | 25 | 22 | 15 |
| Flats that never had one | 14 | 0 | 0 |
| Longest run of weeks without | 26 | 22 | 3 |

![Three rows of forty bars, one bar for each flat, sorted by the number of Saturdays won in half a year; the rush leaves fourteen flats with none, the draw spreads from one to twenty-two, the draw with memory keeps everybody between eight and fifteen](08-draw.svg)
<p align="center">Figure 9: the same number of washes, three ways to share them</p>

The first row hardly moves. No policy makes washing machines, and Chapter 4 showed the same thing for berths in a harbour. The rest of the table is what the choice is about.

The plain draw is a disappointment. Fourteen flats with nothing have become none, yet one flat still won only once in half a year and another 22 times. Part of that is luck, which evens out much more slowly than people expect. The larger part is taste: a flat that likes to wash at two in the afternoon has little competition and wins most weeks.

The memory does what "everybody gets a turn" asked for. Nobody waits more than three weeks.

### What the memory counts

The first draft counted *lost draws*. A flat that lost gained a point, a flat that won went back to zero, and a flat that did not enter kept its number.

Think like someone who wants the Saturday before Christmas. All through November you enter the draw with one hopeless choice, the most popular hour, at the end of the queue, for a wash you do not need. You lose every time, and each defeat moves you forward. In December you go first. The draw was built so that lying does not help within one Saturday, and the memory brought lying back over several.

`weeks_without` counts weeks since the last win instead, *whether or not the flat entered*. Entering without meaning it gains nothing now, since staying at home earns the same week. What remains is honest: a flat that takes a slot it only half likes gives up its place, so it should list only times that it would really use. That can be written on the notice board in one sentence.

The code changed by a line. Finding it took a different question from the usual one. Tests ask whether the rule does what it says. This asks what people will do once they know the rule.

## Version seven: every Tuesday at six

**Interviewer:** 4D has a baby and washes every Tuesday from six to eight. She's tired of booking it each week, and one Saturday she forgot. Can it repeat?
**Candidate:** For ever?
**Interviewer:** Until she says stop. And not when they're on holiday.
**Candidate:** What if ten flats want the same Tuesday evening?
**Interviewer:** Hm. Then there'd be nothing left for anybody else.

There are two ways to store "every Tuesday". One is a single repeating booking that the pool understands. Then "is a machine free on 14 September?" has to look at the bookings for that day *and* at every rule that might produce one, cancelling a single Tuesday needs a list of exceptions, and moving it after a breakdown needs another. Every question in the pool gets harder for the sake of one flat.

The other way is to keep the rule outside and turn it into ordinary bookings, one week at a time, when the week opens. The desk and the pool notice nothing. A Tuesday that 4D does not need is cancelled like any other wash.

### Python
```python
class Order(NamedTuple):
    """A rule and not a booking, such as "4D, Tuesdays, 18 to 20"."""
    flat: str
    weekday: int  # 0 is Monday
    start: int
    end: int
    dry: int = 0
    until: str = "9999-12-31"
    away: frozenset = frozenset()  # dates on which the flat does not need it


class StandingOrders:
    """Turns each order into an ordinary booking when its week opens."""

    def __init__(self, desk, now):
        self._desk = desk
        self._orders = []
        self._filled_to = desk.rules.last_day(now)  # this week is under way: begin with the next

    def add(self, order):
        same_time = [o for o in self._orders if o.weekday == order.weekday and o.start < order.end and order.start < o.end]
        if same_time or order.weekday > 4:
            raise Refused("standing", "standing orders are for Monday to Friday, one at any time")
        self._orders.append(order)

    def open_week(self, now):
        """Run it as often as you like. Returns, once, the (order, day) pairs for which there was no room."""
        sunday = self._desk.rules.last_day(now)
        missed = []
        for order in self._orders if sunday > self._filled_to else []:
            day = (date.fromisoformat(sunday) - timedelta(days=6 - order.weekday)).isoformat()
            if day > order.until or day in order.away:
                continue
            try:
                load = self._desk.book(order.flat, day, order.start, order.end, now, order.dry)
            except Refused:
                load = None
            if load is None:
                missed.append((order, day))
        self._filled_to = sunday
        return missed
```

### TypeScript
```typescript
// A rule and not a booking, such as "4D, Tuesdays, 18 to 20". Weekday 0 is Monday.
type Order = Readonly<{ flat: string; weekday: number; start: number; end: number; dry: number; until: string; away: readonly string[] }>;
type Missed = Readonly<{ order: Order; day: string }>;

class StandingOrders {
  // Turns each order into an ordinary booking when its week opens.
  private readonly desk: Desk;
  private readonly orders: Order[] = [];
  private filledTo: string;

  constructor(desk: Desk, now: string) {
    this.desk = desk;
    this.filledTo = lastDay(now, desk.rules); // this week is under way: begin with the next
  }

  add(order: Order): void {
    const sameTime = this.orders.some((o) => o.weekday === order.weekday && o.start < order.end && order.start < o.end);
    if (sameTime || order.weekday > 4) {
      throw new Refused("standing", "standing orders are for Monday to Friday, one at any time");
    }
    this.orders.push(order);
  }

  /** Run it as often as you like. Returns, once, the orders for which there was no room. */
  openWeek(now: string): Missed[] {
    const sunday = lastDay(now, this.desk.rules);
    const missed: Missed[] = [];
    for (const order of sunday > this.filledTo ? this.orders : []) {
      const day = addDays(sunday, order.weekday - 6);
      if (day > order.until || order.away.includes(day)) continue;
      let load: Load | null = null;
      try {
        load = this.desk.book({ flat: order.flat, day, start: order.start, end: order.end }, now, order.dry);
      } catch (error) {
        if (!(error instanceof Refused)) throw error;
      }
      if (load === null) missed.push({ order, day });
    }
    this.filledTo = sunday;
    return missed;
  }
}
```

The interesting line is the one with `_filled_to`. The obvious way to make such a job safe to repeat is to look first whether the booking is there already, and to skip it if so. Now 4D cancels next Tuesday, because her sister is visiting. An hour later the server restarts, the job runs again, finds no booking for 4D on Tuesday, and helpfully makes one. "There is no booking" has two meanings again: it was never made, or it was made and cancelled. The job therefore remembers *how far it has got* and not what it finds. In a database the same mark is written in the same transaction as the week's bookings.

What about ten flats and one Tuesday? `add` allows one standing order at any time of the week, so two of the three machines always stay open to everybody, and it keeps them away from the weekend, where they would walk past the draw. Both limits are policy, and the second was the association's own condition for agreeing at all.

A standing order can still fail. If the dryers are out on that Tuesday, `open_week` returns the order as missed, and the flat is told on Saturday, with three days left to find another time. The pleasant surprise is how little had to be decided about holidays, breakdowns, limits and no-shows. An order becomes a booking, and bookings already have answers.

On a Saturday at 07:00, three things now happen one after another: standing orders for the new week, then the draw, then the doors open to everybody. The order is a decision like the others, and since orders cannot touch the weekend and the draw covers nothing else, for the moment it makes no difference. It is written down for the day when one of the two rules is relaxed.

## What each version cost

Counted in the Python listings without blank lines, and rounded where a version's lines sit inside a class that came earlier.

| Version | New lines | What had to change in code that existed |
| --- | --- | --- |
| one: a room and its machines | 102 | |
| two: machines named on arrival | 80 | `Machine` and `LaundryRoom` retired; their rules waited for version three |
| three: a desk with a clock | about 100 | every caller: the time goes in, and a record comes out |
| four: dryers | about 25, in the desk | `report_broken` returns pairs; no line of the pool |
| five: a waiting list | 55, and about 15 in the desk | two repairs to code that had been right |
| six: a draw | 25 | none |
| seven: standing orders | 36 | none |

![The parts at the end: Laundry on top with the lock, below it standing orders, the waiting list and the draw, all three pointing at the desk, and the desk pointing at two pools](08-final-parts.svg)
<p align="center">Figure 10: everything goes through the desk, and only the desk knows the pools; the lock on top comes in the next section</p>

The dear step was version two. A promise moved from one owner to another, and everything built on the old one went with it. The estimate that a team would give for "machines are named on arrival" is a day, because on the screen it is a small thing. The estimate for "add a waiting list" is a week, because it is a new page in the app. It was the other way round. Ask of a request which *promise* it touches before you look at how much of it shows.

Versions four, six and seven were cheap for one reason. They could be said entirely in words that the design already had: a dryer is a pool, a draw is a series of ordinary bookings, and so is a standing order. When a new requirement fits into the old vocabulary, it costs what it looks like it costs.

There is no table row for what was thrown away, and there should be. The hundred lines of version one were right for version one. If the pool had been built on the first day, it would have come with a paragraph of explanation for a problem nobody had yet, in an interview that lasts forty minutes.

## Two residents at the same moment

Go back to version one for a moment, because the race is easiest to see there. Bookings for the coming week open on Saturday at 07:00, and several phones press "book" within the same second. Suppose machine C is the only one free from 10 to 12, and flats 2A and 3B both ask for it. If two threads run `book` at once, both can ask "is C free?", both hear yes, and both take it.

![Two requests interleave: without a lock both see C free and both take it; with a lock the second waits, then finds nothing free and is told the room is full](08-race.svg)
<p align="center">Figure 11: check-then-act is safe only if nothing can happen between the check and the act</p>

This is a *check-then-act* race: the answer to the check is out of date by the time the act happens. In the listing, `Machine.take` checks again. Does that help? It makes the gap smaller. The second check and the `append` after it are still two steps, and a thread can be stopped between them.

A race that needs two threads to meet within a microsecond will not show itself in a test. So make the gap wider, on purpose, in a machine that exists only for testing.

```python
import threading
import time


class SlowMachine(Machine):
    """For tests only: keeps the gap between the check and the act open long enough to fall into."""

    def is_free(self, day, start, end):
        answer = super().is_free(day, start, end)
        time.sleep(0.02)
        return answer


def press_together(room, flats, day, start, end):
    """Every flat presses "book" at the same moment, each on its own thread. Returns flat -> what it was told."""
    told, ready = {}, threading.Barrier(len(flats))

    def press(flat):
        ready.wait()
        try:
            told[flat] = room.book(flat, day, start, end)
        except ValueError as no:
            told[flat] = str(no)

    threads = [threading.Thread(target=press, args=(flat,)) for flat in flats]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    return told
```

With one slow machine C and two flats pressing together, forty runs out of forty gave this:

```text
{'2A': 'C', '3B': 'C'}      and machine C holds two bookings from 10 to 12
```

Both were promised the same machine, although `take` had checked. The second check had been carried out just as conscientiously as the first, and just as early.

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

`__getattr__` is called for any attribute the wrapper does not have itself, so `LockedRoom(room).book(...)` finds the room's `book`, and returns a version of it that holds the lock for the whole call. Reading methods go through the same lock, so nobody sees a list of bookings halfway through a breakdown. With the lock, the same test gives one flat the machine and the other `None`, every time.

One lock for the whole room is the simplest correct choice, and costs nothing here: a booking takes microseconds. A lock per machine would allow more parallel work but cannot protect the daily limit, which spans machines. The slow machines show that too. Let one flat's three phones ask for three different times at once in a room with three machines, and without the lock all three succeed. Nothing clashes on any machine. The flat has simply got three bookings, because each request counted before any had been added.

TypeScript on Node.js runs one piece of code at a time, so the in-memory room cannot be interleaved: `book` contains no `await`, and nothing else runs until it returns. The race comes back the moment storage becomes asynchronous. If `book` reads the bookings from a database, awaits the answer, and then writes, another request can run in between, exactly as in Figure 11.

### How much belongs inside one lock?

Now put version five behind the same wrapper. The desk gets a lock, the waiting list gets a lock, and every single call is safe. This can still happen:

| Time | Thread of 2A | Thread of 7C |
| --- | --- | --- |
| 18:00:00.100 | `desk.cancel("2A", 1)`, lock taken and released | |
| 18:00:00.101 | | `desk.book("7C", …, 9, 11)`, lock taken and released: a machine is free |
| 18:00:00.102 | `waiting.tick(now)`: finds nothing to offer | |

1C has been waiting for that slot since noon. 7C got it by opening the app at the right millisecond. No promise of the desk was broken, and no promise of the waiting list. What was broken is a promise *between* the two: what becomes free is offered to those who wait before anybody else sees it. No lock was held around that sentence.

![Above, a lock in each object: between 2A's cancel and 2A's tick, 7C's booking slips in. Below, one lock around the request: cancel and tick are together, and 7C finds the room full](08-lock-scope.svg)
<p align="center">Figure 12: every call is safe in both halves of the picture, and only one half keeps the promise</p>

The rule is the one from Chapter 1, that a lock goes around promises and not around objects, and it has a practical consequence. The lock belongs to the outermost object, the one that carries out a whole request from start to finish. Everything inside is written as if it were alone in the world.

```python
class Laundry:
    """What the app talks to: the one object with a lock, a clock and a list of messages to send."""

    def __init__(self, desk, waiting, clock):
        self._desk, self._waiting, self._clock = desk, waiting, clock
        self._lock = threading.Lock()
        self.messages = []  # (flat, words), for whoever delivers them

    def _step(self, action):
        """One request from start to finish: nobody else gets in between the change and what follows from it."""
        with self._lock:
            now = self._clock()
            answer = action(now)
            for load, answer_by in self._waiting.tick(now):
                wash = load.wash
                self.messages.append((wash.flat, f"{wash.day}, {wash.start} to {wash.end}, is free after all. "
                                                 f"It is yours if you say so by {answer_by[11:]}."))
            return answer

    def book(self, flat, day, start, end, dry=0):
        return self._step(lambda now: self._desk.book(flat, day, start, end, now, dry))

    def cancel(self, flat, ref):
        return self._step(lambda now: self._desk.cancel(flat, ref, now))

    def wait_for(self, *wish):
        return self._step(lambda now: self._waiting.join(Wish(*wish), now))

    def accept(self, flat, ref):
        return self._step(lambda now: self._waiting.accept(flat, ref))

    def minute(self):
        """Called by a timer, once a minute."""
        self._step(lambda now: None)

    def broken(self, name, until):
        def action(now):
            for what, booking in self._desk.report_broken(name, now, until):
                self.messages.append((booking.flat, f"Machine {name} has broken down, and there is no room for your {what} "
                                                    f"on {booking.day}, {booking.start} to {booking.end}."))
        self._step(action)
```

`_step` is the shape of every request: take the lock, read the clock once, do the thing, let the waiting list react, release. Reading the clock once matters as well. If `cancel` and `tick` each looked at the clock, a request at 08:59:59.999 could cancel "before nine" and react "after nine".

The messages are only collected here. Sending them happens outside the lock, because a push service that takes four seconds to answer must not keep forty flats out of the basement. Chapter 6 has the longer story of announcements that must not be lost, and the outbox that solves it.

A second lock sneaks in easily: somebody adds a lock to the pool "to be safe". A Python `threading.Lock` cannot be taken twice by the same thread, so if any path leads from inside back through the same lock, the program stops for ever at that line, politely, without an error. One lock, at the door, and nothing inside that locks, is a rule short enough to remember.

## When the bookings live in a database

Once the bookings live in a database and several server processes handle requests, a lock in one process protects nothing; the promises must be kept where the data is. Whole-hour slots allow a neat trick for version one: store one row for every machine-hour a booking uses, and make the machine, the day and the hour together the row's *primary key*, which the database guarantees is unique. "No two bookings overlap on one machine" then becomes "no two rows share a key", which the database enforces even if the code has a bug. The daily limit becomes a counter per flat and day with a check that it never exceeds two.

```python
import sqlite3

LAUNDRY_TABLES = """
create table if not exists bookings (
    ref integer primary key autoincrement, flat text not null, day text not null,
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


def _use_allowance(db, flat, day):
    try:
        db.execute("insert into allowances values (?, ?, 1) "
                   "on conflict (flat, day) do update set used = used + 1", (flat, day))
    except sqlite3.IntegrityError:
        raise ValueError("this flat has used its bookings for the day") from None


def _claim(db, machine_names, flat, day, start, end):
    _use_allowance(db, flat, day)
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

This is the same design as the in-memory room, with the same answers: the first free machine in the order given, a limit of two, `None` for full. The tests for this chapter run the same random requests through both and check that they choose the same machines every time, and run twelve threads with separate connections against one database file to check that three machines are never booked four times. With PostgreSQL, the hour rows could be replaced by a single *exclusion constraint* that forbids overlapping time ranges on the same machine, which also works for slots that are not whole hours. Since version 18 it can be written as part of the key, as `primary key (machine, during without overlaps)`. Both need the extension `btree_gist`, because the machine is a plain value and not a range.

Notice that the database *stores* the allowance, which the room deliberately does not, because a constraint can only check a number that exists. The price is the one warned about earlier: cancelling must delete the booking's rows and lower the allowance in the same transaction, and so must every future path that removes a booking.

### What if it said only "begin"?

The word `immediate` is easy to leave out, and the code still passes every test with one user. Here is a real run of two connections to one SQLite file in its default journal mode, stepped by hand, with 3B's allowance at 1.

| Connection one | Connection two | Answer |
| --- | --- | --- |
| `begin` | | ok |
| | `begin` | ok |
| `select used …` | | 1 |
| | `select used …` | 1 |
| `update … used + 1` | | ok |
| | `update … used + 1` | *database is locked*, at once |
| `commit` | | *database is locked*, after waiting as long as it was allowed to |
| | `rollback` | ok |
| `commit` | | ok |

SQLite does not let the two overwrite each other. A plain `begin` locks nothing. The first `select` makes each connection a reader, and a reader may not become a writer while somebody else is writing. Waiting would not help, because each of them stands in the other's way: the first cannot finish while the second is still reading. So SQLite gives the second an error at once, without the usual pause of up to five seconds that Python's `sqlite3` allows for a locked table. The data is safe, and at seven on Saturday residents see "something went wrong" by the dozen. With `immediate`, the second connection queues at the door, before it has read anything, and finds the truth when it gets in.

Other databases fail in other ways. PostgreSQL's default level, Read Committed, would let both transactions *count* one existing booking and both insert another, with no error whatever, since they touch different rows. The stored allowance protects against that too: both update the same row, so the second waits for the first and then sees its result. If you prefer to count, ask for the level Serializable and be ready to run the transaction again when the database refuses it. "It is in a transaction" is only the beginning of an answer. Which rows meet is the rest.

## Asking twice, and the reference that came back

A resident presses "book" in the lift. The request arrives, the booking is made, and the answer dies between the third floor and the second. The phone tries again by itself. Chapter 1 built an answer book for this: the phone invents an identifier for the press of the button and sends it with every repetition. With a database, the answer book is a table, and it has to be written in the *same transaction* as the booking, or there is a moment in which one exists without the other.

```python
from contextlib import contextmanager

REQUESTS_TABLE = "create table if not exists requests (id text primary key, machine text not null)"


@contextmanager
def all_or_nothing(db):
    """Everything in the block happens, or none of it. Takes the write lock before anything is read."""
    db.execute("begin immediate")
    try:
        yield
    except BaseException:
        db.execute("rollback")
        raise
    db.execute("commit")


def cancel_in_database(db, flat, ref):
    """True if this call removed the booking, False if it was already gone."""
    with all_or_nothing(db):
        row = db.execute("select flat, day from bookings where ref = ?", (ref,)).fetchone()
        if row and row[0] != flat:
            raise ValueError("a flat can cancel only its own bookings")
        if row:
            db.execute("delete from machine_hours where ref = ?", (ref,))
            db.execute("delete from bookings where ref = ?", (ref,))
            db.execute("update allowances set used = used - 1 where flat = ? and day = ?", row)
    return row is not None


def book_once(db, request_id, machine_names, flat, day, start, end):
    """Like book_in_database, but a request that is repeated gets the first answer again."""
    db.execute("begin immediate")
    try:
        seen = db.execute("select machine from requests where id = ?", (request_id,)).fetchone()
        machine = seen[0] if seen else _claim(db, machine_names, flat, day, start, end)
        if machine and not seen:
            db.execute("insert into requests values (?, ?)", (request_id, machine))
    except BaseException:
        db.execute("rollback")
        raise
    db.execute("commit" if machine else "rollback")
    return machine
```

Only bookings that succeeded are remembered. If the answer was "full" or a refusal, the whole transaction is rolled back, the identifier with it, and a repetition asks the question afresh. Is that right? The resident never saw the first answer. If a machine has come free in the four seconds between, giving it to her is the better mistake.

One case is still open. If the same identifier arrives with a *different* request, the listing returns the answer to the first. A stricter version stores the request next to its answer and refuses when they do not match. That finds mistakes in the app quickly, because the usual cause is an identifier made once when the screen opens, and not once for each press.

### Reference 2, and reference 2

The table for the bookings has a word in it that an earlier version of this chapter left out: `autoincrement`. Without it, everything passes, and then this happens. The run is real; the family is not.

```text
2A books 9 to 10                   ref 1
3B books 9 to 10                   ref 2
3B cancels ref 2                   the answer is lost; the phone will try again
3B books 18 to 19 instead          ref 2
3B's phone repeats "cancel 2"      done
3B arrives at 18:00                no booking
```

In SQLite, a plain `integer primary key` gives a new row the number after the largest one *that is in the table now*. Delete the newest row, and its number is free again. With `autoincrement`, SQLite remembers the largest number it has ever used in that table and never goes back. The in-memory room keeps the promise with a counter that only goes up, and nobody thought of it as a promise worth testing in the database, since "the database makes the ids".

The table of promises near the start says that references never repeat. It was written for a class with one line of code behind it. When storage changes, walk down that table again, row by row, and ask of each one: who keeps this now?

## Changing the tables while people book

The database above belongs to version one: a machine is chosen when the booking is made, and `machine_hours` has a row for each machine and hour. Version two has no machine to put there. What it promises is a number, bookings against working machines, and a number is what the table should hold.

```python
COUNTS_TABLE = """
create table if not exists hour_counts (
    day text, hour integer, working integer not null,
    taken integer not null default 0 check (taken between 0 and working),
    primary key (day, hour));
"""


def open_day(db, day, working, opens=7, closes=22):
    """A day can be booked once its rows exist."""
    db.executemany("insert into hour_counts (day, hour, working) values (?, ?, ?)",
                   [(day, hour, working) for hour in range(opens, closes)])


def book_by_count(db, flat, day, start, end):
    """Version two's rule as one constraint. Returns the ref, or None if one of the hours is full."""
    db.execute("begin immediate")
    ref = None
    try:
        hours = db.execute("update hour_counts set taken = taken + 1 where day = ? and hour >= ? and hour < ?",
                           (day, start, end)).rowcount
        if hours < end - start:
            raise ValueError("those hours are not open for booking")
        _use_allowance(db, flat, day)
        ref = db.execute("insert into bookings (flat, day, start_hour, end_hour) values (?, ?, ?, ?)",
                         (flat, day, start, end)).lastrowid
    except sqlite3.IntegrityError:
        pass  # one more would be more than the machines that work in that hour
    finally:
        db.execute("commit" if ref else "rollback")
    return ref


def cancel_by_count(db, flat, ref):
    """Like cancel_in_database. The hours are given back by lowering their counts."""
    with all_or_nothing(db):
        row = db.execute("select flat, day, start_hour, end_hour from bookings where ref = ?", (ref,)).fetchone()
        if row and row[0] != flat:
            raise ValueError("a flat can cancel only its own bookings")
        if row:
            db.execute("update hour_counts set taken = taken - 1 where day = ? and hour >= ? and hour < ?", row[1:])
            db.execute("delete from bookings where ref = ?", (ref,))
            db.execute("update allowances set used = used - 1 where flat = ? and day = ?", row[:2])
    return row is not None
```

Compare `book_by_count` with `_claim`. There is no loop over the machines and no savepoint. One statement raises the count in every hour of the slot, and if any of them would pass the number of working machines, the check fails and SQLite undoes the whole statement. The promise of version two is a single line of the table definition. `cancel_by_count` is the other half. Whoever switches one and forgets the other has a room that fills up and never empties, so the two belong in the same release.

A breakdown lowers `working`. If an hour holds three bookings, the database refuses to lower it to two, because the check would fail. Somebody has to give way *first*, in the same transaction. The constraint does not know the rule about the newest booking, but it makes sure that the question is asked.

`open_day` has a side effect that turned out to be useful. A day can be booked once its rows exist, so opening the next week means inserting seven days of rows at 07:00 on Saturday. The booking window has become data.

Now for the harder part. The old tables are full of next week's bookings, and the residents keep pressing buttons. For one building the honest answer is to wait until 22:05, stop the program, change the tables in one transaction and start it again. Two hundred bookings take less than a second. Nobody washes at night, and a plan that uses this is better than a clever one that does not.

The careful way is for systems that never close, and for changes that you want to see working before you depend on them.

```python
COUNT_ALONG = """
create trigger count_up after insert on machine_hours begin
    update hour_counts set taken = taken + 1 where day = new.day and hour = new.hour; end;
create trigger count_down after delete on machine_hours begin
    update hour_counts set taken = taken - 1 where day = old.day and hour = old.hour; end;
"""

DIFFERENCES = """
select day, hour, taken, (select count(*) from machine_hours m where m.day = c.day and m.hour = c.hour) as really
from hour_counts c where taken != really
union all
select day, hour, null, count(*) from machine_hours m
where not exists (select 1 from hour_counts c where c.day = m.day and c.hour = m.hour) group by day, hour
"""


def start_counting(db):
    """Steps one and two: count along with every change from now on, and count what is there already."""
    db.executescript("begin immediate;" + COUNT_ALONG + """
        update hour_counts set taken = (select count(*) from machine_hours m
                                        where m.day = hour_counts.day and m.hour = hour_counts.hour);
        commit;""")


def switch_to_counts(db):
    """Step three: the counts decide from here on. Refuses while they disagree with the rows."""
    wrong = db.execute(DIFFERENCES).fetchall()
    if wrong:
        raise ValueError(f"the counts are wrong for {len(wrong)} hours")
    db.executescript("begin immediate; drop trigger count_up; drop trigger count_down; delete from machine_hours; commit;")


def switch_back(db, names):
    """The way back, for a night when nobody is washing: every booking gets a machine again."""
    with all_or_nothing(db):
        for (day,) in db.execute("select distinct day from bookings").fetchall():
            rows = db.execute("select day, start_hour, end_hour, flat, ref from bookings where day = ?", (day,))
            booked = [Booking(*row) for row in rows]
            given = name_in_order(booked, names)
            for booking in booked:
                name = given[booking.ref]
                db.executemany("insert into machine_hours values (?, ?, ?, ?)",
                               [(name, day, hour, booking.ref) for hour in range(booking.start, booking.end)])
                db.execute("update bookings set machine = ? where ref = ?", (name, booking.ref))
```

![Two lanes, one for the old rows and one for the new counts, across four steps: at first only the rows are written and decide; then both are written and the rows still decide; then the counts decide; at the end the rows are gone. An arrow leads back from the third step to the first](08-migration.svg)
<p align="center">Figure 13: the new table is written long before anything depends on it, and the way back stays open until the last step</p>

**Count along.** Two triggers raise and lower the counts whenever a row appears in `machine_hours` or disappears. They run inside the transaction that wrote the row, so a booking that is rolled back is not counted, not even one that was tried on machine A and then moved to B by a savepoint. In the same transaction the existing rows are counted. After that moment the counts are right, and nothing in the program has changed.

**Compare.** For a week, `DIFFERENCES` runs every night and should return nothing. The first night it returned eleven hours, all on one day. Someone had opened Monday to Saturday in the new table and forgotten Sunday. The second half of the query is there for exactly this mistake: an hour that is booked in the old table and *does not exist* in the new one is not a difference between two numbers, and the first half cannot see it. In the invented building it took one line to repair. If the counts had already been deciding, nobody could have booked a Sunday, and the Sunday bookings would have been the only ones not counted.

**Switch.** `switch_to_counts` checks once more and refuses while anything differs. From here on, `book_by_count` decides.

**Go back, if you must.** This is the step that plans usually lack, and here it looks impossible. Once the counts decide, the database accepts bookings that no machine was chosen for, such as 6B's duvet, which the old scheme would have refused. Can they be squeezed back into rows with a machine for each? They can, always. That is the proof of version two again: go through a day's bookings in the order in which they start, and there is a machine for every one. `switch_back` calls `name_in_order` and writes the rows. It should run at night, since it takes no notice of who is using which machine at this moment. Afterwards everything is as it was on the first day, and `start_counting` can begin again when the reason has been found.

A reverse gear is not a sign of doubt. Without one, the switch is a decision that has to be right, and people put such decisions off. With one, it is an ordinary Tuesday.

## What the app asks, and what residents are told

The design so far is a set of method calls. The phone speaks HTTP, and somebody has to write down what it may say.

| Request | Calls | Good answers |
| --- | --- | --- |
| `POST /bookings` | `book` | 201 with the load |
| `GET /days/2027-03-06` | `free_hours` | 200 with a number for each hour, and no names |
| `GET /bookings` | `washes_of` | 200 with the bookings of the flat that asks |
| `DELETE /bookings/12` | `cancel` | 204, also if it was gone already |
| `POST /bookings/12/finish` | `finish` | 204 |
| `POST /bookings/12/arrive` | `machine_for` | 200 with the name of a machine |
| `POST /wishes` | `join` | 202: noted, and nothing is promised |
| `POST /offers/12/accept` | `accept` | 204, or 410 if it has run out |

```text
POST /bookings
Request-Id: 7f1c…
{"day": "2027-03-06", "start": 9, "end": 11, "dry": 1}

201 Created
{"ref": 1, "day": "2027-03-06", "wash": [9, 11], "dry": [11, 12], "machine": null}
```

What is missing from the request matters most: the flat. The server knows who has signed in, and which flat that is. If the phone could send `"flat": "2A"`, somebody would sooner or later send somebody else's.

`Request-Id` is the identifier from the section on asking twice. There is an Internet-Draft for a standard header with this purpose, called `Idempotency-Key`; in December 2026 it was still a draft, so the name is yours to choose, and to write down.

The hours are sent as they stand on the wall, a date and two numbers, without a time zone. A wash "from nine to eleven in the basement" means nine by the clock in the basement, whatever the phone believes about its position. `"machine": null` is sent on purpose too. It tells the app's authors that this field will be empty until somebody arrives, so that nobody files it as a bug.

### Ways to say no

`Refused` carries a rule, and the rule picks the status code. HTTP defines 409 as a conflict with the current state of the thing asked for, 422 as a request that is understood but cannot be carried out as it stands, and 403 as understood and refused.

| Outcome | Status | Why |
| --- | --- | --- |
| `shape`, `hours`, `length` | 422 | the same request will never work |
| `past`, `early` | 422 | the slot is outside the open days, and the answer names the last open one |
| `limit`, `waiting`, `begun` | 409 | it depends on what the flat has at the moment |
| `owner` | 403 | references count from one, so nothing is given away by admitting that number 12 exists |
| full, which is no error in the code | 409, with other times | it may work in a minute |

*Full* is worth an argument. In Python it is `None`, a normal result. Over HTTP, a success status would make clients that only look at the code show a green tick, so here it is a 409 with a body that helps:

```text
409 Conflict
{"rule": "full", "other_times": [8, 7, 11], "can_wait": true}
```

Where do the other times come from? The hint is one small function in front of the pool.

### Python
```python
def other_times(desk, day, start, end, now, how_many=3):
    """The nearest starts on that day with room for as many hours. Of two equally near, the earlier first."""
    hours = end - start
    starts = [other for other in range(desk.rules.opens, desk.rules.closes - hours + 1)
              if hour_at(day, other) >= now[:13] and desk.washers.fits(Booking(day, other, other + hours, ""))]
    return sorted(starts, key=lambda other: (abs(other - start), other))[:how_many]
```

### TypeScript
```typescript
/** The nearest starts on that day with room for as many hours. Of two equally near, the earlier first. */
function otherTimes(desk: Desk, { day, start, end }: Slot, now: string, howMany = 3): number[] {
  const starts: number[] = [];
  for (let other = desk.rules.opens; other + end - start <= desk.rules.closes; other++) {
    const fits = desk.washers.fits({ day, start: other, end: other + end - start });
    if (hourAt(day, other) >= now.slice(0, 13) && fits) starts.push(other);
  }
  return starts.sort((a, b) => Math.abs(a - start) - Math.abs(b - start) || a - b).slice(0, howMany);
}
```

For two hours on the Saturday of Figure 6, somebody who asks for 9 to 11 is offered `[8, 7, 11]`. Eight o'clock is nearest: one machine is still free at 9, and only the hour from 10 is full. Seven and eleven are both two hours away, and the earlier comes first. Whether people prefer earlier or later is a guess. After a month the app will know how often each suggestion was taken, and can stop guessing. Two people who receive the same hint within a second may both follow it, and the slower one gets a fresh 409. A hint is a hint.

### Words for people

Messages are part of the design, because a message that does not say what to do next produces a phone call to the caretaker.

| Event | A message that causes a call | A message that does not |
| --- | --- | --- |
| Lost place | "Booking 6 was cancelled." | "Machine B has broken down, and there is no room for your wash today, 14 to 17. Free for three hours: 17 to 20 or 18 to 21. It does not count as one of your two." |
| New machine | "Machine changed." | "Machine B has stopped. Please carry on with machine C. It is yours until 15:00." |
| Offer | "A slot is available." | "Saturday, 9 to 11, is free after all. It is yours if you say so by 18:30. After that we ask the next flat." |
| Dryer lost | "Booking 2 was changed." | "One dryer is out until Monday. Your wash on Saturday, 9 to 11, stands. There will be no dryer after it." |

The good ones have three things in common: the hours in words, what is still valid, and what to do by when. None of them has a reference number as its subject. And they show what the return values must contain. `report_broken` returns the full booking and not only its reference, because by the time the message is written, the booking is no longer in the pool to be looked up.

## From the sheet on the door to the app

Before the app there was a sheet of paper: hours down the side, machines across the top, flat numbers in pencil. It had worked for thirty years. It was readable without a password, could not be down, and let two neighbours settle a swap with an eraser. An app that replaces it has to earn its place.

The launch went in three steps, and each could be undone by the caretaker without a programmer.

For two weeks the paper decided, and the caretaker typed the sheet into the app every evening. Nobody saw the app's answers but him. The typing found what no test had: two flats had written "9–10.30", which the sheet allows and the app does not; one machine-hour had three names in it; and "Tues. as usual" stood next to 4D. The half hours went back to the association, which decided to keep whole ones. The rest came back later as versions.

Then the app decided, and the paper stayed. Every morning at 06:45 the app *prints* the day: `name_in_order` gives each booking a likely machine, and the caretaker hangs the sheet on the door. That took an hour to build and has turned out to be the most useful feature of all. Residents without a phone ring the caretaker and see themselves on the sheet. And when the network in the basement fails, the building has a correct plan for the rest of the day, a pencil, and thirty years of practice.

What happens to pencil entries made while the app was away? The rule is that *for today, the paper is right*. Whoever stands at machine C with a wet basket cannot be told by a database that she is not there. When the app is back, the caretaker enters today's pencil marks first, with a method that skips the daily limit but not the pool: if the paper has more washes in an hour than there are machines, the app says so, and he goes downstairs. Bookings for later days made on the phone in the meantime do not exist, because the phones could not reach the server either. That is a pleasant side effect of a booking system that does not work offline, and a good reason not to make it.

The third step was to stop printing. The association has postponed it twice, and I think they are right.

Which numbers would tell you that the launch is going well? Not the number of bookings, which was always going to be the same. Look at the share of washes where somebody asked for a machine at the door, since a falling share means that people walk past the system. Look at how many "full" answers were followed by a booking for another time, and how many by nothing. And count the calls to the caretaker, by hand, on paper.

## Who may know when you wash?

A plan of who washes when is a plan of who is at home. The paper sheet showed it to anybody who came into the basement, and nobody minded, because one had to be in the basement. An app shows it to anybody with a password, from anywhere, for the whole week, and it can be copied by a program. Moving a list from a door to a phone is not a neutral act.

So the design answers each question with as little as it needs.

| Who asks | What they need | What they get | What they do not get |
| --- | --- | --- | --- |
| A resident looking for a slot | which hours are free | a number for each hour | flats |
| A resident whose machine is not empty | somebody to remind | a button, "remind the person before me" | who that is |
| The caretaker | who has a wash he must move | the flats for today and tomorrow | last month |
| The association | whether the rules are fair | washes per flat and half-year, for the draw | days and hours |
| The app's authors | what went wrong | a request identifier, a rule, a time | flats, unless a resident reports a problem |

`free_hours` returns numbers, and that was decided on the first page for a different reason: it was all the screen needed. It is a good habit to notice when the smallest answer is also the kindest one. The button for the full machine goes through the desk, which knows who had the hours before and sends a message without saying to whom.

How long should bookings be kept? In the European Union, data about identifiable people may be kept no longer than the purpose needs, and a flat number identifies a household well enough. The purposes here are few. The daily limit needs today. The draw needs one number for each flat, the weeks since its last win, and not the washes themselves. A complaint about a flooded floor needs to know who used machine B last Thursday. So the association wrote down fourteen days, and a job deletes what is older. The length is a decision for them and for the law of the place, not for the programmer, whose part is to make sure that there *is* a job and that it also covers the message log, the request identifiers and the printed sheets in the caretaker's drawer.

Abuse in a house with forty flats is small and inventive. One flat signed in as its neighbour, whose code was still the flat number, and cancelled the wash before its own. Another booked in the name of an empty flat all summer. A third joined every waiting list to see how popular its Saturday was. None of it needs clever security: codes that the residents choose themselves, a list of flats that are let, two wishes for each flat, and a message to the flat whenever something is changed in its name. The last one is the strongest. People tolerate rules, and they notice when their own washing disappears.

## Three bad mornings

These incidents are invented, like the building. Each has the shape of something that happens often.

### The door that opened an hour late

**Saturday, 3 April 2027.** At 07:00 the phones of the early risers say: "bookings are open until 4 April". They try again at 07:10, and at 07:30. At 08:00 it works.

**What people believed.** The first message in the caretaker's inbox said that the server was overloaded by the rush. The person who looked after the server saw a flat, bored curve, and restarted it anyway, at 07:55. Five minutes later everything worked, and the restart got the credit.

**What was true.** The program made its `now` from the server's clock, which ran on UTC, and nobody had noticed because in winter the building is an hour ahead and the desk had been written by someone who added that hour. On 28 March the clocks went forward. From then on the building was two hours ahead, and the program one. At seven o'clock on the wall, `now` said 06:00.

![Two clocks as horizontal scales, the wall and the program. They agree before 28 March; after it the program is an hour behind, so the opening at 07:00 program time is 08:00 on the wall](08-one-hour.svg)
<p align="center">Figure 14: an hour added by hand is right for five months of the year</p>

It had been wrong for a week. Between Sunday and Saturday, everybody whose wash began at 9 had been told at the door that it was not time yet, had waited or walked away, and had blamed the screen. No-shows had been released an hour late. All of it was noise until the one moment in the week when forty people looked at the same minute.

**What changed.** `now` is made from the time zone's *name*, such as `Europe/Vienna`, by a library that knows the rules, and never from a number of hours. One test runs the opening on both sides of the last Sunday in March and the last Sunday in October. And the screen in the basement shows the time that the program believes in, in the corner, small. The next time it is wrong, somebody will say so on the first day.

The slots themselves were never in danger. The clocks change at night, when the room is closed, so every opening day has the same fifteen hours, and "9 to 11" always means two of them. Chapter 4 has a car park that is not so lucky.

### Fourteen telephones in one night

**Friday, 14 May 2027, 23:50.** Flat 2A cancels its wash for Saturday, 9 to 11. Fourteen flats are waiting for that slot.

**What was seen.** On Saturday at 09:00 machine A stood empty. On Sunday three residents had turned off messages from the app, and one had written to the association.

**What was true.** The waiting list did precisely what it had been built to do. The log needs no comment.

```text
23:50  1C, answer by 00:20       03:20  1B, answer by 03:50
00:20  5A, answer by 00:50       03:50  3C, answer by 04:20
00:50  6B, answer by 01:20       04:20  4A, answer by 04:50
01:20  7D, answer by 01:50       04:50  5D, answer by 05:20
01:50  8A, answer by 02:20       05:20  6A, answer by 05:50
02:20  9C, answer by 02:50       05:50  7B, answer by 06:20
02:50  10D, answer by 03:20      06:20  8C, answer by 06:50
```

Every flat was woken, every offer ran out, and at 06:50 the list was empty. The slot was free on the screen from then on, but the people who wanted it had all been asked, and thought it had gone to somebody else.

**What changed.** Offers are made between 8:00 and 21:00 only, the two numbers in the class. With them, the same night goes like this: silence, then 1C at 08:00 and 5A at 08:30, who has until nine. During the night the slot is visible to everybody, and somebody who is awake may simply take it. That is not quite fair to the list. The association knew, and preferred it to the alternative.

The tests had covered the chain of offers from the first flat to the last. They used `2027-03-05T18:00`, because that is a reasonable time.

### The hour that stayed full

**A week in June.** Thursday from 19 to 20 is full, says the app. Four residents complain between Saturday and Wednesday. Each time, somebody looks at the bookings, finds only two for that hour, and answers that it seems to be fine now.

**What was true.** On Saturday, a flat that was moving out had asked for its last wash to be removed. The caretaker's nephew, who is good with computers, did it with a line of SQL: `delete from bookings where ref = 1207`. The count for that hour stayed at three. Counts, he learnt later, are only right as long as every change goes through the code that keeps them.

**Why it took five days.** The people who looked were counting the bookings, and the program was reading the counts. Both were sure of their number. Nobody put the two next to each other, although the query for exactly that, `DIFFERENCES`, had been written for the move and deleted when the move was over.

**What changed.** The comparison runs every night again, now between the counts and the bookings, and sends a message if it finds anything. It does not repair by itself: a wrong count is a symptom, and somebody should hear about it before it is healed. There is also a command for removing a flat with everything that belongs to it. If people need a line of SQL to do an ordinary job, the job is missing from the design.

## Edge cases

| Case | What happens | Why |
| --- | --- | --- |
| A slot from 9 to 9 | refused | a slot must end after it starts |
| 21 to 23, when the room closes at 22 | refused | outside opening hours |
| 9 to 13, or 9.5 to 11 | refused | longer than three hours; whole hours only |
| 9–11 next to 11–13 on one machine | both allowed | half-open slots do not clash |
| 21 to 22 with an hour of drying | none | the dryer would run after closing time |
| 30 February | refused | `is_date` insists that the text names a real day |
| All three machines broken | `None` | correct, but the app should say "no machines working"; `Pool.working` tells it |
| `report_broken` on a broken machine | the new date replaces the old one | the engineer has called again; if it is later, more bookings may give way |
| `report_broken("D")` | refused | there is no machine D |
| Cancelling twice | the second returns `None` | the booking is already gone |
| Arriving an hour early | `None` | nothing of that flat covers this hour, and the screen can say when it begins |
| The machine is still full of somebody's washing | nothing in the code | the model says the machine is free, and the basket next to it says how people have solved this since there were machines |

The last row is a reminder that the model is not the world: a list of bookings can be emptied in a microsecond, a drum full of wet towels cannot. Interviewers like candidates who notice where the software stops and people take over.

## Extensions an interviewer might ask for

**"Choose the machine more fairly."** Both designs take the first free machine, so machine A wears out first. The choice is one line, and it can become a rule passed in from outside: the machine used least this month, or simply the next one round. Chapter 4, Rules You Can Swap, shows how to give a rule like this a place of its own. In the pool it must choose only among idle machines, so it receives those and returns one of them. Before you build it, ask whether even wear is wanted. Three machines that wear out together also fail together. A caretaker might prefer to replace one a year.

**"Tell me the machine a day before."** Naming early is possible at a price, and the proof says what it is. If all of tomorrow's bookings get their machines tonight, in the order in which they start, the plan is good. Every booking made *afterwards* has to fit around fixed ones, so the complaint about the duvet returns, for tomorrow only. A middle way is to name in the evening for those who asked for it and leave the rest open.

**"Let the caretaker overrule."** A burst pipe on the fourth floor needs three machines at once, now. Overruling is a use case of its own with its own method, and not a flag `force=True` that finds its way into every call. It takes machines out in the ordinary way, gives a reason, and produces the ordinary messages to those who lose their place. The desk stays consistent, because the caretaker is powerful and still comes in through the door.

**"Run it for a hundred buildings."** Each building gets its own desk, and nothing crosses between buildings, so the desks never need to talk to each other. In the database, every table gains a building column, and the primary keys include it. The lock in `begin immediate` covers a whole SQLite file, so a hundred busy buildings would either keep one file each, which is a respectable answer, or move to a database with row-level locking such as PostgreSQL. The classes do not change. What does change is Saturday, 07:00: a hundred draws and a hundred openings in the same second. Let each building open at its own minute.

**"Charge for it."** A fixed price for each wash, on the monthly bill. The surprising part is what a booking is worth when it is cancelled, shortened, lost in a breakdown or ignored. Every way in which a booking can end needs a price, and the list of those ways is in this chapter already. The bill should come from what happened at the machine, and it should be written when it happened. Chapter 9 is about splitting money without losing a cent.

**"Two rooms."** The neighbouring block has its own basement, and residents may use both. If each room is a pool of its own, and people choose the room, nothing is new. If the system may choose, the walk to the other building is a cost, and a wish for "either" becomes a request that two pools have to be asked about. *Both or neither* was version four. *Either, but not both* is the same idea with one word changed, and the same place in `Desk.book` would hold it.

## Too much laundry

Here is the design that somebody proposes on the first day, having read this far too quickly.

```text
AbstractBookableResource
  WashingMachine, TumbleDryer, (future: Sauna, PartyRoom)
BookingRepository, MachineRepository, ResidentRepository     one interface and one class each
BookingPolicy                                                an interface
  DailyLimitPolicy, OpeningHoursPolicy, SlotLengthPolicy, PolicyChain
BookingStateMachine                                          Requested, Confirmed, Active, Done
AllocationStrategy                                           an interface
  FirstFreeStrategy
BookingEventBus, BookingCreatedEvent, BookingCancelledEvent  no listeners yet
BookingService, BookingFacade                                one calls the other
```

Twenty-two names for three washing machines, not counting the sauna. Each has a good story, and the stories are in this book. How do you argue with it, without simply saying that you prefer small programs?

Ask each name for the request it is waiting for, and compare that with the requests that actually came.

| Prepared for | What came | Did the preparation help? |
| --- | --- | --- |
| new kinds of machine, by a common parent | dryers | no: a second pool of the same class needed no parent |
| new rules, by a chain of policies | the clock, which every rule needs | no: every policy would have needed a new argument |
| new states | offers and no-shows | no: an offer was a booking, a no-show a booking of no hours |
| other ways to choose a machine | not choosing one until later | no: the interface returned a machine at booking time, which was the thing to change |
| another database | the same database with other tables | no: the repository's methods said "machine" |

Five preparations, and each would have had to be undone. That is more than bad luck. Preparing for change means guessing *along which line* the change will come, and the guess is made on the day when the least is known. The hundred lines of version one had no preparation in them at all and were replaced in an afternoon, because there were a hundred of them.

Some preparation did pay, and none of it looks like a pattern. The room was the only way in. References were numbers with no meaning. "Full" was separated from "refused". Bookings were values that could not be changed from outside. Those cost nothing on the first day, and every later version leaned on them.

It can also be too little. The same program as one function, with a dictionary and a loop, is thirty lines long and quite readable. It goes wrong at the first breakdown, when the rules for moving are copied from the rules for booking. The signal is the copy, not the length.

And there is a smaller answer still. A house with six flats needs a sheet of paper and a pencil. If the interviewer describes six flats, say so, and then ask what they would like to practise.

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

### A judge who cannot make the same mistake

The pool rests on a proof, and a proof can have a hole in it. So test the claim against something too stupid to be clever. For a small day, try *every* way of giving machines to bookings, and see whether one of them works.

```python
def by_trying_everything(bookings, names):
    """Can these bookings be placed at all? Tries every way of handing out the machines. Slow, and hard to get wrong."""
    for given in itertools.product(names, repeat=len(bookings)):
        pairs = itertools.combinations(zip(bookings, given), 2)
        if not any(m == n and a.overlaps(b.day, b.start, b.end) for (a, m), (b, n) in pairs):
            return True
    return False
```

Seven bookings and three machines give 2,187 ways. For random small days, `Pool.fits` and `by_trying_everything` have to agree, in both directions: whatever the pool accepts can be placed, and whatever it refuses cannot. The second direction is easily forgotten. A pool that refused everything would pass the first.

Such a judge is valuable because it shares no idea with the thing it judges. A second implementation by the same person, on the same afternoon, usually shares the misunderstanding.

### A fortnight of nonsense

For the grown design there is a larger version of the random weekend. Its promises are these.

```python
def check_desk(desk, now):
    """Raise AssertionError if a promise of the grown design is broken at this moment."""
    hour = now[:13]
    for pool in (desk.washers, desk.dryers):
        for later in {h for b in pool.bookings for h in hours_of(b) if h >= hour}:
            assert pool.spare(later) >= 0, "more bookings than machines"
        used = [pool.machine_for(b.ref, hour) for b in pool.bookings if covers(b, hour) and pool.has_arrived(b.ref)]
        assert len(set(used)) == len(used), "two loads were sent to one machine"
        assert set(used) <= set(pool.working(hour)), "a load was sent to a broken machine"
    for wash in desk.washers.bookings:
        assert len(desk.washes_of(wash.flat, wash.day)) <= desk.rules.washes_a_day, "a flat is over its limit"
    for dry in desk.dryers.bookings:
        wash = desk.washers.get(dry.ref)
        assert wash and wash.flat == dry.flat and wash.end <= dry.start, "a dry without its wash"
```

Around them, a driver of some ninety lines plays an invented building. It moves the clock by between one minute and one hour, and at each step a flat books, cancels, finishes, joins the list or accepts an offer, or a machine breaks or comes back. Most people turn up for their wash, some of them too late. The driver keeps a list of its own of the references that ought to be on the books, and compares. It also remembers which machine everyone was sent to, and calls `tick` twice, to see that the second time does nothing. Six fortnights contained 1,585 bookings, 779 times "full", 487 washes and dries that gave way, 522 no-shows and 255 offers. Five times, somebody's machine broke in the middle of a wash and there was another one to go to.

Five is few. A path that is taken five times in six fortnights may not be taken at all in the one that runs before a release. Look at such counts before you trust a random test, and write the rare cases by hand.

Does the driver notice anything? Break the program on purpose, one line at a time.

| What was broken | What noticed | When |
| --- | --- | --- |
| `fits` looks only at the first hour | "more bookings than machines" | at once |
| `cancel` forgets the dryer | "a dry without its wash" | at once |
| `tidy` removes today as well | "a booking vanished, or came back" | at once |
| offers never run out | "an offer outlived its time" | at once |
| booking the running hour is not arriving | "standing there, and not counted as there" | second fortnight |
| an interrupted wash is not sent on | "interrupted and forgotten" | second fortnight |
| a wash in progress may be taken away | "taken away from somebody who was using it" | fourth fortnight |

The last four had all slipped through the first version of the driver, and it reported success. It checked promises about *numbers*. These four break promises about a *person*: an offer ends when we said it would, and whoever is using a machine keeps it or is sent to another. Nobody had written those sentences down, so nobody checked them. When the program is broken and the tests are content, look for the promise that is missing from the list.

### Moments worth testing

Time goes wrong at the edges, and the edges are known in advance: Saturday at 06:59 and at 07:00; Sunday night and Monday morning; 9:14 and 9:15 for a booking at nine; the last minute of an offer; 20:59 and 21:00 for offers; an offer for a slot that begins in ten minutes; a breakdown whose end lies on another day; the last hour before closing. Each is one line, since `now` is an argument. The random driver hits them rarely, and a table hits them every time.

The test with two threads needs the opposite treatment. A race may not show up in a thousand runs, so make it likely by slowing down the check, as `SlowMachine` does. Without `LockedRoom`, both flats then get the machine on every run. A test that proves the danger is real is what stops a well-meaning colleague from removing the lock later because "it never seems to matter".

## Python and TypeScript, where they differ

**What a request is.** Python's `Booking` is a `NamedTuple`, so two bookings with the same content are equal, and `self.wishes.remove(wish)` finds any wish that *looks* like this one. In TypeScript, two objects with the same content are different, and `indexOf(wish)` finds this very object. Both listings work, for different reasons: in Python two equal wishes are interchangeable, and in TypeScript the loop holds the object itself. Move the wishes into a database and read them back, and the TypeScript version stops finding them. Compare by a number of their own then.

**Text as time.** Comparing strings with `<` works alike in both languages for plain ASCII such as `2027-03-06T09`. Sorting does too, with one trap: JavaScript's `sort` without a comparison turns everything into text. For hours written by `hour_at` that is what we want. For a list of references it puts 10 before 9.

**A day without a time zone.** Python has `date`, which is just that. JavaScript's `Date` is a moment, and `new Date("2027-03-06T00:00")` means midnight wherever the program happens to run. The listings add a `Z`, count in UTC and cut the date off again, so that no local rule can interfere. `addDays`, `lastDay` and `minutesLater` are the only places that do it, and none of them has anything to do with the building's time zone. Turning the clock on the server into the time on the wall is somebody else's job, at the edge.

**Whole numbers.** Python asks `type(start) is int`, because `isinstance(True, int)` is true and a booking from `True` to 3 is not what anybody meant. JavaScript's `Number.isInteger(9.0)` is true, since there is only one kind of number, and that is fine.

**Defaults that are shared.** `rules=HouseRules()` in Python creates one object when the class is defined and gives the same one to every desk. With a list that would be the classic mistake. It is safe here because the class is frozen, so there is nothing to share but numbers.

**Falling out of a loop.** Both languages let you break an outer promise by *leaving early*. `continue` in the draw and `except Refused` around a single booking decide how much is lost when one thing goes wrong. In TypeScript, `catch` receives anything, a programming mistake included, so each one that stands around a booking asks `instanceof Refused` first and throws the rest on.

## Mock interview: practice rooms at a music school

This one goes well. It is about forty minutes long in real life. The remarks in italics say what the interviewer is weighing.

**Interviewer:** A music school has six practice rooms. Two of them have a grand piano. Students book a room for an hour or two. Design the part that decides who gets in.
**Candidate:** Who needs a piano?
**Interviewer:** Pianists, obviously. Everybody else is happy anywhere.
**Candidate:** May a violinist sit in a piano room, if it's free?
**Interviewer:** Yes. We're short of rooms.
**Candidate:** Do they need to know the room when they book?
**Interviewer:** They pick up a key at the front desk. So, no.
**Candidate:** Longest booking two hours, whole hours. How far ahead, and is there a limit for each student?
**Interviewer:** A week. Two hours a day.

*Her first three questions were about pianos and keys, and those are the ones on which the design will turn. The limit and the week she got out of the way in a single sentence.*

**Candidate:** Then I'd like to book *hours*, and hand out rooms when people pick up the key. For each hour I keep two counts. Pianists, at most two. Everybody together, at most six. A booking fits if both hold in all its hours.
**Interviewer:** And that's enough?
**Candidate:** With six equal rooms it would be. When somebody arrives, the others who are here now hold at most five, so one is free, and it stays hers. With pianos... let me try to say the same sentence. A pianist arrives. The other pianists hold at most one of the two piano rooms. But a violinist may be sitting in the second.

*She checks the argument in the case where it might break, and says aloud where it does. This is the moment the interviewer was hoping for.*

**Candidate:** So handing them out carelessly fails. If violinists get plain rooms first, it's better. Is it always enough? Let me shrink it: one piano room, one plain room. Pianist from nine to ten. Violin from nine to eleven, so plain. Second violin from ten to twelve: the plain room is taken until eleven, so she gets the piano. Then a pianist from eleven to twelve. The piano is taken until twelve.
**Interviewer:** Bad luck, or bad planning?
**Candidate:** Let me see if any plan works. The two violins overlap at ten, so one of them must be in the piano room. The first can't, there's a pianist at nine. The second can't, there's a pianist at eleven. So no plan. And the counts were fine: never more than two people, never more than one pianist.

![A timetable from nine to twelve with one piano room and one plain room. The two violins overlap from ten to eleven, so one of them has to be in the piano room, and each meets a pianist there](08-pianos.svg)
<p align="center">Figure 15: in every hour the numbers are fine, and no plan exists</p>

*A counterexample with four bookings, found at the board in three minutes. Many candidates would have announced the two counts and moved on, and the interviewer would have had to break it for them.*

**Interviewer:** So what do we do?
**Candidate:** I see three ways, and they cost different things. First, let people change rooms on the hour. Then every hour stands alone, pianists first, and the two counts are enough. A violinist can carry her violin next door. I'd ask the school whether that's acceptable.
**Interviewer:** The cellists will hate it.
**Candidate:** Second: a booking is accepted only if a complete plan exists for that day, for everybody. That's a search. For six rooms and a day of bookings it's small, since at each start I only have to decide "piano room or plain room", and I'd go through them in order and back up when I get stuck. Nobody's told the plan, so it may change until people arrive.
**Interviewer:** And the third?
**Candidate:** Keep them apart. The two piano rooms are for pianists. Two hours before, whatever is still free there is opened to everybody. Two pools, two simple counts, and the rooms are only wasted if nobody comes by on the day.
**Interviewer:** Which one would you build?
**Candidate:** The third. The rule can be explained at the front desk in one sentence, and "why did I not get a room when the plan says there was one?" never comes up. I'd write down how many people were turned away while a piano room stood empty. If it's more than a few in a week, I'd build the search behind the same method. The callers wouldn't notice.

*She offered the cleverest option second and chose the simplest, with a number that would change her mind. That is an engineer's answer. A weaker candidate falls in love with the search.*

**Interviewer:** When the piano rooms open two hours before, does that need a timer?
**Candidate:** No. "Open to everybody" is a question about the time now and the hour asked for, so I'd compute it when somebody books. There's one catch: a violinist who booked a piano room at one for three o'clock may still be there at four, when a pianist has a booking. So a violinist gets the piano room only if it's free for her *whole* booking, and that includes hours further away than two.
**Interviewer:** Two students press the button at the same moment.
**Candidate:** One lock around a whole request, or one transaction. Not one for each room, because "two hours a day" has to be checked across all of them. If the counts are in a table with a row for each hour and a check constraint, the database stops me even if I get the code wrong.
**Interviewer:** How would you test it?
**Candidate:** Against brute force. For four rooms and seven bookings I can try every plan. Whatever my rule accepts must have a plan. The other direction won't hold for the third option, since it refuses things that could be planned, so I'd count those and not call it a failure. That's also the number I wanted to write down for the school.

*Her tests distinguish between "wrong" and "stricter than necessary". Strong hire. If one looks for something: she never asked what happens when nobody picks up the key.*

## Mock interview: the parish marquee

This one starts badly. Watch what makes it recover.

**Interviewer:** Four parishes own a marquee together. It's lent to clubs and families for weekends. Design the system that lends it.
**Candidate:** So I have a class `Marquee`. It has a field `available`, true or false. `lend()` checks that it's true and sets it to false, `bring_back()` sets it to true.

```text
class Marquee:
    available = True
    borrower = None

    def lend(self, who):
        if not self.available: raise ValueError("already lent")
        self.available, self.borrower = False, who
```

*No question yet, and a design on the board after forty seconds. The interviewer decides to use it.*

**Interviewer:** It's the third of May. The tennis club has it until tomorrow. St Anne's rings and wants it for the twelfth of June.
**Candidate:** `available` is false, so... we refuse. No. We put a date on it. `available_from`, that's the fifth of May. The twelfth of June is later, so yes.
**Interviewer:** Good. Now the scouts would like the weekend of the twenty-second of May.
**Candidate:** `available_from` would be... after St Anne's now. The fourteenth of June. So it says no, and it's standing in the shed.

*Silence for ten seconds. The interviewer does not help. It is the most useful silence in the interview.*

**Candidate:** The field is wrong, and a better field would be wrong too. I was modelling where the marquee is *today*, like something on a shelf. But nobody asks that. They ask "can I have it from this day to that day?". Available isn't a property of the marquee. It's the answer to a question that has dates in it.
**Interviewer:** So?
**Candidate:** So there's a list of loans, each with a first day and a last day, and "available" is computed: no loan touches those days. I'd like to start again with questions, if that's all right.

*He has said precisely what was wrong, in general terms and not just for the example. From here on, the first two minutes hardly matter.*

**Candidate:** Who decides if two parishes want the same weekend? What happens between two loans? What goes wrong most often?
**Interviewer:** First come, first served, a year ahead. In between somebody has to collect it. And what goes wrong is rain. If it's packed wet it goes mouldy, so it has to hang in the barn for two days.
**Candidate:** You only know that afterwards.
**Interviewer:** On Sunday evening, usually.
**Candidate:** Let me think about what that does. A weekend is Friday to Sunday. If the next loan is the following weekend, Monday and Tuesday are free, and two days of drying cost nothing. It only hurts when somebody borrows it during the week. I could always block two days after a loan. That refuses some weekday loans for rain that never came.
**Interviewer:** Or?
**Candidate:** Or accept them "if it is dry", and say so when they book. The loan has a state then: certain, or waiting for the weather. On Sunday evening whoever brings it back says wet or dry. If it's wet, the loan that is touching those two days gives way, and we ring them on Sunday and not on Monday morning when they're standing in front of the barn.

*Good. He separates what is known when booking from what is known later, and he gives the bad news a time and a person.*

**Interviewer:** Write me the core.

```text
class Shed:
    DRYING = 2                                   days

    def touching(self, first, last):             loans that share a day with first..last
    def ask(self, who, first, last):
        if self.touching(first, last):           return None        taken
        rainy = self.touching(first - DRYING, first - 1)
        loan = Loan(who, first, last, certain = not rainy)
    def came_back(self, loan, wet):
        for later in self.touching(loan.last + 1, loan.last + DRYING):
            if wet:  remove it and return it, so that somebody rings
            else:    later becomes certain
```

**Interviewer:** St Anne's rings again. They'd like to have it for the *Thursday* before their weekend as well, and somebody has a loan "if it is dry" that ends on that Tuesday.
**Candidate:** That's `ask` for one more day, or better a method that changes a loan and checks everything again. And then theirs would turn from certain into "if it is dry", because now there's a loan within two days before it. They should be told before they agree. My `ask` returns the loan, so the caller sees `certain`. But look, there's a hole. If a loan is made *before* an existing one, the existing one was certain, and now rain might touch it. I only look backwards.
**Interviewer:** What would you do?
**Candidate:** First come, first served. The older loan has been told it's certain, so it stays certain. The new one can't be made if its two drying days would touch a loan that's certain. So `ask` has to look both ways: a loan before me makes *me* uncertain, a certain loan after me refuses me.

*He found his own gap by changing the order of events. The interviewer writes down: "Reads his code against the calendar."*

**Interviewer:** Four parishes, four people with laptops.
**Candidate:** One database, and the question and the entry in one transaction. With so few loans I'd lock the whole table while booking. Nobody will ever wait for it. If I used PostgreSQL, I'd also let it forbid overlapping loans, so that a mistake of mine can't put two weddings on one Saturday.
**Interviewer:** Last question. What if I'd asked for ten marquees?
**Candidate:** Then I'd ask if they're all the same size. If they are, I'd count loans for each day and decide which one goes out when they come to collect it. The drying makes it harder, because that belongs to one particular marquee. Wet ones reduce the number I have for two days, like a machine that has broken down. I'd have to choose who gives way, and I'd ask you who that should be.

*Hire. The note says: "Began with a flag. Understood why it could not work, not only that it did not. Asks who decides." The flag is not mentioned again in the discussion afterwards.*

## Interview questions

**Why does the room, and not the machine, enforce the daily limit?**
Because no machine can see all of a flat's bookings. Machine A knows about 2A's wash on A and nothing about 2A's wash on C. A promise has to live with an object that sees everything the promise is about. When dryers arrive, the same argument moves the limit up once more, from the pool to the desk.

**Why return `None` for a full room and raise an error for a third booking?**
A full room is an ordinary answer on a Saturday, and every caller has to deal with it, usually by showing other times. A third booking breaks a rule that the app could have checked beforehand. If both raised, callers would wrap everything in `try` and treat "come back at eleven" and "you are not allowed to do this" alike. If both returned `None`, nobody could tell the resident which of the two it was.

**When would you *not* give the resident a machine at booking time?**
When the machines are interchangeable and people care only about the hours. Naming a machine early makes a decision that nobody asked for, and the decision gets in the way of later bookings. Name it early if the resident needs to know (a room number on an invitation), or if the things differ in a way that matters.

**How do you convince somebody that counting per hour is enough?**
Hand out the machines in the order in which the bookings start. When a booking's turn comes, every other booking that is using a machine at that moment covers this same hour. There are fewer of those than machines, since the count includes the booking itself. So one is idle, and it can be kept until the end. The argument needs equal machines, and bookings that stay on one machine from start to finish.

**When is it not enough?**
As soon as some bookings can use only some of the machines. The music school has four bookings and two rooms where the numbers are right in every hour and no plan exists. Then either keep separate pools, or let people move between hours, or search for a complete plan before saying yes.

**Two residents ask for the last machine at the same instant. What happens?**
In one process, a lock around the whole request makes the second one wait, and it then finds the room full. With several servers the lock moves into the database: a transaction that takes the write lock before it reads, and a constraint that makes a clash impossible even if the code is wrong. I would mention both, because the first gives a clean answer and the second gives a safe one.

**Why is the lock around everything, and not one for each machine?**
Some promises span machines: two washes a day, washer and dryer together, "whoever waits is asked first". A lock for each machine protects none of them. It would also allow more work in parallel, which nobody needs at 80 requests a day.

**How would you store this?**
A table of bookings with the reference as its key. For version one, a row for each machine and hour, with those as the primary key. For version two, a row for each hour with a count and the number of working machines, and a check that one does not exceed the other. An allowance for each flat and day. All of them change in one transaction, or not at all.

**The phone sends the same booking twice. How do you notice?**
The phone makes up an identifier when the button is pressed and sends it with each attempt. The server stores it with the answer, in the same transaction as the booking, and gives the stored answer to a repetition. Comparing flat, day and hours is no substitute, because a family may really want two machines at once.

**Isn't a held slot a third state, next to free and booked?**
It can be, and then every method has to know about it. Ask first what "held" has to do. Here it takes the hours, counts towards the limit and competes in a breakdown, just as a booking does. So it is a booking, and a separate list remembers which bookings still need a yes, and by when.

**How do you test something that depends on the time?**
By passing the time in. There is no waiting and no replaced clock, and the test can stand on both sides of any edge: 06:59 and 07:00, 9:14 and 9:15. One place in the program reads the real clock, at the very outside, and that place also decides which time zone the building is in.

**The machines are full every Saturday. What do you change?**
First, nothing in the code. A better algorithm gave this building half a machine-hour more on a full Saturday. What a design can change is who gets the slots and who has to be fast: a draw with a public seed, and a memory for those who have gone without. If the building needs more washes, it needs another machine, and the count of "full" answers is the argument for buying one.

**You have forty minutes. What do you leave out?**
Dryers, waiting lists, draws and storage, and I say so. I would do the rules, the split between room and machine, `book` and `report_broken` in code, one race, and the random test in two sentences. Then I would name the one thing I'd change next, which is the early choice of a machine, and give the example with the duvet.

**Which part of this would you worry about in production?**
The minute job. Everything else happens because somebody pressed a button, and they notice when it fails. If `tick` stops running, offers never expire, no-shows keep their machines, and nobody gets an error. So it writes down when it last ran, and something else complains if that was more than five minutes ago.

## Try it

1. Two machines and version one. Find the shortest series of bookings after which `book` says "full" although everybody could have been served. Show that it cannot be done with fewer.
2. 4D and 9D would both like Tuesdays from 18 to 20, and agree to take turns, week by week. What changes in `StandingOrders`?
3. The association wants no flat to wash more than six hours in a week. Where does that rule go, and what else has to change?
4. After a breakdown, let the booking that *ends last* give way. Prove that no other rule loses fewer bookings. Why might the association still refuse it?
5. Two flats want to swap their slots. Write `swap`. Why can the app not simply cancel both and book both again?
6. The engineer needs machine B on Thursday from 10 to 12 for a service. No booking has to be cancelled if there is room. Write a function that gives each of Thursday's bookings a machine and leaves B alone during the visit.
7. 6B has been waiting for three weeks for three hours in a row on a Saturday, for her duvet. Single hours come free all the time, and shorter wishes take them. What could the waiting list do?
8. A fourth washer, D, will be delivered on Wednesday, 12 May, at 07:00. Bookings for that week open on the Saturday before. How do you add it?
9. The association changes its mind and allows bookings in half hours. What changes?
10. Every flat should get a reminder an hour before its wash. Where does that go?
11. "Saturday, any two hours before 13:00" is what most people really mean when they join the waiting list. Add it.
12. A neighbouring block, whose basement is flooded, shares the room for a year. Each block is promised one washer in every hour, and the third is for whoever comes first. Write the check.

### Worked answers

**1. The shortest fragment.** Three bookings are enough: 8–9 goes to A, 8–10 goes to B because A is busy, and 10–11 goes to A. Now somebody asks for 9–11. A is busy from 10 and B until 10, so the room is full. In fact the bookings 8–9 and 9–11 could have shared A, with 8–10 and 10–11 on B.

Two are not enough. To refuse a request that could be served, each machine must be busy in some hour of it, while no hour of it is busy on both. With two bookings, one is on A and the other on B. First fit uses B only if the new booking clashes with the one on A, so these two overlap. The request clashes with each of them as well. Now three unbroken stretches of time that meet two by two always have one hour that belongs to all three. In that hour both machines are taken, and the request is refused with good reason.

A cancellation changes this. Book 8–9 and 8–10, then 10–11, and cancel something: every cancelled booking leaves a trace in where the later ones went. Rooms get more fragmented in use than any list of their present bookings can explain.

**2. Taking turns.** The first idea is "4D in even weeks, 9D in odd ones", using the number of the calendar week. It works until New Year. The Tuesday of 29 December 2026 lies in week 53, and the one after it in week 1, both odd, so 9D washes twice running and 4D writes to the association.

Count weeks from a fixed Tuesday of the order's own instead: an order gets two more fields, `first`, a date, and `every`, a number of weeks. It applies on a day if the number of days since `first` divides by seven times `every`. The other change is in `add`, which refuses two orders at the same time. Two orders with the same `every` never meet if their first dates are a number of weeks apart that `every` does not divide. If the two orders have different rhythms, say every second and every third week, they will meet sooner or later. Refuse that combination and save yourself the arithmetic: the building has not asked for it.

**3. Six hours a week.** The rule spans days and machines, so it goes into the desk, next to the daily limit, and is counted in the same way.

### Python
```python
def hours_in_week(desk, flat, day):
    monday = date.fromisoformat(day) - timedelta(days=date.fromisoformat(day).weekday())
    week = {(monday + timedelta(days=n)).isoformat() for n in range(7)}
    return sum(b.end - b.start for b in desk.washers.bookings if b.flat == flat and b.day in week)
```

`book` calls it with the day of the new booking, adds the new hours and refuses above six. The day matters. On a Saturday people book for *next* week, so "this week" must be the week of the wash and not of today.

Now the trap. 2A washes from 9 to 12 on Monday and again on Tuesday. On Tuesday evening `hours_in_week` returns 6. During the night `tidy` forgets the days that are over, and on Wednesday it returns 0. The limit has gone, no test of `book` fails, and the building's keenest washer finds it within a week. `tidy` has to keep everything from Monday on.

Two questions for the association are left. A no-show is a booking of no hours, so should ignoring a wash give back its hours for the week? And does a standing order count? I would say no to the first and yes to the second, but neither follows from the rule as they put it.

**4. Who gives way.** Go through the hours of the outage from first to last, and stop at the first hour with one booking too many. Somebody in this hour has to go, whatever the rule. The hours before it are already fine, so what matters from here on is only which hours the removed booking frees *from now on*. Every candidate covers this hour and continues without a gap until its end. So the one that ends last frees everything that any other would free, and perhaps more.

Now take any other way of choosing that removes as few bookings as possible. At this hour it removes some candidate. Exchange that one for the booking that ends last. If the other way had removed that one as well, later, nothing is lost by doing it now. The later hours are at least as free as before, so the plan still works, with no more removals. Repeat this at each hour with a booking too many, and the other plan has turned into ours without getting longer.

The association might refuse because the rule has a taste. It always picks on long washes, and it does not care when they were booked. The family with the duvet, who planned a week ahead, gives way to somebody who booked for an hour ten minutes ago. The simulation in version two put a number on the difference, about a quarter of a booking for each breakdown. That is a small price for a rule that people find fair. As before, it is their decision, and `gives_way` is the one line in which it is made.

**5. Swapping.** Cancelling both and booking again opens a gap. Between the two steps the waiting list may offer the slot to a third flat, and if the second booking fails, the first is gone. It also makes new references, so the reminders and the slip of paper on the fridge are wrong. A swap exchanges the *flats* and leaves the bookings where they are.

### Python
```python
def swap(desk, first, second, now):
    """Two flats exchange loads that are still to come. Each load keeps its ref, its hours and its dryer."""
    a, b = desk.load(first), desk.load(second)
    if a is None or b is None or min(hour_at(load.wash.day, load.wash.start) for load in (a, b)) <= now:
        raise Refused("begun", "both loads must still be to come")
    for mine, theirs in ((a.wash, b.wash), (b.wash, a.wash)):
        if mine.day != theirs.day and len(desk.washes_of(mine.flat, theirs.day)) >= desk.rules.washes_a_day:
            raise Refused("limit", f"flat {mine.flat} has used its bookings for {theirs.day}")
    for load, flat in ((a, b.wash.flat), (b, a.wash.flat)):
        for pool, part in ((desk.washers, load.wash), (desk.dryers, load.dry)):
            if part:
                pool.remove(part.ref)
                pool.add(part._replace(flat=flat))
```

### TypeScript
```typescript
/** Two flats exchange loads that are still to come. Each load keeps its ref, its hours and its dryer. */
function swap(desk: Desk, first: number, second: number, now: string): void {
  const [a, b] = [desk.load(first), desk.load(second)];
  if (a === null || b === null || [a, b].some(({ wash }) => hourAt(wash.day, wash.start) <= now)) {
    throw new Refused("begun", "both loads must still be to come");
  }
  for (const [mine, theirs] of [[a.wash, b.wash], [b.wash, a.wash]]) {
    if (mine.day !== theirs.day && desk.washesOf(mine.flat, theirs.day).length >= desk.rules.washesADay) {
      throw new Refused("limit", `flat ${mine.flat} has used its bookings for ${theirs.day}`);
    }
  }
  for (const { load, flat } of [{ load: a, flat: b.wash.flat }, { load: b, flat: a.wash.flat }]) {
    desk.washers.remove(load.wash.ref);
    desk.washers.add({ ...load.wash, flat });
    if (load.dry === null) continue;
    desk.dryers?.remove(load.dry.ref);
    desk.dryers?.add({ ...load.dry, flat });
  }
}
```

Everything is checked before anything is touched, as in `book`. No question about room comes up, because the same hours stay taken. The limit does come up. If 2A already has two other washes on 3B's day, the swap would give it a third, and is refused. On the *same* day the counts cannot change, which is why the check skips that case.

Not in the listing is the question who has agreed. One flat proposes, the other says yes, and until then there is something with a deadline. That looks like the offers of version five, but it is not a booking, since nothing is held. It is a small table of its own: who asks whom, about which two references, until when. And when the answer comes, `swap` checks it all once more, because an hour has passed.

**6. The engineer's visit.** Treat the engineer as one more flat, which wants one machine from 10 to 12.

### Python
```python
def plan_around(bookings, names, name, start, end):
    """Machines for one day on which `name` is out of use from `start` to `end`. Returns ref -> name."""
    visit = Booking("", start, end, "engineer", 0)
    given = name_in_order([*bookings, visit], names)
    other = given.pop(visit.ref)
    renamed = {name: other, other: name}
    return {ref: renamed.get(machine, machine) for ref, machine in given.items()}
```

### TypeScript
```typescript
/** Machines for one day on which `name` is out of use from `start` to `end`. Returns ref to name. */
function planAround(bookings: readonly Booking[], names: readonly string[], name: string, start: number, end: number): Map<number, string> {
  const given = nameInOrder([...bookings, { day: "", start, end, flat: "engineer", ref: 0 }], names);
  const other = given.get(0) ?? name;
  given.delete(0);
  const renamed = (machine: string): string => (machine === name ? other : machine === other ? name : machine);
  return new Map([...given].map(([ref, machine]) => [ref, renamed(machine)]));
}
```

Suppose Thursday has 2A 8–11, 3B 9–10, 4D 10–12, 1C 11–13 and 5A 12–14. Together with the visit, `name_in_order` gives A to 2A and B to 3B, and at 10 the engineer gets B, and 4D gets C.

Here the engineer happened to get B. If he had been given C, the plan would have been fine with the wrong label. The machines are as good as each other, so exchange the names B and C *everywhere in the plan*, for the whole day. Nobody clashes afterwards who did not clash before, since a plan does not care what its machines are called. That is all that `renamed` does.

Two conditions hide here. If three washes are booked for 10 to 11, there is no room for the visit and `name_in_order` raises an error; somebody has to be asked to move. And nobody may have been sent to a machine yet. Once somebody's washing is turning in B, no exchange of names will get it out. The service has to be planned before the doors open, or with `report_broken` when the engineer rings the bell.

It is tempting to skip all this and call `take_out` in advance, for Thursday from 10 to 12. The counts would be right, and the proof would not. Somebody who arrives at 9 for three hours is given the first idle machine that works *at 9*, which may be B, and at 10 the engineer pulls the plug. The proof of version two silently assumed that a machine which works now will go on working. That is why the desk only ever takes a machine out from this hour on.

**7. The duvet that never fits.** 6B needs three hours in a row to be free *at the same moment*. Every time one comes free, somebody with a shorter wish takes it, and that person may have joined two weeks after her. Four things could be done.

Leave it as it is, and tell her honestly that three hours on a Saturday hardly ever come free. Let the first in the line *collect*: hours that come free inside her slot are kept for her until, say, Friday evening. This works, and machines may stand still for it. Let her say "two hours would do", so that the list can offer less than she asked for. Or take long washes out of the race, and reserve one machine on Saturday mornings for bookings of three hours.

I would begin with the third, because it wastes nothing and is one more field on a wish, and I would count for a month how long people wait by the length of their wish. Collecting is the first thing that comes to mind, and it deserves suspicion. It hides free machines from thirty-nine flats, and the message "full" will be wrong again, just as it was before version two.

**8. A new machine.** Add it now, as a machine that is out of use until it arrives.

```text
pool = Pool("ABCD")
pool.take_out("D", "2000-01-01T00", "2027-05-12T07")
pool.spare("2027-05-12T06")  gives 3
pool.spare("2027-05-12T07")  gives 4
```

On Saturday, 8 May, the week opens, and people can book a fourth wash at any hour from Wednesday morning on. Nothing in the pool had to be written for this. If the delivery is late, the caretaker reports D as broken until the new date, and those who no longer fit are told, days ahead. If somebody removes a machine for good, it is out until the year 9999, and its name stays in the old bookings, where it belongs.

The version with an `if day >= "2027-05-12"` in `working` would also do, once. The next machine would bring the next `if`.

**9. Half hours.** Surprisingly little, if one thing is done first: decide that a slot is a number of *units* and not of hours, with 07:00 as unit 14 and 22:00 as unit 44. The proof of version two never mentioned an hour; it needs units that every booking fills completely. `spare`, `fits`, `take_out` and the waiting list do not change.

What does change is every place where a unit is turned into text or back: `hour_at`, `covers`, and the places that cut the running hour out of `now` with `now[:13]`. There are more of those in the listing than one would like, nine in the desk alone, and the exercise shows why each fact about the notation should have one home. A function `running(now)` would have made it a change of one line. The rules get new numbers (at most six units), the table with a row for each hour gets two, and old bookings are doubled in one careful step at night.

Then ask whether anybody washes for half an hour. The association asked, and went back to whole hours.

**10. A reminder.** The tempting design sets a timer for 8:00 when somebody books 9 o'clock. Then the booking is cancelled, or swapped, or given back after a breakdown, and each of these has to find the timer and stop it. After a restart the timers are gone.

Let the minute job ask a question instead: *which washes begin within the next hour and have not been reminded?* The answer is computed from the bookings as they are now, so a cancelled wash is not in it, and a swapped one goes to its new flat. All that needs to be remembered is a set of references that have been reminded. Somebody who books at 8:20 for 9:00 would be reminded at once, which is silly, so put a reference into the set straight away if it is booked with less than an hour to go. If the job was down from 7:55 to 8:10, the reminder is ten minutes late and still useful. If it was down until 9:05, the wash is no longer "about to begin", and nothing is sent.

It belongs next to `tick` in the facade, not in the desk. The desk's promises are the same whether anybody is reminded or not.

**11. Any two hours before one o'clock.** A wish becomes a list of slots, best first, exactly like an entry in the draw, and `_make_offers` tries them in order until one can be booked. "Any two hours before 13:00" is a button in the app that writes down five of them, from 7–9 to 11–13. The list needs no idea of mornings.

Three details need care. It is *one* wish and counts once towards the two that a flat may have. When an offer is made, the whole wish leaves the list, or a flat could hold two offers for one basket of washing. And if the offer runs out, the other slots do not come back by themselves: whoever did not answer about 7–9 at six in the evening is probably not waiting by the phone for 8–10. That last one is a guess about people. If the association sees it differently, the wish goes to the end of the line and not to its old place.

**12. Two blocks, one room.** In each hour, a block uses some machines, and is owed at least its share. What has to be kept free for it is the larger of the two numbers.

### Python
```python
def fits_with_shares(pool, booking, block_of, shares):
    """Would this booking still leave every block the machines it was promised? shares: block -> machines."""
    for hour in hours_of(booking):
        used = Counter(block_of(b.flat) for b in pool.bookings if covers(b, hour))
        used[block_of(booking.flat)] += 1
        if sum(max(used[block], share) for block, share in shares.items()) > len(pool.working(hour)):
            return False
    return True
```

With a share of one each and three machines, 1A and 2A from the north block both book 9–11. A third northern flat asks for 10–12. North would then use three, and south is still owed one, so four machines are needed and there are three: no. 8A from the south block asks for the same time. North uses two, south uses its one, three in all: yes.

The edge is a bad day. A and B are broken, and one machine works. The shares alone add up to two, so the check refuses *everybody*, in a room with an idle machine and nobody in it. The promise "one for each block" cannot be kept with one machine, and the code has concluded that nobody should have it. A rule is needed for the case in which the promise fails. The simplest is that the shares are void in hours with fewer machines than blocks. It should be in the agreement with the neighbours before the first breakdown, and not after it.

The second thing to agree is when an unused share is released. A washer that is kept for the south block at nine on Sunday, with nobody from the south in sight, helps no one. "From the evening before, the shares no longer apply" is one comparison with `now`, and needs no timer.

## Summary

Agree the rules first, and notice which answers shape the design. "Any free machine" means that something must look across all machines. "Weekends are full" means that the limit is how a scarce thing is shared. List the promises, and give each to the object that can see everything it needs. Make that object the only way in.

A first version that names the machine at booking time is a good interview answer. It also refuses washes that would fit. Promising a number and naming the machine at the door removes that, and the proof takes three sentences. It holds for machines that are as good as each other, and for nothing else.

Pass the time in. Keep evidence and count from it, and do not throw the evidence away too early. Before adding a new kind of thing, ask what it has to do: an offer was a booking with a deadline, a dryer was a second pool, a draw and a standing order were ordinary bookings made by somebody else. Where one fact stands for another, as "no machine yet" stood for "has not come", check every line that writes it.

One lock or one transaction goes around the whole request, because the promises span objects. In the database, let constraints guard what the code promises, remember repeated requests in the same transaction, never reuse a reference, and keep a way back when you change the tables.

Test with random actions and check every promise after each one. Compare with something too simple to be wrong. Then break the program on purpose. What the tests do not notice is usually a promise that nobody has written down.

Fairness is a decision of the people who live there. The program's part is to make the decision visible, and to carry it out in a way that they can check.
