# 01. Start From Behaviour

Many object designs begin with a list of nouns. *Customer, order, product* become three classes full of data, and the actual work ends up in one large class called something like `OrderManager`. It is more useful to begin with what has to happen.

This chapter shows a way of working that starts from behaviour. You write down how the system is used as a short script, pull out the verbs, and give each verb to the object that has the information to carry it out. Then you state the promises each object keeps, and make sure no caller can break them. You will design a small bike-share scheme this way, in Python and TypeScript, with tests, and then find out what the design is worth by letting five new requirements loose on it.

## How to read this chapter

| Part | Sections | What you get |
| --- | --- | --- |
| The method | from "Why lists of nouns go wrong" to "What an object should promise" | scripts, verbs, owners and promises, with eight small cases to practise on |
| The scheme | "The whole design" and the walk through its scenarios | a complete first version |
| Growth | versions two to six, and what each one disturbed | holds, batteries, families, a support desk and a van |
| Three other designs | a lost-property office, a single-track railway, a vet's medicine cupboard | objects that keep secrets, permission that travels, and a count that disagrees with the computer |
| Repair | "Following the writers" | taking the rules out of a manager class, one writer at a time |
| Running it | from two hands on one bike to refusals | races counted one by one, repeated messages, late messages, storage, errors |
| Judgement | from "Alternatives rejected" to the end | when to stop, how to test, two mock interviews, questions and exercises |

On a first reading, take the method, the scheme and the first two versions of the growth, and do the first four exercises. On a second, read the three other designs with your own system in mind, and "Following the writers" beside a class of yours whose name ends in *Manager*. The night before an interview, read "Eight close calls", the first mock interview and the questions.

Later listings use the classes from earlier ones, but each section can be read alone if you accept `Ride`, `Hire`, `Bike` and `Tariff` as given. All prices, towns, companies and people here are invented, and so are the measurements, unless the text says that a program in this chapter produced them.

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

### Verbs that hide other verbs

Scripts go wrong when they are written from the outside. "The operator manages the bikes" has a subject, a verb and an object, and says nothing. Five verbs do most of the hiding, and each has a question that opens it.

| The word you hear | Ask | What came out, for this scheme |
| --- | --- | --- |
| *manages* the bikes | What do you do first when you come in? | collects faulty ones, moves bikes from full stations to empty ones, retires old ones |
| *updates* a ride | What had gone wrong when you last did that? | ends a ride late because the dock did not notice; takes a charge off |
| *processes* a return | What could make you send it back? | the bike is not one of ours; the dock's clock is wrong |
| *checks* the member | What happens if the check fails? | refuses, and says why; nobody expects a record of it |
| *syncs* the docks | Which side is right when they differ? | the dock, about what is in it; the office, about who may take it |

The second column has a pattern. It asks for one occasion, in the past, with a person in it. People describe their work in general terms because they think that is what you want, and general terms are where the rules disappear. "What had gone wrong when you last did that?" produced a use case that nobody had listed.

Watch for the passive voice too. "The ride is ended" has lost its subject. By the rider, by the dock, by a support worker at half past nine in the evening, by a job that runs at night? Four actors means four sets of circumstances, and perhaps four rules.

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

### When a card fails

The finished cards above make it look easy. Here is a first attempt that was not right, for a repair café: one Saturday a month, people bring broken things to a village hall, and volunteers mend them. After ten minutes there are four cards on the table.

| Card | Responsibilities |
| --- | --- |
| Visitor | has a name and a waiting number |
| Item | knows what kind of thing it is and what is wrong with it |
| Volunteer | knows what they can mend; mends |
| Queue | keeps the order; finds the next item for a volunteer |

Now somebody reads the script aloud, one sentence at a time, and puts a finger on the card that answers.

*"Next, please: something electrical."* The finger goes to Queue. It has the order, it asks each item for its kind, and it is told what the volunteer can do. Fine.

*"Number 14? And you've brought a lamp as well?"* The number is on Visitor. She has two things, they need two different volunteers, and one number cannot stand in two places in the queue. The number was never about her. It belongs to a thing that is waiting.

*"The heating wire has gone. Get a new one and come back next month."* Where is this written? On Item, for the moment: "what is wrong with it". But next month there will be another volunteer, who needs to know what was opened, what was found and which part was bought. In a year the same toaster may come back with another fault. The finger hovers over the table and finds no card.

*"Has somebody else tested it? Nothing with a plug goes home until a second person has tested it."* A volunteer cannot promise that about themselves. An item does not know who mended it. The finger hovers in the same place as before.

There is a fifth card, and it is the one that matters: a `Repair`, one attempt to mend one thing. It has the number, what was found, who did it and who tested it, and it refuses to be finished if those two are the same person. With it on the table, look at the others again. Visitor has shrunk to a name and a telephone number, Volunteer to a name and a list of skills. They are data, and need no card at all. Item is down to one line on the Repair: "toaster".

So four nouns became two objects, and one of the two was not among the four. The number had been given to the person because people *hold* the slip of paper, and the fault to the toaster because that is where one looks for it. Reading aloud found both mistakes, in the time it takes to drink a cup of tea, and before anything had been built on them.

## Eight close calls

"Who has the information?" settles most verbs at once. The rest are the ones that people argue about, because two objects each hold half of the facts. These five questions, asked in this order, settle nearly all of those.

1. *Whose promise breaks if this goes wrong?* The object that would be damaged should be the one that can refuse.
2. *Is one of the facts a secret?* Then the secret stays where it is, and the other fact travels.
3. *Which half changes for the same reasons as the rule itself?* Put the rule beside it.
4. *Is the rule about the pair, and not about either one?* Then the pair is an object, and it is missing.
5. *Does neither of them care?* Then the job belongs to whoever asked for it.

Here they are at work on eight cases. Decide for yourself before you read the second half of each.

**A lorry and a bridge.** A quarry's route planner asks whether a loaded lorry may use a bridge. The lorry knows its weight, the bridge its limit. The bridge gets `can_carry(tonnes)`. If the answer is wrong, it is the bridge that falls down: question 1. The bridge also knows about its closures and its speed limit, and a rule that starts as one comparison will want them.

**A wedding cake and an oven.** Does this cake fit in that oven? Both have measurements, and neither changes. But a baker who gets it wrong has a half-baked cake and an oven that is perfectly well. Even so, `oven.fits(cake)` reads better, and the reason is question 3: ovens differ in how they use space (shelves, a fan at the back that needs 5 cm), and cakes do not.

**Two chess players agree to a draw.** White offers, Black accepts. Whose method is `agree_draw`? Neither player's. An offer lapses when the opponent moves, so somebody has to know whose turn it is and that an offer is standing. That is the `Game`: question 4. A sign that the pair is missing is a method that would have to change both of its candidates in step.

**A password and a person at the door.** The caller types a word, and the account holds the stored one. Fetching the stored word to compare it "outside" would let it reach a log or a screen. So `account.accepts(attempt)`: question 2. The same reasoning drives the lost-property office later on.

**A reminder on the day before the hire car is due back.** The contract knows its date. It does not know that reminders exist, and should not learn it, since next month they will go out two days before. A `Reminders` job asks each contract `is_due_on(day)` and does the rest: question 5. Notice that the contract still answers in its own terms, and does not simply hand out the date for somebody else to subtract from.

**Doubling a recipe for the printer.** Two verbs have been glued together. Scaling belongs to the recipe, which knows that the eggs double and the oven temperature does not. Laying out the page belongs to the printing code. When you cannot decide between two owners, check first whether you are holding two jobs.

**Changing euros into pounds on a receipt.** The amount knows its currency, but the rate moves every few minutes, and an amount that looked up today's rate by itself would give a different answer each time it was asked. The rate is a fact with a date on it: `rates.on(day).convert(amount)`, and the result, with the rate used, goes on the receipt. Question 3 again, with a warning attached. A job that needs a fact from the outside world should be *given* that fact.

**Is the exhibition room too full?** Two doors each count the people who go through them. Neither door knows how many are inside: a room with 60 people may have let 200 in at one door and 140 out at the other. The number belongs to the `Room`, which both doors tell: question 4, in a different coat. It is easy to miss because the hardware sits in the doors.

None of the eight was settled by which class was written first or which file was open. Those are the usual reasons in practice, and once you have seen them for what they are, you will find them everywhere in old code.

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

### Three things that all sound like promises

"A member owes at most ten pounds." "A member who owes more than ten pounds cannot unlock." "The bike is locked." Requirements arrive in the same tone of voice, and they need three different kinds of code.

| Kind | Example here | When is it true? | How to write it |
| --- | --- | --- | --- |
| A promise about a state | a dock holds at most one bike | always | an invariant: every method keeps it, and a stored object that breaks it is damaged |
| A rule about a move | no unlocking while owing over 1,000 pence | at the moment of the move | a check in one method; the same facts are legal at any other time |
| A belief about the world | B-07 is in dock 2 | probably | a record of the last thing we heard, and a way to be corrected |

Confusing the first two is the commonest slip. The debt limit is not a promise about balances: a member who owes 950 pence may start a ride and end it owing 2,150. If you wrote "never owes more than 1,000" into `Member` as an invariant, then `finish` would have to refuse the bike at the end of a long ride, which helps nobody. You will meet the same slip again when objects come back from storage.

Confusing the first and the third is more expensive. No line of code can promise that a bike is in a dock. The dock's sensor said so at 09:12, and since then somebody may have cut through the lock. Code that treats a belief as a promise has no verb for "it turns out that we were wrong", and so the first person who finds out must edit the database by hand. The medicine cupboard, later in this chapter, is built around that verb.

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

`Station.release_bike` skips docks whose bike is faulty. It does not ask the bike for its fault flag directly; it asks each dock whether it holds a bike fit to ride, and the dock asks its bike. Each object talks only to the objects it holds. This habit is sometimes called the *law of Demeter*, or more plainly, "talk to your neighbours, not to your neighbours' neighbours". It means `Station` would not change if the definition of "fit to ride" grew, for example to include a battery level for electric bikes. Version three puts that claim to the test.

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

### What the shape of the picture tells you

A picture like Figure 3 can be read from across the room, before you make out a single word. Ask two questions of it: who sends the arrows, and what comes back?

![Two message pictures of the same return. Left, a manager fetches start, grace, fee, rate and cap from three records and writes three values back; right, the coordinator sends four requests, and what comes back is a no, 26 minutes and 230 pence](01-shapes.svg)
<p align="center">Figure 4: the same return with records on the left and objects on the right; the arrows on the left carry fields, those on the right carry answers</p>

If one line of life sends nearly all the arrows, the picture looks like a fork. That is what a coordinator should look like, and what a manager class looks like too, so the shape alone proves nothing. The answers decide. On the left of the figure, fields come back: a start time, a rate, a cap. The manager then thinks for itself and writes the results into the records, and the arrows with `set` on them are where that shows. On the right, the answers are finished: *not full*, *26 minutes*, *230 pence*. Nothing on the way back needs to be interpreted.

The opposite shape is a stair: the station tells the hire, the hire tells the ride, the ride tells the tariff, and the tariff tells the member. No one sends more than one arrow. It looks modest and is harder to live with, because the order of the steps is written nowhere. To put something new between the third and the fourth step, you must first find out that there is a third step. One short stair inside a fork, such as Hire asking Ride, is what most good designs look like.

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

In both `unlock` and `return_bike`, the steps that might refuse come before the steps that change anything. If `unlock` released the bike first and then found the member in debt, the bike would be out of its dock with no hire attached: a bike in no place at all.

`return_bike` is the subtle one. It checks whether the station is full *before* ending the ride, because ending a ride cannot be undone. Then it calls `hire.finish(now)`, which refuses a time earlier than the start, *before* the bike is locked into a dock. If a faulty clock sends `now = 470` for a ride that started at 480, the call fails and the bike has not moved: it is still out, the ride is still open, and a retry with the right time will work.

This habit, *validate, then change*, is the in-memory version of a database transaction. It is enough while one request runs at a time. When many run at once, the checks and changes must happen atomically, which needs locks or a database. The object design stays the same; only the machinery around it changes.

One line of the listing above does not live up to this. It was not noticed when the design was written. If you would like to find it yourself, look now. Otherwise a program will find it for you, in "How to test the design".

## Version two: hold a bike for me

The scheme opens, people like it, and the first request arrives.

**Operator:** People walk ten minutes to a station and the last bike has just gone. Can they reserve one from the app?
**Designer:** A particular bike, or any bike at that station?
**Operator:** Any bike. They don't care which.
**Designer:** For how long?
**Operator:** Ten minutes. After that it's open to everybody again.
**Designer:** Can somebody hold two?
**Operator:** No. If they hold one somewhere else, the first one goes.
**Designer:** Do they pay for it?
**Operator:** Not for now.

The first question decided the design. If the answer had been "that bike there, the green one", the promise would belong to a dock: this dock opens only for Ana until ten past. The app would show a dock number, and the dock would light a lamp. "Any bike" is a promise of a different kind. It is about a *number*: this station will not give away so many bikes that Ana finds none. No dock can keep that promise, because no dock knows how many others are full.

Nor can the member. Ana's promise is to have one bike out at most, and what she needs here is that *other people* are refused. So the verb "hold" finds an object nobody mentioned: a board on which holds are written.

### Python
```python
class HoldBoard:
    """Which member has a bike held, at which station, and until when."""
    MINUTES = 10

    def __init__(self):
        self._holds = {}  # member id -> (station, the minute at which the hold lapses)

    def live(self, station, now, besides=None):
        """How many bikes here are promised to people other than `besides`."""
        return sum(1 for who, (where, until) in self._holds.items()
                   if where == station and now < until and who != besides)

    def check_may_take(self, who, station, ready, now):
        if ready <= self.live(station, now, besides=who):
            raise ValueError(f"no bike is free at {station}")

    def place(self, who, station, ready, now):
        self.check_may_take(who, station, ready, now)
        self._holds[who] = (station, now + self.MINUTES)

    def drop(self, who):
        self._holds.pop(who, None)
```

### TypeScript
```typescript
class HoldBoard {
  static readonly MINUTES = 10;
  // member id -> station, and the minute at which the hold lapses
  private readonly holds = new Map<string, { station: string; until: number }>();

  /** How many bikes here are promised to people other than `besides`. */
  live(station: string, now: number, besides?: string): number {
    return [...this.holds].filter(
      ([who, hold]) => hold.station === station && now < hold.until && who !== besides,
    ).length;
  }

  checkMayTake(who: string, station: string, ready: number, now: number): void {
    if (ready <= this.live(station, now, who)) throw new Error(`no bike is free at ${station}`);
  }

  place(who: string, station: string, ready: number, now: number): void {
    this.checkMayTake(who, station, ready, now);
    this.holds.set(who, { station, until: now + HoldBoard.MINUTES });
  }

  drop(who: string): void {
    this.holds.delete(who);
  }
}
```

The station tells the board how many bikes are ready, and the board says whether this person may have one. Neither `Dock` nor `Station` changes. The coordinator gets a new use case, `hold`, and its `unlock` gains two lines: ask the board before releasing a bike, and take the member's own hold down afterwards.

Look at how the rule "one hold each" is enforced. There is no check for it. The holds live in a dictionary whose key is the member, a dictionary has one value per key, and so a second hold replaces the first. When a promise has the form "at most one of these per that", choosing *that* as the key keeps it for you. Version six leans on this much harder.

Nothing deletes a hold that has run out, either. There is no timer and no nightly job. A lapsed hold is one whose `until` lies in the past, and `live` does not count it. That is worth copying: a rule with a time limit rarely needs something to happen when the time comes, only an answer that depends on `now`.

### One morning at the station

Riverside has two bikes ready.

