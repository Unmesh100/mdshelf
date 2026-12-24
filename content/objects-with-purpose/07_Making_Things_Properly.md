# 07. Making Things Properly

An object that exists should be ready to use. If callers have to create it, then set four fields, then call `init`, somebody will forget a step. Good construction makes the half-finished state impossible.

This chapter follows a community hall that rents out its rooms and runs evening classes. You will build the values its booking system needs: a time slot that cannot be back to front, a hire request with nine settings, and a term's timetable that cannot contain a clash. Along the way you will see where checks belong, why some objects should never change, when a builder earns its place, and what goes wrong when a program insists on exactly one of something.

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

  equals(other: TimeSlot): boolean {
    return this.start === other.start && this.end === other.end;
  }

  toString(): string {
    return `${clockOf(this.start)}-${clockOf(this.end)}`;
  }
}
```

Walk through the Python version from the top.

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

Both versions now read one grammar, written as a pattern: one or two digits, a colon, then two digits from 00 to 59. Python's pattern says `[0-9]` rather than `\d`, because Python's `\d` also matches digits from other scripts. When two programs must agree on what is valid, write the grammar down and test both on the same inputs; this chapter's tests compare the two versions on several thousand random strings.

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

A hire group is an entity. The Thursday choir may change its name and its contact and still be the same choir, with the same bookings and the same unpaid invoice. So a `Group` class compares only ids: in Python, `__eq__` and `__hash__` look at a read-only `id` property; in TypeScript, a `sameAs` method compares `readonly id` fields. Two copies loaded at different moments, one with last month's contact, compare equal, which is correct: for an entity, equality asks "is this the same club?", not "are the details the same?".

Where the id comes from is a decision of its own.

| Source | Example | Strength | Weakness |
| --- | --- | --- | --- |
| A number from the database | `4071` | short, never reused | known only after saving |
| A random id made by the program | a UUID | known before saving; can be made offline | long; hard to read over the phone |
| A natural key from the world | the choir's email address | no extra field to store | changes in the real world, and then every reference breaks |

The natural key is tempting, because it already exists and is unique today. But the choir's secretary changes every two years, and so does the address. Use an id the system controls, and keep the address as an ordinary field.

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
    slot: TimeSlot
    group: str
    people: int
    chairs: str = "rows"
    projector: bool = False
    tea_urn: bool = False
    step_free: bool = False  # unlock the side entrance with the ramp
    notes: str = ""

    def __post_init__(self):
        if not isinstance(self.slot, TimeSlot):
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
  slot: TimeSlot;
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
  readonly slot: TimeSlot;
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

Notice what the request does *not* check. The small hall seats 40, but the request does not know the size of the room, so that rule belongs to the room accepting a request. A value checks the rules it can decide alone; rules that join two things live with whatever joins them.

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

It works on the first day; the costs arrive later. *Tests affect each other*: one test books the small hall on Tuesday at 18:00, another checks that the hall is free on Tuesday evening, and the second fails whenever it happens to run after the first. *Dependencies become invisible*: a class that calls `Ledger.instance()` inside a method does not say so in its constructor. *"Only one" turns out to be false*: the association takes over a second hall, and every call to `Ledger.instance()` is now wrong. *Lazy creation can race*: two threads that both see `_instance is None` each create a ledger, and bookings made in the replaced one are lost.

The way out is to treat "exactly one" as a decision about how the program is put together, not as a property of the class. The composition root, described in Chapter 2, makes one ledger at start-up and passes it to every object that needs it. Tests make a fresh ledger each. The second hall gets a second ledger, and the class stays an ordinary class.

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
<p align="center">Figure 4: hold things that live at least as long as you; the email service captured a user from the first request</p>

## Mistakes to watch for

**Checking only in the form.** The website checks the slot, the spreadsheet import does not, and the bad slot gets in by the side door. Put the check in the value; the form may also check, for friendlier messages.

**A changeable default in Python.** `def __init__(self, sessions=[])` creates one list when the function is defined, and every timetable made without an argument shares it. Use `()` or `None` as the default. TypeScript evaluates defaults on every call, so it has no such trap.

**Calling an overridable method from a constructor.** In TypeScript, a subclass's fields are set only after the parent's constructor returns, so an overridden method called from the parent's constructor reads them as `undefined`. Python has the same problem when a subclass sets attributes after `super().__init__()`. Keep constructors to checking and storing.


## Choosing a way to create

Every object needs a constructor that checks; it is the one door. The other techniques are optional, and their usual names are given in brackets, because interviewers use them.

| Technique | Use it when | Skip it when |
| --- | --- | --- |
| Named creators (static factory methods) | input arrives in several shapes, or a name makes a call clearer | there is only one obvious way to make the object |
| Keyword arguments or an options object | many settings, most of them optional | there are two or three settings |
| A builder | parts arrive one at a time and later parts are checked against earlier ones | the settings are independent of each other |
| A function that chooses the class (simple factory) | the input decides the class, such as a `kind` column that picks one-off or weekly hires | only one class is possible |
| One instance made at start-up | an expensive shared resource, such as a connection pool | the object is cheap or holds per-request state |

## How to test construction

Construction is the easiest part of a design to test, because a constructor takes plain inputs and either returns an object or refuses. Turn a table of inputs and outcomes, like the one for `parse`, into checks; when a bad booking is reported, the fix begins with a new row. Add a round trip: for any slot in the standard form, `str(TimeSlot.parse(text)) == text`. Add a random check against an independent model: for thousands of random pairs, the constructor should accept exactly those with `0 <= start < end <= 1440`, and `clashes_with` should agree with "do the two sets of minutes share a minute?". Where two languages must agree, feed both the same inputs and compare.

Tests also need many valid objects. Writing out every field in every test makes tests long, and when `Session` gains a field, forty tests break at once. A helper such as `a_session(**changes)`, which fills in valid defaults so each test names only the fields it is about, fixes both.

## Interview questions

**Should a constructor ever raise an exception?**
Yes, whenever its inputs cannot make a valid object. The alternatives are worse: an `is_valid` flag every caller must check, or a half-made object that fails later and elsewhere. If invalid input is normal, such as text typed into a form, offer a named creator that reports problems in a friendlier way, but the constructor should still refuse.

**Is an address a value or an entity?**
It depends on the system. For the hall's invoices an address is a value: a corrected address is simply a new value. For a land registry, a property is an entity with a history of owners, and its address is one of its changing details. Ask whether anyone cares about the *same* one over time, as opposed to an *equal* one.

**Why is Singleton often called an anti-pattern?**
Because it joins two separate decisions, what the object does and how many the program has, and makes the second global and permanent. That hides dependencies, links tests through shared state, and breaks when "one" becomes "two". Having a single instance is often right; having the class enforce it and hand it out from a global is the part to avoid.

**Where do you check a rule that needs the database, such as "this room exists"?**
Not in the value's constructor, which should be quick and certain. The value checks what it can know alone. The service that receives the request looks up the room and asks it to accept the request, and the room checks capacity and clashes. Each rule lives with the object that has the information it needs.

## Try it

1. Design a `Money` value. What should happen when you add euros to yen?
2. An email address is stored as text in thirty places. What would you gain by making it a type?
3. The hall's booking screen lets the secretary edit a request over three screens before pressing Save. How does that fit with an unchangeable `HireRequest`?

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

The TypeScript version shows a *branded type*. An `Email` is an ordinary string at run time, so it costs nothing, but the compiler treats it as a separate type that only `email` can produce, so `sendReceipt(to: Email)` cannot be handed a raw string by mistake. Either way, one place decides what counts as an address, the two spellings of Priya's address become one, and every function that takes the type can stop checking. Checking the form catches typing slips; only sending a message proves an address works.

**3. Editing a request over three screens.** The screens edit a *draft*, not a `HireRequest`. The draft is a plain object, such as a dictionary or a form model, in which every field may be empty, because that is what a draft is. When the secretary presses Save, the draft becomes a `HireRequest` in one step, and any refusal is shown on the screen. The draft plays the part of a builder, and the request never exists half-filled.

## Summary

An object should be usable from the moment it exists. Put every check in the constructor, so a mistake fails next to the code that made it, and never offer an empty object that callers fill in and then remember to initialise. Parse input strictly at the edge into a value such as `TimeSlot`, so functions that receive it have nothing left to check. Give every other way of making the object a named creator that finishes by calling the one constructor.

Values are equal when their parts are equal and should never change, so sharing them is safe and a changed version is a new, checked value. Entities keep an identity the system controls and may change everything else. Use keyword arguments or an options object for many independent settings, and a builder only when parts arrive one at a time and depend on each other. Finally, "exactly one" is a decision about how the program is assembled: make the shared object at start-up, pass it in, and never let a long-lived object hold a short-lived one.
