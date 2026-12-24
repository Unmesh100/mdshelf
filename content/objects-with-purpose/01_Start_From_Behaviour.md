# 01. Start From Behaviour

Many object designs begin with a list of nouns. *Customer, order, product* become three classes full of data, and the actual work ends up in one large class called something like `OrderManager`. It is more useful to begin with what has to happen.

This chapter shows a way of working that starts from behaviour. You write down how the system is used as a short script, pull out the verbs, and give each verb to the object that has the information to carry it out. Then you state the promises each object keeps, and make sure no caller can break them. By the end you will have designed a small bike-share scheme this way, in Python and TypeScript, with tests.

## Why lists of nouns go wrong

Read "a member borrows a bike from a dock at a station" and you get `Member`, `Bike`, `Dock` and `Station`. That part is fine. The trouble comes next. Because the nouns were chosen for the data they hold, each class becomes a record with fields and nothing else. The rules have to go somewhere, so they collect in a class with a vague name: `BikeShareManager`, `RideService`, `DockHelper`.

A design like this is sometimes called an *anaemic model*: the objects carry data but no behaviour, and all decisions are made from the outside. It has three costs that grow with time. Rules get copied: if ending a ride needs two checks, every piece of code that ends a ride must repeat them. Rules get forgotten: the fourth copy, written a year later by someone new, misses one. And nothing tells you where a rule lives: to answer "what stops a member from taking two bikes?" you must search the whole code base, and you can never be sure you found every place.

Starting from behaviour does not mean ignoring nouns. The nouns still become classes. The difference is the order of the questions: first what has to happen, then who should do it, and only then what each object must remember to do its job.

## Write the conversation first

Describe one real use as a short script, with no classes in it:

1. A member asks to borrow a bike from the dock at the station.
2. The dock checks that a bike is available and unlocks one.
3. The ride begins.
4. The member returns the bike to a different dock.
5. The ride ends and a price is worked out.

A script is worth more than a list of nouns because it has an order, names who acts, and shows what information moves between steps. Step 5 needs the start time from step 3, which already hints that whatever owns the start time should work out the length of the ride.

### Gathering the rules

A script covers the normal case. To find the rules, ask about the cases that are not normal. In an interview this is a short conversation:

**Interviewer:** Design the software behind a town's bike-share scheme.
**Candidate:** Who can ride? Anyone, or only people with an account?
**Interviewer:** Members with an account. They unlock bikes with an app or a card.
**Candidate:** Can one member take more than one bike at a time?
**Interviewer:** No. One at a time.
**Candidate:** How is a ride priced?
**Interviewer:** A fee to unlock, then a price per minute, with a cap so that a long ride never costs more than a fixed amount.
**Candidate:** What happens if a member reaches a station and every dock is taken?
**Interviewer:** They get fifteen free minutes to reach another station.
**Candidate:** Every time it happens?
**Interviewer:** Once per ride. Otherwise people would learn to game it.
**Candidate:** Can a member ride while they owe money?
**Interviewer:** Up to ten pounds. Above that, they must pay first.
**Candidate:** And broken bikes?
**Interviewer:** A rider can report a fault when they return a bike. A faulty bike must not be lent out again until a mechanic has fixed it.
**Candidate:** Are payment cards, maps and the app's screens part of this?
**Interviewer:** No. Focus on the rules.

Write the answers down as numbers straight away, because vague rules produce vague code. Here: unlocking costs 100 pence, each minute 5 pence, and no ride costs more than 1,200 pence. Grace is 15 minutes, once per ride. A member who owes more than 1,000 pence cannot unlock. Money is held as whole pence, never as decimal pounds, because binary floating point cannot store most decimal fractions exactly and the errors add up over thousands of rides.

### Use cases

A *use case* is one goal an actor has, with its normal path and the ways it can go wrong. Listing them gives you a checklist for the design and, later, for the tests.

| Use case | Normal path | What can go wrong |
| --- | --- | --- |
| Unlock a bike | A rideable bike is released at the chosen station and a ride begins | Member already has a bike out; member owes over 1,000 pence; no rideable bike at the station |
| Return a bike | The bike is locked into a free dock, the ride ends, the price is added to the balance | The station is full; the return time is earlier than the start, because a clock is wrong |
| Return to a full station | Fifteen free minutes are added and the ride goes on | A second full station on the same ride gives nothing extra |
| Report a fault | The bike is marked faulty on return and is never released until repaired | The fault is reported at a full station, while the ride carries on |
| Settle a balance | A payment reduces what the member owes | A payment of zero, or more than is owed |

Most of the table is in the third column. That is normal: most of a design's effort goes into what can go wrong, and that is where scattered rules do the most damage.

## Read the verbs

Now look at the verbs: *unlock, begin, end, price*. Each one needs an owner. The question that produces good designs is: **who has the information needed to do this?**

