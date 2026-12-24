# 07. Making Things Properly

An object that exists should be ready to use. If callers have to create it, then set four fields, then call `init`, somebody will forget a step. Good construction makes the half-finished state impossible.

This chapter follows a community hall that rents out its rooms and runs evening classes. You will build the values its booking system needs: a time slot that cannot be back to front, a hire request with nine settings, and a term's timetable that cannot contain a clash. Then the hall grows, and each new wish turns out to be a question about making things: a form with five mistakes in it, a dance that ends on Sunday, a number that can be read over the phone, eleven hires made in one step, a second hall. After the hall come three places where creation is harder: a lens that can be written in two ways, an observatory that may fail while it is opening, and a regatta that has to be copied from last year's.

## How to read this chapter

| Part | Sections | What you get |
| --- | --- | --- |
| The door | from "The object that is not ready yet" to "When there are many options" | version one: checked values, named creators, values and entities, options and builders |
| The hall grows | versions two to six, with "One of something" and "What each version cost" | problems reported together, a value beside a value, numbers with a check, many objects at once, getting rid of a global |
| Three harder places | the lens, the observatory, the regatta | one spelling for each value, creation with a way back, copying with a decision for each field |
| The awkward corners | from "Doors at the side" to "When making goes too far" | storage, new fields, the price of checking, six broken programs, and too much of a good thing |
| Judgement | from "Choosing a way to create" to the end | choices, tests, language differences, two mock interviews, questions and exercises |

On a first reading, take the door and versions two to five. On a second, read the refactoring in version six with a program of your own in mind that has a global in it, then whichever of the three harder places is nearest to your work. The night before an interview, read "Values and things", "One of something", the table in "Choosing a way to create", and the second mock interview.

The listings of each language form one program, so later ones use names from earlier ones. If you jump into the middle, `TimeSlot` and `HireRequest` are the two you need to know.

The hall, its groups, and every incident in this chapter are invented, and so are their numbers unless the text says how they were computed.

## The object that is not ready yet

Start with what goes wrong. In the hall's first booking system, a hire was created empty, the admin screen filled in its fields one at a time, and the screen was meant to call `init` at the end to check them.

### Python
```python
class LooseHire:
    """How not to do it: made empty, filled in later, checked only if someone remembers."""

    def __init__(self):
        self.room = None
        self.start = None  # minutes after midnight
        self.end = None
        self.ready = False

    def init(self):
        if self.room is None or self.start is None or self.end is None:
            raise ValueError("room, start and end must all be set first")
        if not self.start < self.end:
            raise ValueError("a hire must end after it starts")
        self.ready = True

    def minutes(self):
        return self.end - self.start
```

### TypeScript
```typescript
class LooseHire {
  // How not to do it: made empty, filled in later, checked only if someone remembers.
  room: string | null = null;
  start: number | null = null; // minutes after midnight
  end: number | null = null;
  ready = false;

  init(): void {
    if (this.room === null || this.start === null || this.end === null) {
      throw new Error("room, start and end must all be set first");
    }
    if (!(this.start < this.end)) throw new Error("a hire must end after it starts");
    this.ready = true;
  }

  minutes(): number {
    return this.end! - this.start!;
  }
}
```

Each of the four fields can be set or unset, so the class allows sixteen combinations, and only one of them is a usable hire.

Here is how it broke. On 3 March the secretary booked the small hall for the choir from 18:00. A bug in the form skipped the end time, and that path never called `init`, so the hire was saved with no end. On 31 March the monthly invoice run called `minutes()`. The Python version stopped with `TypeError: unsupported operand type(s) for -: 'NoneType' and 'int'`, four weeks and three modules away from the mistake. The TypeScript version did something worse. In JavaScript, `null - 1080` is `-1080`, so the choir was invoiced for minus eighteen hours, and the invoice became a refund. The `!` after each field means "trust me, this is set": the compiler had spotted the problem, and the author overruled it.

The lesson is about *where* an error appears. A check made when the object is created fails next to the mistake, with the bad values in hand. A check made later fails wherever the object happens to be used, often in code that did nothing wrong. Chapter 1, Start From Behaviour, defined an *invariant*, a promise an object keeps from the moment its constructor finishes. The constructor is where every invariant begins, and if it cannot establish them, it should refuse to finish.

## Refuse bad values at the door

Check once, when the object is made. After that, nobody else needs to.

### Python
```python
import re
from dataclasses import dataclass

DAY = 24 * 60
CLOCK = re.compile(r"([0-9]{1,2}):([0-5][0-9])")


def minutes_of(clock):
    """Read a clock time such as "09:30" as minutes after midnight."""
    match = CLOCK.fullmatch(clock)
    if match is None:
        raise ValueError(f"not a valid time: {clock}")
    return int(match[1]) * 60 + int(match[2])


def clock_of(minutes):
    hours, mins = divmod(minutes, 60)
    return f"{hours:02d}:{mins:02d}"


@dataclass(frozen=True)
class TimeSlot:
    start: int  # minutes after midnight
    end: int

    def __post_init__(self):
        for value in (self.start, self.end):
            if type(value) is not int:
                raise TypeError(f"minutes must be whole numbers, not {value!r}")
        if not 0 <= self.start < self.end <= DAY:
            raise ValueError(f"not a valid slot: {self.start} to {self.end}")

    @classmethod
    def parse(cls, text):
        """Read a slot such as "09:30-11:00"."""
        start, dash, end = text.partition("-")
        if not dash:
            raise ValueError(f"not a valid slot: {text}")
        return cls(minutes_of(start), minutes_of(end))

    @classmethod
    def lasting(cls, start_clock, minutes):
        """A slot of a given length, such as a 90-minute class from "18:30"."""
        start = minutes_of(start_clock)
        return cls(start, start + minutes)

    def length(self):
        return self.end - self.start

    def clashes_with(self, other):
        return self.start < other.end and other.start < self.end

    def moved(self, minutes):
        return TimeSlot(self.start + minutes, self.end + minutes)

    def days_from(self, on):  # used from version three on
        """The days it touches when it begins on `on`, with the part of each day it takes."""
        return [(on, self)]

    def __str__(self):
        return f"{clock_of(self.start)}-{clock_of(self.end)}"
```

### TypeScript
```typescript
const DAY = 24 * 60;

/** Read a clock time such as "09:30" as minutes after midnight. */
function minutesOf(clock: string): number {
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(clock);
  if (!match) throw new RangeError(`not a valid time: ${clock}`);
  return Number(match[1]) * 60 + Number(match[2]);
}

const clockOf = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

class TimeSlot {
  readonly start: number; // minutes after midnight
  readonly end: number;

  constructor(start: number, end: number) {
    if (!Number.isInteger(start) || !Number.isInteger(end)) {
      throw new TypeError(`minutes must be whole numbers: ${start} to ${end}`);
    }
    if (!(0 <= start && start < end && end <= DAY)) {
      throw new RangeError(`not a valid slot: ${start} to ${end}`);
    }
    this.start = start;
    this.end = end;
    Object.freeze(this);
  }

  /** Read a slot such as "09:30-11:00". */
  static parse(text: string): TimeSlot {
    const parts = text.split("-");
    if (parts.length !== 2) throw new RangeError(`not a valid slot: ${text}`);
    return new TimeSlot(minutesOf(parts[0]), minutesOf(parts[1]));
  }

  /** A slot of a given length, such as a 90-minute class from "18:30". */
  static lasting(startClock: string, minutes: number): TimeSlot {
    const start = minutesOf(startClock);
    return new TimeSlot(start, start + minutes);
  }

  length(): number {
    return this.end - this.start;
  }

  clashesWith(other: TimeSlot): boolean {
    return this.start < other.end && other.start < this.end;
  }

  moved(minutes: number): TimeSlot {
    return new TimeSlot(this.start + minutes, this.end + minutes);
  }

  /** The days it touches when it begins on `on`, with the part of each it takes. Used from version three on. */
  daysFrom(on: CalendarDay): readonly DayPart[] {
    return [[on, this]];
  }

  equals(other: TimeSlot): boolean {
    return this.start === other.start && this.end === other.end;
  }

  toString(): string {
    return `${clockOf(this.start)}-${clockOf(this.end)}`;
  }
}
```

Walk through the Python version from the top. (`days_from` is there for version three of the system, and does nothing interesting yet.)

`@dataclass(frozen=True)` writes the constructor, equality and hashing for you, and makes any later assignment to a field raise an error. `__post_init__` runs at the end of the generated constructor, so every slot, however it was made, passes through it. The TypeScript version gets the same effect from `readonly` fields, which the compiler enforces, and `Object.freeze(this)`, which also stops changes at run time from code that never saw the types.

The first check is about type. Python does not enforce type hints when the program runs, so without the check `TimeSlot(9.5, 11)` would be accepted, and would fail weeks later when `__str__` tried to print 9.5 minutes as a clock time. TypeScript's compiler refuses `"9"` but not `9.5`, since both `9` and `9.5` are a `number`, so its constructor checks `Number.isInteger`. Python uses `type(value) is not int` rather than `isinstance`, because `True` counts as an `int`.

The range check `0 <= start < end <= DAY` states three rules at once: a slot starts on or after midnight, ends after it starts, and ends no later than the next midnight. Crossing midnight is refused because the hall locks up at 23:00. A system for night shifts would need a different value, rather than a weaker version of this one.

`clashes_with` uses the standard test for *half-open* intervals, which include their start but not their end: two slots clash when each starts before the other ends. So 09:00–10:00 and 10:00–11:00 do not clash, and one group can leave as the next arrives.

Here is what the door does with real inputs from the booking form.

| Text | Result | Why |
| --- | --- | --- |
| `"09:30-11:00"` | slot 570 to 660 | 9 × 60 + 30 and 11 × 60 |
| `"9:30-11:00"` | slot 570 to 660, printed back as `"09:30-11:00"` | one-digit hours are allowed |
| `"23:00-24:00"` | slot 1380 to 1440 | ending at midnight is allowed |
| `"11:00-09:30"` | refused | ends before it starts |
| `"09:30-09:30"` | refused | an empty slot |
| `"20:00-25:00"` | refused | 1500 is past the end of the day |
| `"09:75-10:00"` | refused | there is no minute 75 |
| `"09:00"` | refused | no end time |
| `"9:5-10:00"` | refused | minutes need two digits |
| `" 09:30-11:00"` | refused | no spaces |

![Raw text enters on the left; parse and the constructor pass valid slots inside and refuse the rest with a reason](07-checked-at-the-door.svg)
<p align="center">Figure 1: everything is checked once at the door; inside, every function can trust a TimeSlot</p>

### Parse strictly, and the same way everywhere

An earlier version of `parse` split the text at the colon and called `int` on each piece. But `int` is generous: it accepts `" 9"`, `"+30"`, `"3_0"` and digits from other writing systems, such as the Arabic-Indic `"٣"`. So the Python import script accepted `"09:+30-11:00"` and `"9:5-10:00"`, while the TypeScript website refused them, and the office spent an afternoon on a complaint that began "the website says my booking is invalid".

Both versions now read one grammar, written as a pattern: one or two digits, a colon, then two digits from 00 to 59. Python's pattern says `[0-9]` rather than `\d`, because Python's `\d` also matches digits from other scripts. When two programs must agree on what is valid, write the grammar down and test both on the same inputs. This chapter's own tests give both versions the same three thousand random strings, together with a third reader that uses no patterns at all, and compare the three answers.

The wider idea is often summed up as "parse, don't validate". A function that checks a string and returns `True` leaves its caller holding the same unchecked string. A function that checks and returns a `TimeSlot` hands over proof, and a function that accepts a `TimeSlot` has nothing left to check. Compare passing two loose numbers, where every function has to wonder whether they are in order, and whether they are minutes or hours.

## Named ways to create

`parse` is a second way to make a slot, and its name says where the value comes from. `lasting("18:30", 90)` is a third, for the pottery class that always runs for 90 minutes. Named creators are clearer than one constructor that tries to guess what it was given: two numbers, a string, or a string and a length. Such a constructor needs a branch for every shape, and a reader cannot tell what `TimeSlot(9, 11)` means. The guessing constructor reads it as minutes, making a two-minute slot just after midnight that passes every check. With named creators, each call says what its arguments are.

| Creator | Takes | Example | Typical caller |
| --- | --- | --- | --- |
| `TimeSlot(start, end)` | minutes after midnight | `TimeSlot(570, 660)` | the database layer, which stores minutes |
| `TimeSlot.parse(text)` | text typed by a person | `parse("09:30-11:00")` | forms and imports |
| `TimeSlot.lasting(start, minutes)` | a start and a length | `lasting("18:30", 90)` | the class timetable |

All three end by calling the one constructor, so the rules live in exactly one place. That is the most important property of named creators: they convert, and the constructor checks.

Named creators can also do what a constructor cannot: return a value made earlier, since unchangeable values are safe to reuse; take the same argument types under different names, such as `lasting(start, minutes)` and a possible `ending(end, minutes)`; and return a different class depending on the input.

### Keep constructors free of slow and risky work

A constructor should take ready-made parts and check them. It should not open files, call servers or read the clock. If the hall's `Timetable` read a CSV file in its constructor, every test would need a file, an error about line 14 of the file would come out of a class meant to be about clashing classes, and a timetable could not be made from a web form at all.

Keep the two jobs apart: a reader function turns rows into `Session` values and reports problems by line, and the constructor receives sessions and checks for clashes. Chapter 2, Drawing the Lines, explains where the reading code should live.

## Values and things

Two slots from 9 to 10 are the same slot. Two customers called Sam are not the same customer. That is the difference between a *value* and an *entity*.

| | Value | Entity |
| --- | --- | --- |
| Equal when | All parts match | The identity matches |
| Changes over time | No, make a new one | Yes |
| Identity comes from | Nowhere: it has none | An id given once and never reused |
| Safe to share | Freely | With care: everyone sees its changes |
| Examples | Money, date, colour, time slot | Customer, order, bike, hire group |

Make values unchangeable. They can then be shared freely, used as keys and passed around without anyone wondering who might alter them.

### What goes wrong when a value can change

The hall's old system had changeable slots, and it hit both classic problems. The first was sharing. The yoga class on Mondays and the choir on Thursdays both met from 18:00 to 19:30, so the import script gave both hires the same slot object. Then the choir moved to 18:00–20:00, and the screen changed the slot's end in place. The yoga class moved too, and the room showed as taken on Monday until 20:00. With an unchangeable slot, the choir's hire receives a new slot, and the yoga hire keeps the old one.

![Left: two hires share one changeable slot, so changing it moves both. Right: they share a frozen slot, and moving the choir makes a new slot](07-shared-slot.svg)
<p align="center">Figure 2: sharing a changeable value spreads every change; sharing a frozen one is safe</p>

The second was keys. The old system kept a set of taken slots, and the slots could be changed after they went in:

```text
>>> from dataclasses import dataclass
>>> @dataclass(unsafe_hash=True)
... class LooseSlot:
...     start: int
...     end: int
...
>>> taken = {LooseSlot(1080, 1170)}
>>> slot = next(iter(taken))
>>> slot.end = 1200              # the choir runs half an hour later
>>> slot in taken
False
>>> LooseSlot(1080, 1170) in taken
False
>>> len(taken)
1
```

A set files each item under its *hash*, a number computed from its fields when the item goes in. Change a field afterwards and the item sits in the wrong place: a lookup by its new value searches elsewhere, and a lookup by its old value finds the place but not an equal item. The set holds one slot and can find nothing. Python hashes a dataclass only if it is frozen or you ask for `unsafe_hash`, and that name is a warning.

TypeScript has the opposite problem. A `Set` or a `Map` compares objects by identity, so a set holding one 09:30–11:00 slot does not contain another, equal one. Use a string made from the value as the key, such as `slot.toString()`, and compare with a method such as `equals`. That is why the TypeScript `TimeSlot` has both.

### Entities keep their identity

A hire group is an entity. The Thursday choir may change its name and its contact and still be the same choir, with the same bookings and the same unpaid invoice. So a `Group` class compares only ids: in Python, `__eq__` and `__hash__` look at a read-only `id` property; in TypeScript, a `sameAs` method compares `readonly id` fields. (Version five has a class of this kind, a `Hire`.) Two copies loaded at different moments, one with last month's contact, compare equal, which is correct: for an entity, equality asks "is this the same club?", not "are the details the same?".

Where the id comes from is a decision of its own.

| Source | Example | Strength | Weakness |
| --- | --- | --- | --- |
| A number from the database | `4071` | short, never reused | known only after saving |
| A random id made by the program | a UUID | known before saving; can be made offline | long; hard to read over the phone |
| A natural key from the world | the choir's email address | no extra field to store | changes in the real world, and then every reference breaks |

The natural key is tempting, because it already exists and is unique today. But the choir's secretary changes every two years, and so does the address. Use an id the system controls, and keep the address as an ordinary field. Version four designs one that people can read to each other.

## Changing a value means making a new one

Programs still need changed versions of values. When the choir moves half an hour later, `slot.moved(30)` returns a new slot and leaves the old one alone. Because `moved` calls the constructor, the new slot is checked: moving 23:00–24:00 by 30 minutes raises an error instead of making a slot that ends at 24:30. Python's `dataclasses.replace(slot, end=1200)` is the general form, and it also goes through `__init__`, so the checks hold.

TypeScript's spread syntax is the trap. `{ ...slot, end: 1200 }` copies the fields into a plain object, and no constructor runs. When the value is a class with methods, the compiler refuses to call the copy a `TimeSlot`, because the methods are missing. But when a value is described by a type with fields only, such as `{ readonly start: number; readonly end: number }`, then `{ ...slot, end: 0 }` is accepted, and a slot that ends before it starts appears without a word. In TypeScript, give values with rules a class, with methods such as `moved` that go back through the constructor.

## When there are many options

If creating something takes ten settings, most of them optional, use named arguments or a single options object with sensible defaults. A separate *builder* class is worth having only when the steps depend on each other or the language has no named arguments.

A hire request at the hall has four things every request needs (the room, the slot, the group and the number of people) and five that most requests leave alone (the chair layout, a projector, the tea urn, the step-free entrance and a note). Written as a plain constructor, a call looks like this:

```text
HireRequest("small hall", slot, "Thursday choir", 30, "rows", True, False, True, "")
```

Which `True` is the projector? Swap two of the booleans and the program still runs, and the choir gets a tea urn instead of a projector. A constructor whose argument list grows one optional setting at a time is called a *telescoping constructor*.

### Python
```python
LAYOUTS = ("rows", "circle", "none")


@dataclass(frozen=True, kw_only=True)
class HireRequest:
    room: str
    slot: TimeSlot  # or a LateSlot, from version three on
    group: str
    people: int
    chairs: str = "rows"
    projector: bool = False
    tea_urn: bool = False
    step_free: bool = False  # unlock the side entrance with the ramp
    notes: str = ""

    def __post_init__(self):
        if not hasattr(self.slot, "days_from"):  # a TimeSlot or, from version three on, a LateSlot
            raise TypeError("slot must be a TimeSlot; use TimeSlot.parse for text")
        if type(self.people) is not int or self.people < 1:
            raise ValueError("a hire is for at least one person")
        if self.chairs not in LAYOUTS:
            raise ValueError(f"chairs must be one of: {', '.join(LAYOUTS)}")
```

### TypeScript
```typescript
const LAYOUTS = ["rows", "circle", "none"] as const;
type Layout = (typeof LAYOUTS)[number];

type HireOptions = {
  room: string;
  slot: Slot; // a TimeSlot or, from version three on, a LateSlot
  group: string;
  people: number;
  chairs?: Layout;
  projector?: boolean;
  teaUrn?: boolean;
  stepFree?: boolean; // unlock the side entrance with the ramp
  notes?: string;
};

class HireRequest {
  readonly room: string;
  readonly slot: Slot;
  readonly group: string;
  readonly people: number;
  readonly chairs: Layout;
  readonly projector: boolean;
  readonly teaUrn: boolean;
  readonly stepFree: boolean;
  readonly notes: string;

  constructor(options: HireOptions) {
    const { room, slot, group, people } = options;
    const { chairs = "rows", projector = false, teaUrn = false, stepFree = false, notes = "" } = options;
    if (!Number.isInteger(people) || people < 1) throw new RangeError("a hire is for at least one person");
    if (!LAYOUTS.includes(chairs)) throw new RangeError(`chairs must be one of: ${LAYOUTS.join(", ")}`);
    this.room = room;
    this.slot = slot;
    this.group = group;
    this.people = people;
    this.chairs = chairs;
    this.projector = projector;
    this.teaUrn = teaUrn;
    this.stepFree = stepFree;
    this.notes = notes;
    Object.freeze(this);
  }
}
```

In Python, `kw_only=True` makes every field keyword-only, so the positional call above is refused outright, and a real call reads `HireRequest(room="small hall", slot=slot, group="Thursday choir", people=30, projector=True)`. The defaults describe the common case. In TypeScript the options object does the same job, and the question marks in `HireOptions` mark the settings a caller may leave out. The type `Layout` lets the compiler catch a typo such as `"circel"`, but a request built from a web form's JSON has no compile-time types, so the constructor still checks the layout at run time.

Notice what the request does *not* contain. It has a time of day but no date, because the choir asks for the same thing every Thursday; a request that is given a date becomes a hire, and that comes in version five. And notice what it does *not* check. The small hall seats 40, but the request does not know the size of the room, so that rule belongs to the room accepting a request. A value checks the rules it can decide alone; rules that join two things live with whatever joins them.

### When a builder earns its place

The autumn timetable is different. The secretary enters the term's classes one at a time as the tutors' emails arrive. A class must not clash with one already entered: the same room at overlapping times, or the same tutor in two places at once. She wants to hear about a clash on the line she has just typed, not after twenty-three classes, when the error says only that something somewhere clashes.

Here the steps depend on each other, which is the case for a *builder*: a separate, changeable object that collects the parts and finally produces the finished, unchangeable one.

### Python
```python
@dataclass(frozen=True, kw_only=True)
class Session:
    title: str
    room: str
    day: str
    slot: TimeSlot
    tutor: str

    def clashes_with(self, other):
        return (self.day == other.day and self.slot.clashes_with(other.slot)
                and (self.room == other.room or self.tutor == other.tutor))


class Timetable:
    """A term's classes. Checked once when it is made, and never changed."""

    def __init__(self, sessions):
        sessions = tuple(sessions)  # our own copy: the caller's list may change later
        if not sessions:
            raise ValueError("a timetable needs at least one class")
        for i, earlier in enumerate(sessions):
            for later in sessions[i + 1:]:
                if later.clashes_with(earlier):
                    raise ValueError(f"{later.title} clashes with {earlier.title}")
        self._sessions = sessions

    def on(self, day):
        return sorted((s for s in self._sessions if s.day == day), key=lambda s: s.slot.start)

    def __len__(self):
        return len(self._sessions)


class TimetableBuilder:
    """Collects classes one at a time, and reports a clash on the line that caused it."""

    def __init__(self):
        self._draft = []

    def add(self, *, title, room, day, slot, tutor):
        session = Session(title=title, room=room, day=day, slot=TimeSlot.parse(slot), tutor=tutor)
        for other in self._draft:
            if session.clashes_with(other):
                raise ValueError(f"{title} clashes with {other.title}")
        self._draft.append(session)
        return self

    def build(self):
        return Timetable(self._draft)
```

### TypeScript
```typescript
type Session = Readonly<{ title: string; room: string; day: string; slot: TimeSlot; tutor: string }>;

const sessionsClash = (a: Session, b: Session): boolean =>
  a.day === b.day && a.slot.clashesWith(b.slot) && (a.room === b.room || a.tutor === b.tutor);

class Timetable {
  // A term's classes. Checked once when it is made, and never changed.
  private readonly sessions: readonly Session[];

  constructor(sessions: Iterable<Session>) {
    const all = [...sessions]; // our own copy: the caller's array may change later
    if (all.length === 0) throw new Error("a timetable needs at least one class");
    all.forEach((earlier, i) => {
      const later = all.slice(i + 1).find((s) => sessionsClash(s, earlier));
      if (later) throw new Error(`${later.title} clashes with ${earlier.title}`);
    });
    this.sessions = all;
  }

  on(day: string): Session[] {
    return this.sessions.filter((s) => s.day === day).sort((a, b) => a.slot.start - b.slot.start);
  }

  get size(): number {
    return this.sessions.length;
  }
}

type SessionText = Readonly<{ title: string; room: string; day: string; slot: string; tutor: string }>;

class TimetableBuilder {
  // Collects classes one at a time, and reports a clash on the line that caused it.
  private readonly draft: Session[] = [];

  add(text: SessionText): this {
    const session: Session = { ...text, slot: TimeSlot.parse(text.slot) };
    const other = this.draft.find((s) => sessionsClash(session, s));
    if (other) throw new Error(`${text.title} clashes with ${other.title}`);
    this.draft.push(session);
    return this;
  }

  build(): Timetable {
    return new Timetable(this.draft);
  }
}
```