![A timeline from 10:00 to 10:12: the number of bikes ready falls from two to one when Ben takes one; Ana's hold runs from 10:00 until it lapses at 10:10; Cem is refused at 10:05 and served at 10:10](01-holds.svg)
<p align="center">Figure 5: a hold does not reserve a bike, it lowers the number that others may take</p>

At 10:00, minute 600, Ana holds a bike. At 10:03 Ben, who has no hold, unlocks one: two are ready, one is promised, so he may. At 10:05 Cem is refused although he can see a bike in its dock. The app has to be kind about that, so the station's screen shows bikes *free*, not bikes *ready*. At 10:10 Cem tries again. Ana's hold ran until minute 610, and `now < until` is false at 610, so the bike is his. If Ana arrives at 10:11, she gets the refusal.

Whether the tenth minute still counts is a decision, and it has to agree with the countdown on Ana's phone. Here the phone shows 0:00 at the moment the bike becomes free. Had it been `<=`, the phone would show 0:00 for a whole minute in which nobody else could take the bike, and Cem would be standing there watching it.

### Does the promise hold?

Ana's promise is that *while my hold is live, there is a bike for me*. Here is why it is kept. Call a station *covered* if the bikes ready are at least as many as the live holds.

- Placing a hold needs more ready bikes here than there are holds by other people. Afterwards there is one more hold, so the station is still covered.
- A person without a hold here may take a bike only if more bikes are ready than are held. Afterwards one fewer is ready, and the station is still covered.
- A person with a hold here uses it up: one bike fewer, one hold fewer.
- Returns never take a ready bike away, and time only removes holds.

Every move that the scheme knows keeps the station covered, so it is always covered, and Ana finds her bike. The proof is short, and its use is in the last sentence: *every move that the scheme knows*. It tells you what will break the promise in future. Any new way for a ready bike to disappear from a station must either ask the board or accept that a promise is broken. Two of them are coming.

## Version three: bikes with batteries

**Operator:** We're buying thirty electric bikes. They cost 15 pence a minute, with a cap of 24 pounds. And please don't let anyone ride off with an empty battery. Below 20% stays in the dock.

This is the change that the law of Demeter was supposed to make cheap.

### Python
```python
class ElectricBike(Bike):
    LOWEST_CHARGE = 20  # per cent

    def __init__(self, bike_id, charge=100):
        super().__init__(bike_id)
        self.report_charge(charge)

    def report_charge(self, percent):
        """The dock measures the battery and tells the bike."""
        if not 0 <= percent <= 100:
            raise ValueError("a charge is between 0 and 100 per cent")
        self._charge = percent

    def is_rideable(self):
        return super().is_rideable() and self._charge >= self.LOWEST_CHARGE


ELECTRIC_TARIFF = Tariff(unlock_fee=100, per_minute=15, cap=2400)
```

### TypeScript
```typescript
class ElectricBike extends Bike {
  static readonly LOWEST_CHARGE = 20; // per cent
  private charge = 0;

  constructor(id: string, charge = 100) {
    super(id);
    this.reportCharge(charge);
  }

  /** The dock measures the battery and tells the bike. */
  reportCharge(percent: number): void {
    if (!(percent >= 0 && percent <= 100)) throw new Error("a charge is between 0 and 100 per cent");
    this.charge = percent;
  }

  override isRideable(): boolean {
    return super.isRideable() && this.charge >= ElectricBike.LOWEST_CHARGE;
  }
}

const ELECTRIC_TARIFF = new Tariff(100, 15, 2400);
```

`Dock` still asks its bike whether it is fit to ride, and gets a better answer. `Station` counts the docks that say yes. Neither has changed, and neither has `Hire`. The two kinds of bike can be used wherever a bike is expected, since an electric bike keeps every promise of an ordinary one and adds a condition of its own. Chapter 3, Parts Instead of Parents, looks at when such a subclass is safe.

For the price there was a temptation: give `Bike` a `kind`, and write "if the kind is electric" wherever money is worked out. But the question that the coordinator has at the end of a ride is not "what kind of bike is this?". It is "what does this bike cost?". So each bike is entered into the scheme together with its tariff, and the coordinator looks the tariff up by bike. When a third kind arrives, or when three old bikes are lent at half price, there is no list of kinds to extend.

And here is the first of the two ways to break Ana's promise. A bike in its dock at 21% can drop to 19%, if the dock's charger has failed. One fewer is ready, nobody asked the board, and Riverside is no longer covered. No code can prevent this. What was a promise about our own bookkeeping depends on a battery, so it was always partly a belief. The honest wording in the app is "we will not give your bike away", which the software can keep, and not "your bike will be there", which it cannot.

## Version four: a family of four

**Operator:** Families come on Sundays. Father, mother, two teenagers, and only one of them has the app. Can one account take several bikes?
**Designer:** How many?
**Operator:** Four.
**Designer:** Do they bring them back together?
**Operator:** You've never met teenagers.

It sounds like a change of one number. In version one, "at most one bike" is a line in `check_may_start`, so make it four and go home. Try the script first. A family unlocks B-01, B-02, B-04 and E-03 at ten. At half past eleven somebody pushes a bike into a dock at Riverside, and the app calls `return_bike("A-17", "Riverside", 690)`. Which bike?

![Two pictures of a return. Left: the message names the account, and four question marks stand under the four bikes it has out. Right: the dock reads the bike's tag, the message names the bike, and one line leads from the bike to its hire and its account](01-who-came-back.svg)
<p align="center">Figure 6: the member's name was enough to find the hire only while there was one hire to find</p>

The rule "one at a time" was used in two places. One of them says so. The other is the shape of `return_bike`, which takes a member and trusts that a member leads to one hire. Nobody wrote that down as an assumption, because it was true. This is the difference between adding a promise and *changing* one: an old promise has been relied on by code that never mentions it.

The person who pushes the bike in may not have the app at all. What the dock really knows is the number on the bike's tag. So the message becomes "B-02 is in a dock at Riverside, at 690", and the account is found from the bike. The noun changes as well. `Member` was two people in one: the one who rides and the one who pays. They have separated, and what is left is the one who pays. The listing shows the class as it stands after version five, so it already has the `refund` that is explained there.

### Python
```python
class Account:
    """The person who pays. Several bikes may be out on one account."""
    MOST_BIKES = 4
    DEBT_LIMIT = 1000  # pence

    def __init__(self, account_id, owed=0):
        self.id = account_id
        self._owed = owed  # below zero, the scheme owes the member
        self._hires = {}   # bike id -> Hire

    def owed(self):
        return self._owed

    def bikes_out(self):
        return sorted(self._hires)

    def check_may_take(self):
        if len(self._hires) >= self.MOST_BIKES:
            raise ValueError(f"{self.MOST_BIKES} bikes are already out on this account")
        if self._hires and self._owed > 0:
            raise ValueError("please settle your balance before taking another bike")
        if self._owed > self.DEBT_LIMIT:
            raise ValueError("please settle your balance before riding")

    def start(self, hire):
        self.check_may_take()
        self._hires[hire.bike.id] = hire

    def hire_of(self, bike_id):
        if bike_id not in self._hires:
            raise ValueError(f"{bike_id} is not out on this account")
        return self._hires[bike_id]

    def finish(self, bike_id, charge):
        self.hire_of(bike_id)  # refuses if there is nothing to finish
        del self._hires[bike_id]
        self._owed += charge

    def pay(self, amount):
        if not 0 < amount <= self._owed:
            raise ValueError("a payment must be more than zero and no more than you owe")
        self._owed -= amount

    def refund(self, amount):
        if amount < 0:
            raise ValueError("a refund cannot be negative")
        self._owed -= amount
```

### TypeScript
```typescript
class Account {
  static readonly MOST_BIKES = 4;
  static readonly DEBT_LIMIT = 1000; // pence
  readonly id: string;
  private owedPence: number; // below zero, the scheme owes the member
  private readonly hires = new Map<string, Hire>(); // by bike id

  constructor(id: string, owed = 0) {
    this.id = id;
    this.owedPence = owed;
  }

  owed(): number {
    return this.owedPence;
  }

  bikesOut(): string[] {
    return [...this.hires.keys()].sort();
  }

  checkMayTake(): void {
    if (this.hires.size >= Account.MOST_BIKES) {
      throw new Error(`${Account.MOST_BIKES} bikes are already out on this account`);
    }
    if (this.hires.size > 0 && this.owedPence > 0) {
      throw new Error("please settle your balance before taking another bike");
    }
    if (this.owedPence > Account.DEBT_LIMIT) throw new Error("please settle your balance before riding");
  }

  start(hire: Hire): void {
    this.checkMayTake();
    this.hires.set(hire.bike.id, hire);
  }

  hireOf(bikeId: string): Hire {
    const hire = this.hires.get(bikeId);
    if (hire === undefined) throw new Error(`${bikeId} is not out on this account`);
    return hire;
  }

  finish(bikeId: string, charge: number): void {
    this.hireOf(bikeId); // refuses if there is nothing to finish
    this.hires.delete(bikeId);
    this.owedPence += charge;
  }

  pay(amount: number): void {
    if (!(amount > 0 && amount <= this.owedPence)) {
      throw new Error("a payment must be more than zero and no more than you owe");
    }
    this.owedPence -= amount;
  }

  refund(amount: number): void {
    if (!(amount >= 0)) throw new Error("a refund cannot be negative");
    this.owedPence -= amount;
  }
}
```

### How much may a family owe?

The debt rule looks untouched, and is not. In version one, the most that the scheme could lose on one member was 1,000 pence of old debt plus one ride at the cap: 2,200. With four bikes and the same rule it is 1,000 + 4 × 1,200 = 5,800 pence.

Fifty-eight pounds is not a programmer's decision. Put the sum in front of the operator, and she says what she would never have thought of saying unasked: "For more than one bike they should be paid up." That is the second check in `check_may_take`. The largest possible loss is now 4 × 1,200 = 4,800 pence on ordinary bikes, with four rides that were all begun with nothing owing, and twice that on electric ones. She can live with that, and it is written down.

There is a trap in the new check, and it is about the second half of a family's day. Three bikes are out and one comes back. Its charge of 230 pence goes on the balance. Now the account owes money and has bikes out, so the teenager who wants to swap for another bike is refused until somebody pays. Is this intended? Ask. If not, the rule is "paid up *when the first bike went out*", and that is a fact somebody has to remember.

## Version five: what the support desk does

**Operator:** Riverside's docks are slow. Somebody pushes the bike in at 08:40, and the dock only notices at 09:10. They ring us, quite cross. Can we have a screen where we edit rides?
**Designer:** What would you change on it?
**Operator:** The end time. Or the price, that's simpler.
**Designer:** When you last did this, what did you write down?
**Operator:** On a piece of paper: who rang, which dock, half an hour off.

"A screen where we edit rides" is how `close_ride_on_admin_screen` got written, back in "Tell, do not ask". The word *edit* describes a form with boxes in it. What the support worker does is something else: she *takes minutes off a ride, for a reason*. She has never once made a ride longer, or moved it to another bike.

So the new verb is `correct`. It needs the minutes that were charged and the prices that applied on the day, and version one threw both away as soon as the balance had been updated. Something has to survive the ride: a receipt.

### Python
```python
class Receipt:
    """What one ride cost, and every correction made to it since."""

    def __init__(self, number, account_id, bike_id, minutes, tariff):
        self.number = number
        self.account_id = account_id
        self.bike_id = bike_id
        self._minutes = minutes   # as charged on the day; never changed
        self._tariff = tariff     # the prices that applied on the day
        self._corrections = []    # (minutes taken off, reason, who did it)

    def minutes(self):
        return self._minutes - sum(off for off, _, _ in self._corrections)

    def charge(self):
        return self._tariff.price(self.minutes())

    def correct(self, minutes_off, reason, by):
        """Take minutes off the ride. Return the refund in pence."""
        if not 0 < minutes_off <= self.minutes():
            raise ValueError("take off at least one minute, and no more than the ride has")
        if not reason.strip():
            raise ValueError("a correction needs a reason")
        before = self.charge()
        self._corrections.append((minutes_off, reason, by))
        return before - self.charge()

    def lines(self):
        story = [f"{self._minutes} min charged: {self._tariff.price(self._minutes)}"]
        story += [f"{off} min off, {reason} ({by})" for off, reason, by in self._corrections]
        return story + [f"now {self.minutes()} min: {self.charge()}"]
```

### TypeScript
```typescript
class Receipt {
  readonly number: number;
  readonly accountId: string;
  readonly bikeId: string;
  private readonly charged: number; // minutes, as on the day; never changed
  private readonly tariff: Tariff; // the prices that applied on the day
  private readonly corrections: { off: number; reason: string; by: string }[] = [];

  constructor(number: number, accountId: string, bikeId: string, minutes: number, tariff: Tariff) {
    this.number = number;
    this.accountId = accountId;
    this.bikeId = bikeId;
    this.charged = minutes;
    this.tariff = tariff;
  }

  minutes(): number {
    return this.charged - this.corrections.reduce((sum, c) => sum + c.off, 0);
  }

  charge(): number {
    return this.tariff.price(this.minutes());
  }

  /** Take minutes off the ride. Return the refund in pence. */
  correct(minutesOff: number, reason: string, by: string): number {
    if (!(minutesOff > 0 && minutesOff <= this.minutes())) {
      throw new Error("take off at least one minute, and no more than the ride has");
    }
    if (reason.trim() === "") throw new Error("a correction needs a reason");
    const before = this.charge();
    this.corrections.push({ off: minutesOff, reason, by });
    return before - this.charge();
  }

  lines(): string[] {
    return [
      `${this.charged} min charged: ${this.tariff.price(this.charged)}`,
      ...this.corrections.map((c) => `${c.off} min off, ${c.reason} (${c.by})`),
      `now ${this.minutes()} min: ${this.charge()}`,
    ];
  }
}
```

Say the ride was charged as 71 minutes. The support worker takes 30 off.

```text
receipt.lines()        71 min charged: 455
                       now 71 min: 455
receipt.correct(30, "dock 2 slow to notice", "Ines")      refund 150
receipt.lines()        71 min charged: 455
                       30 min off, dock 2 slow to notice (Ines)
                       now 41 min: 305
```

![A line of time for one ride: charged from 08:00 to 09:11, then thirty minutes taken off the end; below it the balance goes to 455, to zero when the member pays, and to minus 150 after the correction](01-correction.svg)
<p align="center">Figure 7: the ride keeps its first charge, the correction stands beside it, and the balance goes below zero</p>

Four decisions are packed into those thirty lines.

*The original stays.* `_minutes` is never written again, and a correction is added next to it. When the member rings a second time, or an auditor asks why Riverside earned less in May, the story is there. A receipt that can be edited is not a receipt.

*The refund is worked out, not typed.* The support worker knows about minutes. If she typed an amount, she would have to know about caps, and she would get it wrong for the most annoyed callers of all: on a ride of 500 minutes, taking 30 off changes nothing, because 470 minutes also cost the full 1,200. The desk should see "refund 0" *before* she promises anything on the phone.

*The tariff travels with the receipt.* If the price per minute rises in June, a correction in July of a ride in May must use the prices of May. Looking up "the tariff of this bike" at that moment would refund the wrong amount. `Tariff` objects never change after they are made, so keeping a reference to the old one is all it takes.

*A balance may fall below zero.* This one breaks a promise of version one. `Member` said "balance never negative", and its constructor refused one. But Mrs Okafor paid her 455 pence before she rang, so after the refund the scheme owes *her* 150. The old promise was not wrong. It was a consequence of there being no way for money to go back, and now there is one. In `Account`, zero has become a point on a line, with "you owe us" on one side and "we owe you" on the other, and `pay` still refuses to go past it, since nobody pays more than they owe.

That is the second changed promise in two versions. Look for who relied on it: any screen that shows `owed()` with the word "you owe" in front of it is now capable of telling a customer that she owes minus one pound fifty.

## Version six: the van

**Operator:** Every night the crew takes bikes from the stations by the river, which fill up, to the ones on the hill, which are empty. And faulty ones go to the workshop.
**Designer:** How many fit in the van?
**Operator:** Eight.
**Designer:** When a bike is in the van, what does the app say?
**Operator:** That's what I'm asking you. Last night it said the bike was in two places.

Until now a bike had two places to be, a dock or a hire, and the coordinator carried it from one to the other. With vans and a workshop there are four kinds of place and a dozen possible moves, each a pair of steps in some method: take it out here, put it in there. If any method does one half and fails before the other, or if somebody writes a new method and forgets a half, the bike is in two places or in none. `BikeShare` kept this promise by being careful in two methods. Being careful does not scale to twelve.

### Two ways to write down one fact

The scheme stores the fact "B-07 is in dock 1 at Riverside" *at the dock*: each dock has a field that holds its bike. You could also store it *at the bike*: each bike has a line in a list that says where it is.

![The same four bikes recorded twice. Left, a list of docks with a bike in each: B-07 appears in two docks. Right, a list of bikes with a place for each: two bikes have the same dock written beside them](01-two-ledgers.svg)
<p align="center">Figure 8: each way of writing it down makes one mistake impossible and leaves the other one possible</p>

With one field per dock, a dock cannot hold two bikes: there is nowhere to write the second. But the same bike can be written into two docks. With one line per bike, a bike cannot be in two places, but two bikes can have the same dock written beside them. Each arrangement keeps one promise free of charge, and the other has to be checked.

So the choice is not a matter of taste. Ask which promise is harder to check, and let the arrangement keep that one. "Not more bikes than docks" can be checked by looking at one place. "This bike is nowhere else" can only be checked by looking everywhere. For a scheme with two kinds of place it hardly mattered. With four, turn the record around.

### Python
```python
class Fleet:
    """The one record of where each bike is: at a station, on a van, or out on an account."""

    def __init__(self):
        self._room = {}   # place -> how many bikes fit there, or None for no limit
        self._bikes = {}  # bike id -> Bike
        self._where = {}  # bike id -> place

    def open(self, place, room=None):
        if place in self._room:
            raise ValueError(f"there is already a place called {place}")
        if room is not None and room < 1:
            raise ValueError("a place needs room for at least one bike")
        self._room[place] = room

    def add(self, bike, place):
        if bike.id in self._bikes:
            raise ValueError(f"there is already a bike {bike.id}")
        self.check_room(place)
        self._bikes[bike.id] = bike
        self._where[bike.id] = place

    def bike(self, bike_id):
        if bike_id not in self._bikes:
            raise ValueError(f"no bike {bike_id}")
        return self._bikes[bike_id]

    def where(self, bike_id):
        self.bike(bike_id)
        return self._where[bike_id]

    def at(self, place):
        return [self._bikes[bike_id] for bike_id in sorted(self._where) if self._where[bike_id] == place]

    def has_room(self, place, count=1):
        if place not in self._room:
            raise ValueError(f"no place called {place}")
        room = self._room[place]
        return room is None or len(self.at(place)) + count <= room

    def check_room(self, place, count=1):
        if not self.has_room(place, count):
            raise ValueError(f"{place} has no room for {count} more")

    def move(self, bike_ids, source, target):
        """Move all of these bikes together, or raise an error and move none."""
        bike_ids = set(bike_ids)
        for bike_id in bike_ids:
            if self.where(bike_id) != source:
                raise ValueError(f"{bike_id} is not at {source}")
        self.check_room(target, len(bike_ids))
        for bike_id in bike_ids:
            self._where[bike_id] = target
```

### TypeScript
```typescript
/** The one record of where each bike is: at a station, on a van, or out on an account. */
class Fleet {
  private readonly room = new Map<string, number>(); // place -> how many bikes fit there
  private readonly bikes = new Map<string, Bike>(); // by bike id
  private readonly places = new Map<string, string>(); // bike id -> place

  open(place: string, room = Infinity): void {
    if (this.room.has(place)) throw new Error(`there is already a place called ${place}`);
    if (!(room >= 1)) throw new Error("a place needs room for at least one bike");
    this.room.set(place, room);
  }

  add(bike: Bike, place: string): void {
    if (this.bikes.has(bike.id)) throw new Error(`there is already a bike ${bike.id}`);
    this.checkRoom(place);
    this.bikes.set(bike.id, bike);
    this.places.set(bike.id, place);
  }

  bike(bikeId: string): Bike {
    const bike = this.bikes.get(bikeId);
    if (bike === undefined) throw new Error(`no bike ${bikeId}`);
    return bike;
  }

  where(bikeId: string): string {
    const place = this.places.get(bikeId);
    if (place === undefined) throw new Error(`no bike ${bikeId}`);
    return place;
  }

  at(place: string): Bike[] {
    const ids = [...this.places.keys()].filter((id) => this.places.get(id) === place);
    return ids.sort().map((id) => this.bike(id));
  }

  hasRoom(place: string, count = 1): boolean {
    const room = this.room.get(place);
    if (room === undefined) throw new Error(`no place called ${place}`);
    return this.at(place).length + count <= room;
  }

  checkRoom(place: string, count = 1): void {
    if (!this.hasRoom(place, count)) throw new Error(`${place} has no room for ${count} more`);
  }

  /** Move all of these bikes together, or throw an error and move none. */
  move(bikeIds: readonly string[], source: string, target: string): void {
    const moving = new Set(bikeIds);
    for (const id of moving) {
      if (this.where(id) !== source) throw new Error(`${id} is not at ${source}`);
    }
    this.checkRoom(target, moving.size);
    for (const id of moving) this.places.set(id, target);
  }
}
```

`move` is the only way for a bike to change its place, and it has the shape of the promise: from exactly here, to exactly there. If the caller is wrong about where the bike is, nothing happens. It also takes a list, because the crew loads five bikes at a time and "three of them went in, and then an error" is not a state that anybody wants to clean up at two in the morning. All the checks come first, for all the bikes, and only then does the loop change anything.

An account is a place too. When B-07 is out, `where("B-07")` answers `"A-17"`, and that is how a return finds the person who pays. The account does keep its open hires by bike, because the clock and the grace have to live somewhere, so the fact "B-07 is with A-17" is still written in two places. Only `unlock` and `return_bike` write it, and each writes both. That is a promise for the coordinator again, a much smaller one than before, and it goes on the list of things to test.

Something has been given up. In version one, a place was an object, a `Station` or a `Dock`, and it was impossible to unlock a bike "from" a member. Now a place is a name, and `unlock("A-17", "A-18", 480)` would let one member take a bike from another if nobody looked. The coordinator therefore checks that a station is a station. Flattening things into strings always has this price: the types stop asking questions, so you have to.

### The coordinator, second edition

Here is the whole scheme after five requirements. `Bike`, `Ride`, `Hire` and `Tariff` are the ones from version one, untouched.

### Python
```python
class Scheme:
    """The coordinator, second edition. It orders the steps; the rules live in what it calls."""

    def __init__(self):
        self._fleet = Fleet()
        self._holds = HoldBoard()
        self._stations = set()
        self._crew_places = set()  # vans and the workshop
        self._accounts = {}
        self._tariffs = {}         # bike id -> Tariff
        self._receipts = []

    # Setting up
    def open_station(self, name, docks):
        self._fleet.open(name, docks)
        self._stations.add(name)

    def open_crew_place(self, name, room):
        self._fleet.open(name, room)
        self._crew_places.add(name)

    def add_bike(self, bike, place, tariff):
        self._fleet.add(bike, place)
        self._tariffs[bike.id] = tariff

    def join(self, account):
        self._fleet.open(account.id)
        self._accounts[account.id] = account

    # What members do
    def hold(self, account_id, station, now):
        self._account(account_id).check_may_take()
        self._holds.place(account_id, station, len(self._ready(station)), now)

    def unlock(self, account_id, station, now):
        account, ready = self._account(account_id), self._ready(station)
        account.check_may_take()
        self._holds.check_may_take(account_id, station, len(ready), now)
        bike = ready[0]
        self._fleet.move([bike.id], station, account_id)  # the first change
        self._holds.drop(account_id)
        account.start(Hire(bike, Ride(now)))
        return bike.id

    def return_bike(self, bike_id, station, now, faulty=False):
        """Return the receipt, or None if the station is full and the ride goes on."""
        self._check_station(station)
        account = self._accounts.get(self._fleet.where(bike_id))
        if account is None:
            raise ValueError(f"{bike_id} is not out with anyone")
        hire = account.hire_of(bike_id)
        if not self._fleet.has_room(station):
            if faulty:
                hire.bike.report_fault()
            hire.grant_grace()
            return None
        minutes = hire.finish(now)  # the last step that can refuse
        if faulty:
            hire.bike.report_fault()
        self._fleet.move([bike_id], account.id, station)
        receipt = Receipt(len(self._receipts) + 1, account.id, bike_id, minutes, self._tariffs[bike_id])
        self._receipts.append(receipt)
        account.finish(bike_id, receipt.charge())
        return receipt

    # What the van crew does
    def carry(self, bike_ids, source, target, now):
        """Move bikes between stations and crew places: all of them, or none."""
        for place in (source, target):
            if place not in self._stations and place not in self._crew_places:
                raise ValueError(f"the crew cannot use {place}")
        leaving = sum(self._fleet.bike(bike_id).is_rideable() for bike_id in set(bike_ids))
        left = sum(bike.is_rideable() for bike in self._fleet.at(source)) - leaving
        if leaving and left < self._holds.live(source, now):
            raise ValueError(f"bikes at {source} are being held for members")
        self._fleet.move(bike_ids, source, target)

    def repair(self, bike_id):
        self._fleet.bike(bike_id).repair()

    # What the support desk does
    def correct(self, receipt_number, minutes_off, reason, by):
        if not 1 <= receipt_number <= len(self._receipts):
            raise ValueError(f"no receipt {receipt_number}")
        receipt = self._receipts[receipt_number - 1]
        refund = receipt.correct(minutes_off, reason, by)
        self._account(receipt.account_id).refund(refund)
        return refund

    # Questions
    def where(self, bike_id):
        return self._fleet.where(bike_id)

    def bikes_free(self, station, now):
        """Bikes that somebody without a hold could take."""
        return len(self._ready(station)) - self._holds.live(station, now)

    def _ready(self, station):
        self._check_station(station)
        return [bike for bike in self._fleet.at(station) if bike.is_rideable()]

    def _check_station(self, name):
        if name not in self._stations:
            raise ValueError(f"no station called {name}")

    def _account(self, account_id):
        if account_id not in self._accounts:
            raise ValueError(f"no account {account_id}")
        return self._accounts[account_id]
```

### TypeScript
```typescript
/** The coordinator, second edition. It orders the steps; the rules live in what it calls. */
class Scheme {
  private readonly fleet = new Fleet();
  private readonly holds = new HoldBoard();
  private readonly stations = new Set<string>();
  private readonly crewPlaces = new Set<string>(); // vans and the workshop
  private readonly accounts = new Map<string, Account>();
  private readonly tariffs = new Map<string, Tariff>(); // by bike id
  private readonly receipts: Receipt[] = [];

  // Setting up
  openStation(name: string, docks: number): void {
    this.fleet.open(name, docks);
    this.stations.add(name);
  }

  openCrewPlace(name: string, room: number): void {
    this.fleet.open(name, room);
    this.crewPlaces.add(name);
  }

  addBike(bike: Bike, place: string, tariff: Tariff): void {
    this.fleet.add(bike, place);
    this.tariffs.set(bike.id, tariff);
  }

  join(account: Account): void {
    this.fleet.open(account.id);
    this.accounts.set(account.id, account);
  }

  // What members do
  hold(accountId: string, station: string, now: number): void {
    this.account(accountId).checkMayTake();
    this.holds.place(accountId, station, this.ready(station).length, now);
  }

  unlock(accountId: string, station: string, now: number): string {
    const account = this.account(accountId);
    const ready = this.ready(station);
    account.checkMayTake();
    this.holds.checkMayTake(accountId, station, ready.length, now);
    const bike = ready[0];
    this.fleet.move([bike.id], station, accountId); // the first change
    this.holds.drop(accountId);
    account.start(new Hire(bike, new Ride(now)));
    return bike.id;
  }

  /** Return the receipt, or null if the station is full and the ride goes on. */
  returnBike(bikeId: string, station: string, now: number, faulty = false): Receipt | null {
    this.checkStation(station);
    const account = this.accounts.get(this.fleet.where(bikeId));
    if (account === undefined) throw new Error(`${bikeId} is not out with anyone`);
    const hire = account.hireOf(bikeId);
    if (!this.fleet.hasRoom(station)) {
      if (faulty) hire.bike.reportFault();
      hire.grantGrace();
      return null;
    }
    const minutes = hire.finish(now); // the last step that can refuse
    if (faulty) hire.bike.reportFault();
    this.fleet.move([bikeId], account.id, station);
    const receipt = new Receipt(this.receipts.length + 1, account.id, bikeId, minutes, this.tariffs.get(bikeId)!);
    this.receipts.push(receipt);
    account.finish(bikeId, receipt.charge());
    return receipt;
  }

  // What the van crew does: all of these bikes move, or none
  carry(bikeIds: readonly string[], source: string, target: string, now: number): void {
    for (const place of [source, target]) {
      if (!this.stations.has(place) && !this.crewPlaces.has(place)) throw new Error(`the crew cannot use ${place}`);
    }
    const rideable = (bikes: Bike[]) => bikes.filter((bike) => bike.isRideable()).length;
    const leaving = rideable([...new Set(bikeIds)].map((id) => this.fleet.bike(id)));
    if (leaving > 0 && rideable(this.fleet.at(source)) - leaving < this.holds.live(source, now)) {
      throw new Error(`bikes at ${source} are being held for members`);
    }
    this.fleet.move(bikeIds, source, target);
  }

  repair(bikeId: string): void {
    this.fleet.bike(bikeId).repair();
  }

  // What the support desk does
  correct(receiptNumber: number, minutesOff: number, reason: string, by: string): number {
    const receipt = this.receipts[receiptNumber - 1];
    if (receipt === undefined) throw new Error(`no receipt ${receiptNumber}`);
    const refund = receipt.correct(minutesOff, reason, by);
    this.account(receipt.accountId).refund(refund);
    return refund;
  }

  // Questions
  where(bikeId: string): string {
    return this.fleet.where(bikeId);
  }

  /** Bikes that somebody without a hold could take. */
  bikesFree(station: string, now: number): number {
    return this.ready(station).length - this.holds.live(station, now);
  }

  private ready(station: string): Bike[] {
    this.checkStation(station);
    return this.fleet.at(station).filter((bike) => bike.isRideable());
  }

  private checkStation(name: string): void {
    if (!this.stations.has(name)) throw new Error(`no station called ${name}`);
  }

  private account(id: string): Account {
    const account = this.accounts.get(id);
    if (account === undefined) throw new Error(`no account ${id}`);
    return account;
  }
}
```

`carry` is the second of the two ways to break Ana's promise, and this time it can be prevented. A crew that empties Riverside at 10:05 takes the bike that she has held. So the crew must leave as many ready bikes as there are live holds. Faulty bikes may always go, because no hold ever counted on them. The proof in version two said which question to ask of every new move, and this is the answer for this one.

Read `return_bike` next to the one in version one. The order of the lines has changed in one place, and the reason comes in the section on testing.

Follow the family through it. Account A-17 owes nothing. At 10:00 four bikes leave Market Square: B-01, B-02, B-04 and E-03.

```text
return_bike("B-02", "Riverside", 631)              31 min    255 pence
return_bike("E-03", "Riverside", 640)              Riverside is full: 15 free minutes, no receipt
return_bike("E-03", "Hill", 652)                   52 - 15 = 37 min at 15 pence    655 pence
return_bike("B-01", "Hill", 655, faulty=True)      55 min    375 pence
carry(["B-01"], "Hill", "Van 1", 700)              where("B-01") is "Van 1"
carry(["B-01"], "Van 1", "Workshop", 760)          where("B-01") is "Workshop"
owed()                                             1,285 pence, and B-04 is still out
```

The grace went to E-03 and to nobody else, since it is a fact about a hire and there are four hires. And if the fourth bike, B-04, is never seen again, `where("B-04")` still says "A-17", which is the best answer there is.

## What moved, and what stood still

Five requirements in, compare the two editions.

![A grid with the classes as rows and versions two to six as columns: Ride, Hire and Tariff are untouched in every column; the coordinator is marked in every one; Member is replaced in version four and changed in five; Station and Dock are replaced in version six](01-touched.svg)
<p align="center">Figure 9: which classes each requirement would have you edit, replace or add</p>

`Ride`, `Hire` and `Tariff` are the same as on the first day, and `Bike` gained a relative without being opened. They are also the classes with the smallest promises. Each knows one thing, none of them knows who is asking, and there was never a reason for a van or a teenager to disturb them.

The expensive versions were four and six, and neither was the one with the most new behaviour. Batteries brought a sensor, a threshold and a new price, and cost one small class. The family brought nothing new at all. It removed a word, "one", and that took apart `Member`, the message from the dock and the debt rule. The van added a place and turned the record of all places around.

The pattern is worth remembering when someone asks for an estimate. A requirement that *adds* a promise usually finds an owner, old or new, and stays there. A requirement that *changes* a promise has to visit everybody who relied on it, and they are hard to find because they never said so. "Can one member take several?" was asked in the very first conversation, and the answer was no. It was the right answer that day. What could have been done better was to write "one hire per member" beside `return_bike` as an assumption, so that version four would have started with a list.

The coordinator changed every time, by a handful of lines. That is its job. It is the only class that knows the order of things, so a new thing to do always passes through it. If it ever changes by twenty lines, look for a rule in there that is hoping to be found.

## The tram company's lost umbrellas

The bike share had one kind of question for its objects: who has the facts? In the next design, the object that has the facts must not tell anybody what they are.

**Interviewer:** A tram company runs a lost-property office. Things found on the trams are handed in, people ring to ask for them, and somebody collects them. They want software.
**Candidate:** What happens when I ring?
**Interviewer:** You say what you've lost, and the clerk looks on the shelf.
**Candidate:** Suppose I say "a black umbrella". Do I get the first black umbrella on the shelf?
**Interviewer:** That's how it used to work. They gave away a good one every week.
**Candidate:** So I have to prove that it's mine. How?
**Interviewer:** By describing it. Things you'd only know if you'd carried it. A burn on the handle, the name of a shop.
**Candidate:** Who decides whether my description is good enough?
**Interviewer:** The clerk. That's part of the problem: some of them are very nice people.
**Candidate:** What if the thing hasn't been handed in yet when I ring?
**Interviewer:** Usually it hasn't. The drivers empty the trams at the depot at night.
**Candidate:** And if nobody ever asks?
**Interviewer:** After ninety days it goes to charity.
**Candidate:** What if two people describe the same thing?
**Interviewer:** It happens. The supervisor talks to both of them.

Write the script and one step stands out.

1. A driver hands in an umbrella. The clerk shelves it and writes down what it is like.
2. Mrs Lindqvist rings. She says what she lost, when, and what it is like.
3. The two descriptions are compared.
4. If they fit, she is told to come. If not, she is told that the office will ring.
5. She comes, shows who she is, and takes the umbrella home.

Step 3 is in the passive voice. Compared by whom? In the old office the clerk read the card and heard the caller, so the clerk held both halves. If the software puts the card on a screen for the clerk, it has kept the old problem and added a faster way to reach it.

### Who compares?

Here is the first attempt that most of us would write, and what it leads to.

```text
item = office.find("umbrella")
print(item.colour, item.details)            on the clerk's screen
if caller.mentions(item.details): ...
```

*"Is it the one with the burn on the handle?"* asks the friendly clerk. *"Yes!"* says everybody.

By the information-expert rule the comparison could go either way: the item knows one description, the report knows the other. By "whose facts change more often" neither wins. What decides is the second of the five questions. The caller's description has been said aloud on the telephone, and may travel anywhere. The item's is a secret between the shelf and the owner. So the report goes to the item, and the item says yes or no.

![Two counters. On the left the item's details cross the counter to the clerk and from there to the caller; on the right the caller's report crosses to the item, and only the word yes or no comes back](01-counter.svg)
<p align="center">Figure 10: the same two facts are compared; what differs is which of them moves</p>

"Yes or no" is stricter than it sounds. Suppose the item were more helpful: *two of your three details are right*. Somebody who knows nothing can now find the details one at a time. Start with any three words, change one, and see whether the number goes up. With forty plausible words for each of three details, that takes at most 120 tries, against 64,000 combinations when the only answer is all or nothing. An object that keeps a secret has to watch the *shape* of its answers, and "how close was I?" is a question it should not have a method for. The same goes for a login form that says "wrong password" to some people and "no such user" to others.

### The code

### Python
```python
class LostReport:
    """What somebody says they lost. The facts are the caller's own, so they may travel freely."""
    MOST_DETAILS = 5

    def __init__(self, who, kind, lost_on, details):
        self.who, self.kind, self.lost_on = who, kind, lost_on  # lost_on is a day number
        self.details = frozenset(word.strip().lower() for word in details)
        if not 0 < len(self.details) <= self.MOST_DETAILS:
            raise ValueError(f"give between one and {self.MOST_DETAILS} details")


class FoundItem:
    """An object on the shelf. It says whether a report fits, and never what the details are."""
    KEEP_DAYS = 90

    def __init__(self, tag, kind, found_on, details, needed):
        self._details = frozenset(word.strip().lower() for word in details)
        if not 0 < needed <= len(self._details):
            raise ValueError("write down at least as many details as a caller must name")
        self.tag, self._kind, self._found_on, self._needed = tag, kind, found_on, needed
        self._fitted = []     # people whose report fitted
        self._gone_to = None  # who has it now, once it has left the shelf
        self._decided_by = None

    def fits(self, report):
        return (self._gone_to is None
                and report.kind == self._kind
                and report.lost_on <= self._found_on
                and len(report.details & self._details) >= self._needed)

    def compare(self, report):
        """Check one report, and remember the person if it fits."""
        if self.fits(report) and report.who not in self._fitted:
            self._fitted.append(report.who)
        return report.who in self._fitted and self._gone_to is None

    def hand_over(self, who):
        if self._gone_to is not None:
            raise ValueError(f"{self.tag} has already left the office")
        if self._fitted != [who]:
            raise ValueError(f"{self.tag} needs the supervisor")  # nobody fitted, or several did
        self._gone_to = who

    def settle(self, who, supervisor):
        """The supervisor has listened to everyone and decided."""
        if who not in self._fitted:
            raise ValueError(f"{who} never described {self.tag}")
        self._fitted, self._decided_by = [who], supervisor

    def give_away(self, today):
        if self._gone_to is not None or self._fitted or today - self._found_on <= self.KEEP_DAYS:
            raise ValueError(f"{self.tag} may not be given away")
        self._gone_to = "charity"

    def outcome(self):
        if self._gone_to is None:
            return "on the shelf"
        return f"to {self._gone_to}" + (f", decided by {self._decided_by}" if self._decided_by else "")


class LostPropertyOffice:
    """Orders the steps at the counter, and limits how often one person may guess."""
    TRIES = 3

    def __init__(self, needed=3):
        self._needed = needed
        self._items = {}    # tag -> FoundItem
        self._reports = []  # everything callers have asked for
        self._tries = {}    # who -> how many reports so far

    def hand_in(self, kind, found_on, details):
        """Shelve an item. Return its tag and the people to ring."""
        item = FoundItem(f"T-{len(self._items) + 1}", kind, found_on, details, self._needed)
        self._items[item.tag] = item
        return item.tag, sorted({report.who for report in self._reports if item.compare(report)})

    def enquire(self, report):
        """Return the tags to come in for. An empty list means: nothing yet, we will ring you."""
        if self._tries.get(report.who, 0) >= self.TRIES:
            raise ValueError("please come to the counter in person")
        self._tries[report.who] = self._tries.get(report.who, 0) + 1
        self._reports.append(report)
        return [tag for tag, item in self._items.items() if item.compare(report)]

    def item(self, tag):
        if tag not in self._items:
            raise ValueError(f"no item {tag}")
        return self._items[tag]
```

### TypeScript
```typescript
const tidy = (details: readonly string[]): Set<string> => new Set(details.map((d) => d.trim().toLowerCase()));

/** What somebody says they lost. The facts are the caller's own, so they may travel freely. */
class LostReport {
  static readonly MOST_DETAILS = 5;
  readonly who: string;
  readonly kind: string;
  readonly lostOn: number; // a day number
  readonly details: ReadonlySet<string>;

  constructor(who: string, kind: string, lostOn: number, details: readonly string[]) {
    this.who = who;
    this.kind = kind;
    this.lostOn = lostOn;
    this.details = tidy(details);
    if (this.details.size === 0 || this.details.size > LostReport.MOST_DETAILS) {
      throw new Error(`give between one and ${LostReport.MOST_DETAILS} details`);
    }
  }
}

/** An object on the shelf. It says whether a report fits, and never what the details are. */
class FoundItem {
  static readonly KEEP_DAYS = 90;
  readonly tag: string;
  private readonly kind: string;
  private readonly foundOn: number;
  private readonly details: ReadonlySet<string>;
  private readonly needed: number;
  private fitted: string[] = []; // people whose report fitted
  private goneTo: string | null = null; // who has it now, once it has left the shelf
  private decidedBy: string | null = null;

  constructor(tag: string, kind: string, foundOn: number, details: readonly string[], needed: number) {
    this.details = tidy(details);
    if (!(needed > 0 && needed <= this.details.size)) {
      throw new Error("write down at least as many details as a caller must name");
    }
    this.tag = tag;
    this.kind = kind;
    this.foundOn = foundOn;
    this.needed = needed;
  }

  fits(report: LostReport): boolean {
    const named = [...report.details].filter((detail) => this.details.has(detail)).length;
    return (
      this.goneTo === null && report.kind === this.kind && report.lostOn <= this.foundOn && named >= this.needed
    );
  }

  /** Check one report, and remember the person if it fits. */
  compare(report: LostReport): boolean {
    if (this.fits(report) && !this.fitted.includes(report.who)) this.fitted.push(report.who);
    return this.fitted.includes(report.who) && this.goneTo === null;
  }

  handOver(who: string): void {
    if (this.goneTo !== null) throw new Error(`${this.tag} has already left the office`);
    if (this.fitted.length !== 1 || this.fitted[0] !== who) {
      throw new Error(`${this.tag} needs the supervisor`); // nobody fitted, or several did
    }
    this.goneTo = who;
  }

  /** The supervisor has listened to everyone and decided. */
  settle(who: string, supervisor: string): void {
    if (!this.fitted.includes(who)) throw new Error(`${who} never described ${this.tag}`);
    this.fitted = [who];
    this.decidedBy = supervisor;
  }

  giveAway(today: number): void {
    if (this.goneTo !== null || this.fitted.length > 0 || today - this.foundOn <= FoundItem.KEEP_DAYS) {
      throw new Error(`${this.tag} may not be given away`);
    }
    this.goneTo = "charity";
  }

  outcome(): string {
    if (this.goneTo === null) return "on the shelf";
    return `to ${this.goneTo}` + (this.decidedBy === null ? "" : `, decided by ${this.decidedBy}`);
  }
}

/** Orders the steps at the counter, and limits how often one person may guess. */
class LostPropertyOffice {
  static readonly TRIES = 3;
  private readonly needed: number;
  private readonly items = new Map<string, FoundItem>(); // by tag
  private readonly reports: LostReport[] = []; // everything callers have asked for
  private readonly tries = new Map<string, number>(); // who -> how many reports so far

  constructor(needed = 3) {
    this.needed = needed;
  }

  /** Shelve an item. Return its tag and the people to ring. */
  handIn(kind: string, foundOn: number, details: readonly string[]): { tag: string; ring: string[] } {
    const item = new FoundItem(`T-${this.items.size + 1}`, kind, foundOn, details, this.needed);
    this.items.set(item.tag, item);
    const ring = this.reports.filter((report) => item.compare(report)).map((report) => report.who);
    return { tag: item.tag, ring: [...new Set(ring)].sort() };
  }

  /** Return the tags to come in for. An empty list means: nothing yet, we will ring you. */
  enquire(report: LostReport): string[] {
    const before = this.tries.get(report.who) ?? 0;
    if (before >= LostPropertyOffice.TRIES) throw new Error("please come to the counter in person");
    this.tries.set(report.who, before + 1);
    this.reports.push(report);
    return [...this.items.values()].filter((item) => item.compare(report)).map((item) => item.tag);
  }

  item(tag: string): FoundItem {
    const item = this.items.get(tag);
    if (item === undefined) throw new Error(`no item ${tag}`);
    return item;
  }
}
```

`FoundItem` has no way to ask for its details. There is no `details()`, and `fits` returns a bare yes or no. Its other promises are ordinary ones: it leaves the shelf once, it goes to nobody who has not described it, and it is not given away while somebody has a claim on it.

One rule, `fits`, is asked from two sides. When a caller rings, `enquire` runs the report past every item. When something is handed in, `hand_in` runs the new item past every report. The second one came from the script: "usually it hasn't been handed in yet" means that most matches are made at night, when nobody is on the telephone. A design that began with a table of items and a search box would have missed it, and the office would go on telling people to ring again tomorrow.

Here is one week.

```text
day 100   enquire: Mrs Lindqvist, umbrella, day 99,
          black / wooden handle / burn / torn strap                       []        (we will ring you)
day 100   hand_in: umbrella, details black / wooden handle /
          burn / torn strap / shop label Nygren                           T-1, ring Mrs Lindqvist
day 101   enquire: Mr Holm, umbrella, day 99, black / wooden handle       []
day 101   enquire: Mr Holm, umbrella, day 99,
          black / wooden handle / torn strap                              [T-1]
day 102   item("T-1").hand_over("Mrs Lindqvist")                          T-1 needs the supervisor
day 102   item("T-1").settle("Mrs Lindqvist", "Mr Aho"), hand_over        to Mrs Lindqvist, decided by Mr Aho
```

Mr Holm may be a thief or may have lost a similar umbrella. The software does not know, and does not pretend to. It notices that two people fit and stops, because `hand_over` insists that exactly one person does. The case that needs judgement goes to a human being, whose name is written beside the outcome.

### How good is the lock?

`needed` says how many details the caller must get right. Three out of five sounds sensible. So does two out of three. Which one is better can be worked out, once you say what you assume.

```python
from math import comb


def thief_odds(recorded, needed, named=5, words=40):
    """Chance that `named` different guesses out of `words` hit at least `needed` recorded details."""
    hits = sum(comb(recorded, hit) * comb(words - recorded, named - hit) for hit in range(needed, named + 1))
    return hits / comb(words, named)


def owner_odds(recorded, needed, recall=0.8):
    """Chance that an owner who gets each detail right with chance `recall` names enough of them."""
    return sum(comb(recorded, hit) * recall ** hit * (1 - recall) ** (recorded - hit)
               for hit in range(needed, recorded + 1))


def odds_against_a_shelf(recorded, needed, items, tries=3):
    """Chance that a thief with several tries fits at least one of `items` similar things."""
    return 1 - (1 - thief_odds(recorded, needed)) ** (items * tries)
```

Suppose there are forty words that people use for umbrellas, that a thief names five of them at random, and that a true owner gets each recorded detail right with a chance of 80% (she may say "stick" where the clerk wrote "handle"). These numbers are guesses. What matters is how the rows compare.

| Clerk writes down | Caller must name | Owner succeeds | Thief, one try, one umbrella | Thief, three tries, ten umbrellas |
| --- | --- | --- | --- | --- |
| 3 | 2 | 89.6% | 3.64% | 67.2% |
| 3 | 3 | 51.2% | 0.10% | 3.0% |
| 5 | 3 | 94.2% | 0.93% | 24.5% |
| 5 | 4 | 73.7% | 0.03% | 0.8% |

Compare the first and the third row. Asking the *clerk* for five details instead of three helps the honest owner and hinders the thief at the same time. No choice of `needed` does that: with the same form, being strict costs honest owners and being kind costs umbrellas. The best improvement to this system is a form with five empty lines on it.

The last column is the surprise. A chance of 1% sounds safe. But a thief does not care *which* umbrella he gets, and every item on the shelf is another lock that his guess might open. Three tries against ten umbrellas are thirty chances. The promise that each item keeps, "a stranger will not get me", does not add up to the promise that the office wants to make.

![Curves of a thief's chance of getting some umbrella with three tries, against the number of umbrellas on the shelf from one to forty, for two of three, three of five, four of five and three of three details](01-thief-odds.svg)
<p align="center">Figure 11: each umbrella is well guarded, and a full shelf is not</p>

That is why the limit on guesses sits in the office and not in the item. Only the office sees that the same voice has asked about ten umbrellas. It is also why the limit is weak: "who" is a name given on the telephone, and a thief has as many as he likes. The real guard comes at the counter, where the name on the report must match the name on a document. The software's part is to make sure that a report has a name on it, that the item remembers that name, and that `hand_over` asks for it.

### What was left out

Cash and telephones go to a safe, and the owner of a telephone proves it by unlocking it, which is a much better question than any description. A `Phone` on the shelf would keep its promise with a different `fits`, and nothing else would notice.

Words are the weak spot. If the clerk writes "navy" and the owner says "dark blue", an honest person is refused. Exercise 8 puts that right, and shows what it costs.

## One staff, one line

In the bike share, a promise that spanned several objects was kept by a coordinator that could see all of them. Sometimes nobody can see all of them. Then the promise has to be carried by something.

**Interviewer:** Volunteers run steam trains between two villages, Fernhill and Milltown. There's a single track between them, twenty minutes long, with a station at each end. Two trains must never meet on it.
**Candidate:** How do they make sure today?
**Interviewer:** There's a brass staff, about so long, with the name of the line on it. A driver may not go in without it. There is only one.
**Candidate:** So if I have it, nobody else does. And the software?
**Interviewer:** The volunteers write everything in a paper register. They'd like tablets at both ends that say what may be done next. The telephone line between the villages goes down in every storm, and so does the mobile signal.
**Candidate:** Then neither tablet can rely on asking the other.
**Interviewer:** No.
**Candidate:** What does a normal Saturday look like?
**Interviewer:** The steam train leaves Fernhill at ten, a railcar follows at half past, and they come back at ten past eleven and twenty to twelve.

The rules that follow are a simplified form of a method that railways have really used for single lines, known as staff and ticket. A real railway has a rule book, inspectors and signals as well, and this is not a design for one.

### The script breaks

Before looking for objects, walk the staff through the morning.

| Time | Train | From | Where is the staff? |
| --- | --- | --- | --- |
| 10:00 | steam | Fernhill | at Fernhill; the driver takes it |
| 10:20 | steam arrives | Milltown | at Milltown |
| 10:30 | railcar | Fernhill | at Milltown, so the railcar cannot leave |

The timetable is impossible, and it took three lines to find out. The two trains go in the same direction and the staff has gone with the first. Nobody has drawn a class yet. A list of nouns (`Train`, `Station`, `Section`, `Staff`) would have been complete and correct, and would not have noticed.

The railwaymen's answer was the *ticket*. If another train is to follow in the same direction, the first driver is only shown the staff and is given a written ticket. The staff stays behind and goes with the last train of the group. In exchange there is a new rule: after a train has left with a ticket, nothing else may leave until the far end has reported that it arrived.

![A graph of the morning with time across and the line from Fernhill to Milltown upwards. Above, the staff goes with the 10:00 and the 10:30 cannot run. Below, the 10:00 goes with a ticket, the 10:30 carries the staff, and both trains come back the same way](01-train-graph.svg)
<p align="center">Figure 12: each slanted line is a train and the thick line is the staff; on a graph like this, two trains meet where two lines cross</p>

### The code

### Python
```python
class Staff:
    """The one staff of a single line. Having it is the permission to send a train."""

    def __init__(self, line):
        self.line = line


class Ticket:
    """Permission for one train to go ahead of the staff, in the same direction."""

    def __init__(self, train):
        self.train = train


class Post:
    """The signaller's post at one end of the single line."""

    def __init__(self, name, staff=None):
        self.name = name
        self._staff = staff
        self._ahead = None  # a train sent with a ticket and not yet reported clear

    def has_staff(self):
        return self._staff is not None

    def send(self, train, another_follows=False):
        """Let a train into the section. Return what its driver must carry."""
        self._check_may_use_staff()
        if another_follows:
            self._ahead = train
            return Ticket(train)
        return self._give_up_staff()

    def reported_clear(self, train):
        """The far end says that this train has arrived, complete, and is off the line."""
        if self._ahead is None or train != self._ahead:
            raise ValueError(f"{train} was not sent from {self.name} with a ticket")
        self._ahead = None

    def take_in(self, staff):
        """A driver, or somebody with a car, has brought the staff."""
        if self._staff is not None:
            raise ValueError(f"there is already a staff at {self.name}: stop all trains")
        self._staff = staff

    def send_staff_by_road(self):
        self._check_may_use_staff()
        return self._give_up_staff()

    def _check_may_use_staff(self):
        if self._staff is None:
            raise ValueError(f"the staff is not at {self.name}")
        if self._ahead is not None:
            raise ValueError(f"{self._ahead} has not been reported clear")

    def _give_up_staff(self):
        staff, self._staff = self._staff, None
        return staff


def single_line(line, first, second):
    """Two posts and the only staff there will ever be. It starts at the first."""
    return Post(first, Staff(line)), Post(second)
```

### TypeScript
```typescript
/** The one staff of a single line. Having it is the permission to send a train. */
class Staff {
  readonly #line: string; // a hard private field: nothing that merely looks like a Staff will do

  constructor(line: string) {
    this.#line = line;
  }

  line(): string {
    return this.#line;
  }
}

/** Permission for one train to go ahead of the staff, in the same direction. */
class Ticket {
  readonly train: string;

  constructor(train: string) {
    this.train = train;
  }
}

/** The signaller's post at one end of the single line. */
class Post {
  readonly name: string;
  private staff: Staff | null;
  private ahead: string | null = null; // a train sent with a ticket and not yet reported clear

  constructor(name: string, staff: Staff | null = null) {
    this.name = name;
    this.staff = staff;
  }

  hasStaff(): boolean {
    return this.staff !== null;
  }

  /** Let a train into the section. Return what its driver must carry. */
  send(train: string, anotherFollows = false): Staff | Ticket {
    const staff = this.staffFree();
    if (anotherFollows) {
      this.ahead = train;
      return new Ticket(train);
    }
    this.staff = null;
    return staff;
  }

  /** The far end says that this train has arrived, complete, and is off the line. */
  reportedClear(train: string): void {
    if (train !== this.ahead) throw new Error(`${train} was not sent from ${this.name} with a ticket`);
    this.ahead = null;
  }

  /** A driver, or somebody with a car, has brought the staff. */
  takeIn(staff: Staff): void {
    if (this.staff !== null) throw new Error(`there is already a staff at ${this.name}: stop all trains`);
    this.staff = staff;
  }

  sendStaffByRoad(): Staff {
    const staff = this.staffFree();
    this.staff = null;
    return staff;
  }

  private staffFree(): Staff {
    if (this.staff === null) throw new Error(`the staff is not at ${this.name}`);
    if (this.ahead !== null) throw new Error(`${this.ahead} has not been reported clear`);
    return this.staff;
  }
}

/** Two posts and the only staff there will ever be. It starts at the first. */
function singleLine(line: string, first: string, second: string): [Post, Post] {
  return [new Post(first, new Staff(line)), new Post(second)];
}
```

There is no class for the line, no register of trains and nobody who knows what is happening on the whole railway. Each `Post` knows two things: whether the staff is in its rack, and whether a train that it sent ahead is still unaccounted for. Both are facts at its own end. `send` decides on those facts alone, and that is why it works with the telephone down. The one thing that needs a message is `reported_clear`, and if the message is lost, trains stop. That is the right way to fail.

The permission is an *object*, and `send` hands it over: the post that gives the staff away no longer has it, because `_give_up_staff` returns it and forgets it in one step, as `Dock.release` did with a bike. Permission is moved and never copied. Compare a field `may_send = True` at each end. Two fields can both be true. There is nothing in the program that would make the second one false when the first is set, except a message, on a line that goes down in storms.

`Ticket` is the odd one out. It is a copy of a permission, and so it is dangerous, and so there is a rule around it: one at a time, and only from the end that has the staff.

### Why no two trains meet

Suppose two trains are on the line facing each other. One left Fernhill and the other left Milltown, and say that Fernhill's left first. Each post sends only while it has the staff. So the staff was at Fernhill when the first train left, and at Milltown when the second did. In between, it has travelled.

It can have travelled with the first train. Then it reached Milltown when that train did, so the train was off the line before the second one left, and they never met. Or it came later, with another train or in somebody's car. But if the first train did not have the staff, it had a ticket, and then `_check_may_use_staff` refuses to let the staff go until the first train has been reported clear. Again the first train was off the line. Either way the two were never on it together.

The argument uses three facts: there is one staff, a post sends only with the staff, and the staff cannot leave behind a train that has not arrived. Each of them can be checked by looking at one short method. Try to write the same argument about a program in which both ends *ask each other*, and see where it goes wrong.

### Asking instead

A volunteer proposes something simpler. "Each end tells the other when it sends a train. If you've heard nothing, the line is clear." It would save all that business with brass. Let a program run the idea for ten thousand invented Saturdays. Each end would like to send six trains at random moments in ten hours. A message takes `delay` minutes to arrive. If an end believes that the line is busy, the train is cancelled.

```python
import random

RUN = 20        # minutes on the single line
DAY = 600       # minutes, ten hours
WISHES = 6      # departures that each end would like to make in a day


def wishes(rng):
    """(minute, end) pairs in order of time: when each end would like to send a train."""
    return sorted((rng.randrange(DAY), end) for end in (0, 1) for _ in range(WISHES))


def day_of_messages(rng, delay):
    """Each end believes the line is clear until told otherwise. Return trains sent, and meetings."""
    sent, meetings = [], 0
    for minute, end in wishes(rng):
        own = any(e == end and minute < start + RUN for start, e in sent)
        told = any(e != end and start + delay <= minute < start + RUN + delay for start, e in sent)
        if own or told:
            continue  # this end believes the line is busy, and the train is cancelled
        meetings += any(e != end and minute < start + RUN for start, e in sent)
        sent.append((minute, end))
    return len(sent), meetings


def day_of_the_staff(rng):
    """Each end may send only while the staff is there, and the staff goes with the train."""
    sent, meetings, staff_at, back_at = [], 0, 0, 0
    for minute, end in wishes(rng):
        if end != staff_at or minute < back_at:
            continue  # no staff here: the train is cancelled
        meetings += any(e != end and minute < start + RUN for start, e in sent)
        sent.append((minute, end))
        staff_at, back_at = 1 - end, minute + RUN
    return len(sent), meetings
```

| Method | Days with two trains face to face, of 10,000 | Trains run per day, of 12 wished for |
| --- | --- | --- |
| ask first, messages arrive at once | 0 | 8.8 |
| ask first, 1 minute late | 404 | 8.8 |
| ask first, 2 minutes late | 1,226 | 8.8 |
| ask first, 5 minutes late | 3,258 | 8.9 |
| the staff | 0 | 5.4 |

With a perfect telephone, asking is as safe as the staff and more generous. With a delay of one minute, two trains meet on 4% of the days. Between "I have sent a train" and the moment when the other end hears of it, both ends believe something false, and each acts on it in good faith. You cannot test this away. On the volunteer's desk, where messages arrive at once, it works every time.

The last row has its own bad news. Only 5.4 trains run, because the staff is so often at the wrong end. Permission that has to be somewhere is absent everywhere else. That is the trade: the staff is always safe and sometimes in the way. Railways with more traffic went on to instruments that hold many staffs and release one at a time, when both ends agree, which wins back much of the lost traffic in exchange for a dependable wire.

You have met this choice in other clothes. A row in a database that says which worker owns a job, a lock with an owner, a file that only one process may append to: each is a staff. The version that asks around, "is anyone else doing this?", is the volunteer's telephone.

### When the plan fails

At 10:25 the railcar will not start. The staff is at Fernhill, waiting for it. The steam train is at Milltown, due back at ten past eleven, and has no staff.

Every system with a rule like this gets a telephone call at such a moment, asking for a button that says *override*. Do not build it. Ask what they would *do*. Somebody puts the staff in a car and drives to Milltown, which takes a quarter of an hour. That is a verb, and it is in the listing: `send_staff_by_road`, with `take_in` at the other end. It keeps every promise. The staff is taken out of one rack and appears in the other, and the proof above already allowed for a car.

An override would have allowed the train. The staff in the car allows the train *and nothing else*. When users ask for a way round a rule, look for the thing they would do in the real world when the rule is in their way. It is usually safe already, because people worked it out long before there was a program.

## The cupboard at the vet's

The third design is small, and its difficulty is of another kind: the computer can be wrong about what is on the shelf, and everybody knows it.

**Interviewer:** A vet's practice keeps its medicines in a locked cupboard. They'd like to know what's in there without opening it.
**Candidate:** What happens to a medicine, from the beginning?
**Interviewer:** It arrives in bottles, each with a batch number and a last day of use. Somebody draws up a dose for an animal. What's too old is thrown away. And on Fridays one of the nurses counts everything.
**Candidate:** What for, if the computer knows?
**Interviewer:** Because it doesn't. Last Friday there should have been four millilitres in a bottle, and there were three point seven.
**Candidate:** What did she do?
**Interviewer:** She typed three point seven.
**Candidate:** And how would you find out next month that it had happened?
**Interviewer:** We wouldn't. That's why you're here.
**Candidate:** Is anything treated more strictly than the rest?
**Interviewer:** The strong painkillers. The practice wants two people for each dose. And once a year or so, a maker recalls a batch and we have to ring the owners of every animal that had it.

These are the practice's own rules, invented for this chapter; the law on medicines differs from country to country and is a subject of its own.

The list of verbs is *receive, give, throw away, count, recall*. Look at the middle three in terms of arithmetic. Giving a dose makes the number smaller. So does throwing a bottle away. So does a count that comes up short. A designer who starts from the data sees one field, `quantity`, and one operation, and writes `adjust(batch, -3)`. All three verbs disappear into it, and with them the answer to every question the practice has asked.

| Verb | Why the number goes down | What must be known besides the amount |
| --- | --- | --- |
| give | an animal needed it | which animal, who, and for some medicines a witness |
| throw away | the last day has passed | which day it was |
| count | nobody knows | who looked, and by how much they were surprised |

The third row is the interesting one. `count` does not mean "set the quantity to 3.7". It means "we believed 4.0, somebody looked, and it was 3.7". The computer's number was a belief about the world, in the sense of "Three things that all sound like promises", and `count` is the verb for finding out that the belief was wrong.

### Python
```python
from dataclasses import dataclass


@dataclass(frozen=True)
class Entry:
    day: int
    verb: str      # received, given, thrown away, counted
    batch: str
    amount: int    # tenths of a millilitre; below zero when it leaves the shelf
    by: str
    note: str = ""
    witness: str = ""


class MedicineShelf:
    """One medicine, in batches. The stock is whatever the entries add up to."""

    def __init__(self, name, two_people=False):
        self.name = name
        self._two_people = two_people
        self._expires = {}  # batch -> the last day on which it may be used
        self._entries = []

    def in_stock(self, batch):
        return sum(entry.amount for entry in self._entries if entry.batch == batch)

    def receive(self, day, batch, amount, expires, by):
        if amount <= 0 or batch in self._expires:
            raise ValueError("a delivery is a new batch with something in it")
        self._expires[batch] = expires
        self._entries.append(Entry(day, "received", batch, amount, by))

    def give(self, day, animal, amount, by, witness=None):
        """Take one dose, whole, from the batch that expires first. Return the batch."""
        if amount <= 0:
            raise ValueError("a dose is more than nothing")
        if self._two_people and witness in (None, by):
            raise ValueError(f"{self.name} needs a second person")
        usable = [batch for batch in self._expires
                  if day <= self._expires[batch] and self.in_stock(batch) >= amount]
        if not usable:
            raise ValueError(f"no batch of {self.name} holds a dose of {amount / 10} ml")
        batch = min(usable, key=lambda b: (self._expires[b], b))
        self._entries.append(Entry(day, "given", batch, -amount, by, animal, witness or ""))
        return batch

    def throw_away_expired(self, day, by):
        for batch, last_day in self._expires.items():
            if last_day < day and self.in_stock(batch) > 0:
                self._entries.append(Entry(day, "thrown away", batch, -self.in_stock(batch), by))

    def count(self, day, batch, found, by):
        """Somebody has looked. Record what they found, and return the difference."""
        if found < 0 or batch not in self._expires:
            raise ValueError("count a batch that exists, and do not count below zero")
        difference = found - self.in_stock(batch)
        self._entries.append(Entry(day, "counted", batch, difference, by))
        return difference

    def unexplained(self, first_day, last_day):
        """What the counts of a period found missing (below zero) or left over."""
        return sum(entry.amount for entry in self._entries
                   if entry.verb == "counted" and first_day <= entry.day <= last_day)

    def animals_given(self, batch):
        """For the day when the maker recalls a batch."""
        return sorted({entry.note for entry in self._entries if entry.verb == "given" and entry.batch == batch})
```

### TypeScript
```typescript
interface Entry {
  readonly day: number;
  readonly verb: "received" | "given" | "thrown away" | "counted";
  readonly batch: string;
  readonly amount: number; // tenths of a millilitre; below zero when it leaves the shelf
  readonly by: string;
  readonly note?: string;
  readonly witness?: string;
}

/** One medicine, in batches. The stock is whatever the entries add up to. */
class MedicineShelf {
  readonly name: string;
  private readonly twoPeople: boolean;
  private readonly expires = new Map<string, number>(); // batch -> the last day on which it may be used
  private readonly entries: Entry[] = [];

  constructor(name: string, twoPeople = false) {
    this.name = name;
    this.twoPeople = twoPeople;
  }

  inStock(batch: string): number {
    return this.entries.filter((e) => e.batch === batch).reduce((sum, e) => sum + e.amount, 0);
  }

  receive(day: number, batch: string, amount: number, expires: number, by: string): void {
    if (!(amount > 0) || this.expires.has(batch)) throw new Error("a delivery is a new batch with something in it");
    this.expires.set(batch, expires);
    this.entries.push({ day, verb: "received", batch, amount, by });
  }

  /** Take one dose, whole, from the batch that expires first. Return the batch. */
  give(day: number, animal: string, amount: number, by: string, witness?: string): string {
    if (!(amount > 0)) throw new Error("a dose is more than nothing");
    if (this.twoPeople && (witness === undefined || witness === by)) {
      throw new Error(`${this.name} needs a second person`);
    }
    const usable = [...this.expires]
      .filter(([batch, lastDay]) => day <= lastDay && this.inStock(batch) >= amount)
      .sort(([a, aLast], [b, bLast]) => aLast - bLast || (a < b ? -1 : 1));
    if (usable.length === 0) throw new Error(`no batch of ${this.name} holds a dose of ${amount / 10} ml`);
    const batch = usable[0][0];
    this.entries.push({ day, verb: "given", batch, amount: -amount, by, note: animal, witness });
    return batch;
  }

  throwAwayExpired(day: number, by: string): void {
    for (const [batch, lastDay] of this.expires) {
      const left = this.inStock(batch);
      if (lastDay < day && left > 0) this.entries.push({ day, verb: "thrown away", batch, amount: -left, by });
    }
  }

  /** Somebody has looked. Record what they found, and return the difference. */
  count(day: number, batch: string, found: number, by: string): number {
    if (!(found >= 0) || !this.expires.has(batch)) {
      throw new Error("count a batch that exists, and do not count below zero");
    }
    const difference = found - this.inStock(batch);
    this.entries.push({ day, verb: "counted", batch, amount: difference, by });
    return difference;
  }

  /** What the counts of a period found missing (below zero) or left over. */
  unexplained(firstDay: number, lastDay: number): number {
    return this.entries
      .filter((e) => e.verb === "counted" && firstDay <= e.day && e.day <= lastDay)
      .reduce((sum, e) => sum + e.amount, 0);
  }

  /** For the day when the maker recalls a batch. */
  animalsGiven(batch: string): string[] {
    const given = this.entries.filter((e) => e.verb === "given" && e.batch === batch);
    return [...new Set(given.map((e) => e.note ?? ""))].sort();
  }
}
```

The stock is not stored anywhere. It is the sum of everything that has happened, so it cannot disagree with its own history, and a number that changes without an entry is impossible to write. Chapter 9, Splitting the Bill, builds a whole ledger of money on this idea.

Three smaller choices are worth a look. A dose comes from one bottle, whole: `give` refuses if no batch holds enough, even if two together would, because a recall must be able to say which batch went into which animal. It chooses the batch that expires first, so that less is thrown away. And amounts are whole tenths of a millilitre, for the reason that money is whole pence.

![Two bottles over five days as falling bars: batch K2, which expires on day 12, is used first; when it cannot hold a whole dose the next dose comes from M7; on day 5 the count finds K2 three tenths short](01-batches.svg)
<p align="center">Figure 13: five days on one shelf, in tenths of a millilitre; every step down has a verb</p>

### What a surprise is good for

Now the practice has something it never had, a list of its surprises. A small one each week is expected, since a drop stays behind in every syringe. Suppose the practice weighs a few used syringes and finds up to 0.2 ml in each. Then the count can be read against the number of doses.

| Week | Doses given | Found missing | Explained by drops, at most |
| --- | --- | --- | --- |
| 1 | 14 | 1.1 ml | 2.8 ml |
| 2 | 9 | 0.7 ml | 1.8 ml |
| 3 | 11 | 0.9 ml | 2.2 ml |
| 4 | 3 | 1.9 ml | 0.6 ml |
| 5 | 12 | 1.0 ml | 2.4 ml |

Week 4 has a loss that is larger than in week 1 by less than a millilitre, and it is the only week worth asking about. Three doses do not leave 1.9 ml behind. It may be a broken bottle that nobody wrote down, or a dose given in a hurry at night. The software does not accuse anyone. It says that this week differs from the others, which the field `quantity = 3.7` could never have done.

There is a general lesson about the word *correct* here. In version five of the bike share, a correction said "we charged the wrong thing, and here is what really happened". A count says "something happened, and we do not know what". Both change a number, both keep the old one, and mixing them up would let a guess pass for an explanation.

### Two people

`give` with `two_people` refuses if there is no witness, and refuses if the witness is the person who draws the dose. The second check is the one that gets forgotten, and it is the whole rule: without it a hurried vet types her own name twice.

Even so, the program cannot know that the second person was in the room. She may have been asked over the shoulder an hour later. Software can keep the promise "two different names are on every entry", and it should be described to the practice in those words. If they need more, a second login on the spot is a stronger check, and somebody has to decide whether it is worth the delay when a dog is bleeding.

## Following the writers

Most of the managers you meet will not be yours. They will be six years old, they will work, more or less, and somebody will want a change by Thursday. This section takes the rules out of one of them without stopping it.

A swimming pool runs lessons for children. Each lesson has a number of places, a list of children and a waiting list. Parents book on the website, the phone desk books for the others, the teacher has a tablet at the poolside, and the office changes the size of a lesson when a lane is closed.

### Python
```python
class LessonRow:
    """One swimming lesson, as the old system keeps it: fields and nothing else."""

    def __init__(self, places):
        self.places = places
        self.children = []
        self.waiting = []


class LessonManager:
    """Grown over six years, by four people."""

    def book_online(self, lesson, child):
        if child in lesson.children or child in lesson.waiting:
            return "already on the list"
        if len(lesson.children) < lesson.places:
            lesson.children.append(child)
            return "booked"
        lesson.waiting.append(child)
        return "waiting"

    def book_by_phone(self, lesson, child):
        if len(lesson.children) < lesson.places:
            lesson.children.append(child)
            return "booked"
        return "full"

    def cancel(self, lesson, child):
        if child in lesson.children:
            lesson.children.remove(child)
            if lesson.waiting:
                lesson.children.append(lesson.waiting.pop(0))
        elif child in lesson.waiting:
            lesson.waiting.remove(child)

    def absent_twice(self, lesson, child):  # called from the teacher's tablet
        if child in lesson.children:
            lesson.children.remove(child)

    def change_places(self, lesson, places):
        lesson.places = places
```

### TypeScript
```typescript
/** One swimming lesson, as the old system keeps it: fields and nothing else. */
class LessonRow {
  places: number;
  children: string[] = [];
  waiting: string[] = [];

  constructor(places: number) {
    this.places = places;
  }
}

/** Grown over six years, by four people. */
class LessonManager {
  bookOnline(lesson: LessonRow, child: string): string {
    if (lesson.children.includes(child) || lesson.waiting.includes(child)) return "already on the list";
    if (lesson.children.length < lesson.places) {
      lesson.children.push(child);
      return "booked";
    }
    lesson.waiting.push(child);
    return "waiting";
  }

  bookByPhone(lesson: LessonRow, child: string): string {
    if (lesson.children.length < lesson.places) {
      lesson.children.push(child);
      return "booked";
    }
    return "full";
  }

  cancel(lesson: LessonRow, child: string): void {
    if (lesson.children.includes(child)) {
      lesson.children = lesson.children.filter((name) => name !== child);
      const next = lesson.waiting.shift();
      if (next !== undefined) lesson.children.push(next);
    } else {
      lesson.waiting = lesson.waiting.filter((name) => name !== child);
    }
  }

  // called from the teacher's tablet
  absentTwice(lesson: LessonRow, child: string): void {
    lesson.children = lesson.children.filter((name) => name !== child);
  }

  changePlaces(lesson: LessonRow, places: number): void {
    lesson.places = places;
  }
}
```

The office reports two complaints. A girl was on the list twice, and a boy waited three weeks for a lesson that had a free place. Nobody can say how it happened.

### Say what should always be true

Reading the five methods for mistakes is slow, and you would find the ones you expect. Begin instead with the question from "What an object should promise": which sentences about a lesson ought to be true at every moment? The office agrees to three.

1. No child is listed twice.
2. There are never more children than places.
3. Nobody waits while a place is free.

None of the three is written down anywhere in the code. Now have a program knock on all five doors at random and report when a promise breaks, and at which door.

```python
import random
from collections import Counter


def broken_promise(children, waiting, places):
    """The three promises of a lesson. Return the first one that does not hold."""
    if len(set(children + waiting)) < len(children) + len(waiting):
        return "a child is listed twice"
    if len(children) > places:
        return "more children than places"
    if waiting and len(children) < places:
        return "somebody waits beside a free place"
    return None


def walk(operations, new_lesson, look, seed, steps=12):
    """Twelve random requests for one lesson. Return (operation, promise) at the first break."""
    rng = random.Random(seed)
    lesson = new_lesson(3)
    for _ in range(steps):
        name = rng.choice(sorted(operations))
        operations[name](lesson, rng.choice("ABCDEF"), rng.randint(2, 4))
        promise = broken_promise(*look(lesson))
        if promise:
            return name, promise
    return None


def broken_walks(operations, new_lesson, look, walks=10_000):
    return Counter(filter(None, (walk(operations, new_lesson, look, seed) for seed in range(walks))))


manager = LessonManager()
OLD_WAYS = {
    "online": lambda lesson, child, places: manager.book_online(lesson, child),
    "phone": lambda lesson, child, places: manager.book_by_phone(lesson, child),
    "cancel": lambda lesson, child, places: manager.cancel(lesson, child),
    "tablet": lambda lesson, child, places: manager.absent_twice(lesson, child),
    "places": lambda lesson, child, places: manager.change_places(lesson, places),
}


def look_at_row(row):
    return row.children, row.waiting, row.places
```

Each walk makes twelve random requests to one small lesson and stops at the first broken promise. Of 10,000 walks, 4,194 end badly.

| Last request before the break | Promise broken | Walks |
| --- | --- | --- |
| the phone desk books | a child is listed twice | 2,676 |
| the office changes the places | more children than places | 879 |
| the office changes the places | somebody waits beside a free place | 355 |
| the teacher's tablet removes a child | somebody waits beside a free place | 284 |

Both complaints are in there, each with its door. So is a third that nobody has reported yet. The website and `cancel` never appear: those two methods are correct. That matters for the work ahead, since it tells you which copy of each rule to keep.

### List the writers

Reading a field cannot break a promise. Only writing can. So search the code for every line that changes `children`, `waiting` or `places`, and draw the result.

![Left, five methods of the manager with arrows into the three fields of the row, seven arrows in all; right, three methods of Lesson, with the arrows into the fields inside one box and none from outside](01-writers.svg)
<p align="center">Figure 14: who writes what, before and after; a promise about the three fields can be broken wherever an arrow lands</p>

Three sentences have to stay true, and there are seven arrows, drawn by four people over six years. Each new arrow must respect all three sentences, and nothing tells its author that they exist. The aim of the refactoring can now be said exactly: every arrow should start inside one class.

### Move one writer at a time

The steps are dull on purpose. After each, run the walks and look at one number.

*First, the class with its fields still open.* `Lesson` takes the place of `LessonRow`. For a while it lets the old methods write into its lists as before. Nothing has changed: 4,194.

*Then the writers that are right.* The bodies of `cancel` and `book_online` move into `leave` and `join`, and the manager's methods call them. The number must not move, and it does not. Had it gone up, the copy would have been faulty; had it gone down, somebody would have "improved" something in passing.

*Then the tablet.* `absent_twice` takes a child off the list and forgets that others are waiting. Its body becomes `lesson.leave(child)`. This one changes behaviour, so it is a separate change with a sentence of its own for the office: "When a teacher removes a child, the next one moves up." 3,937 walks still break.

*Then the phone desk.* It has never looked whether the child was already booked. It also never puts anybody on the waiting list, and that might be a mistake or a rule. Ask. "We don't want to read out a queue on the phone; they can do that on the website." So it is a rule, and it becomes `join(child, may_wait=False)`, where it can be seen. 1,478.

*Last, the office.* `change_places` did no checking at all. More places should let children in from the waiting list. Fewer places than children is a question to which software has no answer, because somebody must decide *which* child goes, so the method refuses and says how many must be moved first. Zero.

![Bars of the number of broken walks after each step: 4,194 three times, then 3,937, 1,478 and 0](01-falling.svg)
<p align="center">Figure 15: walks with a broken promise, of 10,000, after each step; the first two steps move code and must not move the number</p>

Here is what the lesson has become.

### Python
```python
class Lesson:
    """One swimming lesson. Nobody is listed twice, it is never overfull, and nobody waits beside a free place."""
    __slots__ = ("_places", "_children", "_waiting")

    def __init__(self, places):
        if places < 1:
            raise ValueError("a lesson needs at least one place")
        self._places = places
        self._children = []
        self._waiting = []

    def join(self, child, may_wait=True):
        if child in self._children or child in self._waiting:
            return "already on the list"
        if len(self._children) < self._places:
            self._children.append(child)
            return "booked"
        if not may_wait:
            return "full"
        self._waiting.append(child)
        return "waiting"

    def leave(self, child):
        """Take a child off either list. Return the children who moved up, so that somebody can ring them."""
        for names in (self._children, self._waiting):
            if child in names:
                names.remove(child)
        return self._fill()

    def change_places(self, places):
        if places < max(1, len(self._children)):
            raise ValueError(f"{len(self._children)} children are booked: move some of them first")
        self._places = places
        return self._fill()

    def children(self):
        return tuple(self._children)

    def waiting(self):
        return tuple(self._waiting)

    def places(self):
        return self._places

    def _fill(self):
        moved_up = []
        while self._waiting and len(self._children) < self._places:
            moved_up.append(self._waiting.pop(0))
            self._children.append(moved_up[-1])
        return moved_up
```

### TypeScript
```typescript
/** One swimming lesson. Nobody is listed twice, it is never overfull, and nobody waits beside a free place. */
class Lesson {
  private size: number;
  private readonly booked: string[] = [];
  private readonly queue: string[] = [];

  constructor(places: number) {
    if (!(places >= 1)) throw new Error("a lesson needs at least one place");
    this.size = places;
  }

  join(child: string, mayWait = true): "already on the list" | "booked" | "waiting" | "full" {
    if (this.booked.includes(child) || this.queue.includes(child)) return "already on the list";
    if (this.booked.length < this.size) {
      this.booked.push(child);
      return "booked";
    }
    if (!mayWait) return "full";
    this.queue.push(child);
    return "waiting";
  }

  /** Take a child off either list. Return the children who moved up, so that somebody can ring them. */
  leave(child: string): string[] {
    for (const names of [this.booked, this.queue]) {
      const at = names.indexOf(child);
      if (at >= 0) names.splice(at, 1);
    }
    return this.fill();
  }

  changePlaces(places: number): string[] {
    if (!(places >= Math.max(1, this.booked.length))) {
      throw new Error(`${this.booked.length} children are booked: move some of them first`);
    }
    this.size = places;
    return this.fill();
  }

  children(): readonly string[] {
    return [...this.booked];
  }

  waiting(): readonly string[] {
    return [...this.queue];
  }

  places(): number {
    return this.size;
  }

  private fill(): string[] {
    const free = Math.max(0, this.size - this.booked.length);
    const movedUp = this.queue.splice(0, free);
    this.booked.push(...movedUp);
    return movedUp;
  }
}
```

There is one thing here that the old system did not do, not even in the methods that were right. `leave` returns the children who moved up. When you write down what happens after a cancellation, the last line of the script is "and somebody rings the family". The old `cancel` moved the child from one list to another and told nobody. So there was one more way to wait three weeks: to have the place, and not be told.

### Shut the door

Now close the fields. In TypeScript they become `private`, and the compiler lists everybody who still writes to them. It finds one that the search had missed: a script that imports next term's lessons from a spreadsheet and sets `lesson.children` directly.

Python would have said nothing. Assigning to an attribute that does not exist *creates* it, so the import script would have run without a complaint, put its list into a brand-new attribute called `children`, hiding the method of that name, and left the lesson empty inside. `__slots__` is what prevents that. A class with slots has the attributes that are named there and no others, and the script now stops with an `AttributeError`.

Before the last step, look at what is already stored. The code can no longer break the promises, but it did for six years. Run `broken_promise` over every lesson in the database. Suppose it reports 9 of 340 lessons. That list goes to the office, with the names, to be sorted out by people *before* the new version meets those rows. An object that refuses to exist in a broken state is a good thing to have, and a bad thing to discover on Monday morning at the front desk.

And the manager? Its five methods have one line each by now, and each line only passes a call on. The callers may as well make it themselves. `LessonManager` can go. No meeting was needed to abolish it. It ran out of rules.

## Two hands on the last bike

One bike is left at Riverside. Ana and Ben tap "unlock" in the same second, and two threads run `BikeShare.unlock` side by side. Chapter 8, A Shared Laundry Room, tells the story of such a race. Here is a way to stop guessing about one: try *every* order in which the two could run.

Cut `unlock` into the four small steps where something is read or written, and let a pause stand between them. Python's generators do this almost by themselves, because a function with `yield` in it stops there until somebody says "go on".

```python
from itertools import combinations


def unlock_in_steps(town, who, cuts):
    """`unlock`, with a pause wherever another request could get in. `cuts` says which pauses exist."""
    if town["riding"][who]:
        return                                                    # step 1: check the member
    if 1 in cuts:
        yield
    dock = next((d for d, bike in town["docks"].items() if bike), None)  # step 2: find a bike
    if dock is None:
        return
    bike = town["docks"][dock]
    if 2 in cuts:
        yield
    town["docks"][dock] = None                                    # step 3: empty the dock
    if 3 in cuts:
        yield
    town["riding"][who].append(bike)                              # step 4: begin the hire


def every_order(turns):
    """Every way to interleave two requests that take `turns` turns each."""
    for first in combinations(range(2 * turns), turns):
        yield [0 if turn in first else 1 for turn in range(2 * turns)]


def is_broken(town):
    out = [bike for bikes in town["riding"].values() for bike in bikes]
    return len(out) > len(set(out)) or any(len(bikes) > 1 for bikes in town["riding"].values())


def count_broken(people, bikes, cuts):
    """Run two requests in every possible order. Return (orders that break a promise, all orders)."""
    broken = total = 0
    for order in every_order(len(cuts) + 1):
        town = {"docks": dict(enumerate(bikes, 1)), "riding": {who: [] for who in people}}
        requests = [unlock_in_steps(town, who, cuts) for who in people]
        for turn in order:
            next(requests[turn], None)
        broken += is_broken(town)
        total += 1
    return broken, total
```

Two requests of four steps each can be interleaved in 70 ways, few enough to run them all. The set `cuts` says where a pause is possible. Leave the pause between steps 2 and 3 out, and finding the bike and emptying the dock have become one step that nobody can get into, as if the dock had a lock around it.

| Situation | No locks | A lock on the dock (steps 2 and 3 together) | A lock on the whole use case |
| --- | --- | --- | --- |
| Ana and Ben, one bike left | 36 of 70 orders break | 0 of 20 | 0 of 2 |
| Ana taps twice, two bikes there | 68 of 70 orders break | 18 of 20 | 0 of 2 |

![A grid with Ana's four steps across and Ben's four steps upwards; every order is a path from one corner to the other; a square in the middle marks the orders in which both look before either has emptied the dock](01-orders.svg)
<p align="center">Figure 16: each path from the lower left to the upper right is one order; those that enter the shaded square give one bike to two people</p>

The first row is the race that everybody thinks of. The shaded square explains the number: things go wrong exactly when each has *looked* before the other has *taken*, and more than half of the paths pass through there. If you run the program a hundred times on your own machine, though, you will probably see no failure at all, since the whole call takes a few microseconds and the threads would have to collide inside it. Half of the possible orders are wrong, and almost none of the orders that occur in testing are.

The second row is the instructive one. A lock on the dock is where most people put it, because the dock is the thing being fought over. It does protect the dock's promise. Ana's phone, on a bad connection, sends the tap twice, and both copies pass the check "has she a bike out already?" before either has written the answer down. She gets two bikes. The promise "one bike per member" lives in `Member`, and the lock was on a dock.

So the rule is to look at which *promises* a use case touches, and to hold one lock around all of them. For a single process, a lock around the whole coordinator is almost always enough: a call takes microseconds, and a town does not make ten thousand unlocks a second. Finer locks bring a trouble of their own. Give each station a lock, let one van move bikes from Hill to Riverside while another moves them from Riverside to Hill, and each can hold the first lock and wait for the second for ever. The cure is to take the locks in one agreed order, such as by name, whatever the direction of the journey.

Across several servers, the lock becomes a conditional update in the database, which Chapter 5 shows. `Fleet.move(bike_ids, source, target)` already has the right shape for it: *set the place to A-17 where the bike is B-07 and the place is still Riverside*. If no row was changed, somebody else was quicker.

## Messages that come twice, or late

### The tap that arrives twice

Suppose that the double tap is not a race. Ana taps, the scheme unlocks B-07, and the answer is lost on its way back. Her phone waits ten seconds and sends the request again. What should happen?

With the code so far she is told "you already have a bike out". It is true, and it is the wrong answer. She has not asked for a second bike. She is still waiting to hear about the first, and now the app shows an error while an open lock clicks beside her.

The scheme cannot tell the two situations apart, because the two requests are identical. So the caller has to tell it. The phone invents a random identifier when she *presses the button*, and sends the same one with every repetition. That gives "one press" a name, and something can remember what each press was told.

### Python
```python
class AnswerBook:
    """Remembers what each request was told, so that asking twice is the same as asking once."""

    def __init__(self):
        self._answers = {}  # request id -> the answer it got

    def once(self, request_id, action):
        if request_id not in self._answers:
            self._answers[request_id] = action()  # an error is not an answer, and is not kept
        return self._answers[request_id]
```

### TypeScript
```typescript
/** Remembers what each request was told, so that asking twice is the same as asking once. */
class AnswerBook {
  private readonly answers = new Map<string, unknown>(); // request id -> the answer it got

  once<T>(requestId: string, action: () => T): T {
    if (!this.answers.has(requestId)) this.answers.set(requestId, action()); // an error is not kept
    return this.answers.get(requestId) as T;
  }
}
```

```text
book.once("press-8841", unlock for Ana at Riverside)       B-07
book.once("press-8841", unlock for Ana at Riverside)       B-07    nothing happened the second time
book.once("press-8842", unlock for Ana at Riverside)       error: you already have a bike out
```

An operation is called *idempotent* if doing it twice has the same effect as doing it once. `Fleet.move` already is: a second, identical call finds the bike gone from its source and changes nothing. But its second *answer* is an error, and what Ana's phone has lost is the first answer. The book keeps the answer along with the effect.

Details decide whether it works. The identifier must belong to the press and not to the sending; if the network code makes a new one for each attempt, nothing has been gained. A refusal is not remembered here, because a refusal changed nothing, and the same press ten seconds later may succeed. The entry must be saved together with the change that it describes, in one transaction, or a crash between the two brings the problem back. And old entries may go after a day or so: a phone that repeats a request from last Tuesday should be told so, and not be given a bike.

### The dock that was asleep

Messages from the docks have the opposite habit. They arrive once, and late. Riverside's dock 2 loses its connection at 09:00. At 09:12 somebody pushes B-07 in. At 10:05 the connection returns, and the dock sends everything that it has saved up.

If the coordinator were to use the moment of arrival as `now`, the ride would be 53 minutes too long. The dock knows better: it noted the time. But whose time? Docks have cheap clocks, and this one is four minutes slow.

![Two time lines, the dock's clock above and ours below, four minutes apart; the bike goes in at 09:08 by the dock and 09:12 by us; the message is sent at 10:01 by the dock and arrives at 10:05](01-asleep.svg)
<p align="center">Figure 17: the dock's clock is wrong, but the distance between two of its own readings is right</p>

A slow clock still measures *distances* well. So the dock sends two times, when it happened and when it is sending, both by its own clock. Their difference is 53 minutes, whatever the clock thinks the hour is. We know when the message arrived, and count back.

### Python
```python
def our_time(happened, sent, received):
    """When it happened by our clock. `happened` and `sent` are by the dock's clock, in seconds."""
    if happened > sent:
        raise ValueError("a dock cannot report something before it happens")
    return received - (sent - happened)


def whole_minutes(started, ended):
    """Completed minutes between two moments in seconds. A minute that was not finished is free."""
    return (ended - started) // 60
```

### TypeScript
```typescript
/** When it happened by our clock. `happened` and `sent` are by the dock's clock, in seconds. */
function ourTime(happened: number, sent: number, received: number): number {
  if (happened > sent) throw new Error("a dock cannot report something before it happens");
  return received - (sent - happened);
}

/** Completed minutes between two moments in seconds. A minute that was not finished is free. */
const wholeMinutes = (started: number, ended: number): number => Math.floor((ended - started) / 60);
```

`our_time` ignores the time that the message spends on the way, a second or so, which favours nobody much. The result still has to pass the ordinary gate: if it is earlier than the start of the ride, `end` refuses. Then a person should look, because something is wrong that arithmetic cannot mend.

`whole_minutes` hides a small trap about rounding. Docks report seconds, and the tariff wants minutes. A ride from 08:00:50 to 08:26:10 lasted 25 minutes and 20 seconds, so 25 minutes are charged. If each clock time is cut down to its minute *before* subtracting, the ride runs from 08:00 to 08:26 and costs 26. Subtract first, round afterwards. The other order is wrong by a minute on nearly half of all rides, and mostly nobody will notice.

There is a worse mistake nearby, and it hides better. `our_time` returns seconds, and `return_bike` expects minutes. Both are whole numbers and neither language objects. Hand over 33,120 seconds for 09:12, and the ride appears to have lasted three weeks. The charge is then... 1,200 pence. The cap, which exists to be kind to customers, turns nonsense into a plausible bill. Convert in one place, where the message comes in, and put the unit into the name or the type: Python's `NewType("Minutes", int)` costs one line and lets a type checker complain.

Late messages also arrive out of order. At 09:40 the crew's tablet moved B-07 from Riverside to the van, before the scheme had even heard that it was at Riverside. In `Fleet`, that move was refused: "B-07 is not at Riverside". For the people in the van this is absurd, since they have it in their hands. Refusing was still right, for the software cannot know which of the two records is the wrong one. What is missing is a place for such refusals to wait and be tried again when more messages have come in, and a person who sees those that are still waiting in the evening.

## Putting objects away and getting them back

An object with private fields and strict methods is hard to break. It is also hard to store, and the usual way out undoes all the work: a constructor that takes every field, or a set of setters "only for the database".

Python's version of `Ride` has such a hole already. A dataclass makes a constructor from its fields, all of them, so `Ride(480, 470)` is accepted: a ride that ended ten minutes before it began, without any call to `end`. If that is how rides are loaded, a damaged row becomes a damaged object, and it is found much later in somebody's bill.

You do not need another door. A ride can be put away as two numbers, and brought back by *letting it happen again*.

### Python
```python
def ride_from_row(started_at, ended_at):
    """Bring a stored ride back by letting it happen again."""
    ride = Ride(started_at)
    if ended_at is not None:
        ride.end(ended_at)
    return ride
```

### TypeScript
```typescript
/** Bring a stored ride back by letting it happen again. */
function rideFromRow(startedAt: number, endedAt: number | null): Ride {
  const ride = new Ride(startedAt);
  if (endedAt !== null) ride.end(endedAt);
  return ride;
}
```

A row with an impossible time is refused by the same line that refuses it at the dock. The refusal should name the row and spare the rest: one broken ride among 80,000 is a line in a report, and no reason for the scheme not to open in the morning.

Replaying works as long as the methods check *promises about a state*. It fails where they check *rules about a move*. Take an account that owes 2,155 pence and still has a bike out: perfectly legal, since the charge came from another ride that ended after this one began. Bring it back by calling `start`, and `check_may_take` refuses, because today nobody would be allowed to begin a ride with that debt. The row is fine. The replay asked the wrong question. For such a class, write one restoring function, inside the class, that checks what must *always* hold (no more than four bikes, each with a ride that is still open) and does not ask whether the last move would be permitted now.

| Kind of check | On a move | On loading |
| --- | --- | --- |
| promise about a state | yes | yes |
| rule about a move | yes | no |
| belief about the world | no | no: note when it was last confirmed |

What to store follows from the same table. Store facts that cannot be worked out again: when the ride began, whether grace was given, which tariff applied. Do not store `is_blocked` or `bikes_ready`. They are answers, and an answer in a database starts to go out of date in the moment when it is written.

### Changing editions while bikes are out

One night the second edition has to replace the first. At three in the morning there are 212 bikes in docks and 17 out on hires. (This is an invented scheme, but there is never a night with nobody riding.) Three things need thought, and none of them is in the class diagram.

*The old data can say things that the new classes cannot.* Building a `Fleet` means turning the record around: read every dock, read every open hire, and write one line for each bike. Suppose B-31 is found in a dock *and* on a hire. The first edition could hold that contradiction for months without a word. The new one cannot even write it down, so the conversion has to choose. Do not let it choose quietly. Take the dock, since it has a sensor, list the bike for the morning shift, and expect that hire to have been complaining already.

*Something must read both.* The seventeen people who are out will return their bikes to the new version. Their hires were stored under a member, without the bike's tag as the key, and the receipt they will get needs a tariff that nobody wrote down at unlocking. For one evening's worth of rides, a small converter that fills in the current tariff is enough. Test it on a copy of last night's data, by counting: bikes before and after, open hires before and after, the sum of all balances before and after.

*Going back gets harder with every hour.* As long as each account has at most one bike out and no balance is below zero, the old edition can read everything that the new one writes. The first family of four ends that. So release the new classes with the old limits: one bike, no refunds. Watch for a week. If something is wrong, you go back in five minutes. Then raise the limit to four, knowing that this step, and not the installation, was the one that could not be undone.

## Refusals are part of the interface

Until now, a refusal has been a `ValueError` with a sentence in it. That is enough for a chapter. In a running scheme, four different readers want something from that sentence. Ana wants to know what to do next. The app wants to decide whether to open the payment screen. The support desk wants to find the event again. And the programmer wants to know whether anything is broken. A sentence serves the first and is useless to the second, which would have to search it for the word "balance" and will stop working on the day when somebody corrects a comma.

So give each refusal a short code that never changes, next to a text that may. Here is the scheme as other programs see it.

```text
POST /unlocks    {"press": "press-8841", "account": "A-17", "station": "Riverside"}

201 Created      {"bike": "B-07", "started_at": "08:00"}
409 Conflict     {"code": "balance_too_high", "owed": 1050, "limit": 1000,
                  "message": "Please settle your balance before riding."}
409 Conflict     {"code": "no_free_bike", "station": "Riverside", "held": 1}
404 Not Found    {"code": "unknown_station"}
```

HTTP's own definition of 409 fits these well: the request conflicts with the current state of the resource, and the user might be able to resolve that and send it again. It asks the server to include enough information to recognise the source of the conflict, and that is what `owed` and `limit` are for. Note what the codes are named after. They name rules, in the words of the operator, and there is one for each check in the objects. If two rules share a code, the app cannot tell them apart. If a code matches no rule, a rule has been put into the web layer.

The address says `/unlocks`. The other fashion would be `PATCH /rides/991 {"ended_at": "09:50"}`, and you have seen that before: it is `ride.ended_at = now`, spoken over a network. An interface made of fields invites every program that uses it to become a manager class. Name the addresses after the verbs in your script, and the rules stay on your side of the wire: `POST /unlocks`, `POST /returns`, `POST /holds`, `POST /receipts/311/corrections`.

One distinction is worth drawing in the code as well. "You already have a bike out" is a *refusal*: the scheme works, and the answer is no. "There is already a place called Riverside", when the scheme starts up, is a *mistake* in the configuration, and "dock 4 already holds a bike", inside `take_back`, is a *bug*. The first belongs to the customer, the second to the operator, the third to you. Use one kind of error for refusals and let the others through to whatever wakes you at night. If all three are caught by the same line and shown to Ana as "something went wrong", you have made her the monitoring system.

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

## When the idea hurts

"Find the verb and give it an owner" can be overdone, and it goes wrong in three different ways.

### A class for every verb

A colleague reads this chapter on Monday and hands in the following on Friday.

```text
class RideEndTimeValidator:     def validate(ride, now) -> bool
class RideEnder:                def __init__(validator, clock);  def end(ride)
class RideMinutesCalculator:    def calculate(ride) -> int
class RideEndingService:        def __init__(ender, calculator, events);  def execute(command)
interface RideEnderFactory:     def create() -> RideEnder
```

Every verb has found an owner, and the owner is a noun made out of the verb. Look for the promise of `RideEnder`. It has none, because it holds nothing: the ride's times are still lying in the open, where `RideEnder` picks them up. This is the anaemic model again, cut into thinner slices. The five classes replace ten lines of `Ride`, and to learn whether a ride can end twice you must now open two files.

The way back is short. For each class ask what it knows between two calls. If the answer is "nothing", it is a function that has been given a coat, and it should move to where its facts are. `validate`, `end` and `calculate` move into `Ride`, the service turns out to be one use case of the coordinator, and the factory has only ever made one thing.

### The expert on everything

The opposite failure comes from following "who has the information?" too faithfully. In any system there is one class that everything is related to. In the bike share it is `Member`. Who knows which stations a member uses most? The member. Who knows whether she wants the newsletter, which language her receipts are in, how her last three complaints were settled? After two years the class has sixty methods and is loaded whole from the database in order to send a birthday card.

The rule needs its other half: a class should have *one* reason to know things. Put the methods into groups by who calls them. If billing uses fourteen, the riding rules use five and marketing uses the rest, and the groups hardly share a field, then there are three objects with the same identifier. `Account` in version four was the first cut of this kind. Chapter 2, Drawing the Lines, explains the test behind it.

### Data that should stay data

The operator wants to know how many minutes were ridden on each Sunday last year. There are 80,000 finished rides in the database. You could bring back 80,000 `Ride` objects, each able to refuse a second ending, and ask every one for its minutes. Or you could write one query that adds up numbers.

Finished rides have no behaviour left. Nothing more can happen to them, and no rule remains to be kept. A report *reads*, and objects exist for the sake of what may be *changed*. The same goes for a form on its way from the browser, a row in an export file, and the settings read at the start. Use plain records for those and be glad of them. The objects belong in the middle, around the part of the program in which something can still go wrong.

A fair test for the whole idea: write down the promises first, as in "What an object should promise". If you can find only one or two in the whole program, you need functions and records, and this chapter has saved you some classes. A script that renames photographs has no promises. A scheme that lends out bikes has a dozen.

## Extensions an interviewer might ask for

A good design absorbs a new requirement by changing one or two classes. Holds, batteries and families have been dealt with above. Here are five more.

**"Members on a monthly plan get the first 45 minutes of every ride free."** Now the price depends on the member's plan as well as the bike. When a decision needs facts from two objects, either hand both facts to the owner of the rule, or create an object whose job is the combination. A small `PriceList` with `price(plan, bike_tariff, minutes)` keeps every pricing rule together. Before you write it, ask whether the 45 minutes come before the fifteen of grace, or after them, or whether only one of the two counts. Chapter 4, Rules You Can Swap, looks at this kind of change in depth.

**"Show members their ride history."** The account could keep a list of finished hires, but that list grows for ever and is mostly needed by billing and support, not by the account's rules. The receipts from version five are the history. A screen can read them without troubling `Account` at all.

**"Riders may leave a bike anywhere inside the town."** A place then has coordinates and no docks. `Fleet` can hold "out of doors, at this position" as one more kind of place without a limit on room. What breaks is quieter: the return was a *belief supported by a lock*, since a dock had felt the bike go in, and now it is a claim made by a telephone. Ask what happens when the claim is false, because that will be a new use case with a verb of its own.

**"Tell somebody when a station has been full for an hour."** Nobody in the design knows how long anything has lasted. The coordinator passes a `now` with every move, so a small `FullStations` object could be told at each move and answer "which have been full since before 09:00?". Do not put the hour into `Fleet`, which would then know a rule about staffing. How to tell others without knowing them is the subject of Chapter 6, Letting Others Know.

**"The next town wants the same system, with other rules."** List the numbers first: four bikes, ten minutes, ten pounds, fifteen minutes of grace. In the listing they are constants of their classes, which is right for one town. For two they become settings, handed in when the scheme is built. The rules that differ in *kind* are the hard ones: in the next town, perhaps, a full station gives no free minutes and the rider is sent a taxi. Those will show which of your promises were promises, and which were habits.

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

### A walk nobody would plan

Scenarios find the mistakes that you can imagine. For the others, let a program make up requests and check the promises after each. The walks through the swimming lessons did this for a list and a number. For a coordinator it takes a little more: something that builds a small town, something that takes a picture of everything visible from outside, and steps that are *data*, so that a walk can be written down and walked again.

```python
import random


class World:
    """A small town for tests. Steps are plain data, so a run can be stored, replayed and cut."""

    def __init__(self):
        self.stations = [Station("Market Square", 2), Station("Riverside", 1)]
        self.members = [Member("M-1"), Member("M-2")]
        self.bikes = [Bike("B-1"), Bike("B-2")]
        self.scheme = BikeShare(Tariff())
        for station in self.stations:
            self.scheme.open_station(station)
        for member in self.members:
            self.scheme.join(member)
        for bike in self.bikes:
            self.stations[0].take_back(bike)

    def picture(self):
        """Everything that anybody can see from outside."""
        return ([(station.bikes_ready(), station.is_full()) for station in self.stations],
                [(member.owed(), self.is_riding(member)) for member in self.members],
                [bike.is_rideable() for bike in self.bikes])

    def is_riding(self, member):
        try:
            return member.current_hire().bike.id
        except ValueError:
            return None

    def complaint_after(self, step):
        """Do one step. Return what is wrong afterwards, or None."""
        verb, *facts = step
        before = self.picture()
        try:
            if verb == "unlock":
                self.scheme.unlock(*facts)
            elif verb == "return":
                self.scheme.return_bike(*facts)
            elif verb == "repair":
                self.bikes[facts[0]].repair()
        except ValueError:
            return None if self.picture() == before else "a refused request changed something"
        riding = [bike for bike in map(self.is_riding, self.members) if bike]
        return "one bike, two riders" if len(set(riding)) < len(riding) else None


def random_steps(seed, count=60):
    """Requests from two members at two stations. Every tenth clock is wrong."""
    rng, now, steps = random.Random(seed), 480, []
    for _ in range(count):
        now += rng.randint(1, 9)
        clock = now - 60 if rng.random() < 0.1 else now
        who, where = rng.choice(["M-1", "M-2"]), rng.choice(["Market Square", "Riverside"])
        steps.append(rng.choice([("unlock", who, where, clock),
                                 ("return", who, where, clock, rng.random() < 0.2),
                                 ("repair", rng.randrange(2))]))
    return steps


def first_complaint(steps):
    """Replay the steps in a new town. Return (how many were done, the complaint), or None."""
    world = World()
    for done, step in enumerate(steps, 1):
        complaint = world.complaint_after(step)
        if complaint:
            return done, complaint
    return None


def smallest(steps, fails):
    """Drop steps, large bites first, as long as what is left still fails."""
    size = max(1, len(steps) // 2)
    while True:
        start, dropped = 0, False
        while start < len(steps):
            shorter = steps[:start] + steps[start + size:]
            if fails(shorter):
                steps, dropped = shorter, True
            else:
                start += size
        if size == 1 and not dropped:
            return steps
        size = max(1, size // 2)
```

`complaint_after` checks two things. If the step was refused, the picture afterwards must equal the picture before. And no bike may be out with two people. That is all: there is not one expected price in it, and not one expected station.

Of 1,000 walks of sixty steps, 83 complain, and every one of them says the same: *a refused request changed something*. The code under test is the listing from "The whole design".

### From fifty-five steps to two

Walk number 121 fails after 55 steps. Nobody wants to read 55 steps. `smallest` leaves half of them out and tries again. If the rest still fails, the half was not needed. Then it tries quarters, and in the end single steps, until nothing more can be left out.

![Bars showing the length of the failing walk after each successful cut, falling from fifty-five steps to two](01-shrinking.svg)
<p align="center">Figure 18: every bar is a walk that still fails; the last one can be read aloud</p>

```text
("unlock", "M-2", "Market Square", 718)
("return", "M-2", "Market Square", 700, True)      a refused request changed something
```

Now it is plain. The dock's clock is wrong, and the bike comes back "before" it left. The rider has also reported a fault. The return is refused, as it should be, because `hire.finish` does not accept the time. But two lines earlier, `return_bike` had already marked the bike as faulty. The refusal left something behind.

"Validate, then change" is the rule that this breaks, in the very method that was held up as an example of it. How bad is it? Probably not very. The rider docks again a minute later with the right time, and the bike is marked twice. One could even argue that the report of a fault is true whatever the clock says, and *should* survive. If that is what you want, make it a use case of its own, `report_fault(bike_id)`, called first, with an answer of its own. What the walk has found is a decision that nobody had made. In the second edition the line has moved down, below the last step that can refuse, and there the walks find nothing.

Two remarks for your own use. The result is smallest in the sense that no *single* step can be left out; now and then a shorter failing walk exists that cutting alone cannot reach. And keep the failing walk. It is two lines of data, it goes into a list of walks that are replayed with every build, and it will catch the person who moves the line back up.

### What to check after every step

The walk is only as good as its complaints. Start with these, which fit almost any design in this book.

- A refused request changes nothing.
- Nothing is in two places, and nothing has disappeared. Count the bikes.
- What an object says it will allow, it allows. If `bikes_free` says 2, an account in good standing can take one.
- Amounts add up. The sum of all balances equals all charges, minus payments, minus refunds.
- Undoing what can be undone brings back the same picture.

The third is the one most often left out, and it tests something that customers notice: that the screen and the lock agree.

## Python and TypeScript, where they differ

**Two rides can be equal.** `@dataclass` writes an `__eq__` that compares field by field, so `Ride(480) == Ride(480)` is true: two people who left in the same minute have "the same" ride, and `rides.remove(ride)` may remove the wrong one. For things with a life of their own, write `@dataclass(eq=False)`, or a plain class as for `Hire` and `Bike`, and Python compares identity. TypeScript's `===` always compares identity for objects. Chapter 7, Making Things Properly, draws the line between values and things.

**Zero counts as false.** `if self._grace:` in `Hire` works because no grace and zero minutes of grace mean the same. `if self.ended_at:` in `Ride` would be a bug, since a ride that ended at minute 0, which is midnight, would appear to be still going. Hence `is not None`, and in TypeScript `!== null`. The TypeScript habit `hold.until || 0` has the same hole, and `??` does not.

**Handing out a list hands out the list.** If `children()` returned `self._children`, a caller could append to it, and the arrow from outside would be back without appearing in any search for writers. So the Python version returns a tuple and the TypeScript version a copy. TypeScript's `readonly string[]` alone is a promise to the compiler: the caller holds the real array, and sees it change under him.

**Private means three different things.** In Python, `_name` is a request. In TypeScript, `private` is checked when compiling, and at run time the field is an ordinary property. A field declared with `#`, as in `Staff`, is refused by the engine itself. For most objects the second is enough. Use `#` where the point is that nobody can make a forgery.

**A look-alike is good enough for TypeScript.** Types there are compared by shape. The class `Ticket` has one public field, so the plain object `{ train: "railcar" }` is accepted wherever a `Ticket` is wanted, although no signaller ever wrote it. Give the class one private member and this stops, because no object from elsewhere can have *that* private member. Python has no opinion before the program runs, and none afterwards unless you ask with `isinstance`.

**Refusals leave no trace in the types.** Neither language makes a method declare what it may raise or throw. The signature of `unlock` says that it returns a bike's id, and only its documentation says that it may refuse in six ways. If callers must deal with a refusal every time, as with a full station, make it part of the return type, as `return_bike` does.

## Mock interview: the gate at the ski lift

This one goes well. The remarks in italics are about what the interviewer is weighing.

**Interviewer:** A small ski area has three lifts, each with a gate that reads a card. Design the software that decides whether the gate opens.
**Candidate:** Let me tell you the story first, and you stop me where it's wrong. A skier buys a pass at the desk. She skis to a lift and holds the card to the gate. The gate opens, she goes up, she skis down, and does it again.
**Interviewer:** That's it.
**Candidate:** What kinds of pass are there?
**Interviewer:** A day pass, and a card with ten rides on it.
**Candidate:** What goes wrong today?
**Interviewer:** People pass the card back over the fence to a friend.
**Candidate:** And how do you catch them?
**Interviewer:** The lifties try to remember faces.
**Candidate:** What's the shortest time in which anyone can honestly be back at the same gate?
**Interviewer:** The ride up takes six minutes, and nobody skis down in less than three.

*A story, four short questions, and one of them has produced a number that will become a rule. "What goes wrong today?" is the most useful question in the interview, and few people ask it.*

**Candidate:** Then I have these verbs. *Sell* a pass, *use* a pass at a lift, *refuse*, and *close* a lift. The interesting one is *use*. Who can decide it? I need to know whether the pass is valid today, how many rides are left, and when and where it was last used. All of that is about the pass. The nine minutes are about the lift.
**Interviewer:** So?
**Candidate:** The nine minutes can travel, they're printed on nothing secret, and they belong to the lift. The history belongs to the pass. So the pass decides and is told the rest: `card.use(lift, now, shortest_round)`. If it says yes, it has already written the ride down.
**Interviewer:** Why "already"?
**Candidate:** If I had `may_use` and then `record_use`, two gates could both ask before either has recorded. Or someone forgets the second call. One method checks and changes.

*He names the owner and the reason, and closes a race without being asked. The interviewer had a question about it on her list and strikes it out.*

**Interviewer:** Show me the promises.
**Candidate:** Per pass: never more rides than were paid for, and never the same lift twice within its shortest round. Per lift: none, really. It only reads cards. I'd be happy if `Lift` turned out to be a name and a number.

```text
use(lift, now, shortest_round) -> None, or raises a refusal
    day pass:    valid_on == day(now)
    ten rides:   rides_left > 0
    both:        not used at this lift less than shortest_round minutes ago
    then:        remember (lift, now); ten rides: rides_left -= 1
```

**Interviewer:** Is that one class or two?
**Candidate:** One class for the pass-back rule, with a part in it that says whether there's something left to ride with: a day, or a number. I wouldn't subclass. Next year there'll be an afternoon pass.
**Interviewer:** The network on the mountain is terrible. The gates often can't reach the server.
**Candidate:** Then I have to ask where the facts are when I need them. A day pass is easy, the date can be on the card. For ten rides there's a count, and if every gate has its own copy of the count, the card can be used at three lifts at once. So the count should be *on the card*. Can the cards be written to?
**Interviewer:** They can.
**Candidate:** Then the card carries its own rides, like a purse. There's one of it, it's at one gate at a time, and the gate needs nobody. The last use, too. The server hears about it later and is for reports and for lost cards.

*The strongest moment. He was asked about a network and answered with a question about where a fact lives. A weaker answer would have been a list of technologies for synchronising copies.*

**Interviewer:** She loses the card.
**Candidate:** The desk knows what was sold, and what the gates have reported so far. It sells her a replacement with the rides that were left and puts the old number on a list of blocked cards. The gates fetch the list when they can. Until then the finder could ski. That's a hole of a few hours, and I'd say so to the owner. For a card with ten rides I think she'll accept it.
**Interviewer:** The wind picks up at eleven and all lifts close. People want their money back.
**Candidate:** Is there a rule?
**Interviewer:** If all lifts are closed for more than half the day, the day pass counts as half.
**Candidate:** That's not about a pass, since the pass doesn't know about the wind. It's about a *day*. I'd have an object for the ski day that hears "lift 2 closed at 11:05" and can say how much of the day was lost. The desk asks the day, and then does something to the pass: a voucher, I suppose, with a reason on it.
**Interviewer:** How would you test the pass-back rule?
**Candidate:** With no clock in it, by calling `use` with times. At nine o'clock, fine. At eight minutes past, refused. At nine minutes past, fine: I read "less than nine" as refused and nine itself as allowed, and I'd check that with you. Another lift after two minutes is fine. And a refused attempt must not move the time forward. Otherwise somebody who tries every minute would be locked out for ever.

*That last sentence is a real bug that many implementations have. Overall a clear yes. If anything is missing, it is a word about families: may a father hold four cards to the gate one after the other? He may, as designed, and the candidate could have said so.*

## Mock interview: jam at the village show

This one goes wrong first.

**Interviewer:** A village holds a show every August. People enter jams, cakes and vegetables, judges give marks, and there are prizes. Design the software.
**Candidate:** Right. So I'd have a table `entry`, with id, person, category, name, average mark, place... A table `judge`. A table `mark` with entry id, judge id and points. And `person`. Then a `ShowService` that saves them.

*He has been speaking for forty seconds, all of it nouns. Nothing is wrong yet. The interviewer decides to pull on one thread.*

**Interviewer:** One of the judges is the sister of a woman who has entered three jams.
**Candidate:** OK, we'd need a check. In `ShowService.save_mark`, look up the person behind the entry and compare the surname. Or a table of relatives.
**Interviewer:** The marks from the vegetable tent come in on a spreadsheet.
**Candidate:** Then the import does the same check.
**Interviewer:** At three o'clock the results are read out. At ten past three a judge says that she mixed up two plates.
**Candidate:** So... a status column on the category. And `save_mark` checks that it's still open. And the import, too.

*Two rules, each written twice, in the first five minutes. The interviewer says nothing and waits.*

**Candidate:** I've just said "and the import, too" for the second time. I think I've got a service that will collect every rule there is, and the entry is only a row. May I go back? I haven't asked what actually happens on the day.
**Interviewer:** Go ahead.
**Candidate:** What happens when I bring my jam?
**Interviewer:** You fill in a card, you pay fifty pence, and your jar gets a number. The judges only see the number.
**Candidate:** Why?
**Interviewer:** It's a village.

*He laughs, and so does she. The answer has removed the sister. If no judge knows whose jam is number 14, no table of relatives is needed.*

**Candidate:** Oh, that's good. Then the link between the number and the name is a secret until the end. Who keeps it now?
**Interviewer:** The secretary has an envelope.
**Candidate:** So we need an envelope. Let me write the verbs. *Enter* a jar, and get a number. *Mark* a number. *Close* the category. *Open* the envelope. *Award*. And it has to be in that order: no entering after the marking has begun?
**Interviewer:** Entries close at ten. Marking starts at eleven.
**Candidate:** Then there's something with a life of its own here, the thing that people enter and that gets closed. I called it a category and made it a column. It's a *contest*: raspberry jam, this year. It knows its numbers, its marks and whether it's open. Its promises: one mark for each judge and number, no marks before entries are closed, none after it's closed, and it won't say who anybody is until then.

```text
contest.enter(person)  -> number          refused once marking has begun
contest.begin_marking()
contest.mark(judge, number, points)       refused before that, after closing, or for an unknown number
contest.close()        -> placings        opens the envelope; refused if a mark is missing
```

**Candidate:** The spreadsheet calls `mark` for each line, and a line that's refused goes on a list with its reason. There's no second copy of anything.
**Interviewer:** And the judge with the two plates?
**Candidate:** The closed contest doesn't take marks. What would they really do?
**Interviewer:** The chairwoman decides. Once, they had to take a rosette back. People still talk about it.
**Candidate:** Then that's a verb as well, `overrule`, with her name and a reason, and the old placings stay readable. I wouldn't hide it in an edit.

*From here on, he asks what they would really do before he designs anything. It is the same candidate as ten minutes ago.*

**Interviewer:** How do you work out the places?
**Candidate:** The average of a number's marks, highest first.
**Interviewer:** Three judges, and one of them doesn't like rhubarb and leaves out number 9.
**Candidate:** With the average it wouldn't show. The other two gave eight and nine, so it has eight and a half, and beats a jar with nine, eight and eight from three judges, which has eight and a third. Hmm. That's unfair, and it would look fine on the screen. So `close` refuses while a mark is missing and says which: "number 9, no mark from Mr Dale". Then a person goes and asks him.
**Interviewer:** And two jars with the same average?
**Candidate:** I'd ask you.
**Interviewer:** They share the prize, and there's no second.
**Candidate:** Then I mustn't compare averages as decimal fractions. A third is a third, but I don't trust it. With all marks present, the number of judges is the same for every jar, so I compare the *sums*. Whole numbers. Equal is equal.

*Result: hire. The note says: "Began with tables. Heard himself repeat a check and stopped. The second design came from two questions about the day itself. Sees that a missing value makes an average lie." The first ten minutes are described in three words.*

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

**`check_may_start` is called twice for every unlock. Isn't that duplication?**
The *rule* is written once, and that is what matters. The two calls have different jobs. The coordinator asks early, so that it can refuse before moving anything. The member checks at the door, so that no other caller can get past. If the second one ever refuses, there is a bug in the coordinator, and you want to hear about it.

**Should an object never have a getter?**
It should have the questions that its neighbours need, asked in their terms. `bikes_ready()` is a question about bikes. `docks()` would hand out the inside, and every caller would then count for itself, each with its own idea of "ready". Before you add one, ask what the caller will do with the answer. If it will decide something and then come back to change the object, offer it the whole step instead.

**How do you know when to stop finding objects?**
When every promise has an owner and every verb in the script has a home. Then try to remove some. A class that knows nothing between calls goes back to being a function, and a class that only passes calls on goes away. Eight classes for a bike scheme is not a target. It is what was left.

**Who should check that "480" is a number and that the date exists?**
Whoever turns text into values, at the edge. By the time a request reaches the coordinator, it holds a moment and a station's name. The objects check *rules*, the edge checks *form*. If a `Ride` has to worry whether its start is a string, the edge has let something through.

**Doesn't every coordinator grow for ever?**
It grows with the use cases, so split it by who uses it: members, the van crew, the support desk. The three parts share `Fleet` and `Account` and hold no rules of their own, so splitting is a matter of moving methods. If you *cannot* split one because the parts share private fields, there is an object in there that you have not named yet.

**Would you design this way in a language without classes?**
Yes. A module that hides its type and exports functions such as `end(ride, now)` keeps the same promises, and if values cannot be changed at all, `end` returns a new ride. The steps in this chapter, script, verb, owner, promise, say nothing about the keyword `class`.

**Your objects are nice, but the business wants to know which bikes were out last Sunday at noon.**
That is a question about many objects over time, and this design is poor at it. `Fleet` knows where a bike is *now*. Do not teach it history for the sake of a report. The receipts have the times, and a query over them gives the answer. Say plainly that objects which guard changes and tables that answer questions are two different tools, and that the scheme needs both.

**How do you spend the time in a 45-minute interview?**
About eight minutes on the script and the questions, five on verbs, owners and promises, fifteen on code for the two or three objects with real rules, five on walking a normal and an awkward case through it, and the rest on what the interviewer brings up. The part that people cut is the walk, and it is where they would have found their own bug.

**What if the interviewer only gives you nouns?**
"Design a library: books, members, loans." Turn it round aloud: "Let me start with what happens when somebody returns a book late." You have not refused the question. You have shown where you begin, and you will hear within a minute whether it is the case that the interviewer had in mind.

## Try it

1. Write the script for returning a library book late. Who should work out the fine?
2. Find a class in your own code with only getters and setters. Which decision about its data is being made somewhere else?
3. Name a promise for `Station` that involves its docks, and say how you would test it.
4. A member reports a fault at a full station, so the ride goes on. Trace what happens when they dock the bike elsewhere ten minutes later.
5. A restaurant's freezer reports its temperature every minute. The program that watches it is shown below. Give the decision to an object, and find out what the program has forgotten.
6. A member near Riverside renews his hold every nine minutes, all afternoon, "in case". The operator wants a pause of thirty minutes after a hold that was not used. Who remembers? Write it.
7. Sort these into promises about a state, rules about a move, and beliefs about the world: (a) a lesson has no more children than places; (b) the umbrella is on shelf 4; (c) nobody may enter a jar after marking has begun; (d) an account has at most four bikes out; (e) the 10:00 train has arrived; (f) a refund is never negative.
8. The clerk wrote "navy" and the owner says "blue". Let the lost-property office treat them as the same. Who should know which words belong together, and what does it do to the thief's odds?
9. The heritage railway reopens a second section, from Milltown to Quarry, with a staff of its own. Nothing in the listing stops a signaller at Milltown from sending a train towards Quarry with Fernhill's staff in the rack. Close that hole.
10. Write a function that picks out the weeks worth asking about from the vet's table. What should it do with a week in which *more* was found than expected?
11. `Scheme.unlock` always hands out the first ready bike in order of its id. What will the mechanics notice after a year, and who should choose the bike?
12. In the first situation of "Two hands on the last bike", 36 of 70 orders go wrong. Three people now tap at once, with one bike left. Without running anything: does the share of bad orders go up or down? Then extend `count_broken`, or argue it on paper.

```text
# exercise 5, called once a minute
if freezer.temperature > -15:
    if freezer.warm_since is None:
        freezer.warm_since = now
    if now - freezer.warm_since >= 10 and not freezer.defrosting:
        ring_the_cook()
```

### Worked answers

**1. A late library book.** The script: a reader returns a book; the desk records the date; the loan closes; a fine is worked out if the book is late and added to the reader's account. The *loan* knows the due date and the return date, so it says how many days late the book is. The *fine rules*, such as 20 pence a day up to 5 pounds, change for reasons of policy and belong in a separate object, as `Tariff` does here. So `loan.days_late(returned_on)` gives a number, `fines.charge(days)` turns it into pence, and the reader's account adds it to the balance.

**2. Getters and setters.** Look for callers that read a field, decide something, and write a field back. A typical case is a `Subscription` with `get_end_date` and `set_end_date`, and three places that each add a month to renew it, one of which mishandles 31 January. Replace the pair with `subscription.renew(months)` and delete the setter.

**3. A promise for `Station`.** "Bikes held plus empty docks equals the number of docks." It sounds obvious, but a bug in `take_back` could break it by locking a bike into a dock that is not empty. Check it after every step of the random walk. The stronger, scheme-wide version is that every bike appears in exactly one dock or exactly one open hire.

**4. A fault reported at a full station.** The coordinator calls `report_fault` first, then sees the station is full and grants grace. The ride goes on with a bike already marked faulty. Ten minutes later the member docks elsewhere: the ride ends, grace is subtracted, the bike is locked in, and the member is charged. That station will not release the bike until it is repaired. The fault survived because it was recorded on the bike, its owner, the moment it was reported.

**5. The freezer.** The program reads three fields and writes one of them, which is the second row of "Signs of trouble". What it forgets is to set `warm_since` back to `None` when the temperature falls. A door that was open for three minutes at noon and for one minute at eight in the evening makes "eight hours too warm". It also starts counting during a defrost, so the bell rings in the very minute in which the defrost ends. Both are hard to see in the program and hard to get wrong once the freezer takes its own readings.

#### Python
```python
class Freezer:
    """Rings when it has been too warm for ten minutes, except while it defrosts itself."""
    TOO_WARM = -15  # degrees Celsius
    PATIENCE = 10   # minutes

    def __init__(self):
        self._warm_since = None
        self._defrosting_until = 0

    def begin_defrost(self, minute, length):
        self._defrosting_until = minute + length
        self._warm_since = None

    def reading(self, minute, temperature):
        """Take one measurement. Return True if somebody should come."""
        if temperature <= self.TOO_WARM or minute < self._defrosting_until:
            self._warm_since = None
            return False
        if self._warm_since is None:
            self._warm_since = minute
        return minute - self._warm_since >= self.PATIENCE
```

#### TypeScript
```typescript
/** Rings when it has been too warm for ten minutes, except while it defrosts itself. */
class Freezer {
  static readonly TOO_WARM = -15; // degrees Celsius
  static readonly PATIENCE = 10; // minutes
  private warmSince: number | null = null;
  private defrostingUntil = 0;

  beginDefrost(minute: number, length: number): void {
    this.defrostingUntil = minute + length;
    this.warmSince = null;
  }

  /** Take one measurement. Return true if somebody should come. */
  reading(minute: number, temperature: number): boolean {
    if (temperature <= Freezer.TOO_WARM || minute < this.defrostingUntil) {
      this.warmSince = null;
      return false;
    }
    this.warmSince ??= minute;
    return minute - this.warmSince >= Freezer.PATIENCE;
  }
}
```

**6. A pause after an unused hold.** The hold board forgets a hold when it is used or replaced, and it cannot tell "used" from "never there". The new rule is about the *past*, so something has to keep the past: for each member and station, when the last unused hold ran out. The coordinator calls `check` before placing a hold, `placed` afterwards, and `used` when the member takes a bike.

#### Python
```python
class HoldPause:
    """After a hold that was not used, the same member waits before holding here again."""
    MINUTES = 30

    def __init__(self):
        self._lapses = {}  # (member id, station) -> when the last hold there runs out

    def check(self, who, station, now):
        lapses = self._lapses.get((who, station))
        if lapses is not None and now < lapses + self.MINUTES:
            raise ValueError(f"you can hold a bike at {station} again at minute {lapses + self.MINUTES}")

    def placed(self, who, station, until):
        self._lapses[(who, station)] = until

    def used(self, who, station):
        self._lapses.pop((who, station), None)
```

#### TypeScript
```typescript
/** After a hold that was not used, the same member waits before holding here again. */
class HoldPause {
  static readonly MINUTES = 30;
  private readonly lapses = new Map<string, number>(); // member and station -> when the last hold runs out

  check(who: string, station: string, now: number): void {
    const lapses = this.lapses.get(HoldPause.key(who, station));
    if (lapses !== undefined && now < lapses + HoldPause.MINUTES) {
      throw new Error(`you can hold a bike at ${station} again at minute ${lapses + HoldPause.MINUTES}`);
    }
  }

  placed(who: string, station: string, until: number): void {
    this.lapses.set(HoldPause.key(who, station), until);
  }

  used(who: string, station: string): void {
    this.lapses.delete(HoldPause.key(who, station));
  }

  private static key(who: string, station: string): string {
    return JSON.stringify([who, station]); // an array would be compared by identity
  }
}
```

Renewing early is covered as well, since "now" is then before the end of the running hold. Two things are left open and belong in front of the operator. A hold at the *next* station is still allowed, so our member can walk between two of them. And the entries are never removed, which matters after a few years and is solved by dropping those older than half an hour.

**7. Promise, rule or belief.** (a) A promise about a state. (b) A belief: somebody put it there. (c) A rule about a move: entries exist after marking has begun, they may only not be *added*. (d) A promise, and version four enforces it at the only move that could break it. (e) A belief that becomes useful once somebody reports it, which is why `reported_clear` is a separate verb. (f) A promise about a value, checked where the value enters.

**8. Navy and blue.** The words belong to the office, and not to an item or a caller, for both sides must be treated alike. Replace each word by the head of its group while tidying the details, in one place that `LostReport` and `FoundItem` both use. The price: with groups, forty words may shrink to twenty different ones, and a thief who names five of twenty hits three of five recorded details in 7.3% of cases instead of 0.9%. (That is `thief_odds(5, 3, words=20)`.) Ask for four, and he is back at 0.5%. Kindness to owners has to be paid for with a longer form.

**9. Two sections, two staffs.** `Staff` has known the name of its line all along, and nobody has asked. A post must know which line it guards, and Milltown needs two posts, one for each direction, with a rack each.

#### Python
```python
class LinePost(Post):
    """A post that knows which line it guards, for a railway with more than one."""

    def __init__(self, name, line, staff=None):
        super().__init__(name)
        self._line = line
        if staff is not None:
            self.take_in(staff)

    def take_in(self, staff):
        if staff.line != self._line:
            raise ValueError(f"this staff is for {staff.line}, not for {self._line}")
        super().take_in(staff)
```

#### TypeScript
```typescript
/** A post that knows which line it guards, for a railway with more than one. */
class LinePost extends Post {
  private readonly line: string;

  constructor(name: string, line: string, staff?: Staff) {
    super(name);
    this.line = line;
    if (staff !== undefined) this.takeIn(staff);
  }

  override takeIn(staff: Staff): void {
    if (staff.line() !== this.line) throw new Error(`this staff is for ${staff.line()}, not for ${this.line}`);
    super.takeIn(staff);
  }
}
```

The real staffs have the name of their section on them, and on some railways they are made so that one does not fit into another's instrument. Checking a name in `take_in` is the software's version of a differently shaped slot. The error appears at the moment when the wrong staff is put in, and not an hour later when a train is about to leave.

**10. Weeks worth asking about.** Compare what is missing with what the drops can explain.

#### Python
```python
def weeks_to_ask_about(weeks, most_per_dose=2):
    """Weeks whose missing amount is more than the drops left in the syringes can explain.

    Each week is (doses given, tenths of a millilitre that the count found missing).
    """
    return [number for number, (doses, missing) in enumerate(weeks, 1)
            if missing > doses * most_per_dose or missing < 0]
```

#### TypeScript
```typescript
/** Weeks whose missing amount is more than the drops left in the syringes can explain. */
function weeksToAskAbout(weeks: readonly { doses: number; missing: number }[], mostPerDose = 2): number[] {
  return weeks.flatMap(({ doses, missing }, i) => (missing > doses * mostPerDose || missing < 0 ? [i + 1] : []));
}
```

For the table in the text it returns `[4]`. A week with too *much* in the cupboard goes on the list too. It may look like good news. It usually means that a dose was written down and never given, or that last week's count was wrong, and either is worth a question.

**11. The first bike in the list.** B-01 is taken whenever it is there, so it does several times the work of the last bike in the list, and wears out first. The scheme's own rule, "any bike will do", came from the members' side, and the mechanics were not asked. Which bike goes out is a policy with its own reasons for change (the longest rested, the fullest battery, the one with the oldest inspection), so it should be a small function that is given the ready bikes and picks one. Chapter 4 shows how to make such a rule exchangeable. The facts that it needs, such as when a bike last came back, are on the receipts.

**12. Three people, one bike.** Up. A bad order is one in which somebody else has looked before the first person has emptied the dock. With a third person there are more pairs that can collide, and it is enough for one pair to do so. The number of orders grows quickly as well: three requests of four steps can be interleaved in $12!/(4!\,4!\,4!)$ ways, which is 34,650, and 22,680 of them, or 65%, give the bike to more than one person. With two people it was 51%.

## Summary

Start from what has to happen, not from what has to be stored. Write a short script of one real use, open up the verbs that hide other verbs, and ask about the cases that are not normal until you have the rules, with real numbers. Give each verb to the object that has the information to carry it out. When two objects have a claim, ask whose promise would break, whether one of the facts is a secret, which half changes together with the rule, and whether the pair is an object that nobody has named. Things like `Hire`, `HoldBoard` and `Receipt` turn up at this stage.

Tell objects what to do instead of reading their fields and deciding for them, but ask for facts freely when the decision is yours. Give every class a promise and enforce it inside the class. Keep promises about a state apart from rules about a move, and both apart from beliefs about the world, which need a verb for being wrong. Put every check before the first change. A coordinator that only orders steps is healthy; one that holds the rules is a manager in disguise.

New promises are cheap and changed ones are dear, because old promises have silent customers. Where you store a fact decides which promise you get for nothing. When no object can see enough, let the permission travel as a thing of which there is only one. When an object keeps a secret, let it answer and never show.

To repair a manager class, write down what should always be true, count how often it is not, and move the writers inside one at a time until the count is zero. Hold one lock around all the promises that a use case touches, give every press of a button a name, trust a clock only for distances, and bring stored objects back through the front door.

Test each promise where it lives, test the ones that span objects with scenarios, and let random walks look for the rest. And leave plain data plain, wherever there is no promise to keep.