This principle has a standard name, *information expert*: give a job to the object that already holds the facts it needs. It is the right first guess because moving facts around is where bugs breed. If the job and the facts live together, nobody copies the facts, and nobody holds a stale copy.

| Verb | Information needed | Who has it | Owner |
| --- | --- | --- | --- |
| release a bike | which docks hold a bike that is fit to ride | the station, through its docks | Station, with each Dock doing its own unlocking |
| check the member may ride | whether a bike is already out; the balance owed | the member | Member |
| begin the ride | the time now | the caller | a new Ride, created at that time |
| end the ride | the start time; whether it has ended already | the ride | Ride |
| give grace minutes | whether grace was already given on this hire | the hire | Hire |
| work out a price | minutes to charge; fee, rate and cap | minutes from the hire, rates from the tariff | Tariff, handed the minutes |
| add to the balance | the balance | the member | Member |
| keep a faulty bike in its dock | whether the bike is faulty | the bike | Bike, consulted by Dock |

Two rows deserve a closer look. *Work out a price* needs facts from two places: the hire knows the minutes, and the tariff knows the rates. When a job needs facts from two objects, give it to the one whose facts change more often for business reasons, and pass it the other fact. Prices change with every marketing campaign; the way minutes are counted almost never does. So `Tariff` owns pricing and is handed the minutes.

The other is *give grace minutes*. Grace is a fact about one ride, and it changes what that ride costs. Here a new object appears that was not in the list of nouns: a `Hire`, meaning one member's use of one bike from unlock to return. It holds the bike, the ride's clock, and any grace. Behaviour found it; nouns did not.