`Session` is a value. Two sessions clash when they fall on the same day, their slots overlap, and they share the room or the tutor. In TypeScript it is a read-only type rather than a class, because it has no rules of its own; its slot is already a checked `TimeSlot`.

`Timetable` holds the finished term, and its constructor is the real guarantee. It checks every pair of sessions (for thirty classes, 435 pairs, which takes no time) and refuses an empty term. It must check even though the builder already has, because anyone can call the constructor directly, such as a test or the code that reloads last year's term. It also copies the sessions into its own tuple. If it kept the caller's list, the caller could append a clashing session afterwards, unchecked. That copy is called a *defensive copy*.

`TimetableBuilder` holds the changeable draft. `add` takes text as typed, parses the slot, checks the new session against the draft, and raises at once, naming both classes; it returns the builder, so calls can be chained. `build` hands the draft to the timetable's constructor. Even `add` takes named arguments, because five strings in a row is exactly where a room and a tutor get swapped.

Here is the secretary's Tuesday, entered line by line.

| Step | Call | Result |
| --- | --- | --- |
| 1 | Yoga, small hall, tue, 18:00-19:00, Ines | accepted |
| 2 | Choir, main hall, tue, 18:00-20:00, Bram | accepted: another room and another tutor |
| 3 | Pottery, small hall, tue, 18:30-20:00, Wen | refused: "Pottery clashes with Yoga", the same room from 18:30 |
| 4 | Pottery, small hall, tue, 19:00-20:30, Wen | accepted: starts as Yoga ends |
| 5 | Life drawing, studio, tue, 19:30-21:00, Bram | refused: "Life drawing clashes with Choir", Bram is still singing |
| 6 | Life drawing, studio, wed, 19:30-21:00, Bram | accepted |
| 7 | `build()` | a timetable of four classes; Tuesday lists Yoga, Choir, Pottery |

The refusals at steps 3 and 5 leave the draft untouched, because `add` checks before it appends. After step 7, further calls to `add` change only the draft; the timetable already built keeps its own copy.

![The builder's draft list grows one checked class at a time; build hands it to the Timetable constructor, which checks again and keeps its own frozen copy](07-builder.svg)
<p align="center">Figure 3: the changeable draft lives in the builder; the timetable is checked as a whole and never changes</p>

Compare the hire request: its nine settings are independent, so a `HireRequestBuilder` would have added a class and nothing else. In languages without named arguments, such as Java, builders are also used just to make long calls readable; Python and TypeScript rarely need that.

You may also meet builders whose *type* changes as they go. The first step returns an object that has only the method for the second, and so on, until the last one offers `build`:

```text
interface NeedsRoom { room(name: string): NeedsSlot }
interface NeedsSlot { slot(slot: TimeSlot): NeedsGroup }
interface NeedsGroup { group(name: string): Ready }
interface Ready { build(): HireRequest }
```

Forget the slot, and the call does not compile, because `build` is not there yet. It is a neat idea for a language that has neither named arguments nor required fields in an options object. TypeScript has the latter: leave `slot` out of the call to `new HireRequest({ … })` and the compiler names it. The staged version also forces an order on the caller, so use it only where the order means something, as it will for the steps of the observatory.

## Version two: every problem at once

What you have so far is version one, and the secretary uses it herself. Now the groups want to send their requests from the website.

**Interviewer:** The form is live, and we have a complaint already. A man from the chess club gave up after six attempts.
**Candidate:** What happened to him?
**Interviewer:** He pressed Send, and it said the time was wrong. He corrected the time, and it said the number of people was missing. Then it was the chairs.
**Candidate:** So it told him one thing for each attempt, because a constructor stops at the first thing it dislikes.
**Interviewer:** Can't you make the constructor collect them all?
**Candidate:** I'd rather not. Who sees the constructor's message, usually?
**Interviewer:** Programmers.
**Candidate:** They have one mistake at a time, and they want it where it happens. The man with the form has five, and wants a list. Those are two jobs.

The way to do both is to read the form in two layers. The first layer takes each field alone and turns text into a value. Fields do not depend on each other here, so every field can be tried, and every problem can be noted under its own name. The second layer is the constructor, which is given values and checks what only it knows. It runs when the first layer has nothing to complain about.

### Python
```python
class Refused(ValueError):
    """Everything that is wrong with a form, as a dict from field to reason."""

    def __init__(self, problems):
        super().__init__("; ".join(f"{field}: {reason}" for field, reason in problems.items()))
        self.problems = problems


def whole_number(text):
    if re.fullmatch(r"[0-9]{1,6}", text) is None:
        raise ValueError(f"write a number in digits, not {text!r}")
    return int(text)


def yes_or_no(text):
    if text not in ("yes", "no"):
        raise ValueError(f"yes or no, not {text!r}")
    return text == "yes"


def layout_of(text):
    if text not in LAYOUTS:
        raise ValueError(f"one of {', '.join(LAYOUTS)}, not {text!r}")
    return text


HIRE_FORM = {  # field -> how to read it, and whether it must be filled in
    "room": (str, True), "slot": (TimeSlot.parse, True), "group": (str, True), "people": (whole_number, True),
    "chairs": (layout_of, False), "projector": (yes_or_no, False), "tea_urn": (yes_or_no, False),
    "step_free": (yes_or_no, False), "notes": (str, False),
}


def read_request(form):
    """Text from a form in, a HireRequest out, or Refused with every problem that could be found."""
    given, problems = {}, {field: "this form has no such field" for field in form if field not in HIRE_FORM}
    for field, (read, needed) in HIRE_FORM.items():
        text = form.get(field, "").strip()
        if not text:
            if needed:
                problems[field] = "please fill this in"
            continue  # an empty optional field is not passed on, so the constructor's default holds
        try:
            given[field] = read(text)
        except ValueError as error:
            problems[field] = str(error)
    if problems:
        raise Refused(problems)
    try:
        return HireRequest(**given)
    except ValueError as error:
        raise Refused({"request": str(error)}) from error
```

### TypeScript
```typescript
type Reading<T> =
  | Readonly<{ ok: true; value: T }>
  | Readonly<{ ok: false; problems: ReadonlyMap<string, string> }>; // from field to reason

const reasonOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

function wholeNumber(text: string): number {
  if (!/^\d{1,6}$/.test(text)) throw new RangeError(`write a number in digits, not "${text}"`);
  return Number(text);
}

function yesOrNo(text: string): boolean {
  if (text !== "yes" && text !== "no") throw new RangeError(`yes or no, not "${text}"`);
  return text === "yes";
}

function layoutOf(text: string): Layout {
  const layout = LAYOUTS.find((name) => name === text);
  if (layout === undefined) throw new RangeError(`one of ${LAYOUTS.join(", ")}, not "${text}"`);
  return layout;
}

class FormReader {
  // Reads text fields one at a time and remembers every problem.
  readonly problems = new Map<string, string>();
  private readonly unread: Map<string, string>;

  constructor(form: Readonly<Record<string, string>>) {
    this.unread = new Map(Object.entries(form));
  }

  optional<T>(field: string, how: (text: string) => T): T | undefined {
    const text = (this.unread.get(field) ?? "").trim();
    this.unread.delete(field);
    if (text === "") return undefined;
    try {
      return how(text);
    } catch (error) {
      this.problems.set(field, reasonOf(error));
      return undefined;
    }
  }

  needed<T>(field: string, how: (text: string) => T): T | undefined {
    const empty = (this.unread.get(field) ?? "").trim() === "";
    if (empty) this.problems.set(field, "please fill this in");
    return this.optional(field, how);
  }

  finish(): ReadonlyMap<string, string> {
    for (const field of this.unread.keys()) this.problems.set(field, "this form has no such field");
    return this.problems;
  }
}

function readRequest(form: Readonly<Record<string, string>>): Reading<HireRequest> {
  const reader = new FormReader(form);
  const room = reader.needed("room", String);
  const slot = reader.needed("slot", TimeSlot.parse);
  const group = reader.needed("group", String);
  const people = reader.needed("people", wholeNumber);
  const extras = {
    chairs: reader.optional("chairs", layoutOf),
    projector: reader.optional("projector", yesOrNo),
    teaUrn: reader.optional("tea_urn", yesOrNo),
    stepFree: reader.optional("step_free", yesOrNo),
    notes: reader.optional("notes", String),
  };
  const problems = reader.finish();
  if (problems.size > 0 || !room || !slot || !group || people === undefined) return { ok: false, problems };
  try {
    return { ok: true, value: new HireRequest({ room, slot, group, people, ...extras }) };
  } catch (error) {
    return { ok: false, problems: new Map([["request", reasonOf(error)]]) };
  }
}
```

Here is a form with five things wrong, and what comes back.

| Field | Typed | Problem reported |
| --- | --- | --- |
| slot | `18:00-17:30` | not a valid slot: 1080 to 1050 |
| group | one space | please fill this in |
| people | `thirty` | write a number in digits, not 'thirty' |
| chairs | `circel` | one of rows, circle, none, not 'circel' |
| teaurn | `yes` | this form has no such field |

The last row is not the visitor's fault. Somebody misspelt a field in the page, and without that check the choir would have stood in the kitchen waiting for an urn that nobody had read about. A reader that ignores what it does not know turns a programmer's typing error into a customer's missing tea.

Four decisions are hidden in these forty lines.

**The rule about people is written once.** `whole_number` decides what a number looks like. That a hire needs at least one person is the constructor's rule, and the form does not repeat it. Type 0 and the answer comes from the constructor, under the name `request`, since the constructor does not know which box on which screen it is talking about. The price is that a visitor may need a second round, for a rule about the whole, after all the single fields are right.

**An empty optional field is left out, not filled in.** It would be easy to write `chairs = form.get("chairs") or "rows"`. Then the default would live in two places, and one of them would be forgotten on the day it changes. By passing nothing, the form leaves the decision where it was made. "One field more", later in this chapter, shows how much trouble a wandering default can cause.

**What is refused stays a refusal.** `read_request` does not hand back a request with holes in it plus a list of remarks. Either there is a complete `HireRequest`, or there is a list and nothing else, so nobody can take the one and overlook the other.

**The two languages say it differently.** Python raises `Refused`, which carries the dictionary. The TypeScript version *returns* a value of type `Reading`, either `{ ok: true, value }` or `{ ok: false, problems }`, and until the caller has looked at `ok`, the compiler will not let her touch `value`. TypeScript cannot express in a type which errors a function throws, so an outcome that callers are expected to handle is better returned. A form with mistakes in it is such an outcome: it is Tuesday, and nothing is broken. Keep throwing for the case where the *program* is wrong.

### Where the sentences live

The messages could be kinder. "1080 to 1050" means something to you and nothing to the chess club. But look at where the sentence would be changed: in one place, for the form, the import and the telephone clerk's screen alike.

If the hall wants its website in two languages, take one step further and let the problem be data: `{"slot": ("not-a-slot", "18:00-17:30")}`, a short code with the text that caused it. The page turns the code into a sentence in the visitor's language, and the log keeps the code, which can be counted. "How many visitors stumble over the time box?" is then a question with an answer. Do not start there. A program with one language and one form gains nothing from codes except a second file to keep in step.

## Version three: an evening that ends on Sunday

**Interviewer:** From October the hall has a licence until one in the morning on Saturdays. The barn dance runs from 20:00 to 01:00.
**Candidate:** `TimeSlot` refuses that. A slot has to end by midnight.
**Interviewer:** It's one comparison. Allow 25:00.

It *is* one comparison: replace `DAY` in the check by 26 hours, and `TimeSlot(1200, 1500)` exists. Count what it breaks before you do it. `str` prints `20:00-25:00` on the poster. Every function that accepted a `TimeSlot` because it lay within one day has lost that promise, and nobody is told. The worst is what does *not* complain: the cleaners have the main hall on Sunday from 00:30 to 02:00, minutes 30 to 120. The dance is filed under Saturday, minutes 1200 to 1500. Different days, different numbers, no clash. At half past midnight the cleaners switch the lights on.

A rule that many functions rely on cannot be loosened in one place. What the hall needs is a second kind of value, with its own rule, which can be *turned into* the first kind wherever days matter.

### Python
```python
from datetime import date, timedelta


@dataclass(frozen=True)
class LateSlot:
    """An evening that runs past midnight: a start and a length. Anything shorter is a TimeSlot."""
    start: int    # minutes after midnight
    minutes: int

    def __post_init__(self):
        for value in (self.start, self.minutes):
            if type(value) is not int:
                raise TypeError(f"minutes must be whole numbers, not {value!r}")
        if not 0 <= self.start < DAY or not 0 < self.minutes < DAY:
            raise ValueError(f"not a valid late slot: {self.minutes} minutes from {self.start}")
        if self.start + self.minutes <= DAY:
            raise ValueError("this ends by midnight, so it is an ordinary TimeSlot")

    @classmethod
    def parse(cls, text):
        """Read "20:00-01:00", where the second time is on the next day."""
        start, dash, end = text.partition("-")
        if not dash:
            raise ValueError(f"not a valid late slot: {text}")
        begins, ends = minutes_of(start), minutes_of(end)
        if ends >= begins:
            raise ValueError(f"{text} does not run past midnight")
        return cls(begins, DAY - begins + ends)

    def length(self):
        return self.minutes

    def days_from(self, on):
        rest = self.start + self.minutes - DAY
        return [(on, TimeSlot(self.start, DAY)), (on + timedelta(days=1), TimeSlot(0, rest))]

    def __str__(self):
        return f"{clock_of(self.start)}-{clock_of(self.start + self.minutes - DAY)} next day"


def overlap(first, first_on, second, second_on):
    """Do two slots, each beginning on its own date, share a minute?"""
    return any(day == other_day and part.clashes_with(other_part)
               for day, part in first.days_from(first_on)
               for other_day, other_part in second.days_from(second_on))
```

### TypeScript
```typescript
type CalendarDay = string & { readonly brand: "CalendarDay" }; // such as "2026-10-03"
type DayPart = readonly [on: CalendarDay, part: TimeSlot];

interface Slot {
  daysFrom(on: CalendarDay): readonly DayPart[];
  length(): number;
  toString(): string;
}

function calendarDay(text: string): CalendarDay {
  const at = new Date(`${text}T00:00:00Z`);
  if (Number.isNaN(at.getTime()) || at.toISOString().slice(0, 10) !== text) throw new RangeError(`not a date: ${text}`);
  return text as CalendarDay;
}

function daysLater(on: CalendarDay, days: number): CalendarDay {
  const at = new Date(`${on}T00:00:00Z`);
  at.setUTCDate(at.getUTCDate() + days);
  return calendarDay(at.toISOString().slice(0, 10));
}

class LateSlot implements Slot {
  // An evening that runs past midnight: a start and a length. Anything shorter is a TimeSlot.
  readonly start: number; // minutes after midnight
  readonly minutes: number;

  constructor(start: number, minutes: number) {
    if (!Number.isInteger(start) || !Number.isInteger(minutes)) throw new TypeError("minutes must be whole numbers");
    if (!(0 <= start && start < DAY && 0 < minutes && minutes < DAY)) {
      throw new RangeError(`not a valid late slot: ${minutes} minutes from ${start}`);
    }
    if (start + minutes <= DAY) throw new RangeError("this ends by midnight, so it is an ordinary TimeSlot");
    this.start = start;
    this.minutes = minutes;
    Object.freeze(this);
  }

  /** Read "20:00-01:00", where the second time is on the next day. */
  static parse(text: string): LateSlot {
    const parts = text.split("-");
    if (parts.length !== 2) throw new RangeError(`not a valid late slot: ${text}`);
    const [begins, ends] = [minutesOf(parts[0]), minutesOf(parts[1])];
    if (ends >= begins) throw new RangeError(`${text} does not run past midnight`);
    return new LateSlot(begins, DAY - begins + ends);
  }

  length(): number {
    return this.minutes;
  }

  daysFrom(on: CalendarDay): readonly DayPart[] {
    const rest = this.start + this.minutes - DAY;
    return [[on, new TimeSlot(this.start, DAY)], [daysLater(on, 1), new TimeSlot(0, rest)]];
  }

  toString(): string {
    return `${clockOf(this.start)}-${clockOf(this.start + this.minutes - DAY)} next day`;
  }
}

/** Do two slots, each beginning on its own date, share a minute? */
const overlap = (first: Slot, firstOn: CalendarDay, second: Slot, secondOn: CalendarDay): boolean =>
  first.daysFrom(firstOn).some(([day, part]) =>
    second.daysFrom(secondOn).some(([otherDay, otherPart]) => day === otherDay && part.clashesWith(otherPart)));
```

A `LateSlot` holds a start and a length, which never needs a time like 25:00. Its `days_from` answers the one question that a calendar has to ask: starting on this date, which part of which day do you take? For the dance on 3 October 2026, a Saturday, the answer is 20:00 to 24:00 on the 3rd and 00:00 to 01:00 on the 4th. Both parts are ordinary `TimeSlot` values, checked by the ordinary constructor. An ordinary slot answers the same question with a single part, which is why `TimeSlot` had that dull little method from the beginning. `overlap` compares the parts that fall on the same day, and all the arithmetic about clashes is still done by `clashes_with`.

![Above, the dance as one late slot is split into a Saturday part and a Sunday part, and the Sunday part shares thirty minutes with the cleaners; below, a stretched time slot filed under Saturday never meets the cleaners' slot filed under Sunday](07-late-slot.svg)
<p align="center">Figure 4: the split puts the last hour of the dance on the day where it can be compared</p>

### One value, one spelling

The constructor refuses a late slot that ends at midnight or before. That looks petty. Why shouldn't `LateSlot(1200, 240)` be allowed, when it is a perfectly clear evening from 20:00 to 24:00?

Because `TimeSlot(1200, 1440)` is the same evening, and the two would not be equal. Every comparison, every set, every "has this changed?" on the screen would have to know that some evenings have two spellings. If a thing can be written in two ways, choose one, and let the constructor refuse the other. The lens laboratory later in this chapter has the same problem in a form that cannot be solved by refusing.

### Do not guess which one was meant

With two kinds of slot it is tempting to write a reader that takes either: if the end is later than the start, make a `TimeSlot`, otherwise a `LateSlot`. It is three lines and it handles everything. It also handles `11:00-09:30`, which someone typed when she meant `09:30-11:00`, and quietly books the studio for twenty-two and a half hours.

A strict reader could refuse that line. The helpful one cannot, since *every* pair of times now means something. So the website keeps `TimeSlot.parse`, and offers a box that says "runs past midnight"; only when it is ticked does the form use `LateSlot.parse`. The visitor says which kind she means, and a slip in the times is a slip again.

Compare that with `slot_from_text`, which you will meet when requests are stored. It does choose by looking at the text, because there the text was written by the program itself, with the words "next day" added for this purpose. Choosing a class by its input is safe when the input was made to be told apart.

One question the split leaves open: whose evening is it? The dance's last hour is on Sunday's page of the calendar, but it is charged at Saturday's price and belongs in Saturday's takings. So keep the date on which the hire *began*, and use the parts only for finding clashes. What happens to an evening on the night when the clocks change is worked through in Chapter 4, Rules You Can Swap.

## Version four: a number to read over the phone

A hire needs an identity. The groups telephone about their bookings, usually from a corridor, and what they read out is written down by hand.

The old system used the row number from the database. 4071 is short, but almost every number near it is also a hire. Say 4017 instead, and the secretary has the wrong choir on the screen, with nothing to warn her. A UUID practically never collides, and nobody will read thirty-six characters aloud. So design one for the purpose.

Start with the symbols. Leave out 0 and O, and 1, I and L, which people mistake for each other in handwriting, and 31 are left: eight digits and twenty-three letters. Five of them give $31^5 = 28{,}629{,}151$ numbers. Then add a sixth, a *check symbol*, that depends on the other five, so that a slip can be noticed without looking anything up.

### Python
```python
SYMBOLS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"  # 31 of them: no 0, 1, I, L or O
WEIGHTS = (2, 3, 4, 5, 6, 1)  # one for each place; the last belongs to the check symbol


def weighed(text):
    return sum(weight * SYMBOLS.index(symbol) for weight, symbol in zip(WEIGHTS, text)) % len(SYMBOLS)


@dataclass(frozen=True)
class HireNumber:
    text: str  # five symbols and a check symbol

    def __post_init__(self):
        if len(self.text) != len(WEIGHTS):
            raise ValueError(f"a hire number has six symbols, not {len(self.text)}")
        for symbol in self.text:
            if symbol not in SYMBOLS:
                raise ValueError(f"a hire number never contains {symbol!r}")
        if weighed(self.text) != 0:
            raise ValueError(f"{self}: one symbol is wrong, or two have changed places")

    @classmethod
    def parse(cls, typed):
        """As somebody reads it out or types it: small letters, spaces and dashes are all right."""
        return cls(re.sub(r"[ -]", "", typed).upper())

    @classmethod
    def with_check(cls, five):
        """Add the check symbol that makes the weighed sum come out at zero."""
        return cls(five + SYMBOLS[-weighed(five) % len(SYMBOLS)])

    @classmethod
    def mint(cls, choose, taken):
        """A number that is not in `taken`. `choose` picks one symbol from a string."""
        for _ in range(100):
            number = cls.with_check("".join(choose(SYMBOLS) for _ in range(5)))
            if number not in taken:
                return number
        raise RuntimeError("no free number in 100 tries: is the source of chance broken?")

    def __str__(self):
        return f"{self.text[:3]}-{self.text[3:]}"
```

### TypeScript
```typescript
const SYMBOLS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // 31 of them: no 0, 1, I, L or O
const WEIGHTS = [2, 3, 4, 5, 6, 1] as const; // one for each place; the last belongs to the check symbol

const weighed = (text: string): number =>
  [...text].reduce((sum, symbol, i) => sum + WEIGHTS[i] * SYMBOLS.indexOf(symbol), 0) % SYMBOLS.length;

class HireNumber {
  readonly text: string; // five symbols and a check symbol

  constructor(text: string) {
    const symbols = [...text];
    if (symbols.length !== WEIGHTS.length) throw new RangeError(`a hire number has six symbols, not ${symbols.length}`);
    const stranger = symbols.find((symbol) => !SYMBOLS.includes(symbol));
    if (stranger !== undefined) throw new RangeError(`a hire number never contains "${stranger}"`);
    this.text = text;
    if (weighed(text) !== 0) throw new RangeError(`${this}: one symbol is wrong, or two have changed places`);
    Object.freeze(this);
  }

  /** As somebody reads it out or types it: small letters, spaces and dashes are all right. */
  static parse(typed: string): HireNumber {
    return new HireNumber(typed.replace(/[ -]/g, "").toUpperCase());
  }

  /** Add the check symbol that makes the weighed sum come out at zero. */
  static withCheck(five: string): HireNumber {
    return new HireNumber(five + SYMBOLS[(SYMBOLS.length - weighed(five)) % SYMBOLS.length]);
  }

  /** A number that is not taken. `choose` picks one symbol from a string. */
  static mint(choose: (symbols: string) => string, isTaken: (number: HireNumber) => boolean): HireNumber {
    for (let attempt = 0; attempt < 100; attempt++) {
      const number = HireNumber.withCheck(Array.from({ length: 5 }, () => choose(SYMBOLS)).join(""));
      if (!isTaken(number)) return number;
    }
    throw new Error("no free number in 100 tries: is the source of chance broken?");
  }

  toString(): string {
    return `${this.text.slice(0, 3)}-${this.text.slice(3)}`;
  }
}
```

Each symbol stands for a value from 0 to 30. Multiply the value in each place by the weight of that place, add up, and divide by 31. For a proper number the remainder is 0, and `with_check` chooses the last symbol to make it so.

![The number 7KQ-4MJ with each symbol's value and weight adds up to 279, nine times 31; with K and Q swapped the sum is 275, which leaves 27](07-weighed.svg)
<p align="center">Figure 5: a swap changes the sum, because the two places have different weights</p>

### Which slips does it catch?

All single wrong symbols, and all swaps of two different symbols, wherever they are. That is a strong claim, and it has a short proof.

Suppose one symbol is misread, so that the value in some place changes by $d$. The sum changes by $w \cdot d$, where $w$ is the weight of that place. Both $w$ and $d$ lie between 1 and 30 in size, and 31 is a *prime* number: a product is only a multiple of a prime if one of its factors is. So $w \cdot d$ is not a multiple of 31, and the remainder is no longer 0.

Suppose instead that the values $a$ and $b$, in places with weights $w$ and $v$, change places. The sum was $wa + vb$ and becomes $wb + va$. The difference is $(w - v)(a - b)$. The weights are different and so are the symbols, so neither factor is 0; each is less than 31 in size; and once more a product of two such numbers cannot be a multiple of 31.

Each part of the argument names something that would break it. You can take the parts away one at a time and count, over every place and every pair of symbols, what gets through:

```python
def slips_missed(size, weights):
    """For a weighed sum modulo `size`: the share of single slips, and of swaps, that it cannot see."""
    places = range(len(weights))
    gaps = [a - b for a in range(size) for b in range(size) if a != b]  # how far apart two symbols can be
    single = [weights[i] * gap % size == 0 for i in places for gap in gaps]
    swaps = [(weights[i] - weights[j]) * gap % size == 0 for i in places for j in places if i < j for gap in gaps]
    return sum(single) / len(single), sum(swaps) / len(swaps)


def chance_of_a_repeat(drawn, size=31 ** 5):
    """The chance that `drawn` random numbers out of `size` are not all different."""
    different = 1.0
    for already in range(drawn):
        different *= 1 - already / size
    return 1 - different
```

| Symbols | Weights | Single slips missed | Swaps missed | What is wrong |
| --- | --- | --- | --- | --- |
| 31 | 2, 3, 4, 5, 6, 1 | none | none | |
| 31 | 1, 1, 1, 1, 1, 1 | none | all | a plain sum does not care about order |
| 31 | 2, 3, 4, 5, 2, 1 | none | 6.7% | two places share the weight 2 |
| 32 | 2, 3, 4, 5, 6, 1 | 2.7% | 2.2% | 32 is not prime: weight 4 times a gap of 8 is 32 |

The third row is the one to be afraid of. Somebody changes a 6 to a 2, every test with a wrong symbol still passes, and one pair of places out of fifteen has lost its protection.

If *two* symbols are wrong at once, about one slip in thirty gets through, since the remainder is then as good as random. The check symbol is there for the ordinary mistakes, and a single check symbol cannot do more. The old ten-digit ISBN on the back of books worked on the same principle with weights from 10 down to 1 and the prime 11, and had to use an X for the tenth value.

### Drawing the numbers

`mint` draws five symbols at random. It could have counted upwards, which never repeats itself. But consecutive numbers tell everyone how many hires there are, and let a curious person try the next one. Random numbers do neither. They can repeat, however, and sooner than most people expect.

The hall makes about 2,000 hires a year. With 28.6 million numbers to choose from, that sounds safe. The chance that two hires in one year draw the same number is 6.7%. After about 6,300 hires, a little over three years, it is an even bet, and after ten years, at 20,000, it is 99.9%. What counts is not the number of hires but the number of *pairs* of hires, and that grows with the square. So `mint` is told which numbers are taken, and draws again if it has to. A UUID of the random kind has 122 random bits, and can leave the question out.

The loop gives up after 100 attempts. With a sound source of chance it rarely makes a second one. If it fails a hundred times, then the source is broken, and a loop without a limit would turn that into a program that hangs. The source of chance is handed in, as `choose`. The real program passes `secrets.choice`, whose choices cannot be predicted from earlier ones, and a test passes a seeded generator, or a list of symbols that forces a repeat.

### When the numbers run short

One day five symbols may be too few, or the hall may want its numbers to be eight long. Nothing already printed can be changed: a number is an identity, and it is on invoices, in letters and in people's diaries. So the class will have to accept both lengths for as long as old numbers are in use, and mint only the new. That is easy if the length tells them apart, and it needs eight weights that are all different and all between 1 and 30, with a 1 at the end. What must not be done is to give the old length new weights. Nearly every number in circulation would fail its own check.

### Reading it back

One more thing to notice about `parse`. It accepts small letters, spaces and dashes, and it does not correct an O to a 0, since neither can occur. It says that a hire number never contains an O. The caller looks again and finds a Q.

## Version five: every Thursday until Christmas

The Thursday choir wants the small hall from 18:00 to 20:00, each week from 1 October to 17 December 2026, but not on 29 October, which is half-term. That is one wish and eleven hires. Three things have to be made: the plan that says which dates, the hires, and the ledger they go into.

### The plan

### Python
```python
@dataclass(frozen=True)
class Once:
    on: date

    def dates(self):
        return (self.on,)


@dataclass(frozen=True)
class Weekly:
    first: date
    last: date  # nothing after this day
    skip: frozenset = frozenset()

    def __post_init__(self):
        object.__setattr__(self, "skip", frozenset(self.skip))  # our own copy, and one that is frozen too
        if self.last < self.first:
            raise ValueError("the last date is before the first")
        strangers = self.skip.difference(self._every_week())
        if strangers:
            raise ValueError(f"{min(strangers)} cannot be skipped: it is not one of the dates")
        if not self.dates():
            raise ValueError("every date has been skipped")

    def _every_week(self):
        return [self.first + timedelta(weeks=n) for n in range((self.last - self.first).days // 7 + 1)]

    def dates(self):
        return tuple(day for day in self._every_week() if day not in self.skip)


def plan_from_row(row):
    """The one place that knows which `kind` belongs to which class."""
    if row["kind"] == "once":
        return Once(date.fromisoformat(row["on"]))
    if row["kind"] == "weekly":
        skip = map(date.fromisoformat, row.get("skip", ()))
        return Weekly(date.fromisoformat(row["first"]), date.fromisoformat(row["last"]), skip)
    raise ValueError(f"unknown kind of plan: {row['kind']!r}")
```

### TypeScript
```typescript
interface Plan {
  dates(): readonly CalendarDay[];
}

class Once implements Plan {
  readonly on: CalendarDay;
  constructor(on: CalendarDay) {
    this.on = on;
  }
  dates(): readonly CalendarDay[] {
    return [this.on];
  }
}

class Weekly implements Plan {
  readonly first: CalendarDay;
  readonly last: CalendarDay; // nothing after this day
  private readonly skip: ReadonlySet<CalendarDay>;

  constructor(first: CalendarDay, last: CalendarDay, skip: Iterable<CalendarDay> = []) {
    this.first = first;
    this.last = last;
    this.skip = new Set(skip); // our own copy
    if (last < first) throw new RangeError("the last date is before the first");
    const every = new Set(this.everyWeek());
    const stranger = [...this.skip].sort().find((day) => !every.has(day));
    if (stranger !== undefined) throw new RangeError(`${stranger} cannot be skipped: it is not one of the dates`);
    if (this.dates().length === 0) throw new RangeError("every date has been skipped");
  }

  private everyWeek(): CalendarDay[] {
    const days: CalendarDay[] = [];
    for (let day = this.first; day <= this.last; day = daysLater(day, 7)) days.push(day);
    return days;
  }

  dates(): readonly CalendarDay[] {
    return this.everyWeek().filter((day) => !this.skip.has(day));
  }
}

type PlanRow = Readonly<{ kind: string; on?: string; first?: string; last?: string; skip?: readonly string[] }>;

/** The one place that knows which `kind` belongs to which class. */
function planFromRow(row: PlanRow): Plan {
  if (row.kind === "once") return new Once(calendarDay(row.on ?? ""));
  if (row.kind === "weekly") {
    return new Weekly(calendarDay(row.first ?? ""), calendarDay(row.last ?? ""), (row.skip ?? []).map(calendarDay));
  }
  throw new RangeError(`unknown kind of plan: "${row.kind}"`);
}
```

`Once` and `Weekly` are two values with the same single method. Whoever books only asks for `dates()`, and the exercise at the end adds "the last Friday of the month" without touching anything that is written here.

`Weekly` checks more than its order. A date to skip that is not one of the dates is refused, because it is nearly always a slip: somebody typed the 30th for the 29th, and if the program shrugged, the choir would find a locked door on the one evening and the caretaker an empty hall on the other. And a plan without any dates is refused for the reason that an empty timetable was.

Look at the first line of `__post_init__`. The caller may pass a list of dates to skip, and could change the list afterwards. So the plan makes its own frozen set. Inside a frozen dataclass an ordinary assignment is forbidden even to the class itself, and `object.__setattr__` is the accepted way around it. Use it here, before anybody else has seen the object, and nowhere else.

`plan_from_row` is the function that chooses the class, usually called a *simple factory*. The website stores a `kind` with each plan, and this function is the only place in the program that knows which kind goes with which class. It is worth having because the alternative is an `if kind == "weekly"` in the calendar, another in the invoices and a third in the reminder letters. For an unknown kind it raises an error. (Chapter 3, Parts Instead of Parents, discusses when to keep a row that you do not understand instead.)

### All of them or none

### Python
```python
class Hire:
    """A request that has been given a date and a number. The number is its identity."""

    def __init__(self, number, request, on):
        self._number, self.request, self.on = number, request, on

    @property
    def number(self):
        return self._number

    def __eq__(self, other):
        return isinstance(other, Hire) and self.number == other.number

    def __hash__(self):
        return hash(self.number)


class Ledger:
    """Every hire of one hall."""

    def __init__(self, choose):
        self._choose = choose  # picks a symbol for the numbers; `secrets.choice` in the real program
        self._hires = {}

    def __len__(self):
        return len(self._hires)

    def find(self, number):
        return self._hires.get(number)

    def in_the_way(self, request, on):
        """The hires that would clash with this request on this date."""
        return [hire for hire in self._hires.values() if hire.request.room == request.room
                and overlap(hire.request.slot, hire.on, request.slot, on)]

    def refusals(self, request, plan):
        """The dates that cannot be had, each with the group that has the room."""
        found = {}
        for on in plan.dates():
            hires = self.in_the_way(request, on)
            if hires:
                found[on] = hires[0].request.group
        return found

    def book(self, request, plan):
        """All the dates or none. Returns the new hires, in order of date."""
        refused = self.refusals(request, plan)
        if refused:
            raise ValueError("taken: " + ", ".join(f"{on} ({group})" for on, group in refused.items()))
        made = {}
        for on in plan.dates():
            number = HireNumber.mint(self._choose, self._hires.keys() | made.keys())
            made[number] = Hire(number, request, on)
        self._hires.update(made)  # nothing above this line has changed the ledger
        return list(made.values())
```

### TypeScript
```typescript
class Hire {
  // A request that has been given a date and a number. The number is its identity.
  readonly number: HireNumber;
  readonly request: HireRequest;
  readonly on: CalendarDay;

  constructor(number: HireNumber, request: HireRequest, on: CalendarDay) {
    this.number = number;
    this.request = request;
    this.on = on;
  }

  sameAs(other: Hire): boolean {
    return this.number.text === other.number.text;
  }
}

class Ledger {
  // Every hire of one hall.
  private readonly choose: (symbols: string) => string; // picks a symbol for the numbers
  private readonly hires = new Map<string, Hire>(); // by the text of the number

  constructor(choose: (symbols: string) => string) {
    this.choose = choose;
  }

  get size(): number {
    return this.hires.size;
  }

  find(number: HireNumber): Hire | undefined {
    return this.hires.get(number.text);
  }

  /** The hires that would clash with this request on this date. */
  inTheWay(request: HireRequest, on: CalendarDay): Hire[] {
    return [...this.hires.values()].filter(
      (hire) => hire.request.room === request.room && overlap(hire.request.slot, hire.on, request.slot, on),
    );
  }

  /** The dates that cannot be had, each with the group that has the room. */
  refusals(request: HireRequest, plan: Plan): Map<CalendarDay, string> {
    const found = new Map<CalendarDay, string>();
    for (const on of plan.dates()) {
      const [first] = this.inTheWay(request, on);
      if (first !== undefined) found.set(on, first.request.group);
    }
    return found;
  }

  /** All the dates or none. Returns the new hires, in order of date. */
  book(request: HireRequest, plan: Plan): Hire[] {
    const refused = this.refusals(request, plan);
    if (refused.size > 0) {
      throw new Error("taken: " + [...refused].map(([on, group]) => `${on} (${group})`).join(", "));
    }
    const made = new Map<string, Hire>();
    for (const on of plan.dates()) {
      const number = HireNumber.mint(this.choose, ({ text }) => this.hires.has(text) || made.has(text));
      made.set(number.text, new Hire(number, request, on));
    }
    for (const [text, hire] of made) this.hires.set(text, hire); // nothing above this line has changed the ledger
    return [...made.values()];
  }
}
```

`Hire` is the first entity in the program. It is a class with a number that cannot be replaced, and two hires are the same hire when their numbers match, whatever else has changed. In TypeScript the ledger's `Map` uses the *text* of the number as its key, because a map there compares objects by identity and would never find a number that somebody has just typed.

`book` is where eleven things have to be made at once. Suppose it simply looped over the dates, checking and storing one at a time. The blood donors have had the small hall on 12 November, from 14:00 to 19:00, since the spring. The loop would store five hires, meet the donors at the sixth, and raise an error. The secretary sees an error and concludes that nothing was booked. The choir has five Thursdays that nobody knows about.

![Twelve Thursdays from 1 October to 17 December in a row; 29 October is skipped, 12 November is taken by the blood donors](07-weekly.svg)
<p align="center">Figure 6: one wish, twelve Thursdays, two exceptions of different kinds</p>

So `book` works in three stages, and the order matters more than the code. First it asks for every refusal. Then it makes every hire, in a dictionary of its own, where a failure hurts nobody. Then it puts them all into the ledger in one step that has nothing left to check. Anything that can go wrong goes wrong before the last line. The new numbers are checked against the ledger *and* against the ones made a moment ago, or a repeat within one series would replace a hire without a word.

With a database, the last step is a transaction, and between the first stage and the last another clerk may have booked the room. That needs a lock or a rule in the database, which Chapter 1 works through with two hands on the last bike. The shape stays: look, prepare, then commit in one step.

What should the *secretary* see? "Taken" is an answer for a program. She needs the choice: ask for another room on that evening, or leave the date out. That is why `refusals` is a method of its own, and returns the dates with the groups that hold them. Her screen shows "11 dates, one is taken by the blood donors", and offers both. If she leaves it out, she sends a new plan that skips the 12th as well, and gets ten hires. The ledger never decides to skip a date by itself. A program that silently delivers ten evenings to someone who asked for eleven has made a promise in the hall's name.

## One of something

Sometimes there should be only one, such as a pool of connections. Create one when the program starts and pass it to whatever needs it. A global that anyone can reach is quicker to write, but it hides who depends on it, and tests begin to affect each other.

The global version is the *Singleton* pattern, in which a class makes sure of its own uniqueness:

```text
class Ledger:
    _instance = None

    @classmethod
    def instance(cls):
        if cls._instance is None:
            cls._instance = Ledger()
        return cls._instance
```

It works on the first day; the costs arrive later. *Tests affect each other*: one test books the small hall on Tuesday at 18:00, another checks that the hall is free on Tuesday evening, and the second fails whenever it happens to run after the first. *Dependencies become invisible*: a class that calls `Ledger.instance()` inside a method does not say so in its constructor. *"Only one" turns out to be false*: the association takes over a second hall, and every call to `Ledger.instance()` is now wrong. *Lazy creation can race*, as the end of this section shows.

The way out, which version six walks step by step, is to treat "exactly one" as a decision about how the program is put together, not as a property of the class. The composition root, described in Chapter 2, makes one ledger at start-up and passes it to every object that needs it. Tests make a fresh ledger each. The second hall gets a second ledger, and the class stays an ordinary class.

Python adds a twist: a module is created once per process, so an object made at module level is already a singleton, with the same costs. That is fine for things that never change, such as the compiled `CLOCK` pattern above. Sharing unchangeable things is always safe; sharing changeable state through a global is where the trouble starts.

### How long should an object live?

"Only one" is a special case of a broader question: how long should each object live?

| Lifetime | Examples at the hall | Made by |
| --- | --- | --- |
| One per program | the connection pool, the settings, the ledger | the composition root, at start-up |
| One per request | the signed-in user, the work of making one booking | the code that handles the request |
| One per use | a `TimeSlot`, a `HireRequest`, an amount of money | whoever needs it, whenever |

The mistake to watch for is an object that holds on to something that should die before it does. The hall's email service, made once at start-up, was handed the signed-in user the first time it was used, and kept that user, so every confirmation that day said "booked by Priya", the first person to log in. This is a *captive dependency*. The rule: an object may hold only things that live at least as long as it does. Pass short-lived things as method arguments, as in `send_confirmation(booking, booked_by)`.

![Three lifetimes on a timeline: one per program spans the run, one per request spans each request, one per use is brief; an arrow shows the email service wrongly holding the first request's user](07-lifetimes.svg)
<p align="center">Figure 7: hold things that live at least as long as you; the email service captured a user from the first request</p>

### Made twice, or never

Some things are slow to make, and the program would like to make them only when somebody asks. The obvious code is three lines, here for a pool of database connections:

```text
async function pool() {
  if (made === undefined) made = await connect();   // connect takes 300 ms
  return made;
}
```

Two requests arrive within those 300 milliseconds. The first finds nothing and starts to connect. The second finds nothing either, because the first has not finished, and connects as well. Both assign to `made`, and the pool that was assigned first is forgotten with its connections still open. JavaScript runs one piece of code at a time, and it does not help, since every `await` is a place where somebody else may have a turn. In Python with threads the switch can come between any two steps.

The gap is between looking and keeping. Close it, and the second caller has to wait for the first.

### Python
```python
import threading


class MadeOnce:
    """Makes its object when somebody first asks, once, however many threads ask."""

    def __init__(self, make):
        self._make, self._lock, self._made = make, threading.Lock(), []

    def get(self):
        with self._lock:
            if not self._made:
                self._made.append(self._make())  # a failure leaves the list empty, and the next caller tries again
            return self._made[0]
```

### TypeScript
```typescript
class MadeOnce<T> {
  // Makes its object when somebody first asks, once, however many callers are waiting.
  private readonly make: () => Promise<T>;
  private making: Promise<T> | undefined;

  constructor(make: () => Promise<T>) {
    this.make = make;
  }

  get(): Promise<T> {
    this.making ??= this.make().catch((error: unknown) => {
      this.making = undefined; // do not keep the failure for ever: the next caller tries again
      throw error;
    });
    return this.making;
  }
}
```

The Python version holds a lock while it looks, makes and keeps. The TypeScript version has no lock. It stores the *promise*, and it does so at once, before the connection exists. The second caller finds the promise and waits for the same one.

![On the left two callers both find nothing, both make a pool, and the first pool is forgotten; on the right the first caller keeps the promise at once and the second waits for it](07-made-twice.svg)
<p align="center">Figure 8: keep the act of making, and there is no moment at which the second caller can miss it</p>

Then there is the opposite fault. The database is restarted at four in the morning, and the first request after that gets an error. If the failed promise is kept, every later caller is handed the same old failure, and the program will say "no route" until somebody restarts it, with a healthy database beside it. So a failure must not be kept: the `catch` empties the slot and passes the error on, and in Python the list simply stays empty. The next one to ask starts afresh. Those who were already waiting differ. In TypeScript they hold the same promise and all hear of the one failure. In Python each of them gets the lock in turn and tries for itself, which is a long queue if a failure takes thirty seconds to show.

If you can make the thing at start-up, do that instead. A program that cannot reach its database should say so at eight in the morning to the person who started it, and not at eleven to the first customer.

## Version six: the second hall

In January 2027 the association takes over the chapel hall. The new ledger is ready for that, since `Ledger` is an ordinary class and nothing stops you from making two. But the new program is not live yet. The old one is, it has a global in the middle, and it must serve two halls by January.

Here is its heart, shortened. In the old days a room was let to one group for a whole evening.

### Python
```python
class GlobalLedger:
    """The old system's ledger. The class itself makes sure that there is only one."""
    _instance = None

    def __init__(self):
        self.entries = []  # (day, room, group, minutes); a room is let once in an evening

    @classmethod
    def instance(cls):
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def __len__(self):
        return len(self.entries)


def take_booking(day, room, group, minutes):
    ledger = GlobalLedger.instance()
    if any(entry[:2] == (day, room) for entry in ledger.entries):
        raise ValueError(f"the {room} is taken on {day}")
    ledger.entries.append((day, room, group, minutes))


def evening_sheet(day):
    """What the caretaker finds on the door."""
    entries = GlobalLedger.instance().entries
    return [f"{room}: {group}" for on, room, group, _ in entries if on == day] or ["nobody tonight"]


def minutes_to_invoice(group):
    return sum(minutes for _, _, who, minutes in GlobalLedger.instance().entries if who == group)
```

### TypeScript
```typescript
type Entry = Readonly<{ day: string; room: string; group: string; minutes: number }>;

class GlobalLedger {
  // The old system's ledger. The class itself makes sure that there is only one.
  private static only: GlobalLedger | undefined;
  readonly entries: Entry[] = []; // a room is let once in an evening

  static instance(): GlobalLedger {
    GlobalLedger.only ??= new GlobalLedger();
    return GlobalLedger.only;
  }
}

function takeBooking(day: string, room: string, group: string, minutes: number): void {
  const { entries } = GlobalLedger.instance();
  if (entries.some((entry) => entry.day === day && entry.room === room)) {
    throw new Error(`the ${room} is taken on ${day}`);
  }
  entries.push({ day, room, group, minutes });
}

/** What the caretaker finds on the door. */
function eveningSheet(day: string): string[] {
  const tonight = GlobalLedger.instance().entries.filter((entry) => entry.day === day);
  return tonight.length > 0 ? tonight.map((entry) => `${entry.room}: ${entry.group}`) : ["nobody tonight"];
}

const minutesToInvoice = (group: string): number =>
  GlobalLedger.instance().entries.filter((entry) => entry.group === group).reduce((sum, entry) => sum + entry.minutes, 0);
```

Three functions, and none of them says in its first line that it needs a ledger. Before changing anything, write down what they do now. A small class puts them behind one door, and a script plays an ordinary week and records everything that comes out, the refusal included.

### Python
```python
class OldDesk:
    """The three old functions behind one door, so that old and new can be asked the same questions."""

    def take(self, *booking):
        take_booking(*booking)

    def sheet(self, day):
        return evening_sheet(day)

    def minutes(self, group):
        return minutes_to_invoice(group)


def a_week_at(desk):
    """Plays an ordinary week and writes down everything that comes out, refusals included."""
    said = []
    for booking in (("tue", "small hall", "yoga", 60), ("tue", "main hall", "choir", 120),
                    ("tue", "small hall", "pottery", 90), ("thu", "small hall", "choir", 90)):
        try:
            desk.take(*booking)
            said.append("ok")
        except ValueError as error:
            said.append(str(error))
    said += [desk.sheet(day) for day in ("tue", "wed", "thu")]
    said += [desk.minutes(group) for group in ("choir", "yoga", "pottery")]
    return said
```

### TypeScript
```typescript
interface Desk {
  take(day: string, room: string, group: string, minutes: number): void;
  sheet(day: string): string[];
  minutes(group: string): number;
}

// The three old functions behind one door, so that old and new can be asked the same questions.
const oldDesk: Desk = { take: takeBooking, sheet: eveningSheet, minutes: minutesToInvoice };

function aWeekAt(desk: Desk): (string | string[] | number)[] {
  // Plays an ordinary week and writes down everything that comes out, refusals included.
  const said: (string | string[] | number)[] = [];
  const bookings: (readonly [day: string, room: string, group: string, minutes: number])[] = [
    ["tue", "small hall", "yoga", 60], ["tue", "main hall", "choir", 120],
    ["tue", "small hall", "pottery", 90], ["thu", "small hall", "choir", 90],
  ];
  for (const booking of bookings) {
    try {
      desk.take(...booking);
      said.push("ok");
    } catch (error) {
      said.push(reasonOf(error));
    }
  }
  for (const day of ["tue", "wed", "thu"]) said.push(desk.sheet(day));
  for (const group of ["choir", "yoga", "pottery"]) said.push(desk.minutes(group));
  return said;
}
```

Play the week, keep the answers, and play it again to make sure:

```text
first run    ok   ok   the small hall is taken on tue   ok   ...
second run   the small hall is taken on tue   the main hall is taken on tue   ...
```

The second run is not a second week. The bookings of the first are still in the ledger, because the class made sure that there is only one. The old test suite had a remedy, a line that set `GlobalLedger._instance = None` before each test. It reaches into a private field, and it was missing in the two test files that failed "now and then", depending on the order in which they ran. That is a symptom worth remembering: a test that fails only in company is sharing something.

### Step one: let the ledger come in from outside

The first step gives each function a parameter that it did not have, with the old global as its default. No caller has to change.

```text
def take_booking(day, room, group, minutes, ledger=None):
    ledger = ledger or GlobalLedger.instance()
    ...
```

Run this in the old program, whose global has a week in it already, and give it a fresh ledger. The first answer is "the small hall is taken on tue". The new parameter seems to have no effect. It looks right. What is wrong with it?

The line asks whether `ledger` is *true*. `GlobalLedger` has a `__len__`, and Python takes an object with a length of zero for false. A new ledger is empty, so `or` throws it away and reaches for the global. The bug shows itself only for empty ledgers, which is to say in every test and on the first day of every new hall, and never while you try it out with data in it. Ask the question that you mean: `if ledger is None`. TypeScript does better here if you write a default parameter, which is used only when the argument is `undefined`, but `limit || 40` has the same hole for a limit of 0, and `??` closes it.

With the correction the pin passes, against the global and against a fresh ledger. The step can go live, and nothing is different for anybody.

### Step two: find everyone who still asks

Now callers can be moved one at a time to pass a ledger. To know when the last one has moved, let `instance()` write a line to the log with the name of the function that called it. In this story, after a day with all known callers moved, the log had one entry, at 17:00: a print job for the caretaker's sheet, started by the operating system's timer, which nobody had listed because nobody had looked outside the program. Searching the source finds callers in the source. Only running finds the rest. Leave the log line in for as long as the longest cycle in the system, here a month, because the invoice run is a caller too.

### Step three: make it an argument once

At this point three functions take the same last argument, and every caller passes the same object along. Things that always travel together want to be one thing, and functions that share their first argument are methods. So the ledger goes into a constructor.

### Python
```python
class PlainLedger:
    """The same ledger without the trick. How many there are is somebody else's business."""

    def __init__(self):
        self.entries = []

    def __len__(self):
        return len(self.entries)


class HallDesk:
    def __init__(self, ledger):
        self._ledger = ledger

    def take(self, day, room, group, minutes):
        if any(entry[:2] == (day, room) for entry in self._ledger.entries):
            raise ValueError(f"the {room} is taken on {day}")
        self._ledger.entries.append((day, room, group, minutes))

    def sheet(self, day):
        return [f"{room}: {group}" for on, room, group, _ in self._ledger.entries if on == day] or ["nobody tonight"]

    def minutes(self, group):
        return sum(minutes for _, _, who, minutes in self._ledger.entries if who == group)


def open_halls(names):
    """The composition root's part of the work: one ledger and one desk for each hall."""
    return {name: HallDesk(PlainLedger()) for name in names}


def minutes_everywhere(desks, group):
    return sum(desk.minutes(group) for desk in desks.values())
```

### TypeScript
```typescript
class PlainLedger {
  // The same ledger without the trick. How many there are is somebody else's business.
  readonly entries: Entry[] = [];
}

class HallDesk implements Desk {
  private readonly ledger: PlainLedger;

  constructor(ledger: PlainLedger) {
    this.ledger = ledger;
  }

  take(day: string, room: string, group: string, minutes: number): void {
    if (this.ledger.entries.some((entry) => entry.day === day && entry.room === room)) {
      throw new Error(`the ${room} is taken on ${day}`);
    }
    this.ledger.entries.push({ day, room, group, minutes });
  }

  sheet(day: string): string[] {
    const tonight = this.ledger.entries.filter((entry) => entry.day === day);
    return tonight.length > 0 ? tonight.map((entry) => `${entry.room}: ${entry.group}`) : ["nobody tonight"];
  }

  minutes(group: string): number {
    return this.ledger.entries.filter((entry) => entry.group === group).reduce((sum, entry) => sum + entry.minutes, 0);
  }
}

/** The composition root's part of the work: one ledger and one desk for each hall. */
const openHalls = (names: readonly string[]): ReadonlyMap<string, HallDesk> =>
  new Map(names.map((name) => [name, new HallDesk(new PlainLedger())]));

const minutesEverywhere = (desks: ReadonlyMap<string, HallDesk>, group: string): number =>
  [...desks.values()].reduce((sum, desk) => sum + desk.minutes(group), 0);
```

`HallDesk` has no default for its ledger. That is deliberate. The default was scaffolding: it allowed old and new callers to live side by side for a month. If it stays, the next piece of code that forgets the argument gets a ledger silently, and it will be the wrong hall's. `GlobalLedger` and the three functions are deleted in the same change, and with them the lines in the tests that reset a private field.

`PlainLedger` is what is left of the class when the trick has been taken out: a list. All that machinery, `_instance`, `instance()`, the check for `None`, had nothing to do with bookings.

### Step four: two of them

`open_halls` is the only new thing for the new year, and it is one line. Each hall gets a ledger and a desk, made by the composition root and handed to whoever needs them.

![Before: three functions and two tests all reach one global ledger from inside; after: a function at start-up makes a desk and a ledger for each hall, and a test makes its own](07-global.svg)
<p align="center">Figure 9: the number of ledgers has moved out of the class and into the one function that puts the program together</p>

Two questions came up which could not have been asked before. The choir now uses both halls: does it get one invoice or two? `minutes_everywhere` answers for one; that it had to be written at all shows that somebody must decide. And the desk's screen has to say *which* hall it is showing, because with two of them, the right booking in the wrong hall has become possible. Neither question is about ledgers. The single instance had been answering them by accident.

How long did it take? In lines, very little: the final version, second hall included, is a line shorter than the first. In days, most of the month was spent waiting for the log to stay empty. If the program had been given its ledger from the start, there would have been nothing to do.

## What each version cost

Counted from the Python listings, without blank lines.

| Version | New lines | Existing code edited |
| --- | --- | --- |
| one: slots, requests, timetable | 103 | |
| two: every problem at once | 41 | none |
| three: past midnight | 36 | `TimeSlot` gained `days_from`; `HireRequest` accepts anything that has it |
| four: hire numbers | 33 | none |
| five: series and the ledger | 74 | none |
| six: a second hall, in the old program | 22 | three functions became methods, one class lost its trick |

Version three is the instructive row. It is the only one that had to reach into a finished class, and the check in `HireRequest` is where it hurt: it said `isinstance(slot, TimeSlot)`, which names a class where it meant a promise. The listing near the start of this chapter already shows the corrected line, asking for the method `days_from`. In TypeScript the same correction was to write an interface, `Slot`, and ask for that. A constructor should insist on what it needs from its arguments and on nothing else, or it will be the first thing in the way when a second kind arrives.

What stayed unchanged is just as telling. `clashes_with` was written for the timetable, before anybody thought of a hire after midnight, and three versions later it still decides every clash in the program. That is what a value buys which cannot be wrong: other code can be built on it without looking inside.

## One lens, two spellings

The hall's values had one obvious way to be written. The next design has a value that arrives in two notations, both correct, and a mistake in it ends up on somebody's nose.

**Interviewer:** A workshop grinds spectacle lenses. Orders come from forty opticians, some by web form, some typed in from paper. Design the part that turns an order into something the machines can use.
**Candidate:** What does an order say about one lens?
**Interviewer:** Up to three numbers. The *sphere* is the power of the lens, in dioptres: minus for short sight, plus for long. If the eye is not equally curved in all directions there is a *cylinder*, a second power that works in one direction only, and an *axis* from 1 to 180 degrees that says how it is turned.
**Candidate:** In what steps?
**Interviewer:** Quarters. −2.25, −2.50. The axis in whole degrees.
**Candidate:** And if there is no cylinder?
**Interviewer:** Then there is no axis. A cylinder without an axis can't be made.
**Candidate:** What goes wrong today?
**Interviewer:** Two things. We made the same pair twice for one customer, because the order came once from the eye clinic and once from the optician, and the program said they were different. And last month a woman got +2.25 for −2.25.

The first complaint has a surprising cause. Here are the two orders.

| From | Sphere | Cylinder | Axis |
| --- | --- | --- | --- |
| the clinic | +1.00 | +0.50 | 90 |
| the optician | +1.50 | −0.50 | 180 |

They are the same lens. Many eye doctors write the cylinder as a plus, and most opticians write it as a minus. One says "+1.00 in the weakest direction, and 0.50 more across it". The other says "+1.50 in the strongest direction, and 0.50 less across it". To get from one to the other, add the cylinder to the sphere, change the cylinder's sign, and turn the axis by 90 degrees.

The notations agree for *every* direction, and three lines show it. The power in a direction $\theta$, for sphere $S$, cylinder $C$ and axis $A$, is

$$P(\theta) = S + C \sin^2(\theta - A).$$

Since $\sin^2 x = 1 - \cos^2 x$, and the cosine of an angle is, up to its sign, the sine of that angle turned by 90 degrees,

$$S + C \sin^2(\theta - A) = (S + C) - C \sin^2(\theta - (A + 90)).$$

On the right stands a lens with sphere $S + C$, cylinder $-C$ and the axis turned by 90. It is the opticians' recipe, and it holds for all $\theta$ at once.

![The power of the lens against the direction, a wave from +1.50 down to +1.00 and back; the curves of the two notations lie exactly on each other](07-lens-power.svg)
<p align="center">Figure 10: two orders, one curve</p>

So comparing three numbers with three numbers gives the wrong answer, and there are two ways to mend it. Teach `==` about the two notations: then `hash` has to know them as well, and the database, the stock list and the label printer. Or do not let the second notation in. Choose one form, convert at the door, and let the constructor refuse anything else. A form with exactly one spelling for each value is called a *canonical form*.

### Python
```python
from math import radians, sin

MOST = 80         # the lab's limits, in quarter dioptres: 20.00 in any direction,
MOST_CYLINDER = 24  # and 6.00 between the strongest and the weakest


@dataclass(frozen=True)
class Lens:
    """What one lens does, in quarter dioptres. The cylinder is zero or negative: one spelling for each lens."""
    sphere: int
    cylinder: int = 0
    axis: int = 0  # degrees from 1 to 180, or 0 when there is no cylinder

    def __post_init__(self):
        for value in (self.sphere, self.cylinder, self.axis):
            if type(value) is not int:
                raise TypeError(f"whole numbers of quarters and degrees, not {value!r}")
        if self.cylinder > 0:
            raise ValueError("a Lens keeps its cylinder as a minus; Lens.written converts")
        if (self.cylinder == 0) != (self.axis == 0):
            raise ValueError("a cylinder needs an axis, and an axis needs a cylinder")
        if not 0 <= self.axis <= 180:
            raise ValueError(f"an axis lies between 1 and 180, not {self.axis}")
        if max(abs(self.sphere), abs(self.sphere + self.cylinder)) > MOST or -self.cylinder > MOST_CYLINDER:
            raise ValueError(f"{self} is outside what this lab can grind")

    @classmethod
    def written(cls, sphere, cylinder=0, axis=0):
        """From either notation. A plus cylinder is turned into the minus one that does the same."""
        if cylinder <= 0:
            return cls(sphere, cylinder, axis)
        if not 1 <= axis <= 180:
            raise ValueError(f"an axis lies between 1 and 180, not {axis}")
        return cls(sphere + cylinder, -cylinder, axis - 90 if axis > 90 else axis + 90)

    @classmethod
    def parse(cls, text):
        """Read "-2.25" or "+1.00 / +0.50 x 90". Every power needs its sign."""
        match = LENS_TEXT.fullmatch(text)
        if match is None:
            raise ValueError(f'write a lens like "-2.25" or "+1.00 / -0.50 x 90", not {text!r}')
        sphere, cylinder, axis = match.groups()
        return cls.written(quarters(sphere), quarters(cylinder or "+0.00"), int(axis or 0))

    def power_at(self, degrees):
        """The power in dioptres along one direction across the lens."""
        return (self.sphere + self.cylinder * sin(radians(degrees - self.axis)) ** 2) / 4

    def middle(self):
        """The power halfway between the strongest and the weakest direction, in dioptres."""
        return (self.sphere + self.cylinder / 2) / 4

    def __str__(self):
        sphere = f"{self.sphere / 4:+.2f}"
        return f"{sphere} / {self.cylinder / 4:+.2f} x {self.axis}" if self.cylinder else sphere


POWER = r"[+-][0-9]{1,2}\.(?:00|25|50|75)"
LENS_TEXT = re.compile(rf"({POWER})(?: / ({POWER}) x ([0-9]{{1,3}}))?")


def quarters(text):
    """A signed power such as "-2.25" as whole quarters: -9."""
    whole, part = text[1:].split(".")
    size = int(whole) * 4 + int(part) // 25
    return -size if text[0] == "-" else size
```

### TypeScript
```typescript
const MOST = 80; // the lab's limits, in quarter dioptres: 20.00 in any direction,
const MOST_CYLINDER = 24; // and 6.00 between the strongest and the weakest

/** A signed power such as "-2.25" as whole quarters: -9. */
function quarters(text: string): number {
  const [whole, part] = text.slice(1).split(".");
  const size = Number(whole) * 4 + Number(part) / 25;
  return text.startsWith("-") && size > 0 ? -size : size; // never the number -0
}

const dioptres = (count: number): string => `${count < 0 ? "-" : "+"}${(Math.abs(count) / 4).toFixed(2)}`;

class Lens {
  // What one lens does, in quarter dioptres. The cylinder is zero or negative: one spelling for each lens.
  readonly sphere: number;
  readonly cylinder: number;
  readonly axis: number; // degrees from 1 to 180, or 0 when there is no cylinder

  constructor(sphere: number, cylinder = 0, axis = 0) {
    if (![sphere, cylinder, axis].every(Number.isInteger)) {
      throw new TypeError("whole numbers of quarters and degrees only");
    }
    if (cylinder > 0) throw new RangeError("a Lens keeps its cylinder as a minus; Lens.written converts");
    if ((cylinder === 0) !== (axis === 0)) throw new RangeError("a cylinder needs an axis, and an axis needs a cylinder");
    if (axis < 0 || axis > 180) throw new RangeError(`an axis lies between 1 and 180, not ${axis}`);
    this.sphere = sphere;
    this.cylinder = cylinder;
    this.axis = axis;
    if (Math.max(Math.abs(sphere), Math.abs(sphere + cylinder)) > MOST || -cylinder > MOST_CYLINDER) {
      throw new RangeError(`${this} is outside what this lab can grind`);
    }
    Object.freeze(this);
  }

  /** From either notation. A plus cylinder is turned into the minus one that does the same. */
  static written(sphere: number, cylinder = 0, axis = 0): Lens {
    if (cylinder <= 0) return new Lens(sphere, cylinder, axis);
    if (!(axis >= 1 && axis <= 180)) throw new RangeError(`an axis lies between 1 and 180, not ${axis}`);
    return new Lens(sphere + cylinder, -cylinder, axis > 90 ? axis - 90 : axis + 90);
  }

  /** Read "-2.25" or "+1.00 / +0.50 x 90". Every power needs its sign. */
  static parse(text: string): Lens {
    const power = String.raw`[+-]\d{1,2}\.(?:00|25|50|75)`;
    const match = new RegExp(String.raw`^(${power})(?: / (${power}) x (\d{1,3}))?$`).exec(text);
    if (match === null) throw new RangeError(`write a lens like "-2.25" or "+1.00 / -0.50 x 90", not "${text}"`);
    return Lens.written(quarters(match[1]), quarters(match[2] ?? "+0.00"), Number(match[3] ?? 0));
  }

  /** The power in dioptres along one direction across the lens. */
  powerAt(degrees: number): number {
    const turn = Math.sin(((degrees - this.axis) * Math.PI) / 180);
    return (this.sphere + this.cylinder * turn ** 2) / 4;
  }

  /** The power halfway between the strongest and the weakest direction, in dioptres. */
  middle(): number {
    return (this.sphere + this.cylinder / 2) / 4;
  }

  equals(other: Lens): boolean {
    return this.sphere === other.sphere && this.cylinder === other.cylinder && this.axis === other.axis;
  }

  toString(): string {
    const sphere = dioptres(this.sphere);
    return this.cylinder === 0 ? sphere : `${sphere} / ${dioptres(this.cylinder)} x ${this.axis}`;
  }
}
```

The constructor takes only the minus notation. `written` takes both and converts. `parse` reads text and passes it to `written`. It is the pattern from the hall, creators convert and the constructor checks, and here it does more than keep the rules in one place: it makes the equality that the dataclass generates *correct*. Two `Lens` objects are equal exactly when they do the same to light. The database can compare rows, and the stock list can use lenses as keys, without knowing any optics.

### Small print

**Quarters, not decimals.** −2.25 is kept as −9 quarters, a whole number. Quarters happen to be exact in binary floating point too, but whole numbers make the steps part of the type: a power of −2.30 cannot be written down at all.

**The sign has to be there.** `parse` refuses `2.25`. Most programs would read it as a plus, and it is a fair guess that this is how the woman got her glasses: someone had typed the number and not the sign. The refusal costs a phone call. When a missing character can mean either of two opposite things, asking is the only safe reading.

**Zero has a sign in JavaScript.** `Number("-0.00")` is `-0`, which is `=== 0` and yet not the same to `Object.is`, or to a strict comparison in a test. A canonical form has room for one zero. `quarters` therefore puts the minus on only when there is something to put it on.

**A limit must not depend on the notation.** The workshop can grind powers up to 20.00. The obvious check is that the sphere, as it was written, is at most 20. Then +18.00 / +4.00 x 30 is accepted, and its twin +22.00 / −4.00 x 120 refused: the same lens, let in or kept out by the habits of the person who wrote it down. What the machine cares about is the strongest power in any direction, and the two extremes are the sphere and the sphere plus the cylinder. Test both, and the answer is the same for either spelling. Whenever a value has two notations, look at each rule and ask whether it is about the thing or about how it was written.

### Refuse, convert, or ask

The second complaint, a plus for a minus, cannot be solved by the door as it stands. `+2.25` is a perfectly good lens. It is only *unlikely*, and only in the light of something else: the other eye, or the pair of glasses that the same person has now.

So far the door has had two answers. It refuses what is impossible, and it converts what is certain. Here is the third: it stops at what is possible but strange, until a person has looked.

### Python
```python
def doubts_about(right, left, last=None):
    """Sentences for the optician. Everything here is possible; none of it is usual."""
    found = []
    if right.middle() * left.middle() < 0:
        found.append(f"the signs differ: right {right}, left {left}")
    if last is not None:
        for side, now, then in (("right", right, last[0]), ("left", left, last[1])):
            jump = max(abs(now.power_at(d) - then.power_at(d)) for d in range(0, 180, 5))
            if jump > 2:
                found.append(f"the {side} lens changes by {jump:.2f} since the last pair")
    return found


@dataclass(frozen=True, kw_only=True)
class LensOrder:
    right: Lens
    left: Lens
    as_written: tuple  # the two texts, kept exactly as they came
    last: tuple | None = None  # the lenses of the pair before, right and left
    confirmed_by: str = ""

    def __post_init__(self):
        doubts = doubts_about(self.right, self.left, self.last)
        if doubts and not self.confirmed_by:
            raise ValueError("somebody has to confirm: " + "; ".join(doubts))

    @classmethod
    def read(cls, *, right, left, **others):
        return cls(right=Lens.parse(right), left=Lens.parse(left), as_written=(right, left), **others)
```

### TypeScript
```typescript
type Pair = readonly [right: Lens, left: Lens];

/** Sentences for the optician. Everything here is possible; none of it is usual. */
function doubtsAbout([right, left]: Pair, last?: Pair): string[] {
  const found: string[] = [];
  if (right.middle() * left.middle() < 0) found.push(`the signs differ: right ${right}, left ${left}`);
  if (last !== undefined) {
    const sides = [["right", right, last[0]], ["left", left, last[1]]] as const;
    for (const [side, now, then] of sides) {
      const directions = Array.from({ length: 36 }, (_, i) => 5 * i);
      const jump = Math.max(...directions.map((d) => Math.abs(now.powerAt(d) - then.powerAt(d))));
      if (jump > 2) found.push(`the ${side} lens changes by ${jump.toFixed(2)} since the last pair`);
    }
  }
  return found;
}

type OrderText = Readonly<{ right: string; left: string; last?: Pair; confirmedBy?: string }>;

class LensOrder {
  readonly lenses: Pair;
  readonly asWritten: readonly [right: string, left: string]; // kept exactly as they came
  readonly confirmedBy: string;

  constructor({ right, left, last, confirmedBy = "" }: OrderText) {
    this.lenses = [Lens.parse(right), Lens.parse(left)];
    this.asWritten = [right, left];
    this.confirmedBy = confirmedBy;
    const doubts = doubtsAbout(this.lenses, last);
    if (doubts.length > 0 && confirmedBy === "") throw new Error(`somebody has to confirm: ${doubts.join("; ")}`);
  }
}
```

`doubts_about` knows two strange things. One eye short-sighted and the other long-sighted does happen, and so does a jump of more than two dioptres since the last pair, but a slip of the pen is the likelier cause. Both questions are put to the *lens* and not to its numbers: `middle` is the power halfway between the two extremes, and the jump is the largest difference in any direction, tried every five degrees. (The sign of the sphere would have been the same trap as before. +0.25 / −1.00 x 90 has a plus in front and is, on the whole, a lens for short sight.)

The part to look at is what the order does with the doubts. It does not print a warning, and it does not set a flag called `needs_review` that the next screen may or may not read. An order about which there are doubts *cannot be made* without a name in `confirmed_by`:

```text
LensOrder.read(right="-2.25", left="+2.25")
ValueError: somebody has to confirm: the signs differ: right -2.25, left +2.25

LensOrder.read(right="-2.25", left="+2.25", confirmed_by="Mira")      accepted
```

Every `LensOrder` in the program is therefore either ordinary or confirmed, and the grinding machine needs no opinion about it. The choice between the three answers can be put in a table.

| What arrives | Example | Answer | Because |
| --- | --- | --- | --- |
| impossible | a cylinder without an axis | refuse | no meaning can be given to it |
| ambiguous | `2.25` | refuse, and say what is missing | either guess could harm |
| another notation | a plus cylinder | convert silently | the meaning is certain and the same |
| odd | opposite signs | ask, and record who answered | it is usually wrong and sometimes right |

Asking is expensive. People who are asked too often stop reading, and click. The threshold of two dioptres is a guess to begin with; after a month the workshop should count how many orders were stopped and how many of those were mistakes, and move it.

### Keep what was written

`as_written` holds the two texts exactly as they came. The program does not use them for anything. They are there for the day when a customer complains, and the optician says "but I sent you +1.00 / +0.50". The workshop's file says +1.50 / −0.50 x 180. Without the original, somebody has to do the conversion by hand, on the telephone, with an angry person at the other end. If you convert, keep the evidence of what you converted.

It also protects against yourself. Suppose the conversion had a bug for axes above 90. With the original texts, every order can be read again with the corrected program and compared, and you know by lunchtime which customers to call. Without them, the wrong value is all you have.

### What the tests rely on

A test for `written` that does the same arithmetic as `written` proves little. The formula gives a second opinion that never mentions notation at all: work out the power in many directions from the numbers *as they were written*, and compare it with what the finished `Lens` says. Then a stronger one. Take all the lenses from a small grid, both notations included, and compare each with each: two should be equal as objects exactly when their curves are equal. That checks both halves of the claim, that twins are recognised and that strangers are not confused. The chapter's tests do both.

## Opening the observatory

Everything so far was made in an instant from ready parts. This design makes something slowly, from parts that can fail, and half of it is made of metal.

A school has a small observatory with a roof that rolls away on rails. On clear Friday evenings a teacher opens it from her laptop, and the pupils take photographs.

**Interviewer:** She presses "Open", and the program does the rest. What would you like to know?
**Candidate:** What are the steps, and does their order matter?
**Interviewer:** Switch on the power. Roll back the roof. Raise the telescope from its parked position. Cool the camera down.
**Candidate:** Can the roof move while the telescope is raised?
**Interviewer:** No. It would hit it. That is the one thing that must never happen.
**Candidate:** What else can go wrong?
**Interviewer:** Any of the four can fail to answer. Last spring the telescope didn't respond, the program showed an error and stopped, and the roof stayed open. It rained at three.
**Candidate:** How long does opening take?
**Interviewer:** Ten minutes, nearly all of it the camera. Sometimes she changes her mind after five because clouds come in.
**Candidate:** And while it's opening, what can the rest of the program do with the observatory?
**Interviewer:** Nothing sensible.

The last answer settles the shape. There should be an object that stands for the *open* observatory, on which you can take photographs, and it should not exist one second earlier. Ask for it, and you get either the open observatory or an error, and in the second case the building is closed again. Creation is allowed to be long and complicated as long as its results are simple. (There is a third result, which no program can rule out: it failed, *and* something will not close. That one has to reach a person, and it gets an error of its own.)

A constructor is a poor place for this. It should not do slow or risky work, and in TypeScript it cannot even wait, since a constructor may not be `async`. So the work goes into a function that ends by calling a plain constructor.

### The way back

If the third step fails, the first two have to be reversed, in the opposite order. That much is well known, and both languages have a tool for it: Python's `ExitStack` keeps a list of clean-up functions and runs them last to first, and JavaScript has recently gained a `DisposableStack` that does the same. (The version of Node used for this chapter's listings, 22, does not have it.)

Try the tool on paper with the worst evening. The telescope does not answer when it is told to rise, so the clean-up starts. The telescope does not answer when it is told to park, either. The stack notes the failure and *goes on* to the next function, because it must not let one failure keep the others from being cleaned up. For files and connections that is exactly right. The next function closes the roof.

Reversing the order is not enough. One clean-up step depends on another having *succeeded*.

The next idea is to stop at the first failure. That protects the telescope. But suppose the camera refuses to warm up. The roof does not care about the camera, and yet it stays open all night because a step before it failed. Now it rains on the telescope after all.

![Six rows for two failures under three policies; carrying on closes the roof onto the raised telescope, stopping leaves the roof open because of a camera, and waiting only for named steps does neither](07-closing.svg)
<p align="center">Figure 11: the state after closing; only the third policy is right in both cases</p>

The two failures call for different behaviour, and no general rule about order can tell them apart. The knowledge that the roof has to wait for the telescope is a fact about this building, so it must be stated.

### Python
```python
from collections.abc import Callable


@dataclass(frozen=True)
class Step:
    name: str
    do: Callable
    make_safe: Callable  # must work whether or not `do` has finished, and when called twice
    only_after: tuple = ()  # the steps that have to be safe before this one may be made safe


class Stuck(Exception):
    """Something could not be made safe. `waiting` says what, and why, for the person who has to go there."""

    def __init__(self, waiting, again):
        super().__init__("; ".join(f"{name}: {reason}" for name, reason in waiting.items()))
        self.waiting, self.again = waiting, again  # call `again` when that person has been there


class NotOpened(Exception):
    """Opening stopped at one step, and everything has been made safe again."""


def open_in_order(steps, still_wanted=lambda: True):
    """Does every step and returns a function that closes. If a step fails, makes everything safe and raises."""
    begun = []

    def close():
        waiting = {}
        for step in reversed(begun):
            blocked_by = [name for name in step.only_after if name in waiting]
            if blocked_by:
                waiting[step.name] = f"waits for the {blocked_by[0]}"
                continue
            try:
                step.make_safe()
            except Exception as error:
                waiting[step.name] = str(error)
        begun[:] = [step for step in begun if step.name in waiting]  # a second call tries only these
        if waiting:
            raise Stuck(waiting, close)

    for step in steps:
        try:
            if not still_wanted():
                raise RuntimeError("no longer wanted")
            begun.append(step)  # before doing it: a step that fails halfway needs making safe too
            step.do()
        except BaseException as error:  # Ctrl-C counts too
            close()
            if isinstance(error, Exception):
                raise NotOpened(f"{step.name}: {error}") from error
            raise
    return close
```

### TypeScript
```typescript
type Step = Readonly<{
  name: string;
  do: () => Promise<void>;
  makeSafe: () => Promise<void>; // must work whether or not `do` has finished, and when called twice
  onlyAfter?: readonly string[]; // the steps that have to be safe before this one may be made safe
}>;

class Stuck extends Error {
  // Something could not be made safe. `waiting` says what, and why, for the person who has to go there.
  readonly waiting: ReadonlyMap<string, string>;
  readonly again: () => Promise<void>; // to be called when that person has been there
  constructor(waiting: ReadonlyMap<string, string>, again: () => Promise<void>) {
    super([...waiting].map(([name, reason]) => `${name}: ${reason}`).join("; "));
    this.waiting = waiting;
    this.again = again;
  }
}

class NotOpened extends Error {} // opening stopped at one step, and everything has been made safe again

/** Does every step and returns a function that closes. If a step fails, makes everything safe and throws. */
async function openInOrder(steps: readonly Step[], stillWanted = (): boolean => true): Promise<() => Promise<void>> {
  let begun: Step[] = [];

  const close = async (): Promise<void> => {
    const waiting = new Map<string, string>();
    for (const step of [...begun].reverse()) {
      const blockedBy = step.onlyAfter?.find((name) => waiting.has(name));
      if (blockedBy !== undefined) {
        waiting.set(step.name, `waits for the ${blockedBy}`);
        continue;
      }
      try {
        await step.makeSafe();
      } catch (error) {
        waiting.set(step.name, reasonOf(error));
      }
    }
    begun = begun.filter((step) => waiting.has(step.name)); // a second call tries only these
    if (waiting.size > 0) throw new Stuck(waiting, close);
  };

  for (const step of steps) {
    try {
      if (!stillWanted()) throw new Error("no longer wanted");
      begun.push(step); // before doing it: a step that fails halfway needs making safe too
      await step.do();
    } catch (error) {
      await close();
      throw new NotOpened(`${step.name}: ${reasonOf(error)}`, { cause: error });
    }
  }
  return close;
}
```

`open_in_order` does not know what an observatory is. A step has a name, something to do, a way to make it safe, and the names of the steps that must be safe before it.

Read `close` first. It walks backwards through what was begun. If a step has to wait for one that is still unsafe, it is not touched, and that makes it unsafe too, so whatever waits for it waits as well. Everything else is tried. At the end, what could not be made safe stays on the list and is reported, by name and with the reason, to a person who can put on a coat.

```text
Stuck: telescope: no answer to 'park'; roof: waits for the telescope; power: waits for the telescope
```

Calling `close` again tries only what is left. When the teacher has turned the telescope down by hand, she presses the same button, and the roof closes and the power goes off. This has to work as well when it was the *opening* that failed, and then there is no open observatory whose `close` she could call. So the error carries the closing function with it, as `again`. If an error tells somebody to do something, look whether it also gives them the means.

Now the loop at the bottom. There is one line in it whose position is easy to get wrong: the step is put on the list *before* it is done. The usual habit is the other way round, because for a file or a lock a failure means that nothing was acquired. A roof can stop halfway. It has not opened, and it is certainly not closed. So a step that failed is made safe like any other, and that puts a demand on `make_safe`, which is written beside it: it must work whether or not the step was finished. "Drive the roof until the closed-sensor answers" qualifies. "Run the motor backwards for forty seconds" does not.

`still_wanted` is asked before each step, and it is how the teacher's change of mind gets in. Stopping is treated like any failure: everything begun is put back. The Python version also catches Ctrl-C there, which is not an `Exception` in Python and would slip past the usual `except`, leaving the roof open because someone was impatient.

### A step that says nothing

"No answer to 'park'" sounds like an event. In truth, nothing happened, and someone decided to stop waiting. A motor that is stuck does not raise an error by itself, so every action needs a time limit inside, long enough for a cold night and short enough that the roof can still be closed before the shower arrives. The limit belongs to the step, because only the step knows that the roof takes forty seconds and the camera eight minutes.

When the time is up, you do not know whether the thing was done. The command may have been carried out and only its answer lost. This is the same doubt as with the roof that stopped halfway, and it has the same cure: treat the step as begun, and use a `make_safe` that works from any state. A program that reads "no answer" as "not done" skips the parking of a telescope that is in fact upright.

### The open observatory

### Python
```python
class Night:
    """The observatory, open. You cannot have one of these unless every step has succeeded."""

    def __init__(self, close):
        self._close, self.pictures, self.is_over = close, [], False

    @classmethod
    def open(cls, site, still_wanted=lambda: True):
        return cls(open_in_order(site.steps(), still_wanted))

    def photograph(self, target, seconds):
        if self.is_over:
            raise RuntimeError("the observatory is closed")
        self.pictures.append((target, seconds))

    def close(self):
        self.is_over = True  # even if closing gets stuck, nobody takes another picture
        self._close()

    def __enter__(self):
        return self

    def __exit__(self, *problem):
        self.close()
```

### TypeScript
```typescript
class Night {
  // The observatory, open. You cannot have one of these unless every step has succeeded.
  readonly pictures: [target: string, seconds: number][] = [];
  private isOver = false;
  private readonly closeSite: () => Promise<void>;

  private constructor(closeSite: () => Promise<void>) {
    this.closeSite = closeSite;
  }

  static async open(site: Site, stillWanted = (): boolean => true): Promise<Night> {
    return new Night(await openInOrder(site.steps(), stillWanted));
  }

  photograph(target: string, seconds: number): void {
    if (this.isOver) throw new Error("the observatory is closed");
    this.pictures.push([target, seconds]);
  }

  async close(): Promise<void> {
    this.isOver = true; // even if closing gets stuck, nobody takes another picture
    await this.closeSite();
  }
}
```

In TypeScript the constructor is `private`, so `Night.open` is the only way in, and the compiler says so to anyone who tries. Python has no private constructors. There, a `Night` made by hand from any function would be accepted, and the class relies on its name and its documentation. That is a real difference, though a smaller one than it seems, because the danger here is an honest mistake and not an attack.

`close` first marks the night as over and then tries to close the building. If closing gets stuck, there is no way back to taking pictures, which is what you want while a telescope is being cranked down by hand.

The Python class is also a context manager, so that the usual evening is

```text
with Night.open(site) as night:
    night.photograph("the moon", 30)
```

and the roof closes whether the block ends well or badly. In TypeScript use `try` and `finally`. Do not leave closing to the garbage collector in either language. When it runs, if it runs, is not under your control, and the rain does not wait.

### A building made of four flags

None of this can be tried out on a real roof, so it is tested on a model: a class with four flags, a list of parts that are broken, and one law.

### Python
```python
class Site:
    """A model of the building for tests. It obeys the one law that the real roof obeys."""

    def __init__(self, broken=()):
        self.broken, self.log = set(broken), []
        self.power = self.roof_moved = self.telescope_up = self.camera_cold = False

    def _try(self, action):
        self.log.append(action)
        if action in self.broken:
            raise RuntimeError(f"no answer to {action!r}")

    def power_on(self):
        self._try("power on")
        self.power = True

    def power_off(self):
        self._try("power off")
        self.power = False

    def open_roof(self):
        self.roof_moved = True  # it has begun to move, whatever happens next
        self._try("open roof")

    def close_roof(self):
        if self.telescope_up:
            raise AssertionError("the roof has hit the telescope")
        self._try("close roof")
        self.roof_moved = False

    def unpark(self):
        self.telescope_up = True
        self._try("unpark")

    def park(self):
        self._try("park")
        self.telescope_up = False

    def cool(self):
        self.camera_cold = True
        self._try("cool camera")

    def warm(self):
        self._try("warm camera")
        self.camera_cold = False

    def steps(self):
        return [Step("power", self.power_on, self.power_off, only_after=("camera", "telescope", "roof")),
                Step("roof", self.open_roof, self.close_roof, only_after=("telescope",)),
                Step("telescope", self.unpark, self.park), Step("camera", self.cool, self.warm)]
```

### TypeScript
```typescript
class Site {
  // A model of the building for tests. It obeys the one law that the real roof obeys.
  readonly log: string[] = [];
  power = false;
  roofMoved = false;
  telescopeUp = false;
  cameraCold = false;
  private readonly broken: ReadonlySet<string>;

  constructor(broken: Iterable<string> = []) {
    this.broken = new Set(broken);
  }

  private async attempt(action: string): Promise<void> {
    this.log.push(action);
    if (this.broken.has(action)) throw new Error(`no answer to "${action}"`);
  }

  private async closeRoof(): Promise<void> {
    if (this.telescopeUp) throw new Error("the roof has hit the telescope");
    await this.attempt("close roof");
    this.roofMoved = false;
  }

  steps(): Step[] {
    return [
      {
        name: "power",
        do: async () => { await this.attempt("power on"); this.power = true; },
        makeSafe: async () => { await this.attempt("power off"); this.power = false; },
        onlyAfter: ["camera", "telescope", "roof"],
      },
      {
        name: "roof",
        do: async () => { this.roofMoved = true; await this.attempt("open roof"); }, // it has begun to move
        makeSafe: () => this.closeRoof(),
        onlyAfter: ["telescope"],
      },
      {
        name: "telescope",
        do: async () => { this.telescopeUp = true; await this.attempt("unpark"); },
        makeSafe: async () => { await this.attempt("park"); this.telescopeUp = false; },
      },
      {
        name: "camera",
        do: async () => { this.cameraCold = true; await this.attempt("cool camera"); },
        makeSafe: async () => { await this.attempt("warm camera"); this.cameraCold = false; },
      },
    ];
  }
}
```

`close_roof` refuses to hit the telescope. It is the model's whole purpose: if any order of events in the program could bring the two together, the test ends with that sentence.

There are eight actions, any of which can fail to answer, so there are 256 combinations of broken parts, few enough to try every one. For each, three things are checked. The roof never moved over a raised telescope. Whatever was still unsafe at the end was named in the report. And if nothing was reported, nothing was left open. The two tempting versions go through the same net. Carrying on past failures hits the telescope in every combination where it was raised and will not park. Stopping at the first failure never does that, and leaves the roof open in combinations where nothing stood in its way, the simplest being a broken `warm camera` and nothing else.

### Parts from the same world

The teacher asks for one more thing: a way to practise the evening in the classroom, without the building. So there will be real parts, which move motors, and pretend ones, which print a line and wait.

It is tempting to make that a choice for each part, `roof=`, `telescope=`, `camera=`. Think about one mixture. She practises with the real camera, because she wants to try the focus, and somebody sets the telescope to pretend and forgets the roof. The pretend telescope is told to park and reports at once that it is parked. The real one was raised by hand that afternoon, for cleaning. The real roof, which waits for the telescope as it should, closes.

Parts that rely on each other's answers must come from the same world, and the way to make sure is to hand them over together. `Night.open` does not take four parts. It takes a `site`, and asks it for the steps. The real building is one object with a method `steps`, the model is another, and there is no place in the program where one could take the roof from here and the telescope from there. The books call an object that makes a whole matching set an *abstract factory*. You need it when a mixture would be wrong. When every mixture is fine, as with a fabric and a colour, passing the parts one by one is simpler and says more.

### What was left out

The real telescope may say that it is parked when it is not. Builders of such roofs fit a sensor that reports the position of the telescope itself, and let the roof's own controller refuse to move without it. That is the right place for the last line of defence, below the program, where a bug in the program cannot reach it. The software here is the second line.

And the laptop may lose its connection with everything open. Then no code of yours is running at all. A controller at the building that closes up by itself after some minutes of silence is the only answer, and the program's part is to keep saying "still here".

## The regatta, once more

The third design makes a new object out of an old one. It sounds like the easiest of the three.

**Interviewer:** A rowing club runs a regatta on the lake each June. The secretary spends two evenings typing in the races. She'd like a button that says "same again next year".
**Candidate:** What's in a regatta?
**Interviewer:** A date, the club, and thirty or so races. Heats, finals, a veterans' race.
**Candidate:** How is a heat connected to its final?
**Interviewer:** The heat knows which race its winner goes on to.
**Candidate:** By now, after the event, each race has crews and a result as well, I suppose.
**Interviewer:** Yes. She'll press the button in January, long after.
**Candidate:** So we want the races again, but not who rowed in them. And the club? If its telephone number changes, should last year's regatta show the new one?
**Interviewer:** It's the same club. One number, everywhere.

Three kinds of thing are in there, and "copy" means something different for each. The races are parts of the regatta and must be made anew. The crews and results belong to the year that is over. The club is a separate entity which both years refer to.

### Python
```python
from dataclasses import MISSING, fields


class Club:
    """An entity: one club, whoever holds it. Its phone number may change."""

    def __init__(self, name, phone):
        self.name, self.phone = name, phone


@dataclass(frozen=True, kw_only=True)
class Race:
    id: str
    title: str
    starts: int  # minutes after midnight
    winner_to: str = ""  # the id of the race that the winner goes on to
    crews: tuple = ()
    result: tuple = ()


@dataclass(frozen=True, kw_only=True)
class Regatta:
    id: str
    on: date
    club: Club
    races: tuple

    def __post_init__(self):
        object.__setattr__(self, "races", tuple(self.races))
        starts = {race.id: race.starts for race in self.races}
        if len(starts) != len(self.races):
            raise ValueError("two races have the same id")
        for race in self.races:
            if race.winner_to and starts.get(race.winner_to, float("-inf")) <= race.starts:
                raise ValueError(f"{race.title}: no later race here has the id {race.winner_to}")


def second_sunday_of_june(year):
    first = date(year, 6, 1)
    return first + timedelta(days=6 - first.weekday() + 7)
```

### TypeScript
```typescript
class Club {
  // An entity: one club, whoever holds it. Its phone number may change.
  readonly name: string;
  phone: string;
  constructor(name: string, phone: string) {
    this.name = name;
    this.phone = phone;
  }
}

type Race = Readonly<{
  id: string;
  title: string;
  starts: number; // minutes after midnight
  winnerTo: string | null; // the id of the race that the winner goes on to
  crews: readonly string[];
  result: readonly string[];
}>;

class Regatta {
  readonly id: string;
  readonly on: CalendarDay;
  readonly club: Club;
  readonly races: readonly Race[];

  constructor({ id, on, club, races }: { id: string; on: CalendarDay; club: Club; races: readonly Race[] }) {
    const starts = new Map(races.map((race) => [race.id, race.starts]));
    if (starts.size !== races.length) throw new Error("two races have the same id");
    for (const race of races) {
      if (race.winnerTo !== null && (starts.get(race.winnerTo) ?? -Infinity) <= race.starts) {
        throw new Error(`${race.title}: no later race here has the id ${race.winnerTo}`);
      }
    }
    this.id = id;
    this.on = on;
    this.club = club;
    this.races = [...races];
  }
}

function secondSundayOfJune(year: number): CalendarDay {
  const first = calendarDay(`${year}-06-01`);
  const weekday = new Date(`${first}T00:00:00Z`).getUTCDay(); // 0 is Sunday
  return daysLater(first, ((7 - weekday) % 7) + 7);
}
```

The `Regatta` constructor checks one rule that will matter: a race that sends its winner on must send her to a race *in this regatta*, and a later one.

### What the ready-made copy does

Both languages can duplicate a whole structure in one call, `copy.deepcopy` in Python and `structuredClone` in JavaScript. Deep means that it follows every reference and copies what it finds there. A *shallow* copy takes only the outermost object and shares everything inside. Here is a small regatta to try them on.

### Python
```python
def lake_regatta():
    """The regatta of 14 June 2026, after the event: crews entered, results in."""
    return Regatta(id="G26", on=date(2026, 6, 14), club=Club("the lake rowing club", "555 0142"), races=(
        Race(id="R1", title="fours, heat one", starts=600, winner_to="R3", crews=("Alder", "Birch"), result=("Birch",)),
        Race(id="R2", title="fours, heat two", starts=620, winner_to="R3", crews=("Cedar", "Elm"), result=("Elm",)),
        Race(id="R3", title="fours, final", starts=720, crews=("Birch", "Elm"), result=("Elm",)),
        Race(id="R4", title="veterans", starts=780, crews=("Fir", "Hazel"), result=("Hazel",)),
    ))
```

### TypeScript
```typescript
function lakeRegatta(): Regatta {
  // The regatta of 14 June 2026, after the event: crews entered, results in.
  const race = (id: string, title: string, starts: number, winnerTo: string | null, crews: string[], first: string): Race =>
    ({ id, title, starts, winnerTo, crews, result: [first] });
  return new Regatta({
    id: "G26",
    on: calendarDay("2026-06-14"),
    club: new Club("the lake rowing club", "555 0142"),
    races: [
      race("R1", "fours, heat one", 600, "R3", ["Alder", "Birch"], "Birch"),
      race("R2", "fours, heat two", 620, "R3", ["Cedar", "Elm"], "Elm"),
      race("R3", "fours, final", 720, null, ["Birch", "Elm"], "Elm"),
      race("R4", "veterans", 780, null, ["Fir", "Hazel"], "Hazel"),
    ],
  });
}
```

`copy.deepcopy(lake_regatta())` gives you a regatta with last year's date, race R1 with the crews Alder and Birch in it, and a result. Suppose you clear those. Two faults remain which are harder to see.

The races are still called R1 to R4. Two races in the database have the same id, and saving the new one overwrites the old, or a result for one shows up under both. Nothing complained, because within each regatta the ids are fine.

And there are now two clubs. In spring the club gets a new telephone number, somebody changes it on the 2027 regatta's page, and the 2026 one keeps the old number for ever. The program has two objects for one club, and "the club's telephone number" no longer has a single answer. Python's documentation gives this warning about deep copies: they may copy too much, including data that was meant to be shared.

A shallow copy goes wrong on the other side: it shares the club, which is right, and the races too, which would be harmless if races never changed and is a disaster if they do.

![Left, a deep copy repeats the ids R1 to R3 and makes a second club; right, a copy decided field by field has new ids with the arrows between them redrawn, and both years refer to one club](07-regatta-copy.svg)
<p align="center">Figure 12: how deep a copy should go is a different question for every arrow</p>

Neither function is broken. They answer the question "give me the same bytes again", and the secretary asked for next year's regatta. Between the two lies a decision for every field, and no library can make it.

### A decision for every field

There are five possible decisions. A race needs the first four, and the regatta itself needs the fifth.

| Decision | Meaning | Fields |
| --- | --- | --- |
| fresh | a new value of its own | `id` of the race and of the regatta |
| kept | the same value; safe, since values never change | `title`, `starts` |
| pointed at the copy | a reference *inside* the structure must lead to the new part | `winner_to` |
| empty | belongs to the old year | `crews`, `result` |
| shared | a reference *out of* the structure stays as it is | the club |

The third and the fifth are where hand-written copies go wrong. A reference to another part of the thing you are copying has to be redirected. A reference to something outside has to be left alone. To redirect, you need to know the new id of a race that you may not have copied yet, so all the new ids are drawn first and kept in a table from old to new.

### Python
```python
RACE_AGAIN = {  # one decision for each field of a Race: old race and table of new ids in, new value out
    "id": lambda race, new_ids: new_ids[race.id],  # fresh
    "title": lambda race, new_ids: race.title,  # kept
    "starts": lambda race, new_ids: race.starts,  # kept
    "winner_to": lambda race, new_ids: new_ids[race.winner_to] if race.winner_to else "",  # pointed at the copy
    "crews": lambda race, new_ids: (),  # nobody has entered yet
    "result": lambda race, new_ids: (),  # nobody has rowed yet
}


def race_again(race, new_ids):
    undecided = {field.name for field in fields(race)} ^ RACE_AGAIN.keys()
    if undecided:
        raise TypeError(f"nobody has decided how to copy: {', '.join(sorted(undecided))}")
    return type(race)(**{name: decide(race, new_ids) for name, decide in RACE_AGAIN.items()})


def regatta_again(regatta, on, new_id):
    """Next year's regatta, made from this year's. The club is the same club, not a copy of it."""
    new_ids = {race.id: new_id() for race in regatta.races}
    return Regatta(id=new_id(), on=on, club=regatta.club,
                   races=tuple(race_again(race, new_ids) for race in regatta.races))
```

### TypeScript
```typescript
type NewIds = ReadonlyMap<string, string>;

function newIdOf(old: string, newIds: NewIds): string {
  const id = newIds.get(old);
  if (id === undefined) throw new Error(`no new id for ${old}`);
  return id;
}

// One decision for each field of a Race. Leave one out, or add a field to Race, and this does not compile.
const RACE_AGAIN: { readonly [Field in keyof Race]: (race: Race, newIds: NewIds) => Race[Field] } = {
  id: (race, newIds) => newIdOf(race.id, newIds), // fresh
  title: (race) => race.title, // kept
  starts: (race) => race.starts, // kept
  winnerTo: (race, newIds) => (race.winnerTo === null ? null : newIdOf(race.winnerTo, newIds)), // pointed at the copy
  crews: () => [], // nobody has entered yet
  result: () => [], // nobody has rowed yet
};

const raceAgain = (race: Race, newIds: NewIds): Race => ({
  id: RACE_AGAIN.id(race, newIds),
  title: RACE_AGAIN.title(race, newIds),
  starts: RACE_AGAIN.starts(race, newIds),
  winnerTo: RACE_AGAIN.winnerTo(race, newIds),
  crews: RACE_AGAIN.crews(race, newIds),
  result: RACE_AGAIN.result(race, newIds),
});

/** Next year's regatta, made from this year's. The club is the same club, not a copy of it. */
function regattaAgain(regatta: Regatta, on: CalendarDay, newId: () => string): Regatta {
  const newIds = new Map(regatta.races.map((race) => [race.id, newId()]));
  const races = regatta.races.map((race) => raceAgain(race, newIds));
  return new Regatta({ id: newId(), on, club: regatta.club, races });
}
```

Why the table `RACE_AGAIN`, when a function with six lines would do? Because of what happens in two years. Somebody adds a field to `Race`, say the photographs taken at the finish. In the six-line version nothing happens at all. If it was written with `replace`, next June's races have last June's pictures. If it was written with the constructor, the new field silently gets its default, which is right for photographs and wrong for the next field, the length of the course. The question "and when the regatta is copied?" was never asked.

In TypeScript the table has a *mapped type*. `[Field in keyof Race]` says: one entry for each field of `Race`, no more and no fewer, and each must return the type of that field. Add `photos` to `Race`, and the program does not compile until someone has decided. Python cannot say that before the program runs, so `race_again` compares the table with the fields and raises `TypeError: nobody has decided how to copy: photos`. That is later than the compiler and still earlier than June: the first test that copies any race will stop there.

This is a general remedy for knowledge about fields that lives outside the class. If a list somewhere must have an entry for every field, make the program compare the two.

Notice also what `regatta_again` does at the end. It calls `Regatta(...)`, the ordinary constructor, with all its checks. If the table had left `winner_to` pointing at R3, the new regatta has no race with that id, and it would be refused on the spot. Copying is another way of making, and it goes through the same door.

### Which day is "the same again"?

The date is not among the decisions above, because it is not copied. It is an argument. Whoever writes the button must still offer a sensible suggestion, and the obvious one is wrong.

Regattas are held on Sundays, so adding a year will not do: 14 June 2026 is a Sunday and 14 June 2027 a Monday. Adding 52 weeks gives a Sunday, 13 June 2027. It looks right, and it goes on looking right for five years. But 52 weeks are 364 days, so the date slips by one day a year and by two in a leap year. In 2032 it lands on 6 June, when the club has had its posters printed for the 13th.

![Dots for 52-week steps from 14 June 2026 fall steadily and leave the band of the second Sunday, between the 8th and the 14th of June, in 2032](07-sundays.svg)
<p align="center">Figure 13: two rules that agree for six regattas in a row</p>

The secretary never thought of it as "52 weeks later". Asked, she says "it's the second Sunday in June, because the week before is the school holiday". That is a rule about the calendar, and `second_sunday_of_june` states it. When you have two rules that agree on every example you were given, do not pick the one that is easier to write. Ask which one is meant, and offer the date where they part: "in 2032, is it the 6th or the 13th?"

### What the tests ask

A copy can be checked without comparing it to a list of expected fields, by asking for its properties. Take any regatta, make its copy, and see that:

- no id occurs in both, and none twice in the copy;
- the arrows have the same pattern, so that if the first race of the old one leads to its third, then the first of the new one leads to *its* third;
- the club is the same object in both;
- the old regatta is equal to what it was before the button was pressed.

The last is worth its line. A copy that empties the results by clearing a shared list would pass the other three and wipe out last year.

### When it is worth it

Making an object from an existing one has a name, the *Prototype* pattern, and it earns its keep where setting up takes a person's work: the races of a regatta, a page layout, the standard contract. If the original is only a set of constants, a function that builds it, like `lake_regatta` above, is simpler than copying a master object, and it cannot be spoilt by someone who edited the master.

Ask, too, whether there should be a copy at all. If the club ran the *same* races each year and never altered them, the races could be a value called a programme, shared by all the years, with the crews and results stored beside it. The club said that they move the veterans' race about, so each year has its own.

## Doors at the side

The constructor is the one door, and this chapter leans on it: a `TimeSlot` that exists is right. How true is that? In every program there are ways to an object that do not lead through its constructor.

The commonest is not technical at all. The website checks the times in its own code, the constructor does not, and one day someone writes an import for a spreadsheet of old bookings. The import has never heard of the website's checks. So the check belongs in the value, and a form may check as well for the sake of friendlier messages.

The others are in the languages. `side_doors` tries each of them with a slot that ends before it starts.

### Python
```python
import copy
import pickle
from dataclasses import replace


def side_doors():
    """Every other way to a TimeSlot, asked for one that ends before it starts. True where it gets in."""
    good, bad_end = TimeSlot(540, 600), 500

    def by_new():
        slot = TimeSlot.__new__(TimeSlot)  # what unpickling does: an empty object, then the fields
        slot.__dict__.update(start=540, end=bad_end)
        return slot

    def by_pickle():
        saved = pickle.dumps(good)
        return pickle.loads(saved.replace((600).to_bytes(2, "little"), bad_end.to_bytes(2, "little")))

    def by_force():
        slot = copy.copy(good)
        object.__setattr__(slot, "end", bad_end)
        return slot

    doors = {"replace": lambda: replace(good, end=bad_end), "moved": lambda: good.moved(-600),
             "parse": lambda: TimeSlot.parse("09:00-08:20"), "unpickling": by_pickle,
             "__new__": by_new, "object.__setattr__": by_force}
    open_doors = {}
    for name, enter in doors.items():
        try:
            slot = enter()
            open_doors[name] = slot.start >= slot.end
        except ValueError:
            open_doors[name] = False
    return open_doors


class KeptSlot(TimeSlot):
    """A slot that may be pickled: loading calls the constructor again, checks included."""

    def __reduce__(self):
        return type(self), (self.start, self.end)
```

### TypeScript
```typescript
/** Every other way to something the compiler calls a TimeSlot, asked for one that ends before it starts. */
function sideDoors(): Record<string, boolean> {
  const good = new TimeSlot(540, 600);
  const doors: Record<string, () => TimeSlot> = {
    parse: () => TimeSlot.parse("09:00-08:20"),
    moved: () => good.moved(-600),
    "JSON.parse and a cast": () => JSON.parse('{"start":540,"end":500}') as TimeSlot,
    "spread and a cast": () => ({ ...good, end: 500 }) as TimeSlot,
    "Object.create": () => Object.assign(Object.create(TimeSlot.prototype) as TimeSlot, { start: 540, end: 500 }),
    structuredClone: () => Object.assign(structuredClone(good), { end: 500 }),
  };
  const open: Record<string, boolean> = {};
  for (const [name, enter] of Object.entries(doors)) {
    try {
      const slot = enter();
      open[name] = slot.start >= slot.end;
    } catch {
      open[name] = false;
    }
  }
  return open;
}

/** Turns whatever came out of JSON into a slot, by way of the constructor. */
function slotFromJson(value: unknown): TimeSlot {
  if (typeof value !== "object" || value === null || !("start" in value) || !("end" in value)) {
    throw new TypeError("a slot needs a start and an end");
  }
  if (typeof value.start !== "number" || typeof value.end !== "number") throw new TypeError("start and end are numbers");
  return new TimeSlot(value.start, value.end);
}
```

| Language | Door | A bad slot gets in? |
| --- | --- | --- |
| Python | `replace`, `moved`, `parse` | no |
| Python | unpickling | yes |
| Python | `TimeSlot.__new__` and filling in the fields | yes |
| Python | `object.__setattr__` | yes |
| TypeScript | `parse`, `moved` | no |
| TypeScript | `JSON.parse(...) as TimeSlot` | yes |
| TypeScript | `{ ...slot, end: 500 } as TimeSlot` | yes |
| TypeScript | `Object.create`, then assigning the fields | yes |
| TypeScript | `structuredClone` | yes, a changeable object without methods |

The "yes" lines are of two kinds. `object.__setattr__`, `__new__` and `Object.create` are deliberate. Nobody writes them by accident, and a colleague will ask about them in review. A constructor is a protection against mistakes, not against someone who is determined to get round it, and you can leave these alone.

The others are used every day by people who mean no harm. Python's `pickle`, which stores objects and brings them back, creates an empty object and puts the saved fields into it. The constructor is not called. So if the rule was tightened after the object was saved, or the file is damaged, an invalid slot appears in the middle of a program that is sure there are none. The remedy is a method that tells `pickle` to rebuild by calling the class, as `KeptSlot` does. (A dataclass is equal only to objects of exactly its own class, so do not mix `KeptSlot` with `TimeSlot` in one set. In a real program you would put the method into `TimeSlot`.) Never unpickle data from strangers in any case, since a pickle can run code.

In TypeScript the common one is the cast. `JSON.parse(text) as TimeSlot` compiles, and what comes back is a plain object without `length` or `clashesWith`, which nobody has checked. A cast converts nothing. It tells the compiler to stop asking. Data from outside should be treated as `unknown` and handed to a function such as `slotFromJson`, which looks at each part and ends at the constructor.

There is one legitimate reason to go round the door: speed, when a million rows come out of your own table and each was checked on its way in. The validation library Pydantic offers a method for it, `model_construct`, and its documentation says plainly that it can create invalid models. If you need such a thing, give it a name that sounds like what it is, `from_trusted_row`, and measure first. On one laptop, making a checked `TimeSlot` and making the same dataclass without checks both took about one millionth of a second, and the difference was smaller than the noise.

## One field more

Every class in this chapter will get another field one day. For objects in memory that is a small edit. For objects that were *stored* before the edit it is a question about the past.

### Python
```python
DEFAULTS = {field.name: field.default for field in fields(HireRequest) if field.default is not MISSING}


def slot_from_text(text):
    """Text that this program wrote itself, so the marker can be trusted."""
    late = text.removesuffix(" next day")
    return TimeSlot.parse(text) if late == text else LateSlot.parse(late)


def request_row(request):
    """Every field, written out. Nothing is left to be guessed later."""
    return {**{field.name: getattr(request, field.name) for field in fields(request)}, "slot": str(request.slot)}


def short_row(request):
    """Tempting: leave out whatever equals today's default."""
    return {name: value for name, value in request_row(request).items() if DEFAULTS.get(name, MISSING) != value}


def request_from_row(row, defaults=DEFAULTS):
    return HireRequest(**{**defaults, **row, "slot": slot_from_text(row["slot"])})
```

### TypeScript
```typescript
type RequestRow = Readonly<{
  room: string; slot: string; group: string; people: number;
  chairs?: string; projector?: boolean; teaUrn?: boolean; stepFree?: boolean; notes?: string;
}>;
type Defaults = Readonly<{ chairs: string; projector: boolean; teaUrn: boolean; stepFree: boolean; notes: string }>;

const DEFAULTS: Defaults = { chairs: "rows", projector: false, teaUrn: false, stepFree: false, notes: "" };

/** Text that this program wrote itself, so the marker can be trusted. */
const slotFromText = (text: string): Slot =>
  text.endsWith(" next day") ? LateSlot.parse(text.slice(0, -" next day".length)) : TimeSlot.parse(text);

/** Every field, written out. Nothing is left to be guessed later. */
const requestRow = (request: HireRequest): RequestRow => ({ ...request, slot: String(request.slot) });

/** Tempting: leave out whatever equals today's default. */
function shortRow(request: HireRequest): RequestRow {
  const defaults = new Map<string, unknown>(Object.entries(DEFAULTS));
  const { room, slot, group, people, ...rest } = requestRow(request);
  const changed = Object.entries(rest).filter(([name, value]) => defaults.get(name) !== value);
  return { room, slot, group, people, ...Object.fromEntries(changed) };
}

function requestFromRow(row: RequestRow, defaults: Defaults = DEFAULTS): HireRequest {
  const { chairs, slot, ...rest } = { ...defaults, ...row };
  return new HireRequest({ ...rest, slot: slotFromText(slot), chairs: layoutOf(chairs) });
}
```

There are two ways to write a request into a row. `request_row` writes every field. `short_row` leaves out whatever equals the default, which saves space and makes rows pleasant to read. The choir's row has four entries instead of nine.

In 2027 the hall buys stackable chairs that nobody likes to put out, and the default for new requests changes from rows to none. It is a change of one word. That evening the choir, which booked its spring Thursdays in December, arrives in an empty room. Its request had said "rows" by saying nothing, and nothing now means something else.

```text
stored in 2026                                       read in 2026      read in 2027
full row    chairs: rows                             rows              rows
short row   (chairs left out, it was the default)    rows              none
```

The choir did choose rows: it saw a form with rows on it and pressed Send. A default is a decision made *for* somebody at the moment of asking, and once it is made, it is theirs. So store the result of the decision, and let the default apply only when something new is made.

### Two defaults, not one

Then a field arrives that no old row can have. From February the hall charges for heating, and requests get a `heating` field, yes by default, because everyone wants it. What do the old rows say?

Not "yes". Those people never agreed to pay. For rows from before the change the right value is "no", even though the default for new requests is "yes". These are separate facts: what we suggest to someone who asks today, and what was true of requests made before the question existed. In code, the first belongs in the class, the second in the function that reads rows. `request_from_row` has a parameter for it, `defaults`, and a program that has lived for some years passes it a table which nobody touches when the class changes. Sometimes neither value is honest. Then the field must be able to say "not asked", and whoever sends the invoice has to deal with it. How to bring old rows forward version by version is the subject of a section in Chapter 4.

### A stricter constructor

The opposite change is more dangerous. In March the fire officer rules that no hire in the building may have more than 200 people. Someone adds the 200 to the constructor of `HireRequest`, next to "at least one person". The tests pass. The report for last year crashes, because at the harvest supper there were 230.

The constructor runs when an old object is loaded, too. That is what makes it trustworthy, and it means that its rules have to hold for *all* objects, those from the past included. "At least one person" has always been true of a hire, and always will be. "At most 200" became true in March. A rule with a starting date is about accepting new requests, so it belongs to the step that accepts them, beside the check that the room is large enough.

So before a line goes into a constructor, ask: could a real one, from any year, have broken this? If yes, it is a policy, and Chapter 4 is about those.

### Names and places

Two smaller things make such changes easier. Callers who name their arguments do not notice a new optional field, which is one more reason for `kw_only=True` and options objects. And store fields under names, not by position. A row that says `true, false, true` is right until someone sorts the fields by alphabet.

## The same wish, sent twice

The choir's secretary presses Send in a lift. The request reaches the hall, eleven hires are made, and the answer is lost on the way back. Her telephone does what telephones do and sends the request again. The ledger answers "taken: 2026-10-01 (Thursday choir), 2026-10-08 (Thursday choir) …". The choir is told that its room has been taken by the choir.

At least a clash prevented the worst. For things that do not clash, an order for blinds or a gift voucher, the second message makes a second one, and somebody pays twice.

The trouble is one of identity. The two messages are equal in every field, and that does not settle whether they are one wish or two. Two vouchers for the same amount on the same afternoon may well be meant. The server cannot tell from the content. Only the sender knows whether she is asking again or asking for another, so the sender must say so: the page draws an id when the form is *opened*, and sends the same id with every attempt.

### Python
```python
class OnceEach:
    """Books each wish once, however often it arrives."""

    def __init__(self, ledger):
        self._ledger, self._done = ledger, {}

    def book(self, wish, request, plan):
        """`wish` is an id that the sender made up when the form was opened."""
        if wish not in self._done:
            hires = self._ledger.book(request, plan)  # a refusal leaves no trace, so a corrected form may come
            self._done[wish] = (request, plan, hires)
        first_request, first_plan, hires = self._done[wish]
        if (request, plan) != (first_request, first_plan):
            raise ValueError(f"wish {wish} was already used for something else")
        return list(hires)
```

### TypeScript
```typescript
class OnceEach {
  // Books each wish once, however often it arrives.
  private readonly ledger: Ledger;
  private readonly done = new Map<string, { asked: string; hires: readonly Hire[] }>();

  constructor(ledger: Ledger) {
    this.ledger = ledger;
  }

  /** `wish` is an id that the sender made up when the form was opened. */
  book(wish: string, request: HireRequest, plan: Plan): Hire[] {
    const asked = JSON.stringify([requestRow(request), plan.dates()]);
    let entry = this.done.get(wish);
    if (entry === undefined) {
      entry = { asked, hires: this.ledger.book(request, plan) }; // a refusal leaves no trace, so a corrected form may come
      this.done.set(wish, entry);
    }
    if (entry.asked !== asked) throw new Error(`wish ${wish} was already used for something else`);
    return [...entry.hires];
  }
}
```

Chapter 1 has the word for this: `book` has become idempotent, which means that doing it twice has the same effect as doing it once. The second message gets the same eleven numbers as the first, and the secretary never learns that anything was lost.

Three details are easy to miss. A *refusal* is not remembered, for the same reason that `MadeOnce` forgets a failure: she corrects the form and sends it again from the same page, and it has to be tried afresh. If the same id arrives with *different* contents after a success, that is an error and not a repeat, and it should be said loudly, since one of the two would otherwise vanish. That comparison is a single `!=` in Python, because requests and plans are values. And in a real system the note "this wish is done" must be saved in the same transaction as the hires. Otherwise the program will one day stop between the two, and the next attempt is back at the beginning of this section. A rule in the database that allows each wish id only once also takes care of two copies that arrive at the same moment.

So there are two identities in play. The wish gets its id from the visitor, before anything exists. The hire gets its number from the hall, when it is made. Trying to use one for both is what makes this problem look hard.

## How often is it checked?

An immutable timetable that checks everything in its constructor is easy to trust. It is also easy to use in a way that makes it slow. A term has 100 classes, they arrive one by one, and someone makes a new, bigger timetable for each.

### Python
```python
def quick_clash(sessions):
    """A pair that clashes, or None. Sorted by start, a clash always shows between neighbours."""
    by_place = {}
    for session in sessions:
        by_place.setdefault((session.day, "room", session.room), []).append(session)
        by_place.setdefault((session.day, "tutor", session.tutor), []).append(session)
    for group in by_place.values():
        group.sort(key=lambda session: session.slot.start)
        for earlier, later in zip(group, group[1:]):
            if later.slot.clashes_with(earlier.slot):
                return earlier, later
    return None


def comparisons_needed(count):
    """How often each way compares two classes while a term of `count` classes is entered one by one."""
    asked = 0

    @dataclass(frozen=True, kw_only=True)
    class Counted(Session):
        def clashes_with(self, other):
            nonlocal asked
            asked += 1
            return super().clashes_with(other)

    term = [Counted(title=f"class {n}", room=f"room {n}", day="tue", slot=TimeSlot(600, 660), tutor=f"tutor {n}")
            for n in range(count)]
    for n in range(1, count + 1):
        Timetable(term[:n])  # a whole new timetable for every class that arrives
    rebuilt, asked = asked, 0
    for n, session in enumerate(term):
        any(session.clashes_with(other) for other in term[:n])  # what the builder's `add` does
    Timetable(term)
    return rebuilt, asked
```

### TypeScript
```typescript
/** A pair that clashes, or null. Sorted by start, a clash always shows between neighbours. */
function quickClash(sessions: Iterable<Session>): readonly [Session, Session] | null {
  const byPlace = new Map<string, Session[]>();
  for (const session of sessions) {
    for (const key of [JSON.stringify([session.day, "room", session.room]), JSON.stringify([session.day, "tutor", session.tutor])]) {
      byPlace.set(key, [...(byPlace.get(key) ?? []), session]);
    }
  }
  for (const group of byPlace.values()) {
    group.sort((a, b) => a.slot.start - b.slot.start);
    for (const [i, later] of group.slice(1).entries()) {
      if (later.slot.clashesWith(group[i].slot)) return [group[i], later];
    }
  }
  return null;
}
```

The Python listing also has a function, `comparisons_needed`, that counts how often two classes are compared. (All its classes are on the same day in different rooms, so nothing clashes and every pair has to be looked at.)

| Classes | A new timetable each time | The builder, then the constructor |
| --- | --- | --- |
| 30 | 4,495 | 870 |
| 100 | 166,650 | 9,900 |

A timetable with $n$ classes compares each with all the earlier ones, $n(n-1)/2$ pairs. The builder does that once while the classes come in, and the constructor once more at the end, which makes $n(n-1)$. Rebuilding does it for every size on the way up, and the sum of all those is $(n-1)n(n+1)/6$. For 300 classes that would be 4,499,950 against 89,700. Ten times the classes make a thousand times the work in the one case, and a hundred times in the other.

![Three lines on a scale of powers of ten: rebuilding climbs steepest, the builder less, comparing neighbours only least; at 3,000 classes each lies several hundred times below the one above](07-comparisons.svg)
<p align="center">Figure 14: the circles are counted by the code, the lines come from the formulas</p>

The builder and the constructor do the same work twice. Leave it so. The builder checks in order to complain at the right moment, and the constructor because it cannot know who is calling, and the second price is as low as the first.

What can be made cheaper is a single check. To find out *whether* a term has a clash, you do not need every pair. Sort the classes in one room on one day by their start, and compare each only with the next.

Is that enough? Suppose two classes in the sorted list clash, and they are not neighbours. The later one starts before the earlier one ends. The class that comes right after the earlier one starts no later than that, so it too starts before the earlier one ends. And since it lasts at least a minute, it shares at least the minute at which it starts. So the earlier class clashes with its neighbour as well. If there is any clash, some pair of neighbours clashes.

The proof uses the words "since it lasts at least a minute". That is not something `quick_clash` checks. It is the constructor's promise that `start < end`, made in another listing by code that knows nothing about sorting. With an empty slot from 18:30 to 18:30 in the list the argument would have a gap. This is the return on a strict constructor: it lets you reason about code far away from it.

`quick_clash` reports *a* clash, and for a message that says which class clashes with which earlier one, the slow version is the friendlier. With forty classes the slow version is also fast enough. The hall kept it, and the import for the county's 3,000 classes uses the other.

## A clinic for half-made objects

Six short programs, each with something wrong in the way it makes things. Cover the paragraph below each one and find the fault first.

### The enquiry from this morning

```text
@dataclass(frozen=True)
class Enquiry:
    group: str
    received: datetime = datetime.now()
```

All enquiries were received at 08:02. The default is an expression, and Python works it out once, when the class is defined, which is when the server starts. Write `field(default_factory=datetime.now)` to have it worked out for each object. Better still, have no default, and let the caller pass the time: a constructor that looks at the clock makes a different object on each run, and no test can say what to expect.

### The shared list

```text
class Term:
    def __init__(self, sessions=[]):
        self.sessions = sessions
```

It is the same fault in its most famous form. One list is created when the function is defined, and every term made without an argument shares it: append yoga to one, and it is in all of them. Use `()` or `None` as the default, and copy what you are given. Dataclasses refuse a list as a default, with a `ValueError`, for just this reason. TypeScript evaluates defaults on every call and has neither problem.

### The notice that says "undefined"

```text
class Notice {
  readonly text: string;
  constructor() { this.text = this.compose(); }
  compose(): string { return "notice"; }
}
class RoomNotice extends Notice {
  room = "small hall";
  compose(): string { return `to let: ${this.room}`; }
}
```

`new RoomNotice().text` is `to let: undefined`. The parent's constructor runs first and calls `compose`, which has been replaced by the child's version, which reads a field that the child has not set yet. In Python the same shape at least fails loudly, with `'RoomNotice' object has no attribute 'room'`. A constructor that calls a method which others may replace hands out an object before it is finished, to its own subclass. Keep constructors to checking and storing, and work the text out when it is asked for.

### The check that went on holiday

```text
class Deposit:
    def __init__(self, pence):
        assert pence > 0, "a deposit is more than nothing"
        self.pence = pence
```

It works on every developer's machine. On the server Python is started with `-O`, which removes every `assert`, and a deposit of −500 is made without a murmur. An `assert` is a note among programmers about what cannot happen. For what must not be let in, write `if` and `raise`.

### The screen that would not die

```text
class Screen {
  constructor(desk: Desk, hall: string) {
    desk.listeners.push(() => this.draw());
    this.logo = loadLogo(hall);        // fails for the chapel: no logo yet
  }
```

The caller gets an error and has no screen. The desk has one, though. It was given away in the first line, and at the next booking the desk calls `draw` on an object that has no logo and was never finished. An object that hands itself to somebody else in its constructor can be seen half-made. Do everything that can fail first, or, better, let the constructor only build, and have a named creator, or the caller, connect the finished screen to the desk. (Who should disconnect it again is a question for Chapter 6, Letting Others Know.)

### The refund to nobody

```text
def refund(number, pence): ...

refund(2500, 4071)
```

Hire number 4071 should have got 25 pounds back. Hire 2500 got 40.71. Both arguments are whole numbers, both are plausible, and the only thing that told them apart was their place. With the values of this chapter the call reads `refund(HireNumber.parse("7KQ-4MJ"), Money(2500, "GBP"))`. Swapped, it does not compile in TypeScript, and in Python it fails at the first use. Where a type of its own would be too much, force the names: `def refund(*, number, pence)`.

## When making goes too far

This chapter has been adding: creators, builders, ledgers, tables of decisions. Here is what the same ideas look like in the wrong place. The class describes a room, with a name and a number of seats.

```text
class RoomFactory(ABC):
    @abstractmethod
    def create_room(self, builder): ...

class DefaultRoomFactory(RoomFactory):
    def create_room(self, builder):
        return builder.build()

class RoomBuilder:
    def __init__(self):
        self._name = None
        self._seats = None
    def with_name(self, name):
        self._name = name
        return self
    def with_seats(self, seats):
        self._seats = seats
        return self
    def build(self):
        if self._name is None or self._seats is None:
            raise ValueError("incomplete room")
        return Room(self._name, self._seats)

room = DefaultRoomFactory().create_room(RoomBuilder().with_name("studio").with_seats(20))
```

Everything here has a respectable name. Now ask of each piece what would go wrong without it. Without the builder, `Room(name="studio", seats=20)` says the same, and a forgotten argument is reported by the language itself instead of by a check that someone had to write. Without the abstract factory, nothing at all is lost, since there is one kind of room. What remains is four lines:

```text
@dataclass(frozen=True)
class Room:
    name: str
    seats: int
```

The long version is worse in a way that goes beyond its length. It *looks* like a place where decisions are made. A reader who wants to know how rooms come about has to open three classes to learn that nothing happens there. And the builder brings back what the chapter began by removing, an object that exists and is not ready.

Four signs that a piece of creation code can go:

- A factory with one product, or an interface with one implementation and no second one in sight.
- A builder whose steps can be called in any order and never look at each other.
- A creator that passes its arguments on unchanged, such as `Room.of(name, seats)`.
- A `kind` read from a settings file that has had the same value since the first day.

Each may have been put there for a future that has not come. Cutting them is safe, because the way back is short. If a second kind of room does turn up, a function that chooses between two classes takes five minutes to write, and by then you will know what the difference is.

There is an opposite mistake, which costs more. If the same three lines appear wherever a hire is made, first the number, then the check for clashes, then the entry in the ledger, then something *is* being decided there, and it deserves a home. The number of lines is a bad guide. Ask whether there is knowledge in the call that a caller could get wrong.

## Choosing a way to create

Every object needs a constructor that checks; it is the one door. The other techniques are optional, and their usual names are given in brackets, because interviewers use them.

| Technique | Use it when | Skip it when |
| --- | --- | --- |
| Named creators (static factory methods) | input arrives in several shapes, or a name makes a call clearer | there is only one obvious way to make the object |
| Keyword arguments or an options object | many settings, most of them optional | there are two or three settings |
| A builder | parts arrive one at a time and later parts are checked against earlier ones | the settings are independent of each other |
| A function that chooses the class (simple factory) | the input decides the class, such as a `kind` column that picks one-off or weekly hires | only one class is possible |
| One instance made at start-up | an expensive shared resource, such as a connection pool | the object is cheap or holds per-request state |
| Creating with a way back | setting up takes several steps that can fail and must be undone | one step, or steps with nothing to undo |
| Copying an existing object (prototype) | setting up took a person's work, and most of it stays the same | a function could build the original just as well |
| Matching families from one object (abstract factory) | several things must come from the same set, such as fonts, paper and ink for one printer | the parts can be mixed freely |

Read the table from the top, because the cheap techniques come first. Most classes in most programs never get past keyword arguments. Rows combine, too: the ledger in version five uses a function that chooses the plan, a value that checks itself, and one instance made at start-up, and none of them knows about the others.

Three questions usually settle it. *Can the caller get it wrong?* Then there is a rule, and it goes into the constructor. *Does the caller know what to ask for in words of his own?* Then those words are the name of a creator. *Does the caller have everything now?* If so, he calls something once; if not, he needs a draft or a builder that lives until he has.

### What to call it

A creator's name is the only part of it that callers see, and this chapter has used a small vocabulary on purpose.

| Name | Promise |
| --- | --- |
| `parse(text)` | reads one written form, strictly, or refuses |
| `written(...)`, `lasting(...)`, `ending(...)` | says how the caller thinks of the thing; converts, then checks |
| `with_check(five)` | the argument is not complete; the creator adds what is missing |
| `plan_from_row(row)` | may return one of several classes |
| `mint(...)`, `open(...)` | does something in the world: draws a number, moves a roof |

The line above the last row matters most. The other names promise the same answer for the same input, whenever you ask. A name like `mint` warns that each call is an event. If a method called `of` or `from` quietly drew a number or read the clock, a reader would move the call to another line without a second thought, and be wrong.

## Alternatives that were turned down

A design is easier to defend when you can say what else you looked at. These came up for the hall, and for each there are programs in which it would win.

| Alternative | What speaks for it | Why the hall did without |
| --- | --- | --- |
| Setters and a `validate()` method | many form libraries expect it | someone forgets the call; the type says nothing about whether it was made |
| An `is_valid` flag | no exceptions | every reader has to look at it, for ever |
| Allow late slots in `TimeSlot`, as minutes up to 1,560 | one class fewer | takes a promise away from all existing code, and clashes go unseen |
| A validation library (Pydantic, Zod) | reports all problems at once, reads JSON, less to write | a good choice for the form; the classes were small enough by hand, and the rules needed explaining here |
| A UUID as the hire number | no check for repeats | cannot be read over the telephone |
| A container that builds objects from their types | saves writing start-up code in very large programs | the hall's start-up code is one page, and can be read |
| Loading rows without the constructor | faster, in theory | leaving out the checks saved nothing that could be measured |

A word about the libraries. They do what version two does by hand. `safeParse` in Zod returns an object that is either a success with data or a failure with an error, the same shape as `Reading`. Pydantic raises one exception that lists all the errors. If you use one, keep its models at the edge, for what comes in, and turn them into your own values one step further in. Otherwise the rules of a web form become the rules of the hall.

## How to test construction

Construction is the easiest part of a design to test, because a constructor takes plain inputs and either returns an object or refuses. Turn a table of inputs and outcomes, like the one for `parse`, into checks; when a bad booking is reported, the fix begins with a new row. Add a round trip: for any slot in the standard form, `str(TimeSlot.parse(text)) == text`. Add a random check against an independent model: for thousands of random pairs, the constructor should accept exactly those with `0 <= start < end <= 1440`, and `clashes_with` should agree with "do the two sets of minutes share a minute?". Where two languages must agree, feed both the same inputs and compare.

### Stand on every edge

Random values rarely land on an edge, and mistakes in a check live nowhere else. A constructor with limits has few of them, so try them all. For a slot the interesting numbers are 0 and 1,440, with one step to either side of each. Six values for the start and six for the end make 36 pairs.

![A grid of six starts by six ends in which only six squares are accepted: 0 to 1, 0 to 1439, 0 to 1440, 1 to 1439, 1 to 1440 and 1439 to 1440](07-edges.svg)
<p align="center">Figure 15: which edge values a time slot accepts; each comparison in the constructor has squares that depend on it alone</p>

Write the six expected pairs down by thinking, not by running the code and copying what it says. Then change the constructor on purpose. Replace `start < end` by `<=`, and squares on the diagonal light up. Replace `end <= DAY` by `<`, and the column under 1440 goes dark. If you can alter a comparison and no square changes, the grid lacks a value.

### Give tests something to stand on

Tests also need many valid objects. Writing out every field in every test makes tests long, and when `Session` gains a field, forty tests break at once. A small helper fixes both.

### Python
```python
def a_session(**changes):
    """A valid class for tests. Say only what the test is about."""
    usual = dict(title="yoga", room="small hall", day="tue", slot=TimeSlot.parse("18:00-19:00"), tutor="Ines")
    return Session(**{**usual, **changes})


def a_request(**changes):
    usual = dict(room="small hall", slot=TimeSlot.parse("18:00-20:00"), group="Thursday choir", people=30)
    return HireRequest(**{**usual, **changes})


def edges_let_in(make, values):
    """Which pairs of these values does a constructor accept?"""
    accepted = set()
    for pair in ((a, b) for a in values for b in values):
        try:
            make(*pair)
            accepted.add(pair)
        except ValueError:
            pass
    return accepted
```

### TypeScript
```typescript
/** A valid class for tests. Say only what the test is about. */
const aSession = (changes: Partial<Session> = {}): Session => ({
  title: "yoga", room: "small hall", day: "tue", slot: TimeSlot.parse("18:00-19:00"), tutor: "Ines", ...changes,
});

const aRequest = (changes: Partial<HireOptions> = {}): HireRequest =>
  new HireRequest({ room: "small hall", slot: TimeSlot.parse("18:00-20:00"), group: "Thursday choir", people: 30, ...changes });

/** Which pairs of these values does a constructor accept? */
function edgesLetIn(make: (a: number, b: number) => unknown, values: readonly number[]): string[] {
  return values.flatMap((a) => values.flatMap((b) => {
    try {
      make(a, b);
      return [`${a},${b}`];
    } catch {
      return [];
    }
  }));
}
```

`a_session(tutor="Bram")` says that this test is about the tutor. Everything else is filled in and valid. The helper goes through the real constructor, so an example can never be something that the program would refuse.

One habit has to go with it: a test must name every value on which its result depends, even when the default happens to be the same. If the test expects two classes to clash "because both are in the small hall", it should say `room="small hall"` twice. Otherwise somebody changes the usual room in the helper, and twenty tests fail for a reason that is nowhere to be seen in them.

### Test the making as well

Some things in this chapter are not about a finished value, and each needs its own kind of test.

- *The thing that must not compile.* That a `Night` cannot be made with `new`, or that a race's field without a decision is an error, is a promise by the compiler. Keep a small file for each that should fail to compile, and a script that checks that it does. A promise that nobody tests is lost by accident when someone makes a type looser.
- *All or none.* After a refused `book`, the ledger must be as long as it was. Run a random mixture of bookings against a simple model, a dictionary from room and minute to group, and after each step ask both.
- *Made once.* Let twelve threads ask at the same moment for something whose making takes ten milliseconds, and count how often it was made. Without the lock this test fails nearly every time, which is what makes it worth having.
- *Undone.* For creation in steps, break every combination of parts, as the observatory did.
- *Read back.* Write out one row by hand for each shape that was ever stored, keep them in the test folder for good, and load them all. They are the only witnesses to how things used to be.

## Python and TypeScript, where they differ

| Question | Python | TypeScript |
| --- | --- | --- |
| Who may call the constructor? | anybody | `private` stops callers, at compile time |
| Can a constructor wait for something? | no; use an `async` class method | no; use an `async` static method |
| How are many settings passed? | keyword arguments, `kw_only=True` | one options object, destructured |
| What does `==` compare? | the fields, for a dataclass | identity; write `equals` yourself |
| What keeps an object from changing? | `frozen=True`, at run time | `readonly` at compile time, `Object.freeze` at run time |
| When is a default worked out? | once, when the function is defined | on every call |
| A list with an entry for each field? | compare with `fields()` at run time | a mapped type, at compile time |
| Tidying up at the end of a block? | `with` | `try` and `finally` |

Two of these change how you design.

Since TypeScript has no equality for values, a value cannot be used as the key of a `Map`. The ledger uses the text of the number. This is a further reason for canonical forms: the text can stand for the value only if each value has exactly one text.

And since TypeScript compares *shapes*, `{ start: 540, end: 500 }` would be accepted as a `TimeSlot` if the class had nothing but these two fields. It is the methods that make the difference here, as a plain object does not have them. For a value without methods, such as a date kept as text, use a *branded type*. `CalendarDay` in version three is a string with an invisible mark, and only `calendarDay` puts it there. At run time the mark does not exist, and it costs nothing. The compiler will not take an ordinary string where the mark is asked for.

Whole numbers need care on both sides. In Python, `True` is an `int` as far as `isinstance` can tell, so the constructors here ask for `type(value) is int`. In TypeScript there is only `number`, and `NaN` is one. Every `<` and `>` with `NaN` is false, so a check written as "refuse if start is below 0" lets it in. Write the condition that must hold and refuse everything else: `if (!(0 <= start && start < end))`.

Last, a small difference that is hard to find when it bites. Python's `strip()` and JavaScript's `trim()` do not agree on what white space is: JavaScript removes the invisible mark U+FEFF that some programs put at the start of a file, and Python leaves it; Python removes the control character U+001C, and JavaScript leaves it. If two programs must read the same forms, state which characters you remove.

## Mock interview: twelve map painters

**Interviewer:** We serve maps as pictures. A program called a renderer draws one square of the map. Loading one takes four seconds, and drawing a square takes a fifth of a second. How would you manage the renderers?

*The question sounds as if it wanted a pattern. The candidate asks for numbers.*

**Candidate:** How many squares are asked for each second?
**Interviewer:** Forty at the busiest time.
**Candidate:** And can one renderer draw two squares at once?
**Interviewer:** No. It mixes them up.
**Candidate:** What does one cost while it's idle?
**Interviewer:** About half a gigabyte of memory. Our machine has room for twelve or thirteen.

*Those three facts decide the design, and she says so.*

**Candidate:** Loading takes twenty times as long as drawing, so we can't load one for each request. And one can't be shared by two requests at once, so a single instance is out too. We need several, lent out and returned. That's a pool. Forty squares a second at a fifth of a second each keep eight busy on average. Twelve leaves some room for uneven arrivals.
**Interviewer:** What does it look like to the code that wants a map?
**Candidate:** One method, `lend`, which gives you a renderer for the length of a block and takes it back at the end. I don't want separate `take` and `give_back` methods. Sooner or later there's an early return between the two, and after twelve of those the program stands still.

*Good. The way in is designed so that a caller cannot forget the way out. She did not need the word "pattern" for it.*

**Interviewer:** All twelve are busy and a thirteenth request comes.
**Candidate:** It waits, but not for ever. Say two seconds, then an error that means "busy". If it waited without limit, a slow day would turn into a queue that nobody ever gets to the end of, since the browsers gave up long ago. Who chooses the two seconds, by the way? I'd make it an argument.
**Interviewer:** Fine. A renderer crashes halfway through a square.
**Candidate:** Then it mustn't go back on the shelf. The safest rule is that if the block ended with an error, the renderer is thrown away and its place becomes free. The next request finds an empty place and loads a new one.
**Interviewer:** That's four seconds for somebody who did nothing wrong.
**Candidate:** Yes. We could load the replacement in the background, and it still counts as one of the twelve until it's ready. I'd start with the simple version and count how often it happens. If a certain square always crashes the renderer, then the interesting problem is that square, because a dozen people looking at the same lake will empty the pool.

*She sees that one bad request can use up a shared resource, and mentions it without being led there.*

**Interviewer:** Where is the pool made?
**Candidate:** Once, when the program starts, and passed to the handler for squares. It shouldn't make itself on first use, or the first twelve visitors each wait four seconds. I'd also load all twelve before saying that the machine is ready for traffic.
**Interviewer:** Would you make the pool a singleton?
**Candidate:** There'll be one, but I wouldn't have the class insist on it. We might want a second for the night maps with other colours. And in a test I want a pool of two, with something in it that's quicker to make than a renderer. So it takes a function that makes the thing.
**Interviewer:** How would you test it?
**Candidate:** With a fake that counts. Twenty threads borrow, and the fake notes the largest number out at one time; it has to be three when the size is three. Then a borrower that raises an error: the thing isn't lent out again, and its place is. The mistake I'd expect to make is losing the place when loading fails, so that's a test as well.

*What made this go well: three questions, each of which removed one design; a limit on every wait; the failure cases before being asked for them; and a place for each decision that others would argue about. The code is worked out in the exercises.*

## Mock interview: blinds made to measure

**Interviewer:** A workshop makes window blinds to order. A customer picks everything on our website: size, fabric and so on. Design the class for one blind.
**Candidate:** So there are a lot of options. How many?
**Interviewer:** Fourteen.
**Candidate:** Then I'd use a builder. `BlindBuilder`, with `with_width`, `with_drop`, `with_fabric` …

*He writes for four minutes. All fourteen methods look alike, and he has stopped talking.*

**Interviewer:** What does `with_colour` do?
**Candidate:** Sets the colour and returns the builder.
**Interviewer:** And `with_width`?
**Candidate:** Sets the width and … yes. They all just set something.
**Interviewer:** What happens if I call `build` without a width?
**Candidate:** I'd raise an error there. (He stops.) Which means I'm writing by hand what a missing argument would do anyway. Let me ask what I should have asked first. Do the choices arrive one at a time, or do we get them together?

*The turning point, and it is his own. He noticed that his code had fourteen parts and no decisions. Interviewers see many builders and few people who drop one.*

**Interviewer:** The page collects them. You get everything when the customer presses Order.
**Candidate:** Then there's no need for a builder. One constructor with named arguments, and defaults for whatever is optional. That leaves the actual question, which options depend on each other. What can go wrong with an order?
**Interviewer:** Fabric comes on rolls. Linen is 180 centimetres wide, so no linen blind can be wider than that. A blind is worked by a chain, a motor or a spring. With a chain we need to know which side it's on. With a motor we need to know battery or mains. Last month we got an order for a motor with the chain on the left.
**Candidate:** What did the workshop do?
**Interviewer:** Rang the customer. She'd clicked chain first and then changed her mind.

*Now he has something to design.*

**Candidate:** At the moment I have three separate fields: `operation`, `chain_side` and `power`. Most of their combinations are nonsense, and I'd have to check for each kind of nonsense. I'd rather have one field that is one of three things: a chain with a side, a motor with a power supply, or a spring with nothing. Then a motor with a chain side can't be written down.

```text
type Operation =
  | { by: "chain"; side: "left" | "right" }
  | { by: "motor"; power: "battery" | "mains" }
  | { by: "spring" };
```

**Interviewer:** And the linen?
**Candidate:** That can't be done by the shape of the data, since it relates two values that are fine by themselves. It's a check in the constructor: width against the roll of this fabric.
**Interviewer:** The roll widths change. We got a new supplier in May, 160 centimetres.
**Candidate:** Hm. Then an order from April for 175 has to stay valid. If the check is in the constructor, I couldn't load April's order any more. So the constructor keeps what's always true: a width above zero, one kind of operation. The roll width is checked when an order is *accepted*, by something that has today's list of fabrics.

*He separates a permanent rule from a current one, under a question designed to find out whether he would.*

**Interviewer:** A customer rings: the same blind again, but twenty centimetres wider.
**Candidate:** A copy with one field changed. That makes a new blind through the constructor, and it goes through acceptance again. If hers was 170 wide, then 190 is too much for the roll.
**Interviewer:** You've got five minutes left. What would you still do?
**Candidate:** The units. Width is a bare number, and somebody will type inches or millimetres. I'd put the unit in the name, `width_mm`, or make a small `Length` type if we sell to places that measure in inches. And I'd test the form with everything missing, because the customer should get all the complaints together.

*What the notes will say: a false start on a habit, seen and corrected without help; then the right question. He lost about five minutes. Had he defended the builder, he would have lost the interview. If you find yourself writing the same method for the fourth time, stop and say aloud what it decides.*

## Interview questions

**Should a constructor ever raise an exception?**
Yes, whenever its inputs cannot make a valid object. The alternatives are worse: an `is_valid` flag every caller must check, or a half-made object that fails later and elsewhere. If invalid input is normal, such as text typed into a form, offer a named creator that reports problems in a friendlier way, but the constructor should still refuse.

**Is an address a value or an entity?**
It depends on the system. For the hall's invoices an address is a value: a corrected address is simply a new value. For a land registry, a property is an entity with a history of owners, and its address is one of its changing details. Ask whether anyone cares about the *same* one over time, as opposed to an *equal* one.

**Why is Singleton often called an anti-pattern?**
Because it joins two separate decisions, what the object does and how many the program has, and makes the second global and permanent. That hides dependencies, links tests through shared state, and breaks when "one" becomes "two". Having a single instance is often right; having the class enforce it and hand it out from a global is the part to avoid.

**Where do you check a rule that needs the database, such as "this room exists"?**
Not in the value's constructor, which should be quick and certain. The value checks what it can know alone. The service that receives the request looks up the room and asks it to accept the request, and the room checks capacity and clashes. Each rule lives with the object that has the information it needs.

**What is the difference between a simple factory, a factory method and an abstract factory?**
All three hide the name of a class from the caller. A simple factory is a function that looks at its input and picks a class, like `plan_from_row`. A factory method is a method of a class that subclasses replace, so that shared code in the parent can work with whatever the subclass makes. An abstract factory is an object with several making methods whose products belong together: one for paper and ink of the office printer, another for the ticket printer, so that nobody combines the ink of one with the paper of the other. In languages where functions can be passed around, handing over a function that makes the thing often replaces the last two.

**When do you pass in a factory instead of the object itself?**
When the receiver needs more than one, or needs it later, or may need none. The pool takes a function `make`, because it cannot know at the start how many renderers it will load. The desk takes a ledger, because it needs exactly one, all the time. If you pass a factory where one object would do, readers will look for the second object.

**You find a class with a constructor of nine arguments. What do you do?**
First ask what they are. If four of them are other services, the class probably has too many jobs, and shortening the list with a builder would only hide it. If they are settings, name them and give defaults. If some of them always travel together, such as a start and an end, they want to be one value, and the rule between them gets a home. A builder comes last, for parts that arrive over time.

**Why can't a constructor be `async`, and what do you do instead?**
`new` must give back the object, and an `async` function always gives back a promise. If the constructor merely starts the work, the caller gets an object that is not ready. Do the waiting in an `async` function that finishes by calling a plain constructor with everything in hand, and make the constructor private if the language lets you. That is `Night.open`.

**Is it safe to create something lazily when several threads may ask?**
Not with a bare "if there is none, make one". Two threads can both find none. Put a lock around looking and making, or create it at start-up. In single-threaded JavaScript the same gap opens at every `await`, and the cure is to keep the promise instead of the result. Say also what happens when making fails, since that is the part most answers leave out: a failure should not be remembered.

**What is the difference between a shallow and a deep copy, and which is right?**
A shallow copy makes a new outer object that shares everything inside. A deep copy duplicates all that can be reached. For a structure with identities in it neither is right as a whole: parts should be new, references among the parts should be redirected, and references to things outside should stay. Decide for each field. If all the parts are unchangeable values, the question goes away, as sharing them does no harm.

**How do you choose ids: counted, random, or random with a time in front?**
Counted numbers are short, and they reveal how many there are and can be guessed, so an id must never be the only thing between a stranger and a record. They also need one place that counts. Random UUIDs, version 4, can be made anywhere and arrive in no order, which scatters new rows over a database index. Version 7 puts a time in milliseconds in the first 48 bits, so new ones land next to each other, and it gives away when the record was made. If people have to read the id aloud, design a short one with a check symbol, and check for repeats.

**Should validation throw, or return a result?**
Throw when the caller has broken a rule he could have kept: that is a bug. Return a result when bad input is ordinary, as in a form, and the caller has to deal with it. In TypeScript a returned union has the further advantage that the compiler makes the caller look. Many programs have both, a constructor that throws and a reading function that collects problems and returns them.

**How would you add a rule to a constructor when there are years of stored objects?**
Find out first whether stored objects break it. Run the new check over a copy of the data and count. If none does, add it. If some do, they are either mistakes, which someone has to correct before the rule goes in, or they were right at the time. Then the rule is about accepting new ones, and belongs in the step that accepts them.

**What can go wrong with object pools?**
Things come back dirty, or not at all, or broken. A borrower keeps a reference and goes on using what has been lent to someone else. A pool with no time limit on waiting turns a slow part into a program that hangs. And for cheap objects it is slower than making new ones, with all these risks for nothing. Pool what is truly expensive to make, such as connections, threads and loaded models, and measure before and after.

**Two objects of related classes have the same fields. Are they equal?**
Decide before the language decides for you. A Python dataclass says no: it compares only objects of exactly the same class. If you loosen that, keep the rule symmetrical. When a parent thinks it equals a child and the child disagrees, whether a set finds the object depends on the order in which things were put in. And whatever counts as equal must have the same hash. The easiest way out is not to derive one value class from another.

**When does an object have to copy what it is given?**
When it keeps something changeable that the caller still holds. `Timetable` copies its list of sessions, because it checked them, and a caller who appended to his own list afterwards would add a class that nobody checked. If what is handed over cannot change, such as a tuple of values, there is nothing to copy. The same question arises on the way out: a method that returns the internal list gives away the right to edit it.

**How do you store a value object in a database?**
Usually not in a table of its own. A value has no identity, so it needs no id and no row that others refer to; its parts go into columns of the thing that owns it, a start and an end beside the room. Store the canonical form, so that the database can compare. When rows are read, build the value through its constructor, and a damaged row is reported with its number instead of travelling on through the program.

## Try it

1. Design a `Money` value. What should happen when you add euros to yen?
2. An email address is stored as text in thirty places. What would you gain by making it a type?
3. The hall's booking screen lets the secretary edit a request over three screens before pressing Save. How does that fit with an unchangeable `HireRequest`?
4. Add a named creator to `TimeSlot`: `ending("22:00", 90)`, for groups that say when they have to be out. What should it do for `ending("00:30", 90)`?
5. Write `parse_money("1,250.00", "GBP")`. Which inputs would you refuse?
6. The film club meets on the last Friday of every month. Add the plan.
7. Someone changes the weights of the hire number to 2, 3, 4, 5, 2, 1. Which slips now get through, and what share of all swaps are they?
8. The tutor who enters forty classes from a list wants *all* the clashes, not the first. Write it.
9. A customer of the lens workshop wants a second pair for reading. The optician sends the distance lens and an "addition" of +2.00. Make the near lens.
10. Cooling the observatory's camera takes eight of the ten minutes, and `still_wanted` is asked only between steps. How can the teacher change her mind in the middle?
11. A folk festival hires the main hall from Friday 18:00 to Sunday 02:00. Which code has to change?
12. Write the pool from the first mock interview.
13. Every group needs a secretary, and a secretary is always a member of a group. Which do you make first?

### Worked answers

**1. Money.** Store a whole number of the currency's smallest unit, never a floating-point number, because 0.1 + 0.2 is not exactly 0.3 in binary arithmetic. Pair it with the currency code. Smallest units differ: 1,250 pence is £12.50, but 1,250 yen is ¥1,250, because the yen has no smaller unit. So the value must know each currency's decimal places. The table below lists four; a real system would load the standard list.

### Python
```python
DIGITS = {"GBP": 2, "EUR": 2, "USD": 2, "JPY": 0}  # decimal places of each currency


@dataclass(frozen=True)
class Money:
    amount: int  # in the currency's smallest unit: pence, cents or yen
    currency: str

    def __post_init__(self):
        if type(self.amount) is not int:
            raise TypeError("an amount is a whole number of the smallest unit")
        if self.currency not in DIGITS:
            raise ValueError(f"unknown currency: {self.currency}")

    def __add__(self, other):
        if not isinstance(other, Money):
            return NotImplemented
        if other.currency != self.currency:
            raise ValueError(f"cannot add {other.currency} to {self.currency}")
        return Money(self.amount + other.amount, self.currency)

    def times(self, count):
        if type(count) is not int:
            raise TypeError("multiply money by a whole number")
        return Money(self.amount * count, self.currency)

    def __str__(self):
        places = DIGITS[self.currency]
        sign = "-" if self.amount < 0 else ""
        whole, part = divmod(abs(self.amount), 10 ** places)
        return f"{sign}{whole}.{part:0{places}d} {self.currency}" if places else f"{sign}{whole} {self.currency}"
```

### TypeScript
```typescript
const DIGITS: Readonly<Record<string, number>> = { GBP: 2, EUR: 2, USD: 2, JPY: 0 };

class Money {
  readonly amount: number; // in the currency's smallest unit: pence, cents or yen
  readonly currency: string;

  constructor(amount: number, currency: string) {
    if (!Number.isSafeInteger(amount)) throw new TypeError("an amount is a whole number of the smallest unit");
    if (!Object.hasOwn(DIGITS, currency)) throw new RangeError(`unknown currency: ${currency}`);
    this.amount = amount;
    this.currency = currency;
    Object.freeze(this);
  }

  plus(other: Money): Money {
    if (other.currency !== this.currency) throw new RangeError(`cannot add ${other.currency} to ${this.currency}`);
    return new Money(this.amount + other.amount, this.currency);
  }

  times(count: number): Money {
    if (!Number.isInteger(count)) throw new TypeError("multiply money by a whole number");
    return new Money(this.amount * count, this.currency);
  }

  equals(other: Money): boolean {
    return this.amount === other.amount && this.currency === other.currency;
  }

  toString(): string {
    const places = DIGITS[this.currency];
    const sign = this.amount < 0 ? "-" : "";
    const size = 10 ** places;
    const whole = Math.floor(Math.abs(this.amount) / size);
    const part = String(Math.abs(this.amount) % size).padStart(places, "0");
    return places ? `${sign}${whole}.${part} ${this.currency}` : `${sign}${whole} ${this.currency}`;
  }
}
```

Adding euros to yen raises an error. It must never convert quietly, because a rate depends on a date and a source that the two amounts do not have; conversion belongs in a separate object that is given the rate explicitly. Negative amounts are allowed, because refunds exist: −1,250 pence prints as `-12.50 GBP`. `times` refuses fractions, because "a third of £10" needs a rule for the odd penny, which Chapter 9, Splitting the Bill, provides. In TypeScript, `currency in DIGITS` would accept `"toString"`, which every object inherits, so the check uses `Object.hasOwn`.

**2. An email address type.** Thirty places that hold text each decide whether to trim it, whether `Priya@Example.ORG` and `priya@example.org` are the same, and whether it was checked at all. A type decides once. Its constructor accepts only the standard form; the named creator `parse` trims spaces and lowercases the part after the `@`. The part before the `@` is left alone, because some mail servers treat it as case-sensitive.

### Python
```python
@dataclass(frozen=True)
class EmailAddress:
    text: str

    def __post_init__(self):
        local, at, domain = self.text.rpartition("@")
        if not at or not local or "." not in domain or any(c.isspace() for c in self.text):
            raise ValueError(f"not an email address: {self.text!r}")
        if domain != domain.lower():
            raise ValueError("write the domain in lower case; EmailAddress.parse does this")

    @classmethod
    def parse(cls, raw):
        local, at, domain = raw.strip().rpartition("@")
        return cls(local + at + domain.lower())
```

### TypeScript
```typescript
type Email = string & { readonly brand: "Email" };

function email(raw: string): Email {
  const text = raw.trim();
  const at = text.lastIndexOf("@");
  const local = text.slice(0, at);
  const domain = text.slice(at + 1).toLowerCase();
  if (at < 1 || !domain.includes(".") || /\s/.test(text)) throw new RangeError(`not an email address: ${raw}`);
  return `${local}@${domain}` as Email;
}
```

The TypeScript version is a branded type, like `CalendarDay`. An `Email` is an ordinary string at run time, so it costs nothing, but the compiler treats it as a separate type that only `email` can produce, so `sendReceipt(to: Email)` cannot be handed a raw string by mistake. Either way, one place decides what counts as an address, the two spellings of Priya's address become one, and every function that takes the type can stop checking. Checking the form catches typing slips; only sending a message proves an address works.

**3. Editing a request over three screens.** The screens edit a *draft*, not a `HireRequest`. The draft is a plain object, such as a dictionary or a form model, in which every field may be empty, because that is what a draft is. When the secretary presses Save, the draft becomes a `HireRequest` in one step, and any refusal is shown on the screen. The draft plays the part of a builder, and the request never exists half-filled.

**4. A slot known by its end.** Read the end, subtract, and finish in the constructor, as `lasting` does: `end = minutes_of(end_clock)` and `return cls(end - minutes, end)`. For half past midnight and 90 minutes that asks for a slot from −60 to 30, and the constructor refuses it. That is right for a `TimeSlot`, though "not a valid slot: -60 to 30" will puzzle whoever reads it. If the hall wants such evenings, the creator belongs to `LateSlot`, which is also where its caller will look. Note what you did not have to do: write a check.

**5. Reading an amount.** Every place after the point must be there, and commas are allowed only where they belong.

### Python
```python
def parse_money(text, currency):
    """Read "1,250.00" or "-3.05": every decimal place, and commas only where they belong."""
    Money(0, currency)  # refuses an unknown currency
    places = DIGITS[currency]
    part = rf"\.([0-9]{{{places}}})" if places else "()"
    match = re.fullmatch(rf"(-?)([0-9]{{1,3}}(?:,[0-9]{{3}})+|[0-9]+){part}", text)
    if match is None:
        raise ValueError(f"not an amount in {currency}: {text!r}")
    size = int(match[2].replace(",", "") + match[3])
    return Money(-size if match[1] else size, currency)
```

### TypeScript
```typescript
function parseMoney(text: string, currency: string): Money {
  const places = DIGITS[new Money(0, currency).currency]; // refuses an unknown currency first
  const part = places > 0 ? `\\.(\\d{${places}})` : "()";
  const match = new RegExp(`^(-?)(\\d{1,3}(?:,\\d{3})+|\\d+)${part}$`).exec(text);
  if (match === null) throw new RangeError(`not an amount in ${currency}: "${text}"`);
  const size = Number(match[2].replaceAll(",", "") + match[3]);
  return new Money(match[1] === "-" && size > 0 ? -size : size, currency);
}
```

`12.5` is refused, because it may be 12.50 or a 12.05 with something missing. `1,25` is refused as well. In much of Europe that is how one and a quarter is written, and a reader that throws commas away would make it 125 and charge a hundred times too much. If the hall ever has customers who write so, the caller has to say which convention a text follows; it cannot be told from the text, since `1,250` is a valid amount of yen in one and one and a quarter in the other. No step on the way uses a floating-point number.

**6. The last Friday.** A day is the last Friday if it is a Friday and the day a week later is in another month. That needs no table of month lengths and no thought about February.

### Python
```python
@dataclass(frozen=True)
class LastOfMonth:
    """The last Friday of every month, say: `weekday` counts from Monday as 0."""
    weekday: int
    first: date
    last: date

    def __post_init__(self):
        if self.weekday not in range(7):
            raise ValueError(f"a weekday is 0 to 6, not {self.weekday}")
        if not self.dates():
            raise ValueError("no month in this stretch has that day at its end")

    def dates(self):
        days = [self.first + timedelta(days=n) for n in range((self.last - self.first).days + 1)]
        return tuple(day for day in days
                     if day.weekday() == self.weekday and (day + timedelta(days=7)).month != day.month)
```

### TypeScript
```typescript
class LastOfMonth implements Plan {
  // The last Friday of every month, say: `weekday` counts from Monday as 0.
  private readonly all: readonly CalendarDay[];

  constructor(weekday: number, first: CalendarDay, last: CalendarDay) {
    if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) throw new RangeError(`a weekday is 0 to 6, not ${weekday}`);
    const found: CalendarDay[] = [];
    for (let day = first; day <= last; day = daysLater(day, 1)) {
      const isDay = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7 === weekday;
      if (isDay && daysLater(day, 7).slice(0, 7) !== day.slice(0, 7)) found.push(day);
    }
    if (found.length === 0) throw new RangeError("no month in this stretch has that day at its end");
    this.all = found;
  }

  dates(): readonly CalendarDay[] {
    return this.all;
  }
}
```

From September to December 2026 it gives 25 September, 30 October, 27 November and 25 December. The last of these shows what a plan cannot know. The film club will want to skip it, so in earnest the class needs `skip`, as `Weekly` has it. `plan_from_row` gets one more `kind`, and the ledger is not touched.

**7. A repeated weight.** The first and the fifth place now both have weight 2. Swapping their symbols changes the sum by $(2 - 2)(a - b) = 0$, so every swap of those two places gets through, and no other does. There are fifteen pairs of places, which makes one in fifteen, or 6.7%, as the table says. Single wrong symbols are still all caught. A test that tries only single slips would not see the damage.

**8. All clashes.** Compare each class with the earlier ones and collect the messages instead of raising the first.

### Python
```python
def every_clash(sessions):
    """All the clashing pairs, in words, in the order in which the classes were entered."""
    sessions = list(sessions)
    return [f"{later.title} clashes with {earlier.title}"
            for i, later in enumerate(sessions) for earlier in sessions[:i] if later.clashes_with(earlier)]
```

### TypeScript
```typescript
/** All the clashing pairs, in words, in the order in which the classes were entered. */
const everyClash = (sessions: readonly Session[]): string[] =>
  sessions.flatMap((later, i) =>
    sessions.slice(0, i).filter((earlier) => sessionsClash(later, earlier)).map((earlier) => `${later.title} clashes with ${earlier.title}`));
```

It is a function beside `Timetable`, which still refuses a list with any clash in it. The list the tutor is typing is a draft, and drafts may have faults. With sorted groups you could stop comparing within a group as soon as a class starts after the earlier one has ended, which makes it fast for long lists too.

**9. A lens for reading.** The addition is a power added in all directions, so it changes the sphere and leaves the cylinder and the axis alone.

### Python
```python
def for_reading(far, addition):
    """The near lens for a far one. `addition` is in quarter dioptres, the same for both eyes."""
    if type(addition) is not int or not 3 <= addition <= 14:
        raise ValueError(f"an addition lies between 0.75 and 3.50, not {addition!r} quarters")
    return Lens(far.sphere + addition, far.cylinder, far.axis)
```

### TypeScript
```typescript
/** The near lens for a far one. `addition` is in quarter dioptres, the same for both eyes. */
function forReading(far: Lens, addition: number): Lens {
  if (!Number.isInteger(addition) || addition < 3 || addition > 14) {
    throw new RangeError(`an addition lies between 0.75 and 3.50, not ${addition} quarters`);
  }
  return new Lens(far.sphere + addition, far.cylinder, far.axis);
}
```

For +1.50 / −0.50 x 180 and an addition of +2.00, or eight quarters, the result is +3.50 / −0.50 x 180. The result goes through the constructor, so a strong lens with an addition can be refused although both parts were fine. The lower and upper limits of the addition are the workshop's own, and invented. The cylinder stays as it is because it is a *difference* between two directions, and a difference does not change when both sides grow by the same amount.

**10. Stopping while cooling.** The step itself has to ask. Give the camera's action the same question, in a loop: lower the temperature a little, wait, and raise an error if the night is no longer wanted. Nothing else is needed. `open_in_order` has put the step on its list before starting it, so a camera cooled halfway is warmed up again along with the rest. For that to work, `warm` must be right from any temperature, which is what the rule about `make_safe` asks for. What you should not do is stop the thread from outside, since it might be halfway through a command to the camera.

**11. The festival.** Thirty-two hours is neither a `TimeSlot` nor a `LateSlot`, and it touches three days. So it is a third kind of slot, with the same three methods.

### Python
```python
@dataclass(frozen=True)
class LongStay:
    """A hire of a day or more, up to a week. Anything shorter is a TimeSlot or a LateSlot."""
    start: int
    minutes: int

    def __post_init__(self):
        if type(self.start) is not int or type(self.minutes) is not int:
            raise TypeError("minutes must be whole numbers")
        if not 0 <= self.start < DAY or not DAY <= self.minutes <= 7 * DAY:
            raise ValueError(f"not a valid long stay: {self.minutes} minutes from {self.start}")

    def length(self):
        return self.minutes

    def days_from(self, on):
        parts, start, left = [], self.start, self.minutes
        while left > 0:
            taken = min(left, DAY - start)
            parts.append((on, TimeSlot(start, start + taken)))
            on, start, left = on + timedelta(days=1), 0, left - taken
        return parts

    def __str__(self):
        return f"{clock_of(self.start)} for {self.minutes} minutes"
```

### TypeScript
```typescript
class LongStay implements Slot {
  // A hire of a day or more, up to a week. Anything shorter is a TimeSlot or a LateSlot.
  readonly start: number;
  readonly minutes: number;

  constructor(start: number, minutes: number) {
    if (!Number.isInteger(start) || !Number.isInteger(minutes)) throw new TypeError("minutes must be whole numbers");
    if (!(0 <= start && start < DAY && DAY <= minutes && minutes <= 7 * DAY)) {
      throw new RangeError(`not a valid long stay: ${minutes} minutes from ${start}`);
    }
    this.start = start;
    this.minutes = minutes;
    Object.freeze(this);
  }

  length(): number {
    return this.minutes;
  }

  daysFrom(on: CalendarDay): readonly DayPart[] {
    const parts: DayPart[] = [];
    let [day, start, left] = [on, this.start, this.minutes];
    while (left > 0) {
      const taken = Math.min(left, DAY - start);
      parts.push([day, new TimeSlot(start, start + taken)]);
      [day, start, left] = [daysLater(day, 1), 0, left - taken];
    }
    return parts;
  }

  toString(): string {
    return `${clockOf(this.start)} for ${this.minutes} minutes`;
  }
}
```

`days_from` now gives three parts: Friday from 18:00 to 24:00, the whole of Saturday, and Sunday until 02:00. `HireRequest`, `overlap` and the ledger are unchanged, because they ask for parts and do not care how many there are. One function does have to change. `slot_from_text` reads stored slots and has never heard of this spelling, and it is easy to forget, as nothing fails until a festival is loaded. The test that reads back one row of each kind is there for this.

The limit of a week is there for a reason that has nothing to do with festivals. `book` looks for clashes with the hires that are already in the ledger, and not among the new ones, since a weekly evening cannot meet itself. A stay of nine days, booked every week, would. Whoever raises the limit has to add that check.

**12. The pool.** The number of places is counted separately from the things lying idle. A borrower first gets a place, and only then looks for something to put in it.

### Python
```python
from contextlib import contextmanager


class Pool:
    """Lends out things that are slow to make. At most `size` exist at once."""

    def __init__(self, make, is_well, size):
        self._make, self._is_well, self._idle = make, is_well, []
        self._places = threading.Semaphore(size)
        self._lock = threading.Lock()

    @contextmanager
    def lend(self, wait_seconds):
        if not self._places.acquire(timeout=wait_seconds):
            raise TimeoutError("everything is on loan")
        try:
            with self._lock:
                thing = self._idle.pop() if self._idle else None
            if thing is None:
                thing = self._make()  # outside the lock: this is the slow part
            yield thing
            if self._is_well(thing):  # reached only if the borrower did not fail
                with self._lock:
                    self._idle.append(thing)
        finally:
            self._places.release()
```

### TypeScript
```typescript
class Pool<T> {
  // Lends out things that are slow to make. At most `size` exist at once.
  private readonly make: () => Promise<T>;
  private readonly isWell: (thing: T) => boolean;
  private free: number;
  private readonly idle: T[] = [];
  private readonly queue: (() => void)[] = [];

  constructor(make: () => Promise<T>, isWell: (thing: T) => boolean, size: number) {
    this.make = make;
    this.isWell = isWell;
    this.free = size;
  }

  /** Calls `work` with something from the pool and takes it back, whatever happens. */
  async lend<R>(work: (thing: T) => Promise<R>): Promise<R> {
    if (this.free > 0) this.free--;
    else await new Promise<void>((resolve) => this.queue.push(resolve)); // the place is handed over, not freed
    try {
      const thing = this.idle.pop() ?? (await this.make());
      const result = await work(thing);
      if (this.isWell(thing)) this.idle.push(thing); // reached only if the borrower did not fail
      return result;
    } finally {
      const next = this.queue.shift();
      if (next !== undefined) next();
      else this.free++;
    }
  }
}
```

Follow the three ways out in the Python version. If all goes well, the thing goes back on the shelf and the place becomes free. If the borrower fails, the exception arrives at `yield`, the line that puts the thing back is skipped, and `finally` frees the place. If *making* fails, there is no thing, and the place is freed as well; forget that, and a database that is down for a minute costs the pool all its places. Making happens outside the lock, or eleven borrowers would wait four seconds for a renderer that only the twelfth needs. The TypeScript version has no time limit on waiting. Adding it is a good exercise in itself, because a waiter who gives up has to take himself out of the queue.

**13. The group and its secretary.** Neither, if you insist that each holds the other: whichever comes first is incomplete until the second exists. There are two ways out. Let the reference go in one direction only, so that a group has a set of members and the *id* of its secretary, and the constructor checks that this id is among the members. Or draw both ids first, as the regatta did for its races, and build the two with the ids in hand. In both cases a named creator, `Group.founded_by(person, name)`, makes the group with its first member as the secretary, and nobody ever sees one without the other. Changing the secretary is a method of the group, because it is the group that has the rule.

## Summary

An object should be usable from the moment it exists. Put every rule that has always been true into the constructor, so that a mistake fails next to the code that made it, and never offer an empty object to be filled in later. Read input strictly at the edge. Give every other way of making the object a named creator that ends at the constructor.

Values are equal when their parts are equal, and they do not change, so sharing them is safe. If a value can be written in two ways, choose one form and convert at the door. When a new wish does not fit an old value, make a second value beside it and leave the promise of the first alone. Entities keep an identity that the system controls.

Collect all the problems of a form before answering; raise the first one for a programmer. Use named arguments for many settings, and a builder only when parts arrive one at a time and depend on each other. When several objects belong to one wish, check everything, make everything, and store it in one step.

"Exactly one" is a decision about how the program is put together. Make the shared object at start-up and pass it in. A global can be removed in small steps, with its present behaviour written down first.

If making takes time and can fail, hand out either the finished object or an error, and write down for each step how it is made safe and what must be safe before it. If making means copying, decide for each field whether it is fresh, kept, redirected, emptied or shared, and let the program complain about a field for which nobody has decided.

Store what was decided, including the defaults. A rule that began last March is about accepting new things, and does not belong in a constructor that old things have to pass.