![The script's verbs, each traced to the object that has the information to carry it out](01-verbs-to-owners.svg)
<p align="center">Figure 1: verbs from the script, and the objects that own them</p>

### Cards on the table

A quick way to test an assignment of jobs is a *CRC card*: one card per class, with its name, its responsibilities and its collaborators, meaning the classes it talks to. Small cards fill up, and a full card means the class is doing too much.

| Class | Responsibilities | Collaborators |
| --- | --- | --- |
| Ride | knows when it started; ends once, and never before it started; says how long it lasted | none |
| Hire | ties a bike to a ride; grants grace once; says how many minutes to charge | Ride, Bike |
| Member | knows the balance and the open hire; refuses a second bike, and refuses to start while in debt | Hire |
| Dock | holds at most one bike; locks and releases it | Bike |
| Station | finds a bike fit to ride; takes a bike back into a free dock | Dock |
| Bike | knows whether it is fit to ride | none |
| Tariff | turns minutes into pence | none |
| BikeShare | finds the member and the station, and runs each use case's steps in a safe order | all of the above |

Walk a use case across the cards out loud: "The member wants to unlock at Market Square. BikeShare asks Member whether it may start. Member checks its open hire and its balance..." If you need a fact the current card does not hold, you have found a missing collaborator or a job on the wrong card.

## Tell, do not ask

Compare two ways to end a ride. In the first, other code pulls out the data and makes the decision. Here the ride is a plain record, and two different parts of the program close rides:

### Python
```python
from dataclasses import dataclass
from typing import Optional

@dataclass
class RideRecord:
    started_at: int  # minutes
    ended_at: Optional[int] = None


def close_ride_in_app(record, now):
    if record.ended_at is not None:
        raise ValueError("this ride has already ended")
    if now < record.started_at:
        raise ValueError("a ride cannot end before it starts")
    record.ended_at = now


def close_ride_on_admin_screen(record, now):
    record.ended_at = now  # written a year later; both checks were missed
```

### TypeScript
```typescript
interface RideRecord {
  startedAt: number; // minutes
  endedAt: number | null;
}

function closeRideInApp(record: RideRecord, now: number): void {
  if (record.endedAt !== null) throw new Error("this ride has already ended");
  if (now < record.startedAt) throw new Error("a ride cannot end before it starts");
  record.endedAt = now;
}

function closeRideOnAdminScreen(record: RideRecord, now: number): void {
  record.endedAt = now; // written a year later; both checks were missed
}
```

Both functions compile and run. The second one lets a support worker end a ride that started at minute 600 at minute 590. That is a ride of minus ten minutes, and at 100 pence to unlock and 5 pence a minute, a charge of 50 pence that nothing else questions. The record could not stop it, because the record does not know any rules.

In the second way, the ride does it:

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

Read `end` line by line. The first check refuses a second ending: without it, a duplicated network message would silently move the end time. The second refuses an end before the start. Only after both pass does the method change anything. `minutes` refuses to answer while the ride is going, instead of returning a made-up zero that a caller might charge for.

There is one honest gap in the Python version. Python does not enforce privacy, and a dataclass field is public, so `ride.ended_at = 5` is still possible. To discourage it, name the field `_ended_at`, which by convention means "not for outside use", and offer a read-only property. The TypeScript fields are `private`, which the compiler checks, though plain JavaScript could still reach in at run time. In both languages the real protection is that the method is the obvious way to end a ride, and a reviewer will question code that goes around it.

### When asking is fine

"Tell, do not ask" is a guide, not a law. Its real meaning is narrower than its wording: *do not take a decision that belongs to another object*. Asking for a fact is fine when the decision you then make is yours. A screen that shows "3 bikes ready" asks the station and decides nothing on its behalf. And as you will see below, the scheme asks a station whether it is full, because what to do about a full station is a rule of the scheme, not of the station.

A related idea is *command-query separation*: a method either changes something (a command) or answers a question (a query), but not both. `end` is a command and returns nothing. `minutes` is a query and changes nothing. Keeping them apart means a reader can call any query twice without worrying, and can spot every change of state by looking for commands.

## What an object should promise

A useful class makes a promise that is always true from the outside. For `Ride`, it is "the end is never before the start, and it is set only once". Rules like this are called invariants. If you cannot name one for a class, it may only be a bundle of data. That is fine, as long as you treat it as one.

An invariant must hold after the constructor finishes and after every public method returns. It may be broken for a moment inside a method, while the object is half-way through a change, but nobody outside can see that moment. This gives you a simple routine for each class: check in the constructor, check in every method that changes state, and keep the fields where outside code cannot change them directly.

| Class | Its promise | Where it is enforced |
| --- | --- | --- |
| Ride | ends at most once, never before it starts | `end` |
| Hire | grace is given at most once | `grant_grace` |
| Member | at most one bike out; never starts a hire while owing more than 1,000 pence; balance never negative | `start`, `pay`, constructor |
| Dock | holds at most one bike | `lock`, `release` |
| Station | never releases a faulty bike; has at least one dock | `release_bike`, constructor |
| Tariff | never charges more than the cap or less than zero | constructor, `price` |

Some promises cannot belong to one object, because no single object sees enough. The most important one here is that *every bike is in exactly one place*: locked in one dock, or out on one hire. No dock knows about hires, and no member knows about docks. A promise like this is kept by the coordinator, which moves a bike from one place to the other inside one method, after every check has passed. It is tested with whole scenarios, as you will see later in this chapter.

## The whole design

Here is the full design, built from the cards above. Figure 2 shows the classes and how they connect.

![Class diagram of the bike-share scheme](01-bike-share-classes.svg)
<p align="center">Figure 2: the classes of the bike-share scheme and who holds whom</p>

### Python
```python
class Bike:
    def __init__(self, bike_id):
        self.id = bike_id
        self._faulty = False

    def report_fault(self):
        self._faulty = True

    def repair(self):
        self._faulty = False

    def is_rideable(self):
        return not self._faulty


class Dock:
    def __init__(self, number):
        self.number = number
        self._bike = None

    def is_empty(self):
        return self._bike is None

    def has_rideable_bike(self):
        return self._bike is not None and self._bike.is_rideable()

    def lock(self, bike):
        if self._bike is not None:
            raise ValueError(f"dock {self.number} already holds a bike")
        self._bike = bike

    def release(self):
        if self._bike is None:
            raise ValueError(f"dock {self.number} is empty")
        bike, self._bike = self._bike, None
        return bike


class Station:
    def __init__(self, name, dock_count):
        if dock_count < 1:
            raise ValueError("a station needs at least one dock")
        self.name = name
        self._docks = [Dock(number) for number in range(1, dock_count + 1)]

    def bikes_ready(self):
        return sum(dock.has_rideable_bike() for dock in self._docks)

    def is_full(self):
        return not any(dock.is_empty() for dock in self._docks)

    def release_bike(self):
        for dock in self._docks:
            if dock.has_rideable_bike():
                return dock.release()
        raise ValueError(f"no bike is ready at {self.name}")

    def take_back(self, bike):
        for dock in self._docks:
            if dock.is_empty():
                dock.lock(bike)
                return
        raise ValueError(f"{self.name} has no free dock")


class Tariff:
    def __init__(self, unlock_fee=100, per_minute=5, cap=1200):
        if min(unlock_fee, per_minute) < 0 or cap < unlock_fee:
            raise ValueError("prices must not be negative, and the cap must cover the unlock fee")
        self._unlock_fee = unlock_fee
        self._per_minute = per_minute
        self._cap = cap

    def price(self, minutes):
        if minutes < 0:
            raise ValueError("minutes cannot be negative")
        return min(self._cap, self._unlock_fee + self._per_minute * minutes)


class Hire:
    GRACE_MINUTES = 15

    def __init__(self, bike, ride):
        self.bike = bike
        self._ride = ride
        self._grace = 0

    def grant_grace(self):
        """Add free minutes, once per hire. Return True if they were added now."""
        if self._grace:
            return False
        self._grace = self.GRACE_MINUTES
        return True

    def finish(self, now):
        """End the ride and return the number of minutes to charge."""
        self._ride.end(now)
        return max(0, self._ride.minutes() - self._grace)


class Member:
    DEBT_LIMIT = 1000  # pence

    def __init__(self, member_id, owed=0):
        if owed < 0:
            raise ValueError("an amount owed cannot be negative")
        self.id = member_id
        self._owed = owed
        self._hire = None

    def owed(self):
        return self._owed

    def check_may_start(self):
        if self._hire is not None:
            raise ValueError("you already have a bike out")
        if self._owed > self.DEBT_LIMIT:
            raise ValueError("please settle your balance before riding")

    def start(self, hire):
        self.check_may_start()
        self._hire = hire

    def current_hire(self):
        if self._hire is None:
            raise ValueError("you have no bike out")
        return self._hire

    def finish(self, charge):
        self.current_hire()  # refuses if there is nothing to finish
        self._hire = None
        self._owed += charge

    def pay(self, amount):
        if not 0 < amount <= self._owed:
            raise ValueError("a payment must be more than zero and no more than you owe")
        self._owed -= amount


class BikeShare:
    def __init__(self, tariff):
        self._tariff = tariff
        self._members = {}
        self._stations = {}

    def join(self, member):
        self._members[member.id] = member

    def open_station(self, station):
        self._stations[station.name] = station

    def unlock(self, member_id, station_name, now):
        member, station = self._member(member_id), self._station(station_name)
        member.check_may_start()          # check first: nothing has changed yet
        bike = station.release_bike()     # the first change
        member.start(Hire(bike, Ride(now)))
        return bike.id

    def return_bike(self, member_id, station_name, now, faulty=False):
        """Return the charge in pence, or None if the station is full and the ride goes on."""
        member, station = self._member(member_id), self._station(station_name)
        hire = member.current_hire()
        if faulty:
            hire.bike.report_fault()
        if station.is_full():
            hire.grant_grace()
            return None
        minutes = hire.finish(now)        # refuses a bad time before anything else changes
        station.take_back(hire.bike)
        charge = self._tariff.price(minutes)
        member.finish(charge)
        return charge

    def _member(self, member_id):
        if member_id not in self._members:
            raise ValueError(f"no member {member_id}")
        return self._members[member_id]

    def _station(self, name):
        if name not in self._stations:
            raise ValueError(f"no station called {name}")
        return self._stations[name]
```

### TypeScript
```typescript
class Bike {
  readonly id: string;
  private faulty = false;

  constructor(id: string) {
    this.id = id;
  }

  reportFault(): void {
    this.faulty = true;
  }

  repair(): void {
    this.faulty = false;
  }

  isRideable(): boolean {
    return !this.faulty;
  }
}

class Dock {
  readonly number: number;
  private bike: Bike | null = null;

  constructor(number: number) {
    this.number = number;
  }

  isEmpty(): boolean {
    return this.bike === null;
  }

  hasRideableBike(): boolean {
    return this.bike !== null && this.bike.isRideable();
  }

  lock(bike: Bike): void {
    if (this.bike !== null) throw new Error(`dock ${this.number} already holds a bike`);
    this.bike = bike;
  }

  release(): Bike {
    if (this.bike === null) throw new Error(`dock ${this.number} is empty`);
    const bike = this.bike;
    this.bike = null;
    return bike;
  }
}

class Station {
  readonly name: string;
  private readonly docks: Dock[];

  constructor(name: string, dockCount: number) {
    if (dockCount < 1) throw new Error("a station needs at least one dock");
    this.name = name;
    this.docks = Array.from({ length: dockCount }, (_, i) => new Dock(i + 1));
  }

  bikesReady(): number {
    return this.docks.filter((dock) => dock.hasRideableBike()).length;
  }

  isFull(): boolean {
    return this.docks.every((dock) => !dock.isEmpty());
  }

  releaseBike(): Bike {
    const dock = this.docks.find((d) => d.hasRideableBike());
    if (dock === undefined) throw new Error(`no bike is ready at ${this.name}`);
    return dock.release();
  }

  takeBack(bike: Bike): void {
    const dock = this.docks.find((d) => d.isEmpty());
    if (dock === undefined) throw new Error(`${this.name} has no free dock`);
    dock.lock(bike);
  }
}

class Tariff {
  private readonly unlockFee: number;
  private readonly perMinute: number;
  private readonly cap: number;

  constructor(unlockFee = 100, perMinute = 5, cap = 1200) {
    if (Math.min(unlockFee, perMinute) < 0 || cap < unlockFee) {
      throw new Error("prices must not be negative, and the cap must cover the unlock fee");
    }
    this.unlockFee = unlockFee;
    this.perMinute = perMinute;
    this.cap = cap;
  }

  price(minutes: number): number {
    if (minutes < 0) throw new Error("minutes cannot be negative");
    return Math.min(this.cap, this.unlockFee + this.perMinute * minutes);
  }
}

class Hire {
  static readonly GRACE_MINUTES = 15;
  readonly bike: Bike;
  private readonly ride: Ride;
  private grace = 0;

  constructor(bike: Bike, ride: Ride) {
    this.bike = bike;
    this.ride = ride;
  }

  /** Add free minutes, once per hire. Return true if they were added now. */
  grantGrace(): boolean {
    if (this.grace > 0) return false;
    this.grace = Hire.GRACE_MINUTES;
    return true;
  }

  /** End the ride and return the number of minutes to charge. */
  finish(now: number): number {
    this.ride.end(now);
    return Math.max(0, this.ride.minutes() - this.grace);
  }
}

class Member {
  static readonly DEBT_LIMIT = 1000; // pence
  readonly id: string;
  private owedPence: number;
  private hire: Hire | null = null;

  constructor(id: string, owed = 0) {
    if (owed < 0) throw new Error("an amount owed cannot be negative");
    this.id = id;
    this.owedPence = owed;
  }

  owed(): number {
    return this.owedPence;
  }

  checkMayStart(): void {
    if (this.hire !== null) throw new Error("you already have a bike out");
    if (this.owedPence > Member.DEBT_LIMIT) throw new Error("please settle your balance before riding");
  }

  start(hire: Hire): void {
    this.checkMayStart();
    this.hire = hire;
  }

  currentHire(): Hire {
    if (this.hire === null) throw new Error("you have no bike out");
    return this.hire;
  }

  finish(charge: number): void {
    this.currentHire(); // refuses if there is nothing to finish
    this.hire = null;
    this.owedPence += charge;
  }

  pay(amount: number): void {
    if (!(amount > 0 && amount <= this.owedPence)) {
      throw new Error("a payment must be more than zero and no more than you owe");
    }
    this.owedPence -= amount;
  }
}

class BikeShare {
  private readonly tariff: Tariff;
  private readonly members = new Map<string, Member>();
  private readonly stations = new Map<string, Station>();

  constructor(tariff: Tariff) {
    this.tariff = tariff;
  }

  join(member: Member): void {
    this.members.set(member.id, member);
  }

  openStation(station: Station): void {
    this.stations.set(station.name, station);
  }

  unlock(memberId: string, stationName: string, now: number): string {
    const member = this.member(memberId);
    const station = this.station(stationName);
    member.checkMayStart(); // check first: nothing has changed yet
    const bike = station.releaseBike(); // the first change
    member.start(new Hire(bike, new Ride(now)));
    return bike.id;
  }

  /** Return the charge in pence, or null if the station is full and the ride goes on. */
  returnBike(memberId: string, stationName: string, now: number, faulty = false): number | null {
    const member = this.member(memberId);
    const station = this.station(stationName);
    const hire = member.currentHire();
    if (faulty) hire.bike.reportFault();
    if (station.isFull()) {
      hire.grantGrace();
      return null;
    }
    const minutes = hire.finish(now); // refuses a bad time before anything else changes
    station.takeBack(hire.bike);
    const charge = this.tariff.price(minutes);
    member.finish(charge);
    return charge;
  }

  private member(id: string): Member {
    const member = this.members.get(id);
    if (member === undefined) throw new Error(`no member ${id}`);
    return member;
  }

  private station(name: string): Station {
    const station = this.stations.get(name);
    if (station === undefined) throw new Error(`no station called ${name}`);
    return station;
  }
}
```

A few choices in this code are worth spelling out.

`Dock.release` hands the bike back to the caller and forgets it in one step. There is no `get_bike` followed by `set_bike(None)`, because that pair is exactly the "methods that must be called in a certain order" problem: a caller who does the first and forgets the second leaves a bike in two places at once.

`Station.release_bike` skips docks whose bike is faulty. It does not ask the bike for its fault flag directly; it asks each dock whether it holds a bike fit to ride, and the dock asks its bike. Each object talks only to the objects it holds. This habit is sometimes called the *law of Demeter*, or more plainly, "talk to your neighbours, not to your neighbours' neighbours". It means `Station` would not change if the definition of "fit to ride" grew, for example to include a battery level for electric bikes.

`Hire.finish` returns the minutes to charge, not the price. The hire knows about grace, which is a rule about time. It knows nothing about pence. That keeps the price list in one place, `Tariff`.

`Member` keeps `check_may_start` public, and `start` calls it again. The first call lets the coordinator test the member before any bike moves. The second makes sure no other caller can ever start a hire without the checks, even one written next year.

`BikeShare` holds the order of steps and almost nothing else. To tell whether a coordinator has become a dumping ground, delete it in your head. If every business rule still exists somewhere else, it was a coordinator. If rules vanish with it, it was a manager in disguise. Here only one rule vanishes: "a full station gives grace". It spans a station and a hire, so a coordinator is a reasonable home. If it grew, for example to different grace at different stations, it would deserve its own small object.

Finally, the time is always passed in as `now`, and no method reads the system clock. The same inputs always give the same result, so tests need no waiting and no faked clocks. The program reads the real clock once, where a request arrives, and passes the value down.

## Walking through the scenarios

Designs are easiest to judge by running them by hand. All times below are minutes since midnight, so 480 is 08:00.

### A normal ride

Market Square has 2 docks and holds bike B-07. Riverside has 1 dock and is empty. Member M-1042 owes nothing.

| Step | Call | What happens | State afterwards |
| --- | --- | --- | --- |
| 1 | `unlock("M-1042", "Market Square", 480)` | member passes both checks; dock 1 releases B-07 | B-07 out on a hire; ride started at 480 |
| 2 | `return_bike("M-1042", "Riverside", 506)` | Riverside is not full | ride may end |
| 3 | inside: `hire.finish(506)` | ride ends; 506 − 480 = 26 minutes; no grace | 26 minutes to charge |
| 4 | inside: `station.take_back(B-07)` | dock 1 at Riverside locks the bike | Riverside is now full |
| 5 | inside: `tariff.price(26)` | 100 + 5 × 26 = 230, below the cap of 1,200 | charge is 230 |
| 6 | inside: `member.finish(230)` | hire cleared; balance rises | member owes 230 pence |

Figure 3 shows the same return as messages between objects. Each arrow is a request from one object to another; the dashed arrows are answers.

![Sequence of messages when a bike is returned](01-return-sequence.svg)
<p align="center">Figure 3: the messages sent when a bike is returned to a station with a free dock</p>

### The station is full

Now Riverside's only dock is already taken by another bike, B-12. M-1042 unlocks B-07 at Market Square at 480, as before.

At 506 she tries Riverside. `station.is_full()` is true, so the hire grants 15 minutes of grace and the call returns `None`; the app tells her to ride on. At 509 she tries Riverside again, because someone might have taken a bike. It is still full. `grant_grace` returns `False` this time, so no extra minutes are added, and the call returns `None` again. At 515 she docks at Market Square. The ride lasted 515 − 480 = 35 minutes. Grace takes off 15, leaving 20. The price is 100 + 5 × 20 = 200 pence.

The hire, not the station or the coordinator, remembers whether grace has been used. And a return to a full station changes nothing except the grace: the ride stays open and no dock is touched.

### A member who owes too much

Member M-2001 owes 1,050 pence and asks for a bike at Market Square, which has one ready. `check_may_start` raises "please settle your balance before riding". Because that check comes before `release_bike`, the bike never leaves its dock.

Consider the edges of this rule. A member who owes exactly 1,000 pence may ride, because the rule says *more than* 1,000. A ride can then take them to 2,200 pence, since the debt is checked only at the start. Both are business decisions, and both are visible in one line of `Member`.

### A faulty bike

At 700, M-1042 returns B-07 at Riverside with `faulty=True`. The bike is marked faulty, the ride is charged as normal, and the bike is locked in. At 710, another member asks for a bike there. The only dock holds B-07, which is not rideable, so `release_bike` raises "no bike is ready at Riverside". When a mechanic calls `repair`, the bike is available again with no other change, because dock and station ask about fitness when they need it instead of keeping their own copy.

### Validate, then change

In both `unlock` and `return_bike`, every step that might refuse comes before the first step that changes anything. If `unlock` released the bike first and then found the member in debt, the bike would be out of its dock with no hire attached: a bike in no place at all.

`return_bike` is the subtle one. It checks whether the station is full *before* ending the ride, because ending a ride cannot be undone. Then it calls `hire.finish(now)`, which refuses a time earlier than the start, *before* the bike is locked into a dock. If a faulty clock sends `now = 470` for a ride that started at 480, the call fails and nothing has changed: the bike is still out, the ride is still open, and a retry with the right time will work.

This habit, *validate, then change*, is the in-memory version of a database transaction. It is enough while one request runs at a time. When many run at once, the checks and changes must happen atomically, which needs locks or a database. The object design stays the same; only the machinery around it changes.

## Alternatives rejected

Being able to say what you did not do, and why, often separates a good interview answer from an average one. For each option, name what tempted you, then why you said no.

| Alternative | Why it is tempting | Why it was rejected |
| --- | --- | --- |
| Data classes plus one `BikeShareManager` | Quick to write; everything in one file | Every rule lives in one class; rules can be bypassed by setting fields; each change risks every use case |
| `Ride` works out its own price | `Ride` knows the minutes | Prices change for marketing reasons that have nothing to do with timing; and the price depends on grace, which the ride does not know |
| `Dock` owns the ride | The ride starts at a dock | A ride outlives its dock: it ends somewhere else, often at another station |
| `Member` stores the start time and bike as plain fields | Fewer classes | The member's promises and the ride's promises get tangled; grace has no natural home |
| `Station` grants grace when it is full | The station knows it is full | Grace is a fact about one hire and its price; `Station` would have to know about hires and money |

## Signs of trouble

Each of these signs has a cause you can name and a fix you can make.

| Sign | Why it hurts | What to do |
| --- | --- | --- |
| A class whose name ends in *Manager*, *Helper* or *Processor* and keeps growing | Rules from many objects collect in one place, where they can be bypassed and are hard to find | Move each rule to the object whose data it uses; keep the coordinator for ordering only |
| Code that reads three fields from an object and then sets a fourth | A decision is being made away from the data it depends on | Turn the reading and setting into one method on that object |
| Methods that must be called in a certain order, with nothing to enforce it | Someone will call them in the wrong order | Combine them into one method, or make the object refuse calls that are out of order |
| A yes-or-no fact computed in one place and passed far away, such as `is_blocked` | The copy goes stale while the original changes | Ask the owner at the moment you need the answer |
| A class with no promise you can name | It may be data posing as an object | Either give it its behaviour, or treat it openly as a record |

The last row is not always a problem. A message sent over the network, or a row read from a file, is data and should look like data. The trouble starts only when data classes are used where rules need to be kept.

## Extensions an interviewer might ask for

A good design absorbs a new requirement by changing one or two classes. Here is how this one copes with four common follow-ups.

**"Electric bikes cost 15 pence a minute instead of 5."** The price now depends on the kind of bike. Give `Bike` a `kind`, and let the coordinator choose a tariff by kind: `tariffs[hire.bike.kind].price(minutes)`. `Ride`, `Member`, `Dock` and `Station` do not change. Chapter 4, Rules You Can Swap, looks at this kind of change in depth.

**"Members on a monthly plan get the first 45 minutes of every ride free."** Now the price depends on the member's plan too. When a decision needs facts from two objects, either hand both facts to the owner of the rule, or create an object whose job is the combination. A small `PriceList` with `price(plan, kind, minutes)` keeps every pricing rule together, and the coordinator passes it `member.plan()` and `hire.bike.kind`.

**"Let a member reserve a bike for ten minutes."** A reservation is a new promise: a reserved dock releases its bike only to the member who reserved it, and only until the reservation expires. That promise belongs to the dock, which gains a reservation with an expiry time. `Station.release_bike` gains a member argument so it skips docks reserved for someone else, and the coordinator gains a `reserve` use case. Existing use cases keep working.

**"Show members their ride history."** The member could keep a list of finished hires, but that list grows forever and is mostly needed by billing and support, not by the member's rules. A separate log, written to by the coordinator when a ride is charged, keeps `Member` small. Chapter 2, Drawing the Lines, looks at this kind of choice.

## How to test the design

Each promise has one owner, so each promise can be tested on its own. *Unit tests* check one object's promises: `Ride` refuses a second ending, `Dock` refuses a second bike, `Tariff` never goes over its cap. They need no setup beyond one constructor and run in microseconds.

*Scenario tests* drive the coordinator through a whole use case and check the promises that no single object can see, such as "every bike is in exactly one place" and "a refused request changes nothing". Here are two of them.

### Python
```python
def test_full_station_gives_grace_once():
    scheme = BikeShare(Tariff(unlock_fee=100, per_minute=5, cap=1200))
    market, river = Station("Market Square", 2), Station("Riverside", 1)
    market.take_back(Bike("B-07"))
    river.take_back(Bike("B-12"))  # Riverside is now full
    scheme.open_station(market)
    scheme.open_station(river)
    scheme.join(Member("M-1042"))

    assert scheme.unlock("M-1042", "Market Square", now=480) == "B-07"
    assert scheme.return_bike("M-1042", "Riverside", now=506) is None
    assert scheme.return_bike("M-1042", "Riverside", now=509) is None
    assert scheme.return_bike("M-1042", "Market Square", now=515) == 200  # 35 - 15 minutes


def test_member_in_debt_takes_no_bike():
    scheme = BikeShare(Tariff())
    market = Station("Market Square", 3)
    market.take_back(Bike("B-07"))
    scheme.open_station(market)
    scheme.join(Member("M-2001", owed=1050))

    try:
        scheme.unlock("M-2001", "Market Square", now=600)
    except ValueError:
        pass
    else:
        raise AssertionError("a member in debt was given a bike")
    assert market.bikes_ready() == 1  # the refusal changed nothing
```

### TypeScript
```typescript
function expect(condition: boolean, what: string): void {
  if (!condition) throw new Error(`check failed: ${what}`);
}

function testFullStationGivesGraceOnce(): void {
  const scheme = new BikeShare(new Tariff(100, 5, 1200));
  const market = new Station("Market Square", 2);
  const river = new Station("Riverside", 1);
  market.takeBack(new Bike("B-07"));
  river.takeBack(new Bike("B-12")); // Riverside is now full
  scheme.openStation(market);
  scheme.openStation(river);
  scheme.join(new Member("M-1042"));

  expect(scheme.unlock("M-1042", "Market Square", 480) === "B-07", "unlocks B-07");
  expect(scheme.returnBike("M-1042", "Riverside", 506) === null, "full station");
  expect(scheme.returnBike("M-1042", "Riverside", 509) === null, "still full");
  expect(scheme.returnBike("M-1042", "Market Square", 515) === 200, "35 - 15 minutes");
}

function testMemberInDebtTakesNoBike(): void {
  const scheme = new BikeShare(new Tariff());
  const market = new Station("Market Square", 3);
  market.takeBack(new Bike("B-07"));
  scheme.openStation(market);
  scheme.join(new Member("M-2001", 1050));

  let refused = false;
  try {
    scheme.unlock("M-2001", "Market Square", 600);
  } catch {
    refused = true;
  }
  expect(refused, "a member in debt is refused");
  expect(market.bikesReady() === 1, "the refusal changed nothing");
}
```

The second test checks something easy to forget: not only that the request is refused, but that the refusal left the world as it was. A refusal that half-happened is worse than no check at all, because it hides.

Once the scenarios pass, add a random test. Generate a few thousand requests from random members at random stations, and after each one check the global promises: bikes in docks plus open hires always equals the number of bikes, and every charge lies between the unlock fee and the cap. Random runs find orderings you would never write by hand, such as a fault reported at a full station followed by a return elsewhere.

## Interview questions

**Isn't `BikeShare` just a manager class with a nicer name?**
Apply the deletion test. Remove it and ask which rules disappear. Only the grace rule for full stations goes, along with the order of steps. A manager class is one where rules live *because* there was nowhere else to put them.

**Why raise errors instead of returning error codes?**
A broken promise, such as ending a ride twice, should stop the program from carrying on as if nothing happened, and an exception does that. A full station is different: it is a normal event that happens many times a day, so `return_bike` returns `None` for it. Raise when the caller made a mistake or the world is in a state it should never be in; return a value when the outcome is one of the normal answers.

**What happens if two members tap the same dock at the same moment?**
In one process, put a lock around each use case so that the checks and changes happen as one step. Across many servers, the dock's state must change in one atomic operation, such as a database update that succeeds only if the dock still holds that bike. The objects keep the same promises; only the enforcement moves.

**How would you store all this in a database?**
The objects here do not know about storage, and they should not. Something at the edge loads a member and a station, calls the coordinator, and saves the changes. Chapter 2, Drawing the Lines, shows how to keep that boundary clean.

**Can a ride ever cost nothing?**
No. Grace can bring the *minutes* charged to zero, but the unlock fee is still due, so the minimum is 100 pence. If the business wants grace to cover the unlock fee too, that is a change to `Tariff`, not to `Hire`.

## Try it

1. Write the script for returning a library book late. Who should work out the fine?
2. Find a class in your own code with only getters and setters. Which decision about its data is being made somewhere else?
3. Name a promise for `Station` that involves its docks, and say how you would test it.
4. A member reports a fault at a full station, so the ride goes on. Trace what happens when they dock the bike elsewhere ten minutes later.

### Worked answers

**1. A late library book.** The script: a reader returns a book; the desk records the date; the loan closes; a fine is worked out if the book is late and added to the reader's account. The *loan* knows the due date and the return date, so it says how many days late the book is. The *fine rules*, such as 20 pence a day up to 5 pounds, change for reasons of policy and belong in a separate object, as `Tariff` does here. So `loan.days_late(returned_on)` gives a number, `fines.charge(days)` turns it into pence, and the reader's account adds it to the balance.

**2. Getters and setters.** Look for callers that read a field, decide something, and write a field back. A typical case is a `Subscription` with `get_end_date` and `set_end_date`, and three places that each add a month to renew it, one of which mishandles 31 January. Replace the pair with `subscription.renew(months)` and delete the setter.

**3. A promise for `Station`.** "Bikes held plus empty docks equals the number of docks." It sounds obvious, but a bug in `take_back` could break it by locking a bike into a dock that is not empty. Check it after every step of the random test. The stronger, scheme-wide version is that every bike appears in exactly one dock or exactly one open hire.

**4. A fault reported at a full station.** The coordinator calls `report_fault` first, then sees the station is full and grants grace. The ride goes on with a bike already marked faulty. Ten minutes later the member docks elsewhere: the ride ends, grace is subtracted, the bike is locked in, and the member is charged. That station will not release the bike until it is repaired. The fault survived because it was recorded on the bike, its owner, the moment it was reported.

## Summary

Start from what has to happen, not from what has to be stored. Write a short script of one real use, then ask about the cases that are not normal until you have the rules, with real numbers. Give each verb to the object that has the information to carry it out; when a job needs facts from two objects, give it to the one whose facts change more often for business reasons. Objects nobody listed as nouns, like `Hire` here, often turn up at this stage.

Tell objects what to do instead of reading their fields and deciding for them, but ask for facts freely when the decision is yours. Give every class a promise and enforce it inside the class. Put every check before the first change. A coordinator that only orders steps is healthy; one that holds the rules is a manager in disguise. Test each promise where it lives, and test the promises that span objects with scenarios and random runs.
