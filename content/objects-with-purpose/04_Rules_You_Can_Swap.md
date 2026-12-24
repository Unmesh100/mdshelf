# 04. Rules You Can Swap

Prices, discounts and rankings change far more often than the code around them. If each new rule means another `if` in the middle of a working method, every change puts the old rules at risk. Give the rule a place of its own.

This chapter follows the pay machines of a town car park through several years of price changes. You will watch a chain of `if` statements break an old rule when a new one is added, then pull the part that varies out into small rules of one shape, stack them, choose between them in one place, build them from settings a council officer can edit, and keep old tariffs so that last month's charge can still be explained. The pattern is called *strategy*, but most of the chapter is about the decisions around it.

## How to read this chapter

The car park grows through seven versions, and each one is running code in Python and TypeScript.

| Part | Sections | What you get |
| --- | --- | --- |
| The idea | from the car park to "Order can matter" | versions one to four: rules as functions, rules as objects, tariffs from settings, tariffs with dates |
| Growth | versions five to seven, and what each cost | three requirements that look as if they break the design |
| Other pressures | a harbour, a ferry, a choir festival, and a table of four shapes | rules that rank, rules that are measured, rules that may answer "cannot tell yet" |
| Repair | the bakery's baking plan | getting from a tangled function to rules without changing an answer |
| Running it | from "Swapping while the machines are running" to "Going live, and going back" | threads, clocks, rounding, storage, other people's programs and releases |
| Judgement | from "When rules go wrong" to the end | when to leave the pattern out, tests, two mock interviews, questions and exercises |

On a first reading, take the idea and the growth, then try the first three exercises. On a second, pick the design closest to your own work and read the bakery with a tangled function of your own open beside it. The night before an interview, read "Four shapes of swappable rule", the first mock interview, and the questions. Each listing uses names from the ones before it, but every section can be read alone if you accept `Stay`, `Rule` and `Tariff` as given.

## The car park behind the market hall

**Interviewer:** A town council runs a car park behind its market hall. It wants the software for the pay machines at the exit.
**Candidate:** How is a stay priced today?
**Interviewer:** 3.00 for each hour or part of an hour, and never more than 15.00 for one stay. The first 20 minutes are free, for people dropping off a stallholder.
**Candidate:** Does the price depend on the day?
**Interviewer:** Saturday is market day, at 4.00 an hour. Sunday is free. And from next month, anyone arriving after 18:00 pays a flat 4.00 for the evening.
**Candidate:** Every evening?
**Interviewer:** Monday to Saturday. Sunday stays free.
**Candidate:** What about a car that arrives at 17:00 and stays until 21:00?
**Interviewer:** The time of arrival decides. That is how the signs are worded.
**Candidate:** Who changes the prices, and how often?
**Interviewer:** The council's parking officer. Three or four times a year, plus special events such as the Christmas market.
**Candidate:** Does anyone need to see how a price was worked out?
**Interviewer:** The machine shows the tariff in words, and the receipt names it. Complaints arrive weeks later, and the officer has to explain a charge using the prices that applied on that day.

Three answers shape the design. Prices are set by someone who does not program, so a price change must not need a software release. The rule depends on the day and the arrival time, so something has to *choose* a rule, and that choice changes too. And old charges must be explainable, so an old tariff cannot simply be overwritten.

The use cases are: *price a stay* at the exit; *show the tariff* in words; *change the tariff* from a given date; *explain a charge* later, with the tariff in force at the time; and *apply discounts*, such as a residents' discount and traders' vouchers. Amounts in the code are whole cents, so 3.00 is 300. All prices here are illustrative.

## How it goes wrong

Here is the pricing function as it might look after a year of small requests, each one added where it seemed to fit.

### Python
```python
from math import ceil

def price_with_ifs(day, arrived, minutes):
    """The pay machine's price after a year of small changes, one `if` at a time."""
    if day == "sun":
        return 0
    if arrived >= 18 * 60:  # added in March: the evening rate
        return 400
    if minutes <= 20:
        return 0
    rate = 400 if day == "sat" else 300  # added for market day
    return min(1500, ceil(minutes / 60) * rate)
```

### TypeScript
```typescript
function priceWithIfs(day: string, arrived: number, minutes: number): number {
  // The pay machine's price after a year of small changes, one `if` at a time.
  if (day === "sun") return 0;
  if (arrived >= 18 * 60) return 400; // added in March: the evening rate
  if (minutes <= 20) return 0;
  const rate = day === "sat" ? 400 : 300; // added for market day
  return Math.min(1500, Math.ceil(minutes / 60) * rate);
}
```

Each line was reasonable when written. Look at what it does.

| Stay | Price charged | What the council meant |
| --- | --- | --- |
| Monday, arrive 14:00, 10 minutes | 0 | 0 |
| Monday, arrive 18:30, 10 minutes | 4.00 | 0: the first 20 minutes are always free |
| Saturday, arrive 10:00, 4 hours | 15.00 | Nobody asked whether market day keeps the same cap |

The second row is a real bug. Whoever added the evening rate put it above the free-period check, so a driver dropping someone off at 18:30 now pays 4.00. Nobody decided that; it fell out of the order of the `if` statements. The third row is quieter. The cap is buried in the last line, so market day shared it without anyone asking, and at 4.00 an hour it now cuts in after four hours instead of five. Perhaps that is right. The code cannot tell you, because the decision was never made.

There is a third cost. The machine must show the tariff in words, so someone writes a second function that *describes* the prices, with its own copy of each `if`. The day one changes and the other does not, the screen and the charge disagree.

The function mixes two jobs that change for different reasons: *choosing* which rule applies to a stay, and *calculating* a price under one rule. Chapter 2, Drawing the Lines, gave the test: who would ask for each change? The officer changes the calculations; the council's calendar changes the choice. Pull them apart.

## Spot the part that varies

A car park charges by the hour. Then it wants a flat evening rate, and then free parking for the first 20 minutes. What stays the same is that a stay goes in and an amount comes out. What varies is the calculation. That tells you the shape of the rule: a function from minutes to cents.

### Python
```python
from math import ceil

def hourly(cents):
    return lambda minutes: ceil(minutes / 60) * cents

def flat(cents):
    return lambda minutes: cents

def free_first(free_minutes, rule):
    return lambda minutes: 0 if minutes <= free_minutes else rule(minutes)

def at_most(limit, rule):
    return lambda minutes: min(limit, rule(minutes))
```

### TypeScript
```typescript
type PriceRule = (minutes: number) => number;

const hourly = (cents: number): PriceRule => (minutes) => Math.ceil(minutes / 60) * cents;

const flat = (cents: number): PriceRule => () => cents;

const freeFirst = (freeMinutes: number, rule: PriceRule): PriceRule => (minutes) =>
  minutes <= freeMinutes ? 0 : rule(minutes);

const atMost = (limit: number, rule: PriceRule): PriceRule => (minutes) =>
  Math.min(limit, rule(minutes));
```

`hourly(300)` does not price anything. It *returns* a rule: a function that remembers 300 and multiplies the number of started hours by it. A function that remembers values from where it was made is called a *closure*. `ceil(minutes / 60)` counts started hours: 60 minutes is one, 61 is two, and 0 is none. `flat(400)` ignores the minutes entirely. Both have the same shape, so any code that accepts one accepts the other.

The last two are the interesting ones. They take a rule and return a rule, so they can be stacked:

### Python
```python
weekday = free_first(20, at_most(1500, hourly(300)))
```

### TypeScript
```typescript
const weekday = freeFirst(20, atMost(1500, hourly(300)));
```

Read it from left to right: the first 20 minutes are free, then it costs 3.00 an hour, up to 15.00.

Trace a few stays through it, from the outside in, the way the call runs.

| Minutes | `free_first(20, …)` | `at_most(1500, …)` | `hourly(300)` | Price |
| --- | --- | --- | --- | --- |
| 20 | 20 is at most 20: returns 0 | not called | not called | 0 |
| 21 | passes the stay on | min(1500, 300) | 1 hour: 300 | 3.00 |
| 95 | passes the stay on | min(1500, 600) | 2 hours: 600 | 6.00 |
| 301 | passes the stay on | min(1500, 1800) | 6 hours: 1800 | 15.00 |
| 1440 | passes the stay on | min(1500, 7200) | 24 hours: 7200 | 15.00 |

![Three nested boxes: free_first wraps at_most, which wraps hourly; a 95-minute stay goes in and 600 comes out](04-wrapped-rules.svg)
<p align="center">Figure 1: a 95-minute stay travelling in through the wrappers and its price travelling back out</p>

Each wrapper adds one idea and knows nothing about what is inside it: `at_most` does not know whether it caps an hourly rate or a flat one. Chapter 3, Parts Instead of Parents, met this move as the *decorator*: a wrapper with the same interface that adds one thing. Here the wrappers are functions, so each is a single line.

### What "free" means

Rule names hide decisions. "The first 20 minutes are free" can mean two things, and real car parks use both. `free_first` means a stay of up to 20 minutes is free and a longer one pays in full. The other reading gives every driver 20 minutes off the clock.

### Python
```python
def minutes_off(free_minutes, rule):
    return lambda minutes: rule(max(0, minutes - free_minutes))
```

### TypeScript
```typescript
const minutesOff = (freeMinutes: number, rule: PriceRule): PriceRule => (minutes) =>
  rule(Math.max(0, minutes - freeMinutes));
```

For a 70-minute stay, `free_first(20, hourly(300))` charges two started hours, 6.00; `minutes_off(20, hourly(300))` charges for 50 minutes, 3.00. Neither is wrong. Once rules are separate, named values, "which one did the council mean?" has an obvious place to be asked, and the answer is one word in one line.

![Price against length of stay for three rules: free_first jumps to 3.00 at 21 minutes and climbs at every full hour, minutes_off climbs twenty minutes later, and the capped weekday rule goes flat at 15.00](04-price-curves.svg)
<p align="center">Figure 2: the same rate with three wrappings; every step is a place where one more minute costs 3.00</p>

The picture shows something a table of examples hides. For the whole first hour `free_first` and `minutes_off` agree, and they agree again from 81 to 120 minutes and from 141 to 180. They differ only in the 20 minutes after each full hour. A tester who picked 45, 90 and 170 minutes would report that the two rules were the same.

Order can matter too. `at_most(1500, free_first(20, hourly(300)))` gives the same price as `weekday` for every stay, because capping 0 changes nothing. But a rule that doubles prices on event days gives different answers inside and outside the cap; the first exercise at the end works through it.

## A function or a class?

Books on design patterns call this *strategy* and usually draw an interface with several classes. In a language with first-class functions, a function is often enough. Use a class when the rule has several methods, needs a name for display or must be saved and loaded.

The car park needs two of those. Each tariff is shown in words and named on the receipt, and a description written apart from the calculation drifts from it. So each rule becomes a small object with two methods, `price` and `describe`, and wrappers describe themselves by asking the rule inside them.

The car park also needs to change what a rule is *given*. A function of minutes cannot see the day or the arrival time. Add arguments one at a time and `price(minutes)` becomes `price(minutes, day, arrived)`, changing every rule each time, even those that ignore the new argument. Instead, give every rule one argument, a `Stay`: a value holding everything known about the visit. A rule that needs a new fact adds a field to `Stay`, and the other rules never notice.

### Python
```python
from dataclasses import dataclass
from datetime import date
from typing import Protocol

DAYS = ("mon", "tue", "wed", "thu", "fri", "sat", "sun")


def check_date(text):
    if date.fromisoformat(text).isoformat() != text:
        raise ValueError(f"{text} is not a date written like 2026-11-16")
    return text


@dataclass(frozen=True)
class Stay:
    on: str       # the date of arrival, such as "2026-11-16"
    arrived: int  # minutes after midnight
    minutes: int  # how long the car stayed
    permit: str = ""     # used from version six on
    watt_hours: int = 0  # used from version six on

    def __post_init__(self):
        check_date(self.on)
        if not 0 <= self.arrived < 24 * 60:
            raise ValueError(f"arrival {self.arrived} is not a time of day")
        if self.minutes < 0 or self.watt_hours < 0:
            raise ValueError("a stay cannot be shorter than nothing")

    def weekday(self):
        return DAYS[date.fromisoformat(self.on).weekday()]


def money(cents):
    return f"{cents // 100}.{cents % 100:02d}"


class Rule(Protocol):
    def price(self, stay: Stay) -> int: ...
    def describe(self) -> str: ...


class HourlyRate:
    def __init__(self, cents):
        self.cents = cents

    def price(self, stay):
        return ceil(stay.minutes / 60) * self.cents

    def describe(self):
        return f"{money(self.cents)} per hour or part hour"


class FlatRate:
    def __init__(self, cents):
        self.cents = cents

    def price(self, stay):
        return self.cents

    def describe(self):
        return "free" if self.cents == 0 else f"{money(self.cents)} for the stay"


class FreePeriod:
    def __init__(self, minutes, rule):
        self.minutes = minutes
        self.rule = rule

    def price(self, stay):
        return 0 if stay.minutes <= self.minutes else self.rule.price(stay)

    def describe(self):
        return f"first {self.minutes} minutes free, then {self.rule.describe()}"


class PriceCap:
    def __init__(self, cents, rule):
        self.cents = cents
        self.rule = rule

    def price(self, stay):
        return min(self.cents, self.rule.price(stay))

    def describe(self):
        return f"{self.rule.describe()}, at most {money(self.cents)}"
```

### TypeScript
```typescript
type Day = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
const DAYS: readonly Day[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

function checkDate(text: string): string {
  const day = new Date(text + "T00:00:00Z");
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== text) {
    throw new Error(`${text} is not a date written like 2026-11-16`);
  }
  return text;
}

class Stay {
  readonly on: string; // the date of arrival, such as "2026-11-16"
  readonly arrived: number; // minutes after midnight
  readonly minutes: number; // how long the car stayed
  readonly permit: string; // used from version six on
  readonly wattHours: number; // used from version six on

  constructor(on: string, arrived: number, minutes: number, permit = "", wattHours = 0) {
    checkDate(on);
    if (!(arrived >= 0 && arrived < 24 * 60)) throw new Error(`arrival ${arrived} is not a time of day`);
    if (minutes < 0 || wattHours < 0) throw new Error("a stay cannot be shorter than nothing");
    this.on = on;
    this.arrived = arrived;
    this.minutes = minutes;
    this.permit = permit;
    this.wattHours = wattHours;
  }

  weekday(): Day {
    // getUTCDay counts from Sunday; DAYS counts from Monday.
    return DAYS[(new Date(this.on + "T00:00:00Z").getUTCDay() + 6) % 7];
  }
}

function money(cents: number): string {
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
}

interface Rule {
  price(stay: Stay): number;
  describe(): string;
}

class HourlyRate implements Rule {
  readonly cents: number;
  constructor(cents: number) {
    this.cents = cents;
  }
  price(stay: Stay): number {
    return Math.ceil(stay.minutes / 60) * this.cents;
  }
  describe(): string {
    return `${money(this.cents)} per hour or part hour`;
  }
}

class FlatRate implements Rule {
  readonly cents: number;
  constructor(cents: number) {
    this.cents = cents;
  }
  price(): number {
    return this.cents;
  }
  describe(): string {
    return this.cents === 0 ? "free" : `${money(this.cents)} for the stay`;
  }
}

class FreePeriod implements Rule {
  readonly minutes: number;
  readonly rule: Rule;
  constructor(minutes: number, rule: Rule) {
    this.minutes = minutes;
    this.rule = rule;
  }
  price(stay: Stay): number {
    return stay.minutes <= this.minutes ? 0 : this.rule.price(stay);
  }
  describe(): string {
    return `first ${this.minutes} minutes free, then ${this.rule.describe()}`;
  }
}

class PriceCap implements Rule {
  readonly cents: number;
  readonly rule: Rule;
  constructor(cents: number, rule: Rule) {
    this.cents = cents;
    this.rule = rule;
  }
  price(stay: Stay): number {
    return Math.min(this.cents, this.rule.price(stay));
  }
  describe(): string {
    return `${this.rule.describe()}, at most ${money(this.cents)}`;
  }
}
```

The last two fields of `Stay` belong to a later version of the car park. They are listed now because all the code in this chapter is one program, and they have defaults, so no call that you see before then mentions them.

`Stay` is a frozen value, as `Drink` was in Chapter 3, and it checks itself when made, so no rule ever sees an arrival at 25:00. It holds the *date* of arrival rather than the weekday, because the tariff history needs the date, and the weekday can be worked out from it. `check_date` insists on the form `2026-11-16`: Python's `fromisoformat` also accepts `20261116`, and JavaScript quietly turns 30 February into 2 March, so both versions check that the date survives a round trip.

`Rule` is an *interface*: it names the methods every rule offers and holds no code. In Python it is a `Protocol`, so any class with the right two methods qualifies without inheriting. In TypeScript, `implements Rule` makes the compiler check each class. It is not called `PriceRule`, which already names the function type; the two versions live side by side in this chapter's code.

`FreePeriod` and `PriceCap` each hold another rule, so they can wrap any rule, including each other, and their `describe` methods build a sentence from the inside out:

```text
first 20 minutes free, then 3.00 per hour or part hour, at most 15.00
```

That sentence and the price come from the same objects, so they cannot disagree.

## Choosing the rule

Somewhere the program must decide which rule applies today. Keep that decision apart from the rules, and in one place:

- A table from the kind of stay to a rule is easy to read and to test.
- If managers change prices themselves, store the *settings* in a database and build the rule from them. Do not store code.

For the car park, describe the choice as a table of *bands*. A band names some days, the earliest arrival it covers, and a rule. To choose, take the bands for the stay's day, and of those the one with the latest start not after the arrival. Two checks make the table safe: every day needs a band from midnight, so every arrival is covered, and no two bands on one day may start together, so the choice is never ambiguous. The tariff checks both when it is made, so a broken table is refused on loading rather than discovered by a driver at 18:00.

### Python
```python
@dataclass(frozen=True)
class Band:
    name: str
    days: frozenset
    starts: int  # the earliest arrival it covers, in minutes after midnight
    rule: Rule


@dataclass(frozen=True)
class Quote:
    tariff: str
    band: str
    cents: int
    terms: str

    def receipt_line(self):
        return f"{money(self.cents)} ({self.tariff}, {self.band}: {self.terms})"


class Tariff:
    """Chooses which rule applies to a stay. The rules decide how much."""

    def __init__(self, name, bands):
        self.name = name
        self._bands = tuple(bands)
        for band in self._bands:
            unknown = band.days - set(DAYS)
            if unknown:
                raise ValueError(f"{name}: unknown day {', '.join(sorted(unknown))}")
        for day in DAYS:
            starts = [band.starts for band in self.bands_on(day)]
            if 0 not in starts:
                raise ValueError(f"{name}: nothing covers arrivals on {day} from midnight")
            if len(starts) != len(set(starts)):
                raise ValueError(f"{name}: two bands start at the same time on {day}")

    def bands_on(self, day):
        return [band for band in self._bands if day in band.days]

    def band_for(self, stay):
        fits = [band for band in self.bands_on(stay.weekday()) if band.starts <= stay.arrived]
        return max(fits, key=lambda band: band.starts)

    def terms(self):
        """The whole tariff in words, for the sign beside the machine."""
        return "; ".join(f"{band.name}: {band.rule.describe()}" for band in self._bands)

    def quote(self, stay):
        band = self.band_for(stay)
        return Quote(self.name, band.name, band.rule.price(stay), band.rule.describe())
```

### TypeScript
```typescript
type Band = Readonly<{ name: string; days: ReadonlySet<string>; starts: number; rule: Rule }>;

class Quote {
  readonly tariff: string;
  readonly band: string;
  readonly cents: number;
  readonly terms: string;

  constructor(tariff: string, band: string, cents: number, terms: string) {
    this.tariff = tariff;
    this.band = band;
    this.cents = cents;
    this.terms = terms;
  }

  receiptLine(): string {
    return `${money(this.cents)} (${this.tariff}, ${this.band}: ${this.terms})`;
  }
}

class Tariff {
  readonly name: string;
  private readonly bands: readonly Band[];

  constructor(name: string, bands: readonly Band[]) {
    this.name = name;
    this.bands = bands;
    const known: readonly string[] = DAYS;
    for (const band of bands) {
      const unknown = [...band.days].filter((day) => !known.includes(day)).sort();
      if (unknown.length > 0) throw new Error(`${name}: unknown day ${unknown.join(", ")}`);
    }
    for (const day of DAYS) {
      const starts = this.bandsOn(day).map((band) => band.starts);
      if (!starts.includes(0)) throw new Error(`${name}: nothing covers arrivals on ${day} from midnight`);
      if (new Set(starts).size !== starts.length) throw new Error(`${name}: two bands start at the same time on ${day}`);
    }
  }

  bandsOn(day: Day): Band[] {
    return this.bands.filter((band) => band.days.has(day));
  }

  bandFor(stay: Stay): Band {
    const fits = this.bandsOn(stay.weekday()).filter((band) => band.starts <= stay.arrived);
    return fits.reduce((best, band) => (band.starts > best.starts ? band : best));
  }

  terms(): string {
    // The whole tariff in words, for the sign beside the machine.
    return this.bands.map((band) => `${band.name}: ${band.rule.describe()}`).join("; ");
  }

  quote(stay: Stay): Quote {
    const band = this.bandFor(stay);
    return new Quote(this.name, band.name, band.rule.price(stay), band.rule.describe());
  }
}
```

The rules do not know their days, and the tariff does not know how to price. `quote` finds the band, asks its rule for the price and the description, and returns both as a `Quote` for the screen and the receipt. `band_for` never finds an empty list, because the constructor proved every day has a band from midnight. `terms` puts the whole tariff into words for the sign, from the same objects.

### Rules as settings

The officer will not write Python, so prices arrive as data and become rule objects when loaded. Store *settings*, never code: code in a database cannot be reviewed or tested, and anyone who can edit the table can make the machine do anything.

A band's settings are a few fields: a name, the days, an optional start time, an hourly or a flat price, and optional free minutes and cap. `build_rule` turns the price fields into a rule, and `with_limits` fixes the order of wrapping: base price innermost, then the cap, then the free period. The officer fills in fields; the order is decided once, in code, where it can be tested.

### Python
```python
RULE_KEYS = {"hourly", "flat", "cap", "free_minutes"}


def with_limits(rule, settings):
    """Cap next to the price, free period outside it. The order is decided here only."""
    if "cap" in settings:
        rule = PriceCap(settings["cap"], rule)
    if settings.get("free_minutes", 0) > 0:
        rule = FreePeriod(settings["free_minutes"], rule)
    return rule


def build_rule(settings):
    unknown = set(settings) - RULE_KEYS
    if unknown:
        raise ValueError(f"unknown setting: {', '.join(sorted(unknown))}")
    for key, value in settings.items():
        if type(value) is not int or value < 0:
            raise ValueError(f"{key} must be a whole number of cents or minutes, not {value!r}")
    if ("hourly" in settings) == ("flat" in settings):
        raise ValueError("give exactly one of hourly or flat")
    rule = HourlyRate(settings["hourly"]) if "hourly" in settings else FlatRate(settings["flat"])
    return with_limits(rule, settings)


def clock_minutes(text):
    hours, _, minutes = text.partition(":")
    if not (hours.isdigit() and minutes.isdigit() and len(minutes) == 2
            and int(hours) < 24 and int(minutes) < 60):
        raise ValueError(f"{text} is not a time such as 18:00")
    return int(hours) * 60 + int(minutes)


def build_tariff(settings):
    bands = []
    for entry in settings["bands"]:
        entry = dict(entry)
        name, days = entry.pop("name"), entry.pop("days")
        starts = clock_minutes(entry.pop("from", "00:00"))
        bands.append(Band(name, frozenset(days), starts, build_rule(entry)))
    return Tariff(settings["name"], bands)


WEEKDAYS = ["mon", "tue", "wed", "thu", "fri"]

WINTER_2026 = {
    "name": "winter 2026",
    "bands": [
        {"name": "weekday", "days": WEEKDAYS, "hourly": 300, "free_minutes": 20, "cap": 1500},
        {"name": "market day", "days": ["sat"], "hourly": 400, "free_minutes": 20, "cap": 1500},
        {"name": "evening", "days": WEEKDAYS + ["sat"], "from": "18:00", "flat": 400, "free_minutes": 20},
        {"name": "sunday", "days": ["sun"], "flat": 0},
    ],
}
```

### TypeScript
```typescript
type Settings = Readonly<Record<string, unknown>>;
const RULE_KEYS: ReadonlySet<string> = new Set(["hourly", "flat", "cap", "free_minutes"]);

function withLimits(rule: Rule, settings: Readonly<{ cap?: number; free_minutes?: number }>): Rule {
  // Cap next to the price, free period outside it. The order is decided here only.
  const { cap, free_minutes: free = 0 } = settings;
  const capped = cap === undefined ? rule : new PriceCap(cap, rule);
  return free > 0 ? new FreePeriod(free, capped) : capped;
}

function buildRule(settings: Settings): Rule {
  const unknown = Object.keys(settings).filter((key) => !RULE_KEYS.has(key)).sort();
  if (unknown.length > 0) throw new Error(`unknown setting: ${unknown.join(", ")}`);
  const amounts = new Map<string, number>();
  for (const [key, value] of Object.entries(settings)) {
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
      throw new Error(`${key} must be a whole number of cents or minutes, not ${JSON.stringify(value)}`);
    }
    amounts.set(key, value);
  }
  const hourly = amounts.get("hourly");
  const flatPrice = amounts.get("flat");
  if ((hourly === undefined) === (flatPrice === undefined)) throw new Error("give exactly one of hourly or flat");
  const rule: Rule = hourly !== undefined ? new HourlyRate(hourly) : new FlatRate(flatPrice ?? 0);
  return withLimits(rule, { cap: amounts.get("cap"), free_minutes: amounts.get("free_minutes") });
}

function clockMinutes(text: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text);
  if (match === null || Number(match[1]) >= 24 || Number(match[2]) >= 60) {
    throw new Error(`${text} is not a time such as 18:00`);
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

function buildTariff(settings: { name: string; bands: readonly Settings[] }): Tariff {
  const bands = settings.bands.map((entry): Band => {
    const { name, days, from = "00:00", ...price } = entry;
    if (typeof name !== "string" || !Array.isArray(days) || typeof from !== "string") {
      throw new Error("each band needs a name, a list of days and, if it has one, a start time");
    }
    return { name, days: new Set(days.map(String)), starts: clockMinutes(from), rule: buildRule(price) };
  });
  return new Tariff(settings.name, bands);
}

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri"];

const WINTER_2026 = {
  name: "winter 2026",
  bands: [
    { name: "weekday", days: WEEKDAYS, hourly: 300, free_minutes: 20, cap: 1500 },
    { name: "market day", days: ["sat"], hourly: 400, free_minutes: 20, cap: 1500 },
    { name: "evening", days: [...WEEKDAYS, "sat"], from: "18:00", flat: 400, free_minutes: 20 },
    { name: "sunday", days: ["sun"], flat: 0 },
  ],
};
```

`WINTER_2026` is written as code so the example runs, but it is data that would arrive from a file or a form. Two details in `build_rule` come from things that go wrong in practice. It refuses unknown keys, so a slip such as `"cpa": 1500` fails at loading instead of producing a tariff with no cap. And it accepts only whole, non-negative numbers, so `"3.00"` or `2.5` cannot slip through. A price list that fails to load is an inconvenience. One that loads wrongly takes money from drivers until someone complains.

In Figure 3, read the diamonds as "holds": a tariff holds bands, a band holds one rule, and each wrapper holds the rule it wraps.

![Class diagram: TariffBook holds Tariffs, a Tariff holds Bands, each Band holds a Rule; HourlyRate, FlatRate, FreePeriod and PriceCap implement Rule, and the last two wrap a Rule](04-tariff-classes.svg)
<p align="center">Figure 3: choosing lives in Tariff, calculating lives in the Rule classes, and settings become objects in one builder</p>

### A walkthrough of the winter tariff

Here are stays priced with `build_tariff(WINTER_2026)`. 16 November 2026 is a Monday.

| Arrival | Stay | Band chosen | Price | Why |
| --- | --- | --- | --- | --- |
| Mon 16 Nov, 09:10 | 20 min | weekday | 0 | the check is "at most 20", so 20 is still free |
| Mon 16 Nov, 09:10 | 21 min | weekday | 3.00 | one started hour |
| Mon 16 Nov, 13:00 | 61 min | weekday | 6.00 | two started hours |
| Sat 21 Nov, 10:00 | 150 min | market day | 12.00 | three started hours at 4.00 |
| Sat 21 Nov, 09:00 | 4 h | market day | 15.00 | 16.00, capped |
| Mon 16 Nov, 18:00 | 200 min | evening | 4.00 | the evening band starts at 18:00 exactly |
| Mon 16 Nov, 17:59 | 200 min | weekday | 12.00 | arrived a minute before the evening band |
| Mon 16 Nov, 18:30 | 10 min | evening | 0 | the evening band has its own free period |
| Sun 22 Nov, 19:00 | 5 h | sunday | 0 | the evening band does not include Sunday |

The receipt for the 61-minute stay reads `6.00 (winter 2026, weekday: first 20 minutes free, then 3.00 per hour or part hour, at most 15.00)`, every word from the objects that set the price.

The 10-minute evening stay is free, fixing the bug in the `if` version: the evening band carries its own free period, where the officer can see it. And arriving at 17:59 costs 8.00 more than arriving at 18:00. That is what the signs say; software cannot make a policy kinder, but it can show the consequence as a row the officer reads before the tariff goes live.

## Tariffs that change on a date

For the Christmas market the officer wants a different tariff for three weeks, then the winter one back. Overwriting the settings would destroy the history that complaints depend on. Keep every tariff with its start date, and look up the one in force on the day of the stay.

### Python
```python
from bisect import bisect_right


class TariffBook:
    """Every tariff the car park has used, each with the date it started."""

    def __init__(self):
        self._starts = []
        self._tariffs = []

    def add(self, starts_on, tariff):
        check_date(starts_on)
        if starts_on in self._starts:
            raise ValueError(f"a tariff already starts on {starts_on}")
        at = bisect_right(self._starts, starts_on)
        self._starts.insert(at, starts_on)
        self._tariffs.insert(at, tariff)

    def in_force(self, on):
        at = bisect_right(self._starts, check_date(on)) - 1
        if at < 0:
            raise ValueError(f"no tariff was in force on {on}")
        return self._tariffs[at]

    def quote(self, stay):
        return self.in_force(stay.on).quote(stay)


CHRISTMAS_MARKET = {
    "name": "christmas market",
    "bands": [{"name": "market", "days": list(DAYS), "hourly": 400, "free_minutes": 20, "cap": 2000}],
}


def market_hall_book():
    book = TariffBook()
    book.add("2026-11-01", build_tariff(WINTER_2026))
    book.add("2026-12-05", build_tariff(CHRISTMAS_MARKET))
    book.add("2026-12-24", build_tariff(WINTER_2026))
    return book
```

### TypeScript
```typescript
interface Quoter {
  readonly name: string;
  quote(stay: Stay): Quote;
}

class TariffBook {
  // Every tariff the car park has used, each with the date it started.
  private readonly versions: { startsOn: string; tariff: Quoter }[] = [];

  add(startsOn: string, tariff: Quoter): void {
    checkDate(startsOn);
    if (this.versions.some((version) => version.startsOn === startsOn)) {
      throw new Error(`a tariff already starts on ${startsOn}`);
    }
    this.versions.push({ startsOn, tariff });
    this.versions.sort((a, b) => (a.startsOn < b.startsOn ? -1 : 1));
  }

  inForce(on: string): Quoter {
    checkDate(on);
    const latest = this.versions.filter((version) => version.startsOn <= on).at(-1);
    if (latest === undefined) throw new Error(`no tariff was in force on ${on}`);
    return latest.tariff;
  }

  quote(stay: Stay): Quote {
    return this.inForce(stay.on).quote(stay);
  }
}

const CHRISTMAS_MARKET = {
  name: "christmas market",
  bands: [{ name: "market", days: [...DAYS], hourly: 400, free_minutes: 20, cap: 2000 }],
};

function marketHallBook(): TariffBook {
  const book = new TariffBook();
  book.add("2026-11-01", buildTariff(WINTER_2026));
  book.add("2026-12-05", buildTariff(CHRISTMAS_MARKET));
  book.add("2026-12-24", buildTariff(WINTER_2026));
  return book;
}
```

Dates in the form `"2026-12-05"` sort in date order as plain strings, which is another reason `check_date` insists on that form. A tariff applies from its start date until the next one starts, so `in_force` finds the last start on or before the day asked about: `bisect_right` in Python, a filter in TypeScript, which is plenty for a few tariffs a year.

![A timeline from November to January with three tariff periods and three stays marked on it](04-tariff-timeline.svg)
<p align="center">Figure 4: each stay is priced by the tariff that was in force on the day it arrived</p>

Three hours from 11:00 on Friday 4 December cost 9.00 under the winter tariff. The same stay on Saturday 12 December costs 12.00 under the Christmas tariff, and on Sunday 27 December it is free again. A complaint in February about 12 December gets the Christmas tariff, its band and its terms, exactly as the machine saw them.

Decide three edges on purpose. A stay that crosses a change is priced by the tariff in force at arrival, like the evening band. A day before the first tariff is an error, not a free stay: a gap should fail loudly. And `add` should refuse a start date already past, since that rewrites history; it is left out here because it needs today's date, and Chapter 5 shows how to pass a clock in.

Look once more at what the book asks of a tariff: a name and a `quote`. The TypeScript version writes that down as an interface, `Quoter`; the Python version relies on it without saying so. The book cares about nothing else, and version six will depend on that.

## Order can matter

Discounts come after the price: residents get 10% off, traders hand out vouchers, and contractors who park daily settle a weekly account.

Take a discount of 10% and a voucher for 5.00. On a bill of 40.00, the discount first gives 31.00, and the voucher first gives 31.50. Neither is wrong, but the business has to choose. Write down the order, and test it with an example that the business has agreed to.

### Python
```python
def percent_off(percent):
    return lambda cents: cents - (cents * percent + 50) // 100

def voucher(value):
    return lambda cents: max(0, cents - value)

def adjust(cents, steps):
    for step in steps:
        cents = step(cents)
    return cents
```

### TypeScript
```typescript
type Adjustment = (cents: number) => number;

const percentOff = (percent: number): Adjustment => (cents) =>
  cents - Math.floor((cents * percent + 50) / 100);

const voucher = (value: number): Adjustment => (cents) => Math.max(0, cents - value);

const adjust = (cents: number, steps: readonly Adjustment[]): number =>
  steps.reduce((total, step) => step(total), cents);
```

Adjustments are rules of a second kind: functions from cents to cents, applied in a list. The order is the order of the list, a decision someone can point to, change in one place, and test.

![Two pipelines starting at 40.00: discount then voucher gives 31.00; voucher then discount gives 31.50](04-order-matters.svg)
<p align="center">Figure 5: the same two adjustments in two orders give two different bills</p>

Rounding is part of the same decision. 10% of 12.34 is 1.234; `percent_off` rounds the discount to the nearest cent, half a cent going to the customer, so the resident pays 11.11. A voucher never takes a bill below zero, and as written, its unused part is lost. Whether it should be kept is a question for the council.

### Which order is kinder?

One example shows that the orders differ. It does not say whether 31.00 against 31.50 is luck. Could the voucher-first order be cheaper on some other bill?

It cannot, and the argument is short enough to give the council. Let the bill be $x$ cents, the voucher $v$, and write $d(y)$ for the discount on an amount $y$, rounding included. The only fact needed about $d$ is that a bigger amount never earns a smaller discount.

If the voucher covers the whole bill, both orders end at zero. Otherwise, voucher first leaves $x - v$, and the discount is then worked out on that smaller amount, so the driver pays

$$x - v - d(x - v).$$

Discount first takes $d(x)$ off, then the voucher, and stops at zero, so the driver pays the larger of 0 and

$$x - v - d(x).$$

Since $d(x) \ge d(x - v)$, the second formula is never above the first; and the first is never below zero, because a discount never exceeds the amount it is worked out on. So the discount-first order is never dearer for the driver, on any bill, with any voucher and any percentage. When the voucher does not use the bill up, the gap is the discount on the voucher itself, give or take a cent of rounding: 10% of 5.00 is the 50 cents in the figure.

The argument also says what would break it. A discount that shrinks as the bill grows, such as "20% off under 10.00, 10% off above", no longer meets the one condition, and there the kinder order depends on the bill: on 11.00 with a 2.00 voucher, the discount first leaves 7.90 and the voucher first leaves 7.20, and on 9.00 it is the other way round. When a rule has a threshold in it, go back to trying cases.

## Version five: each hour at its own rate

So far, four versions: rules as functions, rules as objects, tariffs built from settings, and a book of tariffs with dates. Before the winter is out, the complaints about 17:59 have reached a council meeting, and the officer comes back.

**Interviewer:** The rule that arrival decides is going. From March, every hour is charged at the rate for the time of day. An evening hour costs 1.00, wherever the stay began.
**Candidate:** So a stay from 16:30 to 19:50 has some hours at 3.00 and some at 1.00?
**Interviewer:** Yes. Two of each.
**Candidate:** What about the hour from 17:30 to 18:30?
**Interviewer:** The moment it begins decides. 3.00.
**Candidate:** Are the first 20 minutes still free, and is the cap still 15.00?
**Interviewer:** Both, for the whole stay.
**Candidate:** What does an hour cost at two in the morning?
**Interviewer:** Nobody has asked. The same as the evening.

That last question matters more than it looks. While arrivals decided, a weekday band that began at midnight was harmless, because hardly anybody arrives at 02:00. Once every hour is looked up, a car left overnight would have paid 3.00 an hour for being asleep. The table needs a night band, and the officer can add it without a programmer.

The larger problem is that the tariff picks *one* rule for a stay, and now a stay may need several. The obvious repair is to cut the stay wherever the band changes, price each piece with that band's rule, and add up.

### Python
```python
from dataclasses import replace
from datetime import timedelta

MINUTES_PER_DAY = 24 * 60


def part_of(stay, begins, minutes):
    """The part of a stay that begins `begins` minutes in and lasts `minutes`."""
    days, arrived = divmod(stay.arrived + begins, MINUTES_PER_DAY)
    on = date.fromisoformat(stay.on) + timedelta(days=days)
    return replace(stay, on=on.isoformat(), arrived=arrived, minutes=minutes, watt_hours=0)


def price_by_pieces(tariff, stay):
    """Tempting and wrong: cut the stay where the band changes, price each piece alone."""
    total, begins = 0, 0
    for minute in range(1, stay.minutes + 1):
        band = tariff.band_for(part_of(stay, begins, 0))
        if minute == stay.minutes or tariff.band_for(part_of(stay, minute, 0)) is not band:
            total += tariff.quote(part_of(stay, begins, minute - begins)).cents
            begins = minute
    return total
```

### TypeScript
```typescript
const MINUTES_PER_DAY = 24 * 60;

function partOf(stay: Stay, begins: number, minutes: number): Stay {
  // The part of a stay that begins `begins` minutes in and lasts `minutes`.
  const at = stay.arrived + begins;
  const day = new Date(stay.on + "T00:00:00Z");
  day.setUTCDate(day.getUTCDate() + Math.floor(at / MINUTES_PER_DAY));
  return new Stay(day.toISOString().slice(0, 10), at % MINUTES_PER_DAY, minutes, stay.permit);
}

function priceByPieces(tariff: Tariff, stay: Stay): number {
  // Tempting and wrong: cut the stay where the band changes, price each piece alone.
  let total = 0;
  let begins = 0;
  for (let minute = 1; minute <= stay.minutes; minute++) {
    const band = tariff.bandFor(partOf(stay, begins, 0));
    if (minute === stay.minutes || tariff.bandFor(partOf(stay, minute, 0)) !== band) {
      total += tariff.quote(partOf(stay, begins, minute - begins)).cents;
      begins = minute;
    }
  }
  return total;
}
```

`part_of` is worth having whatever happens next. It moves the date forward when a stay runs past midnight, so the piece that begins at 00:30 on Tuesday knows that it is Tuesday.

`price_by_pieces` agrees with the officer about the 16:30 stay: 8.00. Now try it on a weekday tariff in which every band has the same 20 free minutes and the same cap.

| Monday | What the council means | `price_by_pieces` | What went wrong |
| --- | --- | --- | --- |
| 17:45, 35 minutes | 3.00 | 0 | 15 minutes before six and 20 after: both pieces are "free" |
| 17:59, 60 minutes | 3.00 | 1.00 | the first minute is free, the other 59 are an evening hour |
| 17:30, 60 minutes | 3.00 | 4.00 | one hour has become two part hours |
| 07:00, 12 hours | 15.00 | 17.00 | the night hour and the evening hour sit outside the day's cap |
| 12:00, 24 hours | 15.00 | 41.00 | four pieces, and a cap for each |

Some drivers park free across six o'clock and others pay nearly three times the cap. No amount of care in the cutting will fix this, because the free period, the rounding to started hours and the cap are promises about *the stay*. Hand a rule a piece and it keeps its promise to the piece.

So ask which part of the price really depends on the time of day. Only the hourly rate does. The free period and the cap never cared. In the language of the first section, what varies is the innermost box, and the wrappers can stay where they are. The new requirement is one new base rule.

### Python
```python
class ByTheClock:
    """Charges each started hour at the rate in force when that hour begins."""

    def __init__(self, rates):
        self.rates = rates  # a Tariff whose bands are plain hourly rates

    def price(self, stay):
        hours = range(0, stay.minutes, 60)
        return sum(self.rates.quote(part_of(stay, begins, 60)).cents for begins in hours)

    def describe(self):
        return f"each hour at the rate for the time it begins ({self.rates.terms()})"


def build_clock_tariff(settings):
    rates = build_tariff({"name": "rates", "bands": settings["rates"]})
    rule = with_limits(ByTheClock(rates), settings)
    return Tariff(settings["name"], [Band("all week", frozenset(DAYS), 0, rule)])


SPRING_2027 = {
    "name": "spring 2027",
    "free_minutes": 20,
    "cap": 1500,
    "rates": [
        {"name": "night", "days": WEEKDAYS + ["sat"], "hourly": 100},
        {"name": "day", "days": WEEKDAYS, "from": "08:00", "hourly": 300},
        {"name": "market day", "days": ["sat"], "from": "08:00", "hourly": 400},
        {"name": "evening", "days": WEEKDAYS + ["sat"], "from": "18:00", "hourly": 100},
        {"name": "sunday", "days": ["sun"], "flat": 0},
    ],
}
```

### TypeScript
```typescript
class ByTheClock implements Rule {
  // Charges each started hour at the rate in force when that hour begins.
  readonly rates: Tariff; // its bands are plain hourly rates
  constructor(rates: Tariff) {
    this.rates = rates;
  }
  price(stay: Stay): number {
    let total = 0;
    for (let begins = 0; begins < stay.minutes; begins += 60) {
      total += this.rates.quote(partOf(stay, begins, 60)).cents;
    }
    return total;
  }
  describe(): string {
    return `each hour at the rate for the time it begins (${this.rates.terms()})`;
  }
}

type ClockSettings = Readonly<{ name: string; free_minutes?: number; cap?: number; rates: readonly Settings[] }>;

function buildClockTariff(settings: ClockSettings): Tariff {
  const rates = buildTariff({ name: "rates", bands: settings.rates });
  const rule = withLimits(new ByTheClock(rates), settings);
  return new Tariff(settings.name, [{ name: "all week", days: new Set(DAYS), starts: 0, rule }]);
}

const SPRING_2027 = {
  name: "spring 2027",
  free_minutes: 20,
  cap: 1500,
  rates: [
    { name: "night", days: [...WEEKDAYS, "sat"], hourly: 100 },
    { name: "day", days: WEEKDAYS, from: "08:00", hourly: 300 },
    { name: "market day", days: ["sat"], from: "08:00", hourly: 400 },
    { name: "evening", days: [...WEEKDAYS, "sat"], from: "18:00", hourly: 100 },
    { name: "sunday", days: ["sun"], flat: 0 },
  ],
};
```

The table of rates inside `ByTheClock` is a `Tariff`, the same class as before, with its checks for missing days and clashing starts. Version three's idea was "a band chooses the rule for an arrival". Version five asks that question once an hour instead of once a stay. Nothing in `Tariff`, `FreePeriod`, `PriceCap` or `TariffBook` had to change.

![A stay from 16:30 to 19:50 drawn twice: above, cut at 18:00 into two pieces that each restart the hour, the free period and the cap; below, walked in hours from 16:30, two at 3.00 and two at 1.00, inside one free period and one cap](04-by-the-clock.svg)
<p align="center">Figure 6: cutting the stay breaks promises about the stay; walking it in hours changes only the rate</p>

One thing did have to move. In an earlier draft of this design the order of wrapping was written inside `build_rule`. `build_clock_tariff` needs the same order for a rule that `build_rule` cannot make, and copying those lines would have put one decision in two places. That is why `with_limits` stands alone.

What did the council buy? Under the winter tariff, a driver who arrived at 17:59 on a Monday and stayed eleven and a half hours paid 15.00; one who arrived a minute later paid 4.00. Trying every arrival minute with stays of up to eleven hours or so under the spring tariff, the most that one minute can change the price on a Monday is 2.00, the difference between a day hour and an evening hour. The cliff is still there, because any rate that changes at a time has an edge. It is now the size of one step.

The sign did not get shorter. `terms` for the spring tariff names five rates. That is the honest price of fairness here, and the officer should see the sentence before the council votes on it.

## Version six: permits, lost tickets and charging bays

Three requests arrive in one letter. They look alike and land in three different places, which is the best reason to take them together.

**Blue badge holders park free, and market traders pay 1.00 an hour, at most 5.00.** The permit decides which rule applies, so this is choosing. It could be a check at the top of `Tariff.quote`, but tariffs without permits exist too, and the rates differ from one permit to the next. A wrapper around the whole tariff does it: ask whether the permit has a rule of its own, and if not, pass the stay on.

**Drivers at the new charging bays pay for the energy as well as the time.** The amount is new, so this is calculating. It needs a fact that no rule has used before, the energy taken, and a way to add two prices.

**A lost ticket pays the most the stay could have cost.** There is no arrival time, so this is not a stay at all. It is a question *about* the tariff.

### Python
```python
class PermitTariff:
    """A tariff with permits in front of it. A known permit has a rule of its own."""

    def __init__(self, permits, tariff):
        self.name = tariff.name
        self._permits = dict(permits)
        self._tariff = tariff

    def quote(self, stay):
        rule = self._permits.get(stay.permit)
        if rule is None:
            return self._tariff.quote(stay)
        return Quote(self.name, stay.permit, rule.price(stay), rule.describe())


class EnergyRate:
    def __init__(self, cents):
        self.cents = cents  # per kilowatt-hour

    def price(self, stay):
        return (stay.watt_hours * self.cents + 500) // 1000

    def describe(self):
        return f"{money(self.cents)} per kilowatt-hour"


class Sum:
    def __init__(self, first, second):
        self.first = first
        self.second = second

    def price(self, stay):
        return self.first.price(stay) + self.second.price(stay)

    def describe(self):
        return f"{self.first.describe()} plus {self.second.describe()}"


def lost_ticket_quote(tariff, on):
    """The dearest 24 hours anyone could have had, looking back over a week."""
    quotes = []
    for back in range(7):
        day = (date.fromisoformat(on) - timedelta(days=back)).isoformat()
        for band in tariff.bands_on(Stay(day, 0, 0).weekday()):
            quotes.append(tariff.quote(Stay(day, band.starts, MINUTES_PER_DAY)))
    return max(quotes, key=lambda quote: quote.cents)
```

### TypeScript
```typescript
class PermitTariff implements Quoter {
  // A tariff with permits in front of it. A known permit has a rule of its own.
  readonly name: string;
  private readonly permits: ReadonlyMap<string, Rule>;
  private readonly tariff: Quoter;

  constructor(permits: ReadonlyMap<string, Rule>, tariff: Quoter) {
    this.name = tariff.name;
    this.permits = new Map(permits);
    this.tariff = tariff;
  }

  quote(stay: Stay): Quote {
    const rule = this.permits.get(stay.permit);
    if (rule === undefined) return this.tariff.quote(stay);
    return new Quote(this.name, stay.permit, rule.price(stay), rule.describe());
  }
}

class EnergyRate implements Rule {
  readonly cents: number; // per kilowatt-hour
  constructor(cents: number) {
    this.cents = cents;
  }
  price(stay: Stay): number {
    return Math.floor((stay.wattHours * this.cents + 500) / 1000);
  }
  describe(): string {
    return `${money(this.cents)} per kilowatt-hour`;
  }
}

class Sum implements Rule {
  readonly first: Rule;
  readonly second: Rule;
  constructor(first: Rule, second: Rule) {
    this.first = first;
    this.second = second;
  }
  price(stay: Stay): number {
    return this.first.price(stay) + this.second.price(stay);
  }
  describe(): string {
    return `${this.first.describe()} plus ${this.second.describe()}`;
  }
}

function lostTicketQuote(tariff: Tariff, on: string): Quote {
  // The dearest 24 hours anyone could have had, looking back over a week.
  const quotes: Quote[] = [];
  for (let back = 0; back < 7; back++) {
    const day = new Date(on + "T00:00:00Z");
    day.setUTCDate(day.getUTCDate() - back);
    const then = day.toISOString().slice(0, 10);
    for (const band of tariff.bandsOn(new Stay(then, 0, 0).weekday())) {
      quotes.push(tariff.quote(new Stay(then, band.starts, MINUTES_PER_DAY)));
    }
  }
  return quotes.reduce((best, quote) => (quote.cents > best.cents ? quote : best));
}
```

`Stay` gained two fields with defaults, `permit` and `watt_hours`. No existing rule was edited, no existing call was edited, and every earlier test still passes. That was the promise made when `Stay` replaced a row of arguments.

Energy is kept in whole watt-hours for the same reason that money is kept in whole cents: 38.6 kilowatt-hours is 38,600, and the only rounding is the one line in `EnergyRate`.

### Wrappers on two floors

`FreePeriod` wraps a rule and is a rule. `PermitTariff` wraps something that quotes and is something that quotes, so it can go straight into the tariff book:

```text
TariffBook
  2026-11-01  PermitTariff(blue badge, trader) -> winter 2026
  2026-12-05  PermitTariff(blue badge)         -> christmas market
```

The alternative was one `PermitTariff` around the whole book. That is shorter, and it would be wrong the first time the council changes what a trader's permit is worth, because the change would rewrite history. Whatever can change on a date belongs inside the dates.

A stay with an unknown permit, say `blue-badge` with a hyphen, is charged the ordinary price: 15.00 for five hours instead of nothing. Is that right? At the barrier, raising an error would leave a car stuck, so falling back to the public price is defensible. But the misspelling must be caught somewhere, and the place is where permits are typed in: the admin screen should offer the list and refuse everything else.

### Where the cap goes, again

A car takes 38.6 kWh at 0.45 while parked for 6 hours and 40 minutes on a Monday.

```text
Sum(cap and free period around the hourly rate, energy)     15.00 + 17.37 = 32.37
cap and free period around Sum(hourly rate, energy)                         15.00
```

In the second arrangement the council gives away 17.37 of electricity. Worse, a driver who plugs in for 20 minutes and takes 7 kWh pays nothing at all, because the free period now covers the energy too. Both arrangements type-check and both describe themselves in sensible words. Only an example with a price that somebody has agreed can tell them apart.

### The lost ticket's loophole

The first version of `lost_ticket_quote` tried every band of *that day* with a 24-hour stay and took the dearest. On a weekday it gives 15.00, as intended. On a Sunday it gives 0, since Sunday is free. A driver who has been parked since Friday can come back on Sunday, report the ticket lost, and drive out for nothing.

The rule in the listing looks back over a week, so a Sunday loss costs 15.00, from the market day before. Is that fair to the family who really did arrive that morning? No. It is a trade between two kinds of unfairness, and it belongs to the council. Many car parks avoid the question by printing one number on the sign. If this council does the same, delete the function and add a setting; the clever version will have earned its keep by showing what was being decided.

## Version seven: a bill with lines

"Order can matter" treated discounts as functions from cents to cents. Three things in the next request do not fit that shape.

**Interviewer:** Residents get 10% off. Shops hand out 5.00 vouchers. And we want people here before nine, so an early arrival takes 6.00 off. But the early offer does not combine with the others. The driver gets whichever is better.
**Candidate:** Does the machine decide which is better, or does the driver choose?
**Interviewer:** The machine. And the receipt has to show what was taken off, and why. Last year it printed a total, and people came to the office to ask whether their voucher had worked.

A function from cents to cents cannot look at the stay to see whether the driver is a resident. It cannot say what it did. And "whichever is better" is not a position in a list. So an offer becomes a small object with one method, `lines`: given the stay and the amount still to pay, return the lines it would print. No lines means that it does not apply.

### Python
```python
def signed(cents):
    return money(cents) if cents >= 0 else "-" + money(-cents)


@dataclass(frozen=True)
class Line:
    text: str
    cents: int


class Offer(Protocol):
    def lines(self, stay: Stay, cents: int) -> list[Line]: ...  # empty when it does not apply


class ResidentOffer:
    def __init__(self, percent):
        self.percent = percent

    def lines(self, stay, cents):
        off = cents - percent_off(self.percent)(cents)
        if stay.permit != "resident" or off == 0:
            return []
        return [Line(f"resident, {self.percent}% off", -off)]


class VoucherOffer:
    def __init__(self, code, value):
        self.code = code
        self.value = value

    def lines(self, stay, cents):
        off = cents - voucher(self.value)(cents)
        return [Line(f"voucher {self.code}", -off)] if off > 0 else []


class EarlyOffer:
    def __init__(self, before, value):
        self.before = before  # a time such as "09:00"
        self.value = value

    def lines(self, stay, cents):
        off = min(self.value, cents)
        if stay.arrived >= clock_minutes(self.before) or off == 0:
            return []
        return [Line(f"arrived before {self.before}", -off)]


def total_of(lines):
    return sum(line.cents for line in lines)


class InOrder:
    """Every offer, one after another, each working on what the last one left."""

    def __init__(self, *offers):
        self.offers = offers

    def lines(self, stay, cents):
        found = []
        for offer in self.offers:
            found += offer.lines(stay, cents + total_of(found))
        return found


class BestOne:
    """Only the offer that saves the driver most. On a tie, the one listed first."""

    def __init__(self, *offers):
        self.offers = offers

    def lines(self, stay, cents):
        return min((offer.lines(stay, cents) for offer in self.offers), key=total_of, default=[])


@dataclass(frozen=True)
class Bill:
    lines: tuple

    def total(self):
        return total_of(self.lines)

    def show(self):
        rows = [*self.lines, Line("to pay", self.total())]
        return "\n".join(f"{line.text:<34}{signed(line.cents):>7}" for line in rows)


def make_bill(quoter, stay, offer):
    quote = quoter.quote(stay)
    lines = (Line(f"parking, {quote.band}", quote.cents), *offer.lines(stay, quote.cents))
    if total_of(lines) < 0:
        raise ValueError("the offers take off more than the stay costs")
    return Bill(lines)
```

### TypeScript
```typescript
const signed = (cents: number): string => (cents >= 0 ? money(cents) : "-" + money(-cents));

type Line = Readonly<{ text: string; cents: number }>;

interface Offer {
  lines(stay: Stay, cents: number): Line[]; // empty when it does not apply
}

class ResidentOffer implements Offer {
  readonly percent: number;
  constructor(percent: number) {
    this.percent = percent;
  }
  lines(stay: Stay, cents: number): Line[] {
    const off = cents - percentOff(this.percent)(cents);
    if (stay.permit !== "resident" || off === 0) return [];
    return [{ text: `resident, ${this.percent}% off`, cents: -off }];
  }
}

class VoucherOffer implements Offer {
  readonly code: string;
  readonly value: number;
  constructor(code: string, value: number) {
    this.code = code;
    this.value = value;
  }
  lines(stay: Stay, cents: number): Line[] {
    const off = cents - voucher(this.value)(cents);
    return off > 0 ? [{ text: `voucher ${this.code}`, cents: -off }] : [];
  }
}

class EarlyOffer implements Offer {
  readonly before: string; // a time such as "09:00"
  readonly value: number;
  constructor(before: string, value: number) {
    this.before = before;
    this.value = value;
  }
  lines(stay: Stay, cents: number): Line[] {
    const off = Math.min(this.value, cents);
    if (stay.arrived >= clockMinutes(this.before) || off === 0) return [];
    return [{ text: `arrived before ${this.before}`, cents: -off }];
  }
}

const totalOf = (lines: readonly Line[]): number => lines.reduce((sum, line) => sum + line.cents, 0);

class InOrder implements Offer {
  // Every offer, one after another, each working on what the last one left.
  readonly offers: readonly Offer[];
  constructor(...offers: Offer[]) {
    this.offers = offers;
  }
  lines(stay: Stay, cents: number): Line[] {
    const found: Line[] = [];
    for (const offer of this.offers) found.push(...offer.lines(stay, cents + totalOf(found)));
    return found;
  }
}

class BestOne implements Offer {
  // Only the offer that saves the driver most. On a tie, the one listed first.
  readonly offers: readonly Offer[];
  constructor(...offers: Offer[]) {
    this.offers = offers;
  }
  lines(stay: Stay, cents: number): Line[] {
    const options = this.offers.map((offer) => offer.lines(stay, cents));
    return options.reduce((best, lines) => (totalOf(lines) < totalOf(best) ? lines : best), options[0] ?? []);
  }
}

class Bill {
  readonly lines: readonly Line[];
  constructor(lines: readonly Line[]) {
    this.lines = lines;
  }
  total(): number {
    return totalOf(this.lines);
  }
  show(): string {
    const rows = [...this.lines, { text: "to pay", cents: this.total() }];
    return rows.map((line) => line.text.padEnd(34) + signed(line.cents).padStart(7)).join("\n");
  }
}

function makeBill(quoter: Pick<Quoter, "quote">, stay: Stay, offer: Offer): Bill {
  const quote = quoter.quote(stay);
  const lines = [{ text: `parking, ${quote.band}`, cents: quote.cents }, ...offer.lines(stay, quote.cents)];
  if (totalOf(lines) < 0) throw new Error("the offers take off more than the stay costs");
  return new Bill(lines);
}
```

`percent_off` and `voucher` are still there, doing the arithmetic. The objects around them add the two things that were missing: a condition, and words.

`InOrder` and `BestOne` are the interesting pair. Both hold offers and both *are* offers, so they nest, and the council's sentence turns into an expression of the same shape:

```text
BestOne(
    InOrder(ResidentOffer(10), VoucherOffer("MKT-204", 500)),
    EarlyOffer("09:00", 600),
)
```

A resident arrives at 08:30 on a Monday with a voucher. For 4 hours 50 minutes the machine prints this:

```text
parking, weekday                    15.00
resident, 10% off                   -1.50
voucher MKT-204                     -5.00
to pay                               8.50
```

For 2 hours 50 minutes the early offer wins, because 6.00 beats 0.90 and 5.00:

```text
parking, weekday                     9.00
arrived before 09:00                -6.00
to pay                               3.00
```

![Two evaluations of the same tree of offers: for a 15.00 stay the pair of resident and voucher saves 6.50 against 6.00 and wins; for a 9.00 stay it saves 5.90 and the early offer wins](04-offers.svg)
<p align="center">Figure 7: one tree of offers, two stays, two winners; the change-over is at 10.00</p>

The change-over can be worked out instead of discovered. The pair saves a tenth of the bill plus 5.00, and the early offer saves 6.00, so they tie when the bill is 10.00. `BestOne` keeps the first of equals, so at exactly 10.00 the driver sees the resident and voucher lines. The voucher is then spent for nothing extra. If vouchers can be used again when unspent, list the early offer first. The order of a tie is a decision too.

### Three things that nearly went wrong

**The minus sign.** `money` was written for prices, which are never negative. Give it -150 and the Python version prints `-2.50`, because its division rounds downwards; the TypeScript version prints `-2.-50`. The function was correct until someone used it for something it had never promised. `signed` handles the sign and leaves `money` with only the amounts it was written for.

**A discount below zero.** `make_bill` refuses a bill that goes negative. None of the present offers can cause one, since each looks at the amount still to pay. The check is there for the offer that somebody will write next year.

**Printing one sum and charging another.** The total is not calculated beside the lines. It *is* the sum of the lines. If the receipt says 15.00, -1.50 and -5.00, then 8.50 is the only amount the machine is able to charge.

One limit is worth stating. `BestOne` compares offers at the point in the list where it stands and does not look ahead. Can an offer that comes after it make the smaller saving the better choice? Not with percentages and vouchers: a driver who has less to pay before one of those never has more to pay after it. It can happen with a threshold. Let the shops add "2.00 off any bill that still stands at 10.00 or more". On a 16.00 stay, `BestOne` takes the pair of offers worth 6.60, and the bill drops to 9.40, just too low for the extra. The early offer, worth only 6.00, would have left 10.00 and earned it, for 8.00 in the end. Exercise 10 looks into it. Before you build a search over combinations, ask whether anyone at the counter could explain what it found.

## What each version cost

The usual claim for this pattern is that new requirements become new code beside the old. Here is what happened, counted from the Python listings in this chapter, leaving out blank lines and the listings that show a wrong approach.

| Version | New lines | Existing code edited |
| --- | --- | --- |
| one: rules as functions | 12 | |
| two: rules and stays as objects | 58 | the functions became classes; the hourly, flat, free and cap logic was rewritten once |
| three: bands and settings | 83 | none |
| four: a book of dated tariffs | 30 | none |
| five: each hour at its own rate | 33 | wrapping moved out of `build_rule` into `with_limits` |
| six: permits, energy, lost tickets | 34 | two fields with defaults added to `Stay` |
| seven: a bill with lines | 63, beside the 8 lines of adjustments | none; `receipt_line` is kept for the machines that print one line |

Two rows deserve a comment. The step from functions to objects was the only rewrite, and it was cheap because it came early, when there were four rules and one caller. A team that waits until there are thirty rules pays for it thirty times.

And the edits that did happen were small but not zero. "Closed to modification" is a direction and not a fact. What you should expect is that an edit to existing code moves something or adds a default, and never changes what an existing rule computes. That is a claim a test can check: every row of the winter walkthrough must still pass after version seven, and it does.

Compare the function with the `if` statements at the start. It would need, by now, the time of day looked up hour by hour, a permit branch that skips some later branches but not others, an energy charge that ignores two of the limits, and a second copy of everything to describe itself. The number of lines might not be larger. The number of lines you must hold in mind to change one of them would be all of them.

## A harbour's mooring list

The car park's rules produce amounts. The next design uses the same idea where the rules produce an *order*, and where the people who come second will ask why.

**Interviewer:** A small harbour has more boats than berths. When a berth comes free, the harbour master offers it to somebody on the waiting list. She wants the list in software.
**Candidate:** How does she choose today?
**Interviewer:** First, the boat has to fit. Berths differ in length and in depth. After that it depends on the berth. Quay berths go to working boats first, fishing and the pilot, then to residents, then to everyone else. On the pontoons, residents first.
**Candidate:** And between two residents?
**Interviewer:** Whoever applied first.
**Candidate:** Two residents who applied on the same day?
**Interviewer:** That happens every April, when the list opens. She tosses a coin, and last year the loser wrote to the paper.
**Candidate:** Do the preferences change?
**Interviewer:** The harbour committee argues about them every year.
**Candidate:** What does she need from the software besides a name?
**Interviewer:** An answer for the people who did not get it.

There are two kinds of rule in there. "The boat has to fit" is a yes or no, and it is not a matter of policy: nobody can vote a deep boat into shallow water. "Residents first" is a preference, and preferences are what the committee changes. Mixing the two is the first mistake to avoid. If being too long merely moves a boat down the list, it is offered the berth on the day nobody else applies.

A preference has one job: put any two applications in order. There are two common ways to write that. A *comparator* takes two applications and says which goes first. A *key* takes one application and returns something sortable, a smaller key going first. The key is the better shape here, for reasons that will become plain shortly.

### Python
```python
from collections.abc import Callable


@dataclass(frozen=True)
class Application:
    number: int      # handed out by the harbour office, so no two are alike
    boat: str
    length_cm: int
    draught_cm: int  # how deep the boat sits in the water
    applied_on: str
    resident: bool = False
    working: bool = False


@dataclass(frozen=True)
class Berth:
    name: str
    length_cm: int
    depth_cm: int    # water left at the lowest tide


@dataclass(frozen=True)
class Preference:
    words: str       # what the harbour office tells the applicant
    key: Callable    # the smaller key goes first


WORKING_FIRST = Preference("working boats go first", lambda a: 0 if a.working else 1)
RESIDENTS_FIRST = Preference("residents go first", lambda a: 0 if a.resident else 1)
LONGEST_WAIT = Preference("the earlier application goes first", lambda a: a.applied_on)
LOWEST_NUMBER = Preference("both applied on the same day, so the lower number goes first", lambda a: a.number)


class BerthPolicy:
    """Who is offered a berth: fitness decides who may, preferences decide who is first."""

    UNDER_KEEL_CM = 30

    def __init__(self, *preferences):
        self._preferences = (*preferences, LONGEST_WAIT, LOWEST_NUMBER)

    def fits(self, berth, a):
        return a.length_cm <= berth.length_cm and a.draught_cm + self.UNDER_KEEL_CM <= berth.depth_cm

    def rank(self, berth, applications):
        able = [a for a in applications if self.fits(berth, a)]
        return sorted(able, key=lambda a: tuple(p.key(a) for p in self._preferences))

    def why(self, first, second):
        for preference in self._preferences:
            a, b = preference.key(first), preference.key(second)
            if a != b:
                ahead, behind = (first, second) if a < b else (second, first)
                return f"{ahead.boat} is ahead of {behind.boat}: {preference.words}"
        raise ValueError(f"{first.boat} is being compared with itself")


QUAY = BerthPolicy(WORKING_FIRST, RESIDENTS_FIRST)
PONTOON = BerthPolicy(RESIDENTS_FIRST)
```

### TypeScript
```typescript
type Application = Readonly<{
  number: number; // handed out by the harbour office, so no two are alike
  boat: string;
  lengthCm: number;
  draughtCm: number; // how deep the boat sits in the water
  appliedOn: string;
  resident: boolean;
  working: boolean;
}>;

type Berth = Readonly<{ name: string; lengthCm: number; depthCm: number }>; // depth at the lowest tide

type Preference = Readonly<{
  words: string; // what the harbour office tells the applicant
  key: (a: Application) => number; // the smaller key goes first
}>;

const WORKING_FIRST: Preference = { words: "working boats go first", key: (a) => (a.working ? 0 : 1) };
const RESIDENTS_FIRST: Preference = { words: "residents go first", key: (a) => (a.resident ? 0 : 1) };
const LONGEST_WAIT: Preference = {
  words: "the earlier application goes first",
  key: (a) => Date.parse(checkDate(a.appliedOn)),
};
const LOWEST_NUMBER: Preference = {
  words: "both applied on the same day, so the lower number goes first",
  key: (a) => a.number,
};

class BerthPolicy {
  // Who is offered a berth: fitness decides who may, preferences decide who is first.
  static readonly UNDER_KEEL_CM = 30;
  private readonly preferences: readonly Preference[];

  constructor(...preferences: Preference[]) {
    this.preferences = [...preferences, LONGEST_WAIT, LOWEST_NUMBER];
  }

  fits(berth: Berth, a: Application): boolean {
    return a.lengthCm <= berth.lengthCm && a.draughtCm + BerthPolicy.UNDER_KEEL_CM <= berth.depthCm;
  }

  rank(berth: Berth, applications: readonly Application[]): Application[] {
    return applications.filter((a) => this.fits(berth, a)).sort((a, b) => this.compare(a, b));
  }

  why(first: Application, second: Application): string {
    const decided = this.decider(first, second);
    if (decided === undefined) throw new Error(`${first.boat} is being compared with itself`);
    const [ahead, behind] = this.compare(first, second) < 0 ? [first, second] : [second, first];
    return `${ahead.boat} is ahead of ${behind.boat}: ${decided.words}`;
  }

  private decider(a: Application, b: Application): Preference | undefined {
    return this.preferences.find((preference) => preference.key(a) !== preference.key(b));
  }

  private compare(a: Application, b: Application): number {
    const decided = this.decider(a, b);
    return decided === undefined ? 0 : decided.key(a) - decided.key(b);
  }
}

const QUAY = new BerthPolicy(WORKING_FIRST, RESIDENTS_FIRST);
const PONTOON = new BerthPolicy(RESIDENTS_FIRST);
```

Python compares tuples position by position and stops at the first difference, which is the committee's sentence exactly: working boats first; among those, residents; among those, the earlier date. The TypeScript version spells the same thing out as "find the first preference on which these two differ". Ordering by the first difference is called *lexicographic* order, because it is how a dictionary orders words.

Here are six applications, and what happens when quay berth Q3 (10.00 m long, 2.00 m deep) and pontoon berth P7 (7.00 m, 1.20 m) come free. A boat needs 30 cm of water under it.

![Six applications as rows with their keys in columns: working, resident, date and number; Old Bess is struck out for quay berth Q3 because she is too long, and the cell that decides each neighbouring pair is outlined](04-mooring-keys.svg)
<p align="center">Figure 8: ranking for quay berth Q3; each boat is separated from the one below by the first column in which they differ</p>

For Q3 the order is Ada May, Patience, Sandpiper, Tern, Kittiwake. Old Bess has waited longest, is resident and is a working boat, and is not on the list at all: at 11.50 m she does not fit. For P7 the order is Sandpiper, Tern, Kittiwake, and Kittiwake, who has waited more than a year longer than either, comes last both times.

### The tie, and the letter to the paper

`BerthPolicy` adds two preferences to every list, whatever the committee chose: the earlier application, then the lower number. Numbers are handed out one at a time, so no two applications ever tie. An order in which every pair is decided is called a *total* order, and it brings three practical things.

The answer is the same tomorrow. Both languages promise a stable sort, meaning that equal items keep the order they came in; but if the applications come from a database that returns them in a different order after an index change, a stable sort faithfully preserves the difference. Without a last tie-break, Sandpiper gets the berth on Monday's run and Tern on Tuesday's.

The answer can be checked by someone else. And there is always a reason to give:

```text
QUAY.why(kittiwake, ada_may)     Ada May is ahead of Kittiwake: working boats go first
PONTOON.why(tern, kittiwake)     Tern is ahead of Kittiwake: residents go first
QUAY.why(sandpiper, tern)        Sandpiper is ahead of Tern: both applied on the same day,
                                 so the lower number goes first
```

`why` costs seven lines and is possible only because the policy is a list of named preferences instead of one opaque function. The third answer will not make the owner of Tern happy. It is a rule that was there before she applied, which a coin is not.

### Why not a score?

The committee's treasurer proposes points: 400 for a working boat, 200 for a resident, one for each day of waiting. Highest score gets the berth.

A score looks simpler and says something quite different. With points, a visitor who has waited 201 days longer than a resident is ahead of her. Nobody proposed that; it is hidden in the numbers 200 and 1. Every weight in a score is an exchange rate, and people who would argue all evening over "residents first" will nod at "200 points" without noticing what it buys.

Sometimes an exchange is what you want. "Residents first, unless a visitor has waited much longer" is a sensible policy. Then say it in units that people understand: *a resident is treated as having applied 200 days earlier*. That is one preference, whose key is a date moved back, and it can be explained in the same way as the others. Exercise 7 builds it.

### The comparator with a circle in it

The next proposal comes from the harbour master: "Within thirty days of each other I'd call it the same time. Then I'd rather have the shorter boat." It sounds humane. Written as a comparator, it is broken.

### Python
```python
from functools import cmp_to_key


def roughly_first(a, b):
    """Broken on purpose: within 30 days counts as the same time, then the shorter boat wins."""
    gap = (date.fromisoformat(a.applied_on) - date.fromisoformat(b.applied_on)).days
    return gap if abs(gap) > 30 else a.length_cm - b.length_cm


def ranked_roughly(applications):
    return [a.boat for a in sorted(applications, key=cmp_to_key(roughly_first))]
```

### TypeScript
```typescript
function roughlyFirst(a: Application, b: Application): number {
  // Broken on purpose: within 30 days counts as the same time, then the shorter boat wins.
  const gap = (Date.parse(a.appliedOn) - Date.parse(b.appliedOn)) / 86_400_000;
  return Math.abs(gap) > 30 ? gap : a.lengthCm - b.lengthCm;
}

const rankedRoughly = (applications: readonly Application[]): string[] =>
  [...applications].sort(roughlyFirst).map((a) => a.boat);
```

Take three boats. Avocet, 9 m, applied on 1 January 2025. Bittern, 7 m, applied on 21 January. Curlew, 5 m, applied on 10 February.

- Avocet and Bittern are 20 days apart, so the shorter goes first: Bittern before Avocet.
- Bittern and Curlew are 20 days apart: Curlew before Bittern.
- Avocet and Curlew are 40 days apart, so the date decides: Avocet before Curlew.

Bittern beats Avocet, Curlew beats Bittern, and Avocet beats Curlew. There is no first place. Sorting still returns *something*, and what it returns depends on the order in which the applications arrive:

```text
given Avocet, Bittern, Curlew     ranked Curlew, Bittern, Avocet
given Avocet, Curlew, Bittern     ranked Avocet, Curlew, Bittern
given Bittern, Avocet, Curlew     ranked Bittern, Avocet, Curlew
given Bittern, Curlew, Avocet     ranked Avocet, Curlew, Bittern
given Curlew, Avocet, Bittern     ranked Bittern, Avocet, Curlew
given Curlew, Bittern, Avocet     ranked Curlew, Bittern, Avocet
```

Each boat wins twice. No error is raised in Python or in TypeScript, and with two applications in the test everything looks right. Both languages' sorts assume that if A goes before B and B before C, then A goes before C. A comparator that breaks this gets no promise about the result, and engines are free to differ.

"Close enough to count as equal" is the usual way to break it, because closeness does not chain: the first is close to the second and the second to the third, while the first is far from the third. The repair is to stop comparing and give each boat a value of its own. "Applied in the same calendar month" is a key, `applied_on[:7]`, and keys cannot run in a circle, since they are plain values in a line. The harbour master loses a little of what she wanted: 31 January and 1 February now count as different times. She gets an order that exists.

That is the argument for keys over comparators. A comparator *can* be inconsistent. A key cannot be, as long as the values it returns can themselves be ordered.

### What does a priority do to the queue?

"Working boats, then residents, then the rest" raises a fair question from the rest: how long will we wait? The committee can guess, or it can run the list for twenty years. This function invents a harbour in which between none and six boats apply each month and three quay berths come free.

```python
import random


def years_of_offers(policy_for, months=240, seed=4):
    """One quay. Each month 0 to 6 boats apply and 3 berths come free. Returns waits in months."""
    rng, queue, waits, number = random.Random(seed), [], [], 0
    berth = Berth("quay", 1200, 250)
    for month in range(months):
        for _ in range(rng.randint(0, 6)):
            number += 1
            boat = Application(number, f"boat {number}", 900, 120, f"{2000 + month // 12}-{month % 12 + 1:02d}-01",
                               resident=rng.random() < 0.4, working=rng.random() < 0.5)
            queue.append((month, boat))
        for turn in range(3):
            if queue:
                policy = policy_for(3 * month + turn + 1)
                best = policy.rank(berth, [boat for _, boat in queue])[0]
                joined = next(joined for joined, boat in queue if boat is best)
                queue.remove((joined, best))
                waits.append((month - joined, best))
    waits += [(months - joined, boat) for joined, boat in queue]  # still waiting at the end
    return waits


def always_quay(offer_number):
    return QUAY


def every_fourth_to_the_longest_wait(offer_number):
    return BerthPolicy() if offer_number % 4 == 0 else QUAY
```

The policy arrives as a function of the offer number, so that "every fourth berth goes to whoever has waited longest" needs no counter inside a rule. The harbour's own register knows how many berths it has offered, and passes the number in.

Running fifty different invented harbours for twenty years each gives these mean waits in months, counting boats still on the list at the end by how long they have waited so far.

| Policy | Working boats | Residents, no working boat | Visitors | Everyone |
| --- | --- | --- | --- | --- |
| working, then residents, then longest wait | 0.1 | 1.0 | 16.6 | 5.2 |
| the same, but every fourth berth to the longest wait | 0.4 | 5.6 | 13.0 | 5.2 |
| longest wait only | 5.2 | 5.2 | 5.2 | 5.2 |

![Grouped bars of the mean wait in months under three policies for working boats, residents and visitors; the bars for everyone together are the same height under all three](04-mooring-waits.svg)
<p align="center">Figure 9: a priority moves the waiting from one group to another; it does not remove any</p>

Look at the last column. It is the same to the last digit, and that is no accident. The number of boats on the list in any month depends on how many applied and how many berths came free, not on *which* boat took each berth. Add up the length of the list over all the months and you have the total waiting, and it is the same sum under every policy. An ordering rule decides who waits. Only more berths, or fewer boats, change how much waiting there is.

The middle row surprised its author. Reserving a quarter of the berths for the longest wait helps visitors less than hoped, from 16.6 months to 13.0, and multiplies the wait of residents by more than five. Of every hundred months that visitors save, residents pay about 85 and working boats about 15, since working boats still go first at the other three berths. A committee that intended "a little help for visitors, paid for by everybody" would have voted for something else. The numbers are invented and a real harbour's will differ, but the habit carries over: an ordering rule can be tried on paper for twenty years before breakfast.

### What was left out

A boat may refuse a berth. The list must then record the refusal and offer the berth to the next, and somebody must decide whether a third refusal costs the boat its place. An offer needs a deadline. Both belong to the *offer*, which changes state as in Chapter 5, and not to the policy. The policy sees applications and a berth and returns an order. Everything that happens after that is somebody else's job.

## Loading the ferry

In the car park, a rule is right when it matches the sign. In the harbour, a policy is right when the committee voted for it. Here is a third situation: every rule on offer is legal, nobody has voted, and the question is which one is *better*.

A car ferry crosses a wide estuary forty times a day. Vehicles queue on the quay. The loader waves them aboard one at a time, in the order they queued, and points each to one of four lanes, two on the port side and two on the starboard side. Each lane is 40 m long, and a vehicle needs its own length and half a metre. When the next vehicle fits in no lane, the ramp closes and the ferry leaves. The company wants a screen that tells the loader which lane to choose.

**Interviewer:** What would you want to know before writing anything?
**Candidate:** What makes one loading better than another?
**Interviewer:** More vehicles aboard. A queue left on the quay is an hour's wait.
**Candidate:** Is anything unsafe, however full it is?
**Interviewer:** If one side is much heavier than the other, the ferry leans. The master wants the two sides within ten tonnes of each other while loading.
**Candidate:** Is that a rule or a wish?
**Interviewer:** With an eighteen-tonne lorry it cannot always be kept. Within ten where possible, otherwise as level as you can.
**Candidate:** Can the loader overrule the screen?
**Interviewer:** Always. She can see things you cannot.
**Candidate:** Can a small car overtake a lorry that does not fit?
**Interviewer:** No. People got out of their cars about it once.

A loading strategy is given the vehicle and the lanes and picks a lane. Before writing any, decide who is responsible for what. A strategy may be clever, new or wrong, and there will be several. The deck is the one place that must never be wrong. So the deck works out which lanes have room, offers only those, and checks the answer.

### Python
```python
@dataclass(frozen=True)
class Vehicle:
    length_cm: int
    weight_kg: int


@dataclass(frozen=True)
class Lane:
    number: int
    side: str       # "port" or "starboard"
    free_cm: int


@dataclass(frozen=True)
class Boarding:
    """Everything a loading strategy may look at when it chooses."""
    vehicle: Vehicle
    lanes: tuple    # only the lanes with room, never empty
    tilt_kg: int    # weight to port minus weight to starboard, before this vehicle

    def tilt_after(self, lane):
        weight = self.vehicle.weight_kg
        return self.tilt_kg + (weight if lane.side == "port" else -weight)


class Deck:
    GAP_CM = 50

    def __init__(self, lane_cm=4000, sides=("port", "port", "starboard", "starboard")):
        self._lanes = [Lane(n + 1, side, lane_cm) for n, side in enumerate(sides)]
        self._weights = {"port": 0, "starboard": 0}
        self.loaded = []  # (vehicle, lane number)

    def tilt(self):
        return self._weights["port"] - self._weights["starboard"]

    def used_cm(self):
        return sum(vehicle.length_cm for vehicle, _ in self.loaded)

    def load(self, vehicle, strategy):
        """Put the vehicle where the strategy says. False when no lane has room."""
        needed = vehicle.length_cm + self.GAP_CM
        room = tuple(lane for lane in self._lanes if lane.free_cm >= needed)
        if not room:
            return False
        lane = strategy(Boarding(vehicle, room, self.tilt()))
        if lane not in room:
            raise ValueError(f"the strategy chose {lane}, which it was not offered")
        self._lanes[lane.number - 1] = replace(lane, free_cm=lane.free_cm - needed)
        self._weights[lane.side] += vehicle.weight_kg
        self.loaded.append((vehicle, lane.number))
        return True


def first_lane(boarding):
    return boarding.lanes[0]


def tightest_lane(boarding):
    return min(boarding.lanes, key=lambda lane: lane.free_cm)


def emptiest_lane(boarding):
    return max(boarding.lanes, key=lambda lane: lane.free_cm)


def lighter_side(boarding):
    return min(boarding.lanes, key=lambda lane: (abs(boarding.tilt_after(lane)), lane.free_cm))


def keep_level(limit_kg, strategy):
    """Lets the inner strategy choose, but only among lanes that keep the tilt within the limit."""
    def choose(boarding):
        level = tuple(lane for lane in boarding.lanes if abs(boarding.tilt_after(lane)) <= limit_kg)
        return strategy(replace(boarding, lanes=level)) if level else lighter_side(boarding)
    return choose
```

### TypeScript
```typescript
type Vehicle = Readonly<{ lengthCm: number; weightKg: number }>;
type Side = "port" | "starboard";
type Lane = Readonly<{ number: number; side: Side; freeCm: number }>;

class Boarding {
  // Everything a loading strategy may look at when it chooses.
  readonly vehicle: Vehicle;
  readonly lanes: readonly Lane[]; // only the lanes with room, never empty
  readonly tiltKg: number; // weight to port minus weight to starboard, before this vehicle

  constructor(vehicle: Vehicle, lanes: readonly Lane[], tiltKg: number) {
    this.vehicle = vehicle;
    this.lanes = lanes;
    this.tiltKg = tiltKg;
  }

  tiltAfter(lane: Lane): number {
    const weight = this.vehicle.weightKg;
    return this.tiltKg + (lane.side === "port" ? weight : -weight);
  }
}

type LoadingStrategy = (boarding: Boarding) => Lane;

class Deck {
  static readonly GAP_CM = 50;
  readonly loaded: { vehicle: Vehicle; lane: number }[] = [];
  private readonly lanes: Lane[];
  private readonly weights: Record<Side, number> = { port: 0, starboard: 0 };

  constructor(laneCm = 4000, sides: readonly Side[] = ["port", "port", "starboard", "starboard"]) {
    this.lanes = sides.map((side, n) => ({ number: n + 1, side, freeCm: laneCm }));
  }

  tilt(): number {
    return this.weights.port - this.weights.starboard;
  }

  usedCm(): number {
    return this.loaded.reduce((sum, { vehicle }) => sum + vehicle.lengthCm, 0);
  }

  load(vehicle: Vehicle, strategy: LoadingStrategy): boolean {
    // Put the vehicle where the strategy says. False when no lane has room.
    const needed = vehicle.lengthCm + Deck.GAP_CM;
    const room = this.lanes.filter((lane) => lane.freeCm >= needed);
    if (room.length === 0) return false;
    const lane = strategy(new Boarding(vehicle, room, this.tilt()));
    if (!room.includes(lane)) throw new Error("the strategy chose a lane it was not offered");
    this.lanes[lane.number - 1] = { ...lane, freeCm: lane.freeCm - needed };
    this.weights[lane.side] += vehicle.weightKg;
    this.loaded.push({ vehicle, lane: lane.number });
    return true;
  }
}

const smallestBy = <T>(items: readonly T[], size: (item: T) => number): T =>
  items.reduce((best, item) => (size(item) < size(best) ? item : best));

const firstLane: LoadingStrategy = (boarding) => boarding.lanes[0];

const tightestLane: LoadingStrategy = (boarding) => smallestBy(boarding.lanes, (lane) => lane.freeCm);

const emptiestLane: LoadingStrategy = (boarding) => smallestBy(boarding.lanes, (lane) => -lane.freeCm);

const lighterSide: LoadingStrategy = (boarding) => {
  const least = Math.min(...boarding.lanes.map((lane) => Math.abs(boarding.tiltAfter(lane))));
  const level = boarding.lanes.filter((lane) => Math.abs(boarding.tiltAfter(lane)) === least);
  return smallestBy(level, (lane) => lane.freeCm);
};

const keepLevel = (limitKg: number, strategy: LoadingStrategy): LoadingStrategy => (boarding) => {
  // Lets the inner strategy choose, but only among lanes that keep the tilt within the limit.
  const level = boarding.lanes.filter((lane) => Math.abs(boarding.tiltAfter(lane)) <= limitKg);
  if (level.length === 0) return lighterSide(boarding);
  return strategy(new Boarding(boarding.vehicle, level, boarding.tiltKg));
};
```

`Boarding` plays the part that `Stay` plays for the car park: one value with everything a strategy may look at. It holds copies of plain facts, so a strategy cannot move a vehicle by accident. And `lanes` is never empty, because a full deck is dealt with before the strategy is asked; not one of the strategies has to wonder what to do when nothing fits.

`keep_level` is a wrapper of a new kind. `PriceCap` changed the *answer* of the rule inside it. `keep_level` changes the *question*: it removes the lanes that would lean the ferry too far and lets the inner strategy choose among the rest. The inner strategy does not know that some lanes were withheld. When none is left, the wrapper answers by itself, with whatever leans least.

### Which strategy is better?

Opinions are cheap here. `first_lane` is simple. `tightest_lane` sounds clever: it squeezes each vehicle in where it leaves the least room, keeping the long gaps for lorries. `emptiest_lane` spreads the load. The way to find out is to load a thousand invented sailings with each, giving every strategy the same thousand queues.

```python
def summer_queue(rng):
    """An invented mix: seven in ten are cars, two are vans or campers, one is a lorry."""
    queue = []
    for _ in range(60):
        kind = rng.random()
        if kind < 0.7:
            queue.append(Vehicle(rng.randrange(380, 481, 10), rng.randrange(1100, 2001, 50)))
        elif kind < 0.9:
            queue.append(Vehicle(rng.randrange(500, 701, 10), rng.randrange(2000, 3501, 50)))
        else:
            queue.append(Vehicle(rng.randrange(800, 1201, 10), rng.randrange(7500, 18001, 100)))
    return queue


def try_strategy(strategy, sailings=1000):
    """Loads the same queues each time; the ramp closes at the first vehicle with no room."""
    metres = vehicles = worst_tilt = 0
    rng = random.Random(2027)
    for _ in range(sailings):
        deck, worst = Deck(), 0
        for vehicle in summer_queue(rng):
            if not deck.load(vehicle, strategy):
                break
            worst = max(worst, abs(deck.tilt()))
        metres += deck.used_cm() / 100
        vehicles += len(deck.loaded)
        worst_tilt += worst / 1000
    return round(vehicles / sailings, 2), round(metres / sailings, 1), round(worst_tilt / sailings, 1)
```

| Strategy | Vehicles aboard | Metres of vehicle aboard | Worst lean while loading, tonnes |
| --- | --- | --- | --- |
| `first_lane` | 26.61 | 137.9 | 37.5 |
| `tightest_lane` | 26.61 | 137.9 | 37.5 |
| `emptiest_lane` | 25.76 | 132.2 | 16.8 |
| `lighter_side` | 26.55 | 137.4 | 15.1 |
| `keep_level(10000, tightest_lane)` | 26.58 | 137.7 | 14.4 |

All figures are averages over the sailings, and the mix of vehicles is invented, so read them for their shape.

The first two rows are the same. Running them side by side shows that they pick a different lane four times in a thousand sailings. With four equal lanes, filling the first until it is full *makes* it the tightest, so the clever strategy is the simple one in disguise. If they were the only two candidates, the right decision would be to delete `tightest_lane`.

Then the two aims pull apart. `emptiest_lane` is good for the lean and loses nearly one vehicle a sailing, thirty-four a day. `first_lane` fills the deck and leans it by more than 37 tonnes, because it loads the whole port side before it touches the other. Neither would do.

The last row gives up two tenths of a metre out of 137.9 and brings the lean down from 37.5 tonnes to 14.4. That is the point of measuring two things: with one number, the last row looks slightly worse than the first.

![Two decks loaded from the same queue of 28 vehicles: first_lane fills the two port lanes before the starboard ones and leans by 27.2 tonnes on the way; keep_level changes sides whenever one side would become ten tonnes heavier and stays under 10 tonnes](04-ferry-deck.svg)
<p align="center">Figure 10: the same queue on two decks; the numbers are the order of boarding, and both end with 28 vehicles aboard</p>

![Scatter of metres aboard against worst lean for the five strategies; keep_level sits at the top left, full and level, first_lane at the top right, emptiest_lane at the bottom](04-ferry-results.svg)
<p align="center">Figure 11: up is fuller, left is more level; the wrapped strategy is close to the best on both</p>

Why does no strategy load more than about 138 of the 160 metres? The gaps take 13. The rest is lost at the end: the ramp closes at the first vehicle that does not fit, and when that is a twelve-metre lorry it may leave eleven metres empty in every lane. No choice of lane can help, because the strategy is never asked "whom shall I load next?". If later vehicles were allowed to go around the one that does not fit, the average would rise to 139.3 metres, which is more than any cleverness about lanes has gained. A strategy can only be as good as the question it is asked, and the largest improvement may be in the interface. Whether a third of a vehicle per sailing is worth another argument on the quay is for the company to say.

### Trying a new strategy on a working ferry

The company wants to try a strategy on real sailings without letting it make a mistake in front of customers. Run it in the shadow of the old one: ask both, obey the old, write down where they differ.

### Python
```python
def shadow(live, trial, notes):
    """Obeys the live strategy. Asks the trial the same question and only takes notes."""
    def choose(boarding):
        answer = live(boarding)
        try:
            other = trial(boarding)
        except Exception as error:
            notes.append(f"trial failed: {error}")
        else:
            if other not in boarding.lanes:
                notes.append("trial chose a lane it was not offered")
            elif other != answer:
                notes.append(f"live lane {answer.number}, trial lane {other.number}")
        return answer
    return choose
```

### TypeScript
```typescript
const shadow = (live: LoadingStrategy, trial: LoadingStrategy, notes: string[]): LoadingStrategy => (boarding) => {
  // Obeys the live strategy. Asks the trial the same question and only takes notes.
  const answer = live(boarding);
  try {
    const other = trial(boarding);
    if (!boarding.lanes.includes(other)) notes.push("trial chose a lane it was not offered");
    else if (other !== answer) notes.push(`live lane ${answer.number}, trial lane ${other.number}`);
  } catch (error) {
    notes.push(`trial failed: ${error instanceof Error ? error.message : String(error)}`);
  }
  return answer;
};
```

A shadow must not be able to hurt. It takes the live answer first, it catches whatever the trial raises, and it checks the trial's lane itself, since the deck will never see that lane. In a real system it would also need a time limit, because a trial that takes four seconds holds up the ramp as surely as a wrong answer does.

Be careful with what the notes mean. Beside `first_lane`, a trial of `keep_level(10000, tightest_lane)` disagrees about ten times in a sailing of 27 vehicles. That says the two are different. It does not say which is better, and it cannot. After the first disagreement the deck is the live strategy's deck, and every later answer of the trial is about a deck that it would never have produced. To compare *outcomes*, each strategy must load its own deck from the start, as `try_strategy` does. The shadow tells you that the trial does not crash, does not cheat and is fast enough on real data. The replay tells you whether it is any good.

### When the strategy fails

`Deck.load` raises an error when a strategy returns a lane it was not offered. On a test bench that is right. On the quay, with forty drivers watching, the screen should fall back to `first_lane`, record the failure, and tell the office. Notice where that decision belongs: outside every strategy, in the part of the program that knows it is on a quay. A strategy that quietly fell back by itself would hide the failure from the people who could mend it.

### Python
```python
def or_else(strategy, fallback, notes):
    """The strategy's answer when it is a legal one, the fallback's when it is not."""
    def choose(boarding):
        try:
            lane = strategy(boarding)
            if lane in boarding.lanes:
                return lane
            notes.append(f"refused {lane}")
        except Exception as error:
            notes.append(f"failed: {error}")
        return fallback(boarding)
    return choose
```

### TypeScript
```typescript
const orElse = (strategy: LoadingStrategy, fallback: LoadingStrategy, notes: string[]): LoadingStrategy => (boarding) => {
  // The strategy's answer when it is a legal one, the fallback's when it is not.
  try {
    const lane = strategy(boarding);
    if (boarding.lanes.includes(lane)) return lane;
    notes.push(`refused ${JSON.stringify(lane)}`);
  } catch (error) {
    notes.push(`failed: ${error instanceof Error ? error.message : String(error)}`);
  }
  return fallback(boarding);
};
```

This wrapper changes neither the question nor the answer. It decides whether the answer may be used, and it is the third kind that you have met. The program on the quay uses `or_else(new_strategy, first_lane, notes)`, the test bench uses the strategy bare, and the difference between the two attitudes to failure is one word in one place. Somebody has to read the notes. A fallback that nobody hears about turns a broken strategy into a permanent one.

And the loader can always overrule. The screen's choice is advice, so `load` must accept a lane chosen by a person, and that needs no new code. A person pointing at a lane is one more strategy:

```text
deck.load(vehicle, lambda boarding: lane_the_loader_touched)
```

The deck still checks that the vehicle fits. It is the referee for everyone.

## Entries for the choir festival

A town runs a choir festival each May. Choirs enter through a web form, a little at a time, over several weeks. The committee has rules about who may enter which category.

**Interviewer:** Youth category: nobody over 18, at least 8 singers, a programme of at most 12 minutes. Chamber: 4 to 12 singers, no conductor, at most 15 minutes. Open: at least 8 singers, at most 15 minutes, or at most 20 for a choir of 40 or more.
**Candidate:** Can a youth choir enter the open category as well?
**Interviewer:** No. A choir with nobody over 18 belongs in youth.
**Candidate:** What should happen when an entry breaks a rule?
**Interviewer:** Tell them. Last year the form stopped at the first problem. People fixed it, pressed the button and got the next one. One choir went round five times.
**Candidate:** And when something has not been filled in yet?
**Interviewer:** That is the usual case until April. Do not tell people they are refused because they have not counted their singers.
**Candidate:** Who changes the rules?
**Interviewer:** The committee, every autumn. They like to invent categories.

At the car park, one rule was chosen for each stay. Here every rule runs, every time, and their answers are put together. And the answers are not yes and no. A half-filled form needs a third one: *cannot tell yet*.

### Three answers

Treating a missing value as "no" sends refusals to people who have done nothing wrong. Treating it as "yes" lets them press the button and refuses them in May. So each check returns a `Finding` with one of three answers, and the interesting question is how three-valued answers combine.

For "all of these", a single *no* settles the matter whatever is still unknown. With no *no*, a single *unknown* keeps it open. Only when everything is *yes* is the answer *yes*. "Any of these" is the mirror image: one *yes* settles it. *Not* swaps yes and no and leaves unknown alone.

| a | b | all of a, b | any of a, b |
| --- | --- | --- | --- |
| yes | unknown | unknown | yes |
| no | unknown | no | unknown |
| unknown | unknown | unknown | unknown |

You may have met this table before. SQL's `AND`, `OR` and `NOT` behave in the same way when one side is `NULL`, reading `NULL` as "unknown", which is why a `WHERE` clause can lose rows that you expected to keep.

### Python
```python
@dataclass(frozen=True)
class Entry:
    """An entry form, perhaps half filled in. None means "not given yet"."""
    choir: str
    singers: int | None = None
    oldest: int | None = None      # age of the oldest singer
    minutes: int | None = None     # length of the programme
    conductor: bool | None = None


@dataclass(frozen=True)
class Finding:
    answer: str         # "yes", "no" or "unknown"
    notes: tuple = ()   # what to tell the choir; empty for a yes


class Check(Protocol):
    def check(self, entry: Entry) -> Finding: ...


class Between:
    def __init__(self, field, low, high):
        self.field, self.low, self.high = field, low, high

    def check(self, entry):
        value = getattr(entry, self.field)
        if value is None:
            return Finding("unknown", (f"{self.field}: not given yet",))
        if self.low <= value <= self.high:
            return Finding("yes")
        return Finding("no", (f"{self.field}: {value} is not between {self.low} and {self.high}",))


class Says:
    def __init__(self, field, wanted):
        self.field, self.wanted = field, wanted

    def check(self, entry):
        value = getattr(entry, self.field)
        if value is None:
            return Finding("unknown", (f"{self.field}: not given yet",))
        if value == self.wanted:
            return Finding("yes")
        return Finding("no", (f"{self.field}: must be {'yes' if self.wanted else 'no'}",))


def notes_of(findings, answer):
    """The notes of every finding with this answer, each note once."""
    return tuple(dict.fromkeys(note for finding in findings if finding.answer == answer for note in finding.notes))


class AllOf:
    def __init__(self, *checks):
        self.checks = checks

    def check(self, entry):
        findings = [check.check(entry) for check in self.checks]
        for answer in ("no", "unknown"):  # one no settles it; otherwise one unknown keeps it open
            if any(finding.answer == answer for finding in findings):
                return Finding(answer, notes_of(findings, answer))
        return Finding("yes")


class AnyOf:
    def __init__(self, *checks):
        self.checks = checks

    def check(self, entry):
        findings = [check.check(entry) for check in self.checks]
        if any(finding.answer == "yes" for finding in findings):
            return Finding("yes")
        if any(finding.answer == "unknown" for finding in findings):
            return Finding("unknown", notes_of(findings, "unknown"))
        return Finding("no", notes_of(findings, "no"))


class Not:
    """Turns yes into no and no into yes. An unknown stays unknown."""

    def __init__(self, check, because):
        self.inner, self.because = check, because

    def check(self, entry):
        finding = self.inner.check(entry)
        if finding.answer == "yes":
            return Finding("no", (self.because,))
        return finding if finding.answer == "unknown" else Finding("yes")
```

### TypeScript
```typescript
type Entry = Readonly<{
  // An entry form, perhaps half filled in. A missing field means "not given yet".
  choir: string;
  singers?: number;
  oldest?: number; // age of the oldest singer
  minutes?: number; // length of the programme
  conductor?: boolean;
}>;
type NumberField = "singers" | "oldest" | "minutes";
type YesNoField = "conductor";
type Answer = "yes" | "no" | "unknown";
type Finding = Readonly<{ answer: Answer; notes: readonly string[] }>; // what to tell the choir

const YES: Finding = { answer: "yes", notes: [] };

interface Check {
  check(entry: Entry): Finding;
}

class Between implements Check {
  readonly field: NumberField;
  readonly low: number;
  readonly high: number;
  constructor(field: NumberField, low: number, high: number) {
    this.field = field;
    this.low = low;
    this.high = high;
  }
  check(entry: Entry): Finding {
    const value = entry[this.field];
    if (value === undefined) return { answer: "unknown", notes: [`${this.field}: not given yet`] };
    if (value >= this.low && value <= this.high) return YES;
    return { answer: "no", notes: [`${this.field}: ${value} is not between ${this.low} and ${this.high}`] };
  }
}

class Says implements Check {
  readonly field: YesNoField;
  readonly wanted: boolean;
  constructor(field: YesNoField, wanted: boolean) {
    this.field = field;
    this.wanted = wanted;
  }
  check(entry: Entry): Finding {
    const value = entry[this.field];
    if (value === undefined) return { answer: "unknown", notes: [`${this.field}: not given yet`] };
    if (value === this.wanted) return YES;
    return { answer: "no", notes: [`${this.field}: must be ${this.wanted ? "yes" : "no"}`] };
  }
}

const notesOf = (findings: readonly Finding[], answer: Answer): string[] => [
  // The notes of every finding with this answer, each note once.
  ...new Set(findings.filter((finding) => finding.answer === answer).flatMap((finding) => [...finding.notes])),
];

class AllOf implements Check {
  readonly checks: readonly Check[];
  constructor(...checks: Check[]) {
    this.checks = checks;
  }
  check(entry: Entry): Finding {
    const findings = this.checks.map((check) => check.check(entry));
    const answers: readonly Answer[] = ["no", "unknown"]; // one no settles it; one unknown keeps it open
    for (const answer of answers) {
      if (findings.some((finding) => finding.answer === answer)) return { answer, notes: notesOf(findings, answer) };
    }
    return YES;
  }
}

class AnyOf implements Check {
  readonly checks: readonly Check[];
  constructor(...checks: Check[]) {
    this.checks = checks;
  }
  check(entry: Entry): Finding {
    const findings = this.checks.map((check) => check.check(entry));
    const answers: readonly Answer[] = ["yes", "unknown", "no"];
    const answer = answers.find((each) => findings.some((finding) => finding.answer === each)) ?? "no";
    return answer === "yes" ? YES : { answer, notes: notesOf(findings, answer) };
  }
}

class Not implements Check {
  // Turns yes into no and no into yes. An unknown stays unknown.
  readonly inner: Check;
  readonly because: string;
  constructor(check: Check, because: string) {
    this.inner = check;
    this.because = because;
  }
  check(entry: Entry): Finding {
    const finding = this.inner.check(entry);
    if (finding.answer === "yes") return { answer: "no", notes: [this.because] };
    return finding.answer === "unknown" ? finding : YES;
  }
}
```

Each finding carries the notes that explain *its own* answer. A *no* lists what is wrong and leaves out what is merely missing, because filling in the missing parts cannot help. An *unknown* lists what to fill in. `Not` needs a sentence of its own: "oldest: 17 is not between 0 and 18" is something `Between` can say about itself, but nothing inside it can explain why passing was the problem.

Watch the open category on one choir's form as it fills up. The programme runs for 18 minutes and the oldest singer is 67.

```text
singers empty      unknown   singers: not given yet
singers 32         no        minutes: 18 is not between 1 and 15
                             singers: 32 is not between 40 and 120
singers 44         yes
```

And with a programme of 25 minutes the answer is *no* while the number of singers is still empty, because no number of singers would make 25 minutes acceptable. The choir learns in January that it must cut a piece, and not in April.

![The checks of the open category as a tree, evaluated for a form with an 18-minute programme and no number of singers: the leaves show yes, no and unknown, and the answers combine upwards to unknown](04-three-valued.svg)
<p align="center">Figure 12: one missing number, and the answers that follow from it up the tree</p>

### A promise worth testing

The third answer brings a promise of its own: once the form says *yes* or *no*, filling in an empty box never changes that answer. A choir told "you are fine" in February must not be refused in April for giving its number of singers. Only correcting a value may change a settled answer.

This is easy to test completely. Take a few values for each box on both sides of every limit, with "empty" as one more choice. Work out the answer for every half-filled form, then for every way of completing it. With ten choices for singers, five for the oldest, nine for minutes and three for the conductor, that makes 774 half-filled forms and 2,322 answers. In 458 of them the answer is *unknown*. In all the others, every completion of the form gives the same answer again.

The promise runs in one direction only. *Unknown* does not guarantee that the matter is open. A check that says "8 or more singers, or not 8 or more singers" is true of every choir, yet it answers *unknown* on an empty form, since `AnyOf` sees two unknown answers and does not notice that they are about the same number. That is harmless here. The three categories were checked for it: whenever they say *unknown*, some completion really is accepted and another refused.

### Rules as a tree

The car park's settings were flat: five fields, wrapped in a fixed order. That works when every rule has the same anatomy. The committee's rules do not. "At most 15, or at most 20 with 40 singers" has an *or* inside an *all*, and next year's categories will combine the parts in ways nobody can list today. So these settings are a tree, and the builder walks it.

### Python
```python
def build_check(tree):
    keys = set(tree)
    if keys == {"all"} and tree["all"]:
        return AllOf(*map(build_check, tree["all"]))
    if keys == {"any"} and tree["any"]:
        return AnyOf(*map(build_check, tree["any"]))
    if keys == {"not", "because"}:
        return Not(build_check(tree["not"]), tree["because"])
    if keys == {"field", "from", "to"} and tree["field"] in ("singers", "oldest", "minutes"):
        return Between(tree["field"], tree["from"], tree["to"])
    if keys == {"field", "is"} and tree["field"] == "conductor":
        return Says(tree["field"], tree["is"])
    raise ValueError(f"not a check this festival knows: {tree}")


UNDER_19 = {"field": "oldest", "from": 0, "to": 18}

CATEGORIES = {
    "youth": {"all": [UNDER_19, {"field": "singers", "from": 8, "to": 120}, {"field": "minutes", "from": 1, "to": 12}]},
    "chamber": {"all": [{"field": "singers", "from": 4, "to": 12}, {"field": "conductor", "is": False},
                        {"field": "minutes", "from": 1, "to": 15}]},
    "open": {"all": [
        {"field": "singers", "from": 8, "to": 120},
        {"not": UNDER_19, "because": "oldest: a choir with nobody over 18 enters the youth category"},
        {"any": [{"field": "minutes", "from": 1, "to": 15},
                 {"all": [{"field": "minutes", "from": 1, "to": 20}, {"field": "singers", "from": 40, "to": 120}]}]},
    ]},
}


def categories_for(entry):
    return {name: build_check(tree).check(entry) for name, tree in CATEGORIES.items()}
```

### TypeScript
```typescript
type CheckTree =
  | Readonly<{ all: readonly CheckTree[] }>
  | Readonly<{ any: readonly CheckTree[] }>
  | Readonly<{ not: CheckTree; because: string }>
  | Readonly<{ field: NumberField; from: number; to: number }>
  | Readonly<{ field: YesNoField; is: boolean }>;

function isKnown(tree: CheckTree): boolean {
  // The type covers trees written in the code. This covers trees that come from a file.
  const keys = Object.keys(tree).sort().join();
  if ("from" in tree) return keys === "field,from,to" && ["singers", "oldest", "minutes"].includes(tree.field);
  if ("is" in tree) return keys === "field,is" && tree.field === "conductor";
  return ["all", "any", "because,not"].includes(keys);
}

function buildCheck(tree: CheckTree): Check {
  if (!isKnown(tree)) throw new Error(`not a check this festival knows: ${JSON.stringify(tree)}`);
  if ("all" in tree && tree.all.length > 0) return new AllOf(...tree.all.map(buildCheck));
  if ("any" in tree && tree.any.length > 0) return new AnyOf(...tree.any.map(buildCheck));
  if ("not" in tree) return new Not(buildCheck(tree.not), tree.because);
  if ("from" in tree) return new Between(tree.field, tree.from, tree.to);
  if ("is" in tree) return new Says(tree.field, tree.is);
  throw new Error("an empty list of checks decides nothing");
}

const UNDER_19: CheckTree = { field: "oldest", from: 0, to: 18 };

const CATEGORIES: Readonly<Record<string, CheckTree>> = {
  youth: { all: [UNDER_19, { field: "singers", from: 8, to: 120 }, { field: "minutes", from: 1, to: 12 }] },
  chamber: {
    all: [{ field: "singers", from: 4, to: 12 }, { field: "conductor", is: false }, { field: "minutes", from: 1, to: 15 }],
  },
  open: {
    all: [
      { field: "singers", from: 8, to: 120 },
      { not: UNDER_19, because: "oldest: a choir with nobody over 18 enters the youth category" },
      {
        any: [
          { field: "minutes", from: 1, to: 15 },
          { all: [{ field: "minutes", from: 1, to: 20 }, { field: "singers", from: 40, to: 120 }] },
        ],
      },
    ],
  },
};

const categoriesFor = (entry: Entry): Map<string, Finding> =>
  new Map(Object.entries(CATEGORIES).map(([name, tree]) => [name, buildCheck(tree).check(entry)]));
```

A tree of settings is still data. It can only express what `build_check` knows: three ways to combine, two kinds of question, four fields. It cannot loop, read a file or take money. What it can do is be wrong in more ways than five flat fields, so the builder has to be stricter. An unknown key, a field that does not exist and an empty list are all refused.

The empty list deserves a word. "All of nothing" is *yes*, since no check failed, and that is the correct mathematical answer. It also means that a category saved with its list of checks still empty would accept every choir in the country. A combination that is correct for zero parts and disastrous in practice is best refused where the settings are loaded.

Is the tree the "formula language" that the car park refuses to have? It stands closer to that line. Three things keep it on the safe side: the parts are few and named in the committee's own words, each part explains itself, and the whole can be tried against last year's entries before it goes live. When somebody asks for arithmetic in the tree, or for a check that refers to another category's result, that is the moment to say no and write the check in code, with a name.

### How it differs from the car park

A check returns a value that says "I do not know", where a price rule had to give a number or fail. Compare the energy charge from version six: a stay whose `watt_hours` is missing defaults to zero and is charged too little without a sound. For money at a barrier there is no useful "unknown", so the missing fact must be caught earlier. For a form filled in over weeks, missing facts are normal and have to be an answer. Before choosing the shape of a rule, ask what it should say when it is not told enough.

## Four shapes of swappable rule

The three designs and the car park all hold rules that can be swapped. Lined up, they show four ways for rules to meet, and most systems you will design use one or two of them.

| Shape | Who runs | What comes out | In this chapter | What to decide on purpose |
| --- | --- | --- | --- | --- |
| Chosen | one rule out of many | that rule's answer | bands and tariffs, loading strategies | who chooses, and what happens when nothing fits |
| Wrapped | a rule and the rules inside it | the inner answer, changed or refused | free period, cap, `keep_level`, permits | the order of the wrappers |
| In a row | every rule, one after another | a running result | offers, adjustments | the order of the list, and rounding between steps |
| Put together | every rule, independently | all their answers combined | festival checks, preferences in a ranking | what "unknown" and "none" mean, and whether order matters |

The last two are easily confused. In a row, each rule sees what the one before it left, so the order changes the result. Put together, each rule sees the original request, so the checks could run in any order, or all at once, with the same answer. A ranking is a special case: every key is computed independently, and the order of the list decides which one speaks first.

When a design feels wrong, it is often in the wrong row. A chain of discounts written as "chosen" ends with a rule called `ResidentWithVoucher`, one class for each combination. A set of checks written "in a row", each stopping at the first problem, sends a choir round five times.

## Refactoring the bakery's baking plan

New designs are the easy case. More often the rules are already there, tangled together in a function that works, and nobody dares to touch it. This section takes one apart without ever breaking it.

A bakery decides each evening how many of each loaf to bake for tomorrow. The function was written in a hurry four years ago and has been right often enough.

### Python
```python
def loaves_to_bake(product, day, past, orders):
    """Tomorrow's batch. `past` is what sold on this weekday in earlier weeks, latest first."""
    if product == "rye":
        return 24  # always two trays
    if len(past) == 0:
        n = 12
    elif day == "fri" or day == "sat":
        n = 0
        for sold in past[:4]:
            if sold > n:
                n = sold
    else:
        n = sum(past[:4]) // len(past[:4])
    if product == "focaccia":
        n = n + orders
        if n % 8 != 0:
            n = n + 8 - n % 8
    else:
        n = n + orders
        if n % 12 != 0:
            n = n + 12 - n % 12
    return n
```

### TypeScript
```typescript
function loavesToBake(product: string, day: string, past: readonly number[], orders: number): number {
  // Tomorrow's batch. `past` is what sold on this weekday in earlier weeks, latest first.
  if (product === "rye") return 24; // always two trays
  let n = 0;
  if (past.length === 0) {
    n = 12;
  } else if (day === "fri" || day === "sat") {
    for (const sold of past.slice(0, 4)) {
      if (sold > n) n = sold;
    }
  } else {
    n = Math.floor(past.slice(0, 4).reduce((a, b) => a + b, 0) / past.slice(0, 4).length);
  }
  if (product === "focaccia") {
    n = n + orders;
    if (n % 8 !== 0) n = n + 8 - (n % 8);
  } else {
    n = n + orders;
    if (n % 12 !== 0) n = n + 12 - (n % 12);
  }
  return n;
}
```

The baker wants two changes: sourdough should use six weeks of history instead of four, and there will be a new product, a seeded bun that comes twenty to a tray. Either could be squeezed in with another `if`. Before you do that, notice what the function mixes. It *forecasts* from past sales in two different ways. It *chooses* between those ways by product and by day. It adds standing orders from the hotel and the school. It fills up trays. And two pieces of code differ in one number, 8 or 12.

### Step 0: pin down what it does today

Refactoring means changing the structure and not the behaviour. That is only possible if you can tell whether the behaviour changed, and reading the code is not a way of telling. There were no tests, and the baker cannot say what the function *should* do in every case. But the function itself can. It is the specification, mistakes included.

So build a grid of cases that reaches every branch, and a function that finds the first disagreement between two versions.

### Python
```python
from itertools import product as every


def bakery_cases():
    """A grid of small cases that reaches every branch, and past the fourth week."""
    pasts = [past for weeks in range(4) for past in every((0, 1, 7, 12, 13), repeat=weeks)]
    pasts += [(3, 9, 4, 6, 40), (40, 3, 9, 4, 6)]
    return [(item, day, past, orders)
            for item in ("rye", "focaccia", "sourdough", "white")
            for day in DAYS for past in pasts for orders in (0, 1, 5, 12)]


def first_difference(old, new, cases):
    """The first case on which two functions disagree, or None."""
    for case in cases:
        if old(*case) != new(*case):
            return case, old(*case), new(*case)
    return None
```

### TypeScript
```typescript
type BakeryCase = readonly [item: string, day: string, past: readonly number[], orders: number];

function bakeryCases(): BakeryCase[] {
  // A grid of small cases that reaches every branch, and past the fourth week.
  let longest: number[][] = [[]];
  const pasts: number[][] = [[]];
  for (let weeks = 1; weeks < 4; weeks++) {
    longest = longest.flatMap((past) => [0, 1, 7, 12, 13].map((sold) => [...past, sold]));
    pasts.push(...longest);
  }
  pasts.push([3, 9, 4, 6, 40], [40, 3, 9, 4, 6]);
  return ["rye", "focaccia", "sourdough", "white"].flatMap((item) =>
    DAYS.flatMap((day) => pasts.flatMap((past) => [0, 1, 5, 12].map((orders): BakeryCase => [item, day, past, orders]))),
  );
}

type Baking = (...given: BakeryCase) => number;

function firstDifference(old: Baking, fresh: Baking, cases: readonly BakeryCase[]): string | null {
  // The first case on which two functions disagree, or null.
  for (const given of cases) {
    if (old(...given) !== fresh(...given)) return `${JSON.stringify(given)} old ${old(...given)}, new ${fresh(...given)}`;
  }
  return null;
}
```

The grid has 17,696 cases and runs in well under a second. Choosing it took more thought than writing it. The sales figures 0, 1, 7, 12 and 13 sit on and around the tray sizes. The pasts run from no weeks to three. Two longer ones were added after asking which parts of the function the grid could not see: with at most three weeks of history, a version that averaged five weeks instead of four would pass every case. With the long pasts it fails at once:

```text
focaccia, mon, past 3 9 4 6 40, orders 0      old 8, new 16
```

A grid is only worth what it can catch, and a good way to find out is to make a mistake deliberately and see whether it does.

### Step 1: give the parts names

The first move adds and removes nothing. Each way of forecasting becomes a small rule of one shape: past sales go in, a number comes out. The tray arithmetic, written twice, becomes one function. The branch for "no history yet" becomes a wrapper, as `free_first` was.

### Python
```python
def always(count):
    return lambda past: count

def highest(weeks):
    return lambda past: max(past[:weeks])

def average(weeks):
    return lambda past: sum(past[:weeks]) // len(past[:weeks])

def with_no_history(count, forecast):
    return lambda past: forecast(past) if past else count

def fill_trays(size, count):
    return (count + size - 1) // size * size


def bake_step_two(product, day, past, orders):
    if product == "rye":
        return always(24)(past)
    forecast = highest(4) if day in ("fri", "sat") else average(4)
    tray = 8 if product == "focaccia" else 12
    return fill_trays(tray, with_no_history(12, forecast)(past) + orders)
```

### TypeScript
```typescript
type Forecast = (past: readonly number[]) => number;

const always = (count: number): Forecast => () => count;

const highest = (weeks: number): Forecast => (past) => Math.max(...past.slice(0, weeks));

const average = (weeks: number): Forecast => (past) => {
  const recent = past.slice(0, weeks);
  return Math.floor(recent.reduce((a, b) => a + b, 0) / recent.length);
};

const withNoHistory = (count: number, forecast: Forecast): Forecast => (past) =>
  past.length > 0 ? forecast(past) : count;

const fillTrays = (size: number, count: number): number => Math.ceil(count / size) * size;

const bakeStepTwo: Baking = (product, day, past, orders) => {
  if (product === "rye") return always(24)(past);
  const forecast = day === "fri" || day === "sat" ? highest(4) : average(4);
  const tray = product === "focaccia" ? 8 : 12;
  return fillTrays(tray, withNoHistory(12, forecast)(past) + orders);
};
```

Run the grid against the old function: no difference. If anything had gone wrong, the step was small enough to undo without regret. That is the main argument for small steps. You are never more than ten minutes from a version that works.

A quieter gain is already visible. `bake_step_two` has the shape of the sentence that the baker would use: forecast, add the orders, fill the trays. In the original that sentence was there too, spread over two dozen lines.

### Step 2: put the choice in one place

Now collect what differs from product to product into a value, a `Plan`, and let a table say which product has which. Here is the first attempt at the table's entry for rye.

```text
"rye": Plan(always(24), always(24), tray=12)

first difference: rye, mon, no history, orders 1      old 24, new 36
```

The grid reports 3,318 differences, and all of them are rye with an order of at least one. The new version adds standing orders to every product, because that is plainly what the code *meant* to do. The old one returns 24 for rye on its first line, before it ever looks at the orders.

This is the moment that decides whether a refactoring stays safe. The old behaviour looks like a bug. It may be one: perhaps the hotel has been short of rye for four years. It may also be deliberate: perhaps the hotel's rye comes out of the 24, and the baker likes it that way. The code cannot tell you, and *you are not the one to decide*. Two changes are now tangled together, one of structure and one of behaviour, and if you ship both at once, nobody will be able to say which of them caused Thursday's surplus.

So keep the oddity, and make it visible. `adds_orders=False` on the rye plan says in the table what used to be hidden in the position of a `return`.

### Python
```python
@dataclass(frozen=True)
class Plan:
    quiet: Callable        # the forecast for Sunday to Thursday
    busy: Callable         # the forecast for Friday and Saturday
    tray: int              # how many fill one tray
    adds_orders: bool = True

    def batch(self, day, past, orders):
        forecast = self.busy if day in ("fri", "sat") else self.quiet
        return fill_trays(self.tray, forecast(past) + (orders if self.adds_orders else 0))


def plan_with_history(tray):
    return Plan(with_no_history(12, average(4)), with_no_history(12, highest(4)), tray)


PLANS = {
    "rye": Plan(always(24), always(24), 12, adds_orders=False),
    "focaccia": plan_with_history(8),
}


def bake_from_plans(product, day, past, orders):
    return PLANS.get(product, plan_with_history(12)).batch(day, past, orders)
```

### TypeScript
```typescript
type Plan = Readonly<{
  quiet: Forecast; // for Sunday to Thursday
  busy: Forecast; // for Friday and Saturday
  tray: number; // how many fill one tray
  addsOrders: boolean;
}>;

function batchOf(plan: Plan, day: string, past: readonly number[], orders: number): number {
  const forecast = day === "fri" || day === "sat" ? plan.busy : plan.quiet;
  return fillTrays(plan.tray, forecast(past) + (plan.addsOrders ? orders : 0));
}

const planWithHistory = (tray: number): Plan => ({
  quiet: withNoHistory(12, average(4)),
  busy: withNoHistory(12, highest(4)),
  tray,
  addsOrders: true,
});

const PLANS: ReadonlyMap<string, Plan> = new Map([
  ["rye", { quiet: always(24), busy: always(24), tray: 12, addsOrders: false }],
  ["focaccia", planWithHistory(8)],
]);

const bakeFromPlans: Baking = (product, day, past, orders) =>
  batchOf(PLANS.get(product) ?? planWithHistory(12), day, past, orders);
```

No difference on 17,696 cases. The refactoring is finished and can go live, and tomorrow's bread is the same as it would have been.

![The plan as a line of stages: past sales, a forecast chosen by the day, the standing orders, full trays; two worked rows show sourdough on Monday giving 12 and on Friday giving 24](04-bakery-plan.svg)
<p align="center">Figure 13: the sentence that was hidden in the function, with two mornings worked through</p>

### Step 3: now change the behaviour

Show the baker the row for rye and ask. Suppose she says: "Good grief, no, the hotel's six should be on top." Now it is a change of one word, in its own commit, with its own test, on a day of its own:

```text
rye, mon, no history, orders 6      before 24, after 36
every other product                 no difference
```

The grid earns its keep a second time. It proves that the fix changed rye with orders *and nothing else*. The number to report to the baker is ready too: every order for rye, however small, now costs another tray.

The two original requests have become one line each. Sourdough gets a plan of its own with `average(6)` and `highest(6)`; seeded buns get `plan_with_history(20)`. Neither touches a function.

### What made it safe

| Step | What changed | Checked with | Result |
| --- | --- | --- | --- |
| 0 | nothing; cases collected | a deliberate mistake | grid needed longer histories |
| 1 | parts got names | the grid | no difference |
| 2, first try | choice moved into a table | the grid | rye with orders differs |
| 2, second try | the oddity became a field | the grid | no difference |
| 3 | rye takes orders | the grid, and the baker | only rye with orders differs, as intended |

Two questions come up whenever this story is told. *Why not write proper tests with expected numbers first?* Because nobody knew the expected numbers. The comparison against the old function needs no one to know them. Once the plans exist, write a dozen rows with the baker and keep those; the grid and the old function can then be deleted, since keeping `loaves_to_bake` alive for ever as an oracle would mean maintaining two bakeries.

*What if the function has side effects?* This one had none, which made it easy. A version that read the sales from a file and printed the plan would first need its middle cut out: gather the inputs, call a function that only calculates, then print. That cut is a step of its own, and the comparison then runs on the middle. A function that reads today's date needs the date passed in for the same reason.

## Swapping while the machines are running

A rule that can be swapped will be swapped while somebody is using it. The four exit machines ask a central service for prices, and the service answers several of them at once, on several threads. At 16:05 on a Friday the officer adds a half-price week that starts on 20 November.

Look at how `TariffBook.add` does it in Python. It keeps two lists, the start dates and the tariffs, and inserts into one and then the other. Between those two lines the lists have different lengths, and a thread that asks for a price at that moment gets this:

```text
the book has tariffs from 1 Nov (winter), 5 Dec (christmas), 24 Dec (winter)
add("2026-11-20", half price week) has inserted the date, not yet the tariff

in_force("2026-11-10")   winter 2026         right
in_force("2026-11-25")   christmas market    should be the half-price week
in_force("2026-12-10")   winter 2026         should be christmas market
in_force("2026-12-30")   IndexError          should be winter 2026
```

![The two lists of the tariff book before, during and after an insertion; in the middle state four dates stand above three tariffs, so every date from 20 November on points at its neighbour's tariff](04-torn-book.svg)
<p align="center">Figure 14: halfway through an insertion, every date after the new one points at the wrong tariff</p>

The error on the last line is the *good* outcome, since somebody will notice it. The two lines above it are quietly wrong: a driver is charged Christmas prices in November, once, and no test run afterwards will ever show it. State that is seen half changed is called *torn*.

A lock around `add` alone does not help, because the reader takes no lock and walks in regardless. A lock around both works, and then every price waits for every other. There is a simpler way, and this chapter has been preparing for it. Rules, bands and tariffs never change after they are made. If the *book* does not change either, the only thing that can be seen half done is the replacing of one book by another, and that is a single assignment.

### Python
```python
from threading import Lock


@dataclass(frozen=True)
class TariffHistory:
    """The tariff book as a value: adding a tariff makes a new history."""
    versions: tuple = ()  # (starts_on, tariff) pairs in date order

    def with_tariff(self, starts_on, tariff):
        check_date(starts_on)
        if any(starts == starts_on for starts, _ in self.versions):
            raise ValueError(f"a tariff already starts on {starts_on}")
        return TariffHistory(tuple(sorted([*self.versions, (starts_on, tariff)], key=lambda pair: pair[0])))

    def in_force(self, on):
        earlier = [tariff for starts, tariff in self.versions if starts <= check_date(on)]
        if not earlier:
            raise ValueError(f"no tariff was in force on {on}")
        return earlier[-1]

    def quote(self, stay):
        return self.in_force(stay.on).quote(stay)


class LiveTariffs:
    """One reference to the current history. Readers take it; writers replace it."""

    def __init__(self, history):
        self._lock = Lock()
        self._current = (1, history)

    def now(self):
        return self._current  # the version number and its history, always a matching pair

    def publish(self, opened, history):
        with self._lock:
            number, _ = self._current
            if opened != number:
                raise RuntimeError(f"version {number} was published after you opened version {opened}")
            self._current = (number + 1, history)
            return number + 1
```

### TypeScript
```typescript
class TariffHistory {
  // The tariff book as a value: adding a tariff makes a new history.
  private readonly versions: readonly { startsOn: string; tariff: Quoter }[];

  constructor(versions: readonly { startsOn: string; tariff: Quoter }[] = []) {
    this.versions = versions;
  }

  withTariff(startsOn: string, tariff: Quoter): TariffHistory {
    checkDate(startsOn);
    if (this.versions.some((version) => version.startsOn === startsOn)) {
      throw new Error(`a tariff already starts on ${startsOn}`);
    }
    const versions = [...this.versions, { startsOn, tariff }];
    return new TariffHistory(versions.sort((a, b) => (a.startsOn < b.startsOn ? -1 : 1)));
  }

  inForce(on: string): Quoter {
    checkDate(on);
    const latest = this.versions.filter((version) => version.startsOn <= on).at(-1);
    if (latest === undefined) throw new Error(`no tariff was in force on ${on}`);
    return latest.tariff;
  }

  quote(stay: Stay): Quote {
    return this.inForce(stay.on).quote(stay);
  }
}

type LiveVersion = Readonly<{ number: number; history: TariffHistory }>;

class LiveTariffs {
  // One reference to the current history. Readers take it; writers replace it.
  private current: LiveVersion;

  constructor(history: TariffHistory) {
    this.current = { number: 1, history };
  }

  now(): LiveVersion {
    return this.current;
  }

  publish(opened: number, history: TariffHistory): number {
    if (opened !== this.current.number) {
      throw new Error(`version ${this.current.number} was published after you opened version ${opened}`);
    }
    this.current = { number: opened + 1, history };
    return this.current.number;
  }
}
```

`with_tariff` leaves the old history alone and returns a new one, in the way that `with_extra` did for a drink in Chapter 3. A thread that called `now()` a moment ago goes on using the history it was given, complete and consistent, until it is done. The next call gets the new one. In Python, giving an attribute a new value is one of the operations that the language's own FAQ lists as atomic: another thread sees the old value or the new one, and nothing in between. Readers need no lock.

Two things about readers are easy to get wrong.

**Read the reference once.** `now()` returns the number and the history together. Code that calls it twice, once for the price and once for the sentence on the screen, can get two different histories, and the screen then explains a price it did not charge. Take the history at the start of a request and pass it along.

This one catches TypeScript programmers too. JavaScript runs one thing at a time, so a function without `await` can never be interrupted, and `TariffBook.add` cannot be seen half done. But every `await` is a gap in which something else may publish. "Read the history, wait for the card terminal, read the history again" has the same bug in both languages.

**Writers can overwrite each other.** Two people open the admin screen at version 7. One adds the Easter market and publishes version 8. The other, still looking at 7, adds a price for the fun fair and publishes what she has: version 7 plus the fair. The Easter market is gone, and neither of them did anything wrong. This is the *lost update*. `publish` therefore asks which version you started from and refuses if the world has moved on:

```text
version 8 was published after you opened version 7
```

The lock inside `publish` covers three lines: compare, replace, count. It is held for an instant, by writers only, a few times a year.

With several processes instead of several threads, the same two ideas move into the database. The history lives in rows that are added and never edited, a version number guards the publishing, and each process refreshes its copy every minute or so. For up to a minute, two machines may then disagree about a tariff that has just been published. Since tariffs start at midnight on a later date, that minute does no harm, which is one more argument against letting `add` accept a date that has already begun.

## The night with an extra hour

The rules take a `Stay`, and a `Stay` has a length in minutes. Somebody has to work out that length from two moments, and this is where otherwise correct pricing code charges the wrong amount twice a year.

Take the town to be in the Netherlands. In the night to Sunday 25 October 2026 the clocks there went back: at 03:00 it became 02:00 again. A car that arrived at 22:00 on Saturday and left at 09:00 on Sunday was there for twelve hours, although the clock on the wall says eleven. In the night to 28 March 2027 the clocks go forward, and the same two times on the wall are ten hours apart.

![A timeline of the night of 24 to 25 October 2026 with wall-clock time above and hours since arrival below; the hour from two to three appears twice, so 22:00 to 09:00 is twelve hours](04-clock-change.svg)
<p align="center">Figure 15: the wall clock repeats an hour; the car park does not get it back</p>

The trap in Python is that code with proper time zones still gets it wrong. Subtract two times that carry the *same* zone object, and Python ignores the zone and subtracts what the wall says. The documentation is clear about it, and it surprises people every autumn:

```text
arrived = datetime(2026, 10, 24, 22, 0, tzinfo=ZoneInfo("Europe/Amsterdam"))
left    = datetime(2026, 10, 25,  9, 0, tzinfo=ZoneInfo("Europe/Amsterdam"))
left - arrived                                       11:00:00
left.astimezone(utc) - arrived.astimezone(utc)       12:00:00
```

It can get worse than an hour. A car that arrives at 02:50, before the change, and leaves twenty minutes later drives out at 02:10. Subtract the wall times and the stay has lasted minus forty minutes.

The rule to hold on to is that a price has two questions about time in it, and they need two clocks. *How long was the car here?* is about elapsed time, and is worked out from two instants in UTC, the world's common time, which never jumps. *Which rate applies?* is about the sign on the wall, so it needs local time. One function is allowed to know both, and everything after it sees a plain `Stay`.

### Python
```python
from datetime import datetime, timezone
from zoneinfo import ZoneInfo


def stay_between(arrived, left, zone="Europe/Amsterdam"):
    """Two instants in UTC become a Stay. Bands use the clock on the wall; length does not."""
    if left < arrived:
        raise ValueError("the car left before it arrived")
    wall = arrived.astimezone(ZoneInfo(zone))
    minutes = int((left - arrived).total_seconds() // 60)  # a part minute is not charged
    return Stay(wall.date().isoformat(), wall.hour * 60 + wall.minute, minutes)
```

### TypeScript
```typescript
function stayBetween(arrived: Date, left: Date, zone = "Europe/Amsterdam"): Stay {
  // Two instants become a Stay. Bands use the clock on the wall; length does not.
  if (left.getTime() < arrived.getTime()) throw new Error("the car left before it arrived");
  const wall = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  const parts = Object.fromEntries(wall.formatToParts(arrived).map((part) => [part.type, part.value]));
  const minutes = Math.floor((left.getTime() - arrived.getTime()) / 60_000); // a part minute is not charged
  return new Stay(`${parts.year}-${parts.month}-${parts.day}`, Number(parts.hour) * 60 + Number(parts.minute), minutes);
}
```

The listing drops a part minute. A driver who arrives at 14:00:10 and leaves at 14:21:00 has stayed 20 whole minutes and parks free. Rounding up would charge her 3.00 for fifty seconds. Either could be defended before a judge, and only one of them will be defended by the officer at the counter, so ask.

`ByTheClock` is left with a small lie. It counts wall-clock hours forward from the arrival, so on the night of the change it believes that the seventh hour begins at 04:00 when the wall says 03:00. The clocks change on a Sunday, which is free here, so the lie costs nothing until the stay runs into Monday, when one hour may be charged at the wrong rate. If your rates change at 02:00, or if you bill electricity by the hour, walk the stay in UTC and convert each hour's beginning to local time separately. Here the simpler code is a decision, and it should be written down as one.

Python's `zoneinfo` needs the time-zone tables of the operating system, or the `tzdata` package where there are none, as on Windows. Those tables change whenever a government changes its mind, so they need updating like any other dependency.

## Rounding is a rule too

Every division in a price hides a policy: who gets the half cent? This chapter's code answers in whole numbers and in one direction, a half going up. It is easy to get a different answer without choosing one.

| Expression | Python | JavaScript |
| --- | --- | --- |
| round 2.5 | 2 | 3 |
| round 3.5 | 4 | 4 |
| round -2.5 | -2 | -2 |
| 1.005 to two places | `round(1.005, 2)` is 1.0 | `(1.005).toFixed(2)` is "1.00" |

Python's `round` sends a half to the nearest *even* number. JavaScript's `Math.round` sends it upwards, so -2.5 becomes -2. Take 10% of 1.25: a pay machine in Python that calls `round` gives a discount of 12 cents, a website in JavaScript gives 13, and both teams will be sure of their code. The last row is not about halves at all. The number 1.005 cannot be stored exactly in binary and is really a hair less, so it was never a half. That is why amounts here are integers, and why `percent_off` adds 50 before dividing by 100 instead of calling a library.

*When* you round matters as much. A resident parks three times at 1.25, with 10% off each time. The discount on one is 12.5 cents, which rounds to 13, so three make 39 cents. Discount the total of 3.75 instead, and 37.5 cents rounds to 38. Neither is wrong. But if the receipt rounds each line and the monthly statement rounds the sum, a careful customer will find the missing cent. The rule used by `Bill` is a good default: round once, on the line where the amount is printed, and from then on add only whole cents.

Tax is the same question with a stricter reader. Many shops must show the tax contained in a price. Rounding the net amount and the tax separately can produce two numbers that do not add up to what the customer paid. Work out one, and take the other as what is left.

### Python
```python
def half_up(amount, divisor):
    """amount / divisor to the nearest whole number, a half going up. Whole numbers only."""
    return (2 * amount + divisor) // (2 * divisor)


def split_tax(gross, percent):
    """A price that includes tax, cut into (net, tax). The two parts always add up to the price."""
    tax = half_up(gross * percent, 100 + percent)
    return gross - tax, tax
```

### TypeScript
```typescript
const halfUp = (amount: number, divisor: number): number =>
  Math.floor((2 * amount + divisor) / (2 * divisor)); // to the nearest whole number, a half going up

function splitTax(gross: number, percent: number): { net: number; tax: number } {
  // A price that includes tax, cut in two. The parts always add up to the price.
  const tax = halfUp(gross * percent, 100 + percent);
  return { net: gross - tax, tax };
}
```

At an illustrative rate of 21%, a 15.00 stay splits into 12.40 and 2.60. Whichever way the half cent falls, the two parts make 15.00, because the second is a subtraction and not a second calculation. Which amount is rounded, to what, and whether per line or per receipt is laid down by law in many countries. Look it up for yours, put the answer in one function, and write in its comment where the rule comes from.

## Rules in storage

Tariffs outlive programs. In five years the car park will run a version of the software that nobody has written yet, and a complaint about last month will still need last month's terms. Four things have to survive: the settings, the meaning of the settings, the charges, and the ability to say which of them belong together.

### What a row holds

```text
tariffs
  starts_on      2026-12-05
  settings       {"name": "christmas market", "bands": [...]}
  mark           f84109ffcd56
  entered_by     parking officer
  entered_at     2026-11-19T10:42:07Z

charges
  id             88213
  arrived_at     2026-12-12T10:00:00Z     left_at   2026-12-12T13:00:00Z
  tariff_mark    f84109ffcd56
  band           market
  cents          1200
  terms          first 20 minutes free, then 4.00 per hour or part hour, at most 20.00
```

The settings are stored exactly as they were typed, and rows are only ever added. The charge stores the *answer* as well as the inputs, although the answer could be worked out again. That looks like the duplication this chapter warned about, and it is there on purpose. A description that is written twice in the code can drift. A receipt is a record of something that happened, and what happened does not change when the code does.

Suppose that next year somebody finds that the signs say "under 20 minutes", and changes `<=` to `<` in `FreePeriod`. From then on the program computes 3.00 for a 20-minute stay last December, when the driver was charged nothing. If charges were always recomputed, the correction would have altered the past. With the answer stored, the two can be compared, and a nightly job that recomputes a few hundred old charges becomes a useful alarm: a difference means that somebody changed the meaning of an old rule.

### Which tariff was it?

Two tariffs in the book have the name "winter 2026", one from November and one from Christmas Eve. A name is for people. Start dates are unique, but they do not tell you whether two versions are the *same* tariff, and neither does comparing the objects. `HourlyRate(300) == HourlyRate(300)` is false in Python, since a class without an `__eq__` compares by identity, and TypeScript's `===` does the same for every object.

Compare the settings instead. A *fingerprint* is a short code computed from their text, so that equal settings give equal codes. The one care needed is that the text must not depend on the order of the keys or on spaces, which is what the sorting is for.

### Python
```python
import hashlib
import json

CURRENT_FORMAT = 2


def to_format_2(stored):
    """Format 1 kept the price in the band itself; format 2 gives it a part with a kind."""
    bands = []
    for band in stored["bands"]:
        kind = "hourly" if "hourly" in band else "flat"
        rest = {key: value for key, value in band.items() if key != kind}
        bands.append({**rest, "price": {"kind": kind, "cents": band[kind]}})
    return {**stored, "format": 2, "bands": bands}


UPGRADES = {1: to_format_2}  # from each old format to the next one

KINDS = {  # each kind: the settings it needs, and the rule they make
    "hourly": ({"cents"}, lambda part: HourlyRate(part["cents"])),
    "flat": ({"cents"}, lambda part: FlatRate(part["cents"])),
    "energy": ({"cents"}, lambda part: EnergyRate(part["cents"])),
    "sum": ({"first", "second"}, lambda part: Sum(build_price(part["first"]), build_price(part["second"]))),
    "by the clock": ({"rates"}, lambda part: ByTheClock(Tariff("rates", build_bands(part["rates"])))),
}


def check_part(part, needed, optional=frozenset()):
    """Stored settings are trusted no more than typed ones."""
    missing, unknown = needed - set(part), set(part) - needed - optional
    if missing or unknown:
        raise ValueError(f"missing: {sorted(missing)}, unknown: {sorted(unknown)}")
    for key in ("cents", "cap", "free_minutes"):
        if key in part and (type(part[key]) is not int or part[key] < 0):
            raise ValueError(f"{key} must be a whole number of cents or minutes, not {part[key]!r}")


def build_price(part):
    if part["kind"] not in KINDS:
        raise ValueError(f"this program does not know a price of kind {part['kind']!r}")
    needed, make = KINDS[part["kind"]]
    check_part(part, {"kind"} | needed)
    return make(part)


def build_bands(stored_bands):
    bands = []
    for band in stored_bands:
        check_part(band, {"name", "days", "price"}, {"from", "cap", "free_minutes"})
        rule = with_limits(build_price(band["price"]), band)
        bands.append(Band(band["name"], frozenset(band["days"]), clock_minutes(band.get("from", "00:00")), rule))
    return bands


def load_tariff(stored):
    while stored.get("format", 1) != CURRENT_FORMAT:
        old = stored.get("format", 1)
        if old not in UPGRADES:
            raise ValueError(f"format {old} is newer than this program")
        stored = UPGRADES[old](stored)
    return Tariff(stored["name"], build_bands(stored["bands"]))


def fingerprint(stored):
    """The same settings give the same mark, whatever order the keys were typed in."""
    text = json.dumps(stored, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:12]
```

### TypeScript
```typescript
import { createHash } from "node:crypto";

type Price =
  | Readonly<{ kind: "hourly" | "flat" | "energy"; cents: number }>
  | Readonly<{ kind: "sum"; first: Price; second: Price }>
  | Readonly<{ kind: "by the clock"; rates: readonly StoredBand[] }>;
type BandFields = Readonly<{ name: string; days: readonly string[]; from?: string; free_minutes?: number; cap?: number }>;
type StoredBand = BandFields & Readonly<{ price: Price }>;
type Format1 = Readonly<{
  format?: 1; name: string; bands: readonly (BandFields & Readonly<{ hourly?: number; flat?: number }>)[];
}>;
type Format2 = Readonly<{ format: 2; name: string; bands: readonly StoredBand[] }>;

const CURRENT_FORMAT = 2;

function toFormat2(stored: Format1): Format2 {
  // Format 1 kept the price in the band itself; format 2 gives it a part with a kind.
  const bands = stored.bands.map(({ hourly: hourlyCents, flat: flatCents, ...rest }): StoredBand => {
    if ((hourlyCents === undefined) === (flatCents === undefined)) throw new Error("give exactly one of hourly or flat");
    const price: Price = hourlyCents !== undefined
      ? { kind: "hourly", cents: hourlyCents } : { kind: "flat", cents: flatCents ?? 0 };
    return { ...rest, price };
  });
  return { ...stored, format: 2, bands };
}

const PRICE_KEYS: ReadonlyMap<string, readonly string[]> = new Map([
  ["hourly", ["kind", "cents"]],
  ["flat", ["kind", "cents"]],
  ["energy", ["kind", "cents"]],
  ["sum", ["kind", "first", "second"]],
  ["by the clock", ["kind", "rates"]],
]);

function checkPart(part: object, needed: readonly string[], optional: readonly string[] = []): void {
  // Stored settings are trusted no more than typed ones. The types above are gone by the time a file is read.
  const missing = needed.filter((key) => !(key in part));
  const unknown = Object.keys(part).filter((key) => !needed.includes(key) && !optional.includes(key));
  if (missing.length + unknown.length > 0) throw new Error(`missing: [${missing.join()}], unknown: [${unknown.join()}]`);
  for (const [key, value] of Object.entries(part)) {
    if (["cents", "cap", "free_minutes"].includes(key) && !(Number.isInteger(value) && value >= 0)) {
      throw new Error(`${key} must be a whole number of cents or minutes, not ${JSON.stringify(value)}`);
    }
  }
}

function buildPrice(part: Price): Rule {
  const needed = PRICE_KEYS.get(part.kind);
  if (needed !== undefined) checkPart(part, needed);
  switch (part.kind) {
    case "hourly": return new HourlyRate(part.cents);
    case "flat": return new FlatRate(part.cents);
    case "energy": return new EnergyRate(part.cents);
    case "sum": return new Sum(buildPrice(part.first), buildPrice(part.second));
    case "by the clock": return new ByTheClock(new Tariff("rates", buildBands(part.rates)));
    default: {
      const unknown: never = part; // the compiler complains here when a kind has no case
      throw new Error(`this program does not know the price ${JSON.stringify(unknown)}`);
    }
  }
}

function buildBands(stored: readonly StoredBand[]): Band[] {
  return stored.map((band) => {
    checkPart(band, ["name", "days", "price"], ["from", "cap", "free_minutes"]);
    const rule = withLimits(buildPrice(band.price), band);
    return { name: band.name, days: new Set(band.days), starts: clockMinutes(band.from ?? "00:00"), rule };
  });
}

function loadTariff(stored: Format1 | Format2): Tariff {
  const format: number = stored.format ?? 1;
  if (format > CURRENT_FORMAT) throw new Error(`format ${format} is newer than this program`);
  const current = stored.format === 2 ? stored : toFormat2(stored);
  return new Tariff(current.name, buildBands(current.bands));
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const pairs = Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1));
    return `{${pairs.map(([key, inner]) => `${JSON.stringify(key)}:${canonical(inner)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

// The same settings give the same mark, whatever order the keys were typed in.
const fingerprint = (stored: unknown): string =>
  createHash("sha256").update(canonical(stored), "utf8").digest("hex").slice(0, 12);
```

The Python and the TypeScript version give the same mark for the same tariff: `0acc8f15d64c` for the winter tariff, however its keys are ordered. That is worth a test if both languages read the same database, because their JSON libraries write spaces differently unless told otherwise.

### When the shape of the settings changes

Format 1 had one field for each kind of price, `hourly` or `flat`. With energy, sums and rates by the clock, that no longer scales, so format 2 gives each band a `price` with a `kind`. The table `KINDS` says which settings each kind needs and which rule they make, and a new kind of rule is one new entry.

What about the tariffs already stored? There are three choices. You can rewrite the old rows, which destroys the evidence of what was typed. You can keep a loader for each format for ever, which means that every later change to the design has to be made in all of them. Or you can keep one loader, for the newest format, and a chain of small functions, each lifting a tariff from one format to the next. `load_tariff` does the last. Old rows stay as they are and are upgraded in memory each time they are read.

An upgrade is a pure function, so it can be tested without mercy: for every stored tariff, load it the old way and the new way and compare the prices of some thousands of stays. When format 3 comes, you write `to_format_3`, put it in the table, and delete nothing.

Two refusals matter more than they seem. A `kind` that the program does not know is an error, and so is a format newer than the program's own. Both happen on the day when three machines have been updated and one has not. The old machine must say "I cannot read this tariff" and keep using the one it has. If it skipped what it did not understand, it would charge for the time, leave out the energy, and look perfectly healthy. `check_part` is there for the older reason: a cap spelt `cpa` is as likely in format 2 as it was in format 1, and it must be refused in the same way.

## Prices for other programs, and from them

Sooner or later another program wants prices: the machine at the exit, a phone app, a board on the ring road. What should it be given?

The tempting answer is the rules themselves. Send the app the settings and let it work out the price without a network. Then there are two programs that must agree on every rounding and every edge, and one of them is on phones that have not been updated since spring. Give out *quotes* and keep the rules at home.

```text
POST /quotes
{"arrivedAt": "2026-12-12T10:00:00Z", "leavingAt": "2026-12-12T13:00:00Z"}

201 Created
{"id": "q-5c1", "cents": 1200, "currency": "EUR", "validUntil": "2026-12-12T13:10:00Z",
 "lines": [{"text": "parking, market", "cents": 1200}],
 "tariff": {"name": "christmas market", "mark": "f84109ffcd56"}}

POST /payments
{"quoteId": "q-5c1", "cents": 1200}
```

A few decisions are hidden in there.

A quote *promises a price until a time*. Without that, a driver sees 9.00 on the screen at 12:59, needs two minutes to find a card, and is charged 12.00. With ten minutes of validity the machine honours what it showed. The same ten minutes let her walk back to the car and reach the barrier.

The payment names a quote and repeats the amount. The server does not take the caller's word for the price; it looks the quote up and refuses if the amounts differ. That catches an app that did its own arithmetic. Because the payment names the quote, sending it twice can be recognised as the same payment.

The text of each line comes from the server. An app that builds the sentence itself from a band name is the second copy of the rules again, in another country and another language. If the app must be translated, send a code beside the text for the app to look up.

### When there is no answer

What should the machine do when it cannot get a quote? Three failures look alike from the outside and deserve different answers.

| Failure | Example | What to do |
| --- | --- | --- |
| The request is wrong | a stay that ends before it begins | refuse with a reason, and never retry: it will be wrong again |
| The settings are wrong | a new tariff with no band on Sunday | refuse to *publish* it, long before a driver meets it, and go on with the last good history |
| The service cannot be reached | the line to the car park is down | price from the last history the machine has, mark the charge as provisional, and reconcile later |

The last row works because a history is a value: the machine can hold a copy, and it knows by its mark which one it used. If it has no copy at all, somebody has to decide between opening the barrier and keeping it shut. Decide in daylight, with the council, and write the answer into the machine as a rule of its own. A car park that traps forty cars on a December evening because a cable is broken will make the front page. One that gives away an hour of parking will not.

### Rules that live in somebody else's building

Every rule so far was a calculation: instant, free, and never unavailable. Some interchangeable rules are calls to another company. A pottery sends its bowls by post and compares three carriers, each with a price service of its own. "Ask a carrier for a price" has one shape, parcel in and price out, so it is a strategy by every definition in this chapter. It just happens to fail on Tuesdays.

That changes the design in three ways.

*The caller must decide how long to wait.* A calculation has no time limit. A customer looking at a checkout page does. The limit belongs to the caller, since the same carrier may be asked in a hurry by the website and at leisure by the monthly report.

*An answer from some is better than an answer from all.* If two carriers have replied and the third is silent, show the best of the two. So the thing that combines the strategies has to expect that some of them return nothing.

*The failures must be visible.* A carrier that has not answered since March will never be the cheapest, and the shop will wonder in June why everything goes by the dearest one. The function therefore reports who is missing as well as who won.

### Python
```python
import asyncio


@dataclass(frozen=True)
class Offered:
    carrier: str
    cents: int


async def cheapest_in_time(carriers, parcel, seconds):
    """Asks every carrier at once. Returns the best offer that came in time, and who did not make it."""
    if not carriers:
        return None, {}
    tasks = {asyncio.create_task(ask(parcel)): name for name, ask in carriers.items()}
    done, late = await asyncio.wait(tasks, timeout=seconds)
    for task in late:
        task.cancel()
    missing = {tasks[task]: "too late" for task in late}
    offers = []
    for task in done:
        if task.exception() is not None:
            missing[tasks[task]] = str(task.exception())
        else:
            offers.append(Offered(tasks[task], task.result()))
    best = min(offers, key=lambda offer: (offer.cents, offer.carrier), default=None)
    return best, missing
```

### TypeScript
```typescript
type Offered = Readonly<{ carrier: string; cents: number }>;
type Carrier<Parcel> = (parcel: Parcel, signal: AbortSignal) => Promise<number>;

async function cheapestInTime<Parcel>(
  carriers: ReadonlyMap<string, Carrier<Parcel>>, parcel: Parcel, seconds: number,
): Promise<{ best: Offered | null; missing: Map<string, string> }> {
  // Asks every carrier at once. Returns the best offer that came in time, and who did not make it.
  const stop = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const alarm = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("too late")), seconds * 1000);
  });
  const names = [...carriers.keys()];
  const answers = await Promise.allSettled(
    [...carriers.values()].map((ask) => Promise.race([ask(parcel, stop.signal), alarm])),
  );
  clearTimeout(timer);
  stop.abort(); // tells the late ones that nobody is waiting any more
  const missing = new Map<string, string>();
  let best: Offered | null = null;
  for (const [i, answer] of answers.entries()) {
    const carrier = names[i];
    if (answer.status === "rejected") {
      missing.set(carrier, answer.reason instanceof Error ? answer.reason.message : String(answer.reason));
    } else if (best === null || answer.value < best.cents || (answer.value === best.cents && carrier < best.carrier)) {
      best = { carrier, cents: answer.value };
    }
  }
  return { best, missing };
}
```

With one carrier answering 7.90 at once, one answering 6.40 at once, a third that fails and a fourth that takes a second, a limit of a twentieth of a second gives this:

```text
best       Offered(carrier="blue", cents=640)
missing    red: "service closed"      slow: "too late"
```

Asking all at once means that the whole call takes as long as the slowest carrier or the limit, whichever is shorter, and not the sum of them. Ties go to the carrier whose name comes first in the alphabet, so the same answers always give the same choice, whoever was quickest.

What if nobody answers? The function returns no best offer, and the caller has to face that case. A fixed table of prices, a little on the high side, is a fine last strategy: it is a calculation, it cannot be unreachable, and it lets the shop sell bowls while the internet is broken. Whether to add it is the shop's decision. The function should not quietly make up a price.

Two habits from calculations become dangerous here. Asking twice is harmless when a rule is pure, but a remote rule may count or charge for each question. And the answer may change between the moment you show it and the moment you use it, so keep the offer that the customer saw, with its own time limit, in the way that the car park keeps a quote.

## Going live, and going back

New prices and new pricing *code* go live in different ways, and mixing them up is a common cause of bad Mondays.

A new tariff is data with a start date. It is published days ahead, every machine has it before midnight, and it takes effect everywhere at once because it says so itself. There is nothing to roll out. Going back is another tariff with another start date.

New code is different, since it can change the answer for tariffs that nobody touched. When `ByTheClock` was released, the winter tariff was still in force, and every price should have stayed as it was. So release the code first, on its own, while the data stays the same, and compare: the replay from the testing section, run with old code and new code on the same tariffs, must show no difference at all. Only when that has been quiet for a week does the first tariff that *uses* the new rule get its date.

Some changes cannot be judged by a replay, because the question is what people will do. Would an evening cap bring more theatre-goers? Then you want to try the rule on some of the drivers for a while. The choice of whom must be fair, repeatable and stable: the same ticket has to get the same answer at the sign, at the machine and at the complaints desk.

### Python
```python
def takes_part(ticket, trial, percent):
    """Whether this ticket is in the trial: always the same answer for the same ticket."""
    mark = hashlib.sha256(f"{trial}/{ticket}".encode("utf-8")).hexdigest()
    return int(mark[:8], 16) % 100 < percent
```

### TypeScript
```typescript
function takesPart(ticket: string, trial: string, percent: number): boolean {
  // Whether this ticket is in the trial: always the same answer for the same ticket.
  const mark = createHash("sha256").update(`${trial}/${ticket}`, "utf8").digest("hex");
  return parseInt(mark.slice(0, 8), 16) % 100 < percent;
}
```

The function takes a fingerprint of the ticket and the trial's name, reads it as a number and looks at the last two digits. Nothing is stored, no two machines need to talk to each other, and anybody can check a ticket afterwards. On 100,000 invented ticket numbers a 10% trial takes in 10,097. Raising it to 50% keeps every one of those and adds others, so nobody is moved out halfway. And because the name of the trial is part of the text, a second trial at 10% picks different people: 1,006 tickets are in both, about the one in a hundred that chance would give. Without the name, the same tenth of the town would be the test subjects for everything.

One warning belongs with this, and it is not technical. Two people who park side by side and pay different prices will talk to each other. For a loading strategy or the colour of a button, a silent trial is nobody's business. For prices, tell people that there is a trial, print its name on the receipt, and never let the trial price be higher than the one on the sign. A price rule is a promise made in public, and `takes_part` decides who gets a different promise.

## When rules go wrong

Rule objects fail in their own ways.

**Boundaries.** Most pricing bugs sit at an edge: 20 minutes or 21, 17:59 or 18:00, the last day of one tariff or the first of the next. `free_first` uses "at most", so 20 minutes are free; if the signs say "under 20 minutes", the code is a minute wrong. Test both sides of every number.

**Rules with memory.** A rule should be a pure calculation. A rule with a counter inside, for "every hundredth car is free", counts separately on each exit machine and re-prices a disputed stay differently. Make history part of the input instead, such as a `visits_this_month` field on `Stay`, as the harbour did with its offer number.

**A longer stay that costs less.** Suppose the officer adds a flat 5.00 for anything over two hours. Two hours cost 6.00 and two hours and a minute cost 5.00, and regulars learn to wait a minute. A property test catches it: price every stay from 0 to 24 hours for each band and check the price never goes down. That is 1,441 prices per band, a moment's work.

**Choosing that leaks.** `if quote.tariff == "christmas market"` in the receipt printer means choosing has escaped its one place.

**Settings that load but mean something else.** A cap typed as 150 instead of 1500 loads happily, and every stay over 20 minutes costs 1.50. Have the admin screen warn about a cap below one hour's price, or a band nothing can reach. Warnings, not errors: the council might mean it.

### A second pair of eyes

Such warnings are cheap to write, because a tariff can be asked questions before it is used. The function below prices a handful of stays on each day of an ordinary week and writes down whatever a careful colleague would raise an eyebrow at.

### Python
```python
def things_to_check(tariff):
    """Sentences for the officer to read before saving. None of them is an error."""
    found, week = [], {day: f"2026-11-{16 + n}" for n, day in enumerate(DAYS)}  # a Monday and what follows
    for day, on in week.items():
        bands = sorted(tariff.bands_on(day), key=lambda band: band.starts)
        for band in bands:
            hour, long = (band.rule.price(Stay(on, band.starts, m)) for m in (60, MINUTES_PER_DAY))
            if long == 0:
                found.append(f"{day}, {band.name}: every stay is free")
            elif hour == long:
                found.append(f"{day}, {band.name}: one hour costs as much as a whole day, {money(hour)}")
        for before, after in zip(bands, bands[1:]):
            early = tariff.quote(Stay(on, after.starts - 1, 240)).cents
            late = tariff.quote(Stay(on, after.starts, 240)).cents
            if abs(early - late) >= 500:
                found.append(f"{day}: four hours cost {money(early)} just before {after.name} begins, {money(late)} just after")
    return found
```

### TypeScript
```typescript
function thingsToCheck(tariff: Tariff): string[] {
  // Sentences for the officer to read before saving. None of them is an error.
  const found: string[] = [];
  for (const [n, day] of DAYS.entries()) {
    const on = `2026-11-${16 + n}`; // 16 November 2026 is a Monday
    const bands = tariff.bandsOn(day).sort((a, b) => a.starts - b.starts);
    for (const band of bands) {
      const [hour, long] = [60, MINUTES_PER_DAY].map((m) => band.rule.price(new Stay(on, band.starts, m)));
      if (long === 0) found.push(`${day}, ${band.name}: every stay is free`);
      else if (hour === long) found.push(`${day}, ${band.name}: one hour costs as much as a whole day, ${money(hour)}`);
    }
    for (const after of bands.slice(1)) {
      const early = tariff.quote(new Stay(on, after.starts - 1, 240)).cents;
      const late = tariff.quote(new Stay(on, after.starts, 240)).cents;
      if (Math.abs(early - late) >= 500) {
        found.push(`${day}: four hours cost ${money(early)} just before ${after.name} begins, ${money(late)} just after`);
      }
    }
  }
  return found;
}
```

For the winter tariff it says thirteen things, of three kinds. Sunday is free all day, which is intended. In the evening "one hour costs as much as a whole day, 4.00", from Monday to Saturday, which is what a flat price means. And on Fridays, as on every weekday, "four hours cost 12.00 just before evening begins, 4.00 just after". With market prices on Saturday it is 15.00 against 4.00. All of that is what the signs say. The officer reads it, sees nothing surprising, and saves.

Now type 150 for the weekday cap instead of 1500. Five new lines appear, one for each weekday: "one hour costs as much as a whole day, 1.50". Nothing was refused, and nobody had to foresee a slip in the cap. The check describes *consequences*, and a wrong setting is far easier to recognise by what it does than by how it looks.

The limits of such a list are human ones. Thirteen sentences are read once; after that they are clicked away. So show only what is *new* compared with the tariff now in force. For most changes that is one line or none.

### The free Saturday

Here is how several of these meet. The incident is invented; its parts are not unusual.

| When | What happened |
| --- | --- |
| Thu 14:10 | The officer adds a tariff for the spring fair. She copies the Sunday band to begin with, because it is the shortest, renames it "fair" and gives it the days Saturday and Sunday. |
| Thu 14:12 | A colleague asks her something. She presses save. The hourly price is still 0. |
| Thu 14:12 | The loader finds nothing wrong: every day is covered, no two bands clash, 0 is a whole number of cents. |
| Sat 08:00 | The tariff takes effect. The sign reads "fair: free". Drivers are pleased, and nobody rings. |
| Sat 13:30 | The takings report shows 0.00 for the morning. The person on duty believes that the card reader is broken, since that is what it was last time, and restarts all four machines. |
| Sat 15:00 | A stallholder asks the officer how long the free parking will last. |
| Sat 15:20 | A corrected tariff is entered. It cannot start today, because a tariff for today already exists, so somebody edits the stored row by hand. |
| Mon 09:00 | Two drivers dispute Saturday's charge. The database now says that the price was never 0, and the terms on their receipts cannot be found in it. |

What was *seen* was missing money. What was *believed* was broken hardware. What was *true* was visible the whole time, on the sign and in every quote, to anybody who read a sentence instead of a number.

Three changes followed. The admin screen now shows, before saving, last week's stays priced under the new tariff beside the old: "takings 0.00, before 1,140.00" would have ended the matter on Thursday. An alarm now looks at the share of stays priced at zero and not at the takings, because a quiet morning also has low takings, but it does not have a hundred free stays. And the history gained a proper way to correct a mistake: a new version that starts at a *time*, with a reason, so that nobody needs to edit a row again. The last one took longest and was the most use. If a system has no honest way to correct an error, people will find a dishonest one.

## When not to bother

With one rule and no sign of a second, a plain method is best. Wait for the second rule. It will show you what really varies, and your guess beforehand is often wrong.

Here, a first guess might have been one rule per weekday; the evening rate then showed that arrival time matters too, which that design cannot express. An interface written before a second rule exists usually has the wrong signature. Waiting too long is the opposite mistake. The signs of that are the ones from the start of this chapter: one condition tested in two places, an `if` for one group of customers that changed the answer for another, and requests that begin "like the weekday one, but…".

### The same idea, too much of it

The example is invented, but the style is common. A shop needs to round a price to the nearest five cents.

```text
class RoundingStrategy(ABC):
    @abstractmethod
    def round(self, cents): ...

class NearestFiveRoundingStrategy(RoundingStrategy):
    def round(self, cents):
        return (cents + 2) // 5 * 5

class RoundingStrategyFactory:
    _strategies = {"nearest_five": NearestFiveRoundingStrategy}
    def create(self, name):
        return self._strategies[name]()

class RoundingContext:
    def __init__(self, strategy):
        self._strategy = strategy
    def execute(self, cents):
        return self._strategy.round(cents)

price = RoundingContext(RoundingStrategyFactory().create("nearest_five")).execute(1498)
```

Everything in it is correct. There is one strategy, chosen by a string that is a constant in the only place that uses it, through a factory with one entry, held by a context that adds nothing. To learn what happens to 1498 you visit four classes. Cut back, it is a function:

```text
def nearest_five(cents):
    return (cents + 2) // 5 * 5

price = nearest_five(1498)
```

The question that finds this kind of excess is: *who chooses, and when could they choose differently?* At the car park, the answer is "the time of arrival, on every stay" and "the officer, four times a year". Here it is "nobody, ever". Without a chooser there is no strategy, only indirection. And nothing has been lost: when a second way of rounding arrives, `nearest_five` is already a function from cents to cents, which is the interface.

### A number is not a strategy

The second excess is subtler. A hire shop has these rules in its code:

```text
class DrillDeposit:      def deposit(self, days): return 2000 + 500 * days
class LadderDeposit:     def deposit(self, days): return 1000 + 300 * days
class SanderDeposit:     def deposit(self, days): return 3000 + 500 * days
```

Three classes, one calculation. What differs is a pair of numbers, and numbers belong in a table: `{"drill": (2000, 500), "ladder": (1000, 300), "sander": (3000, 500)}` with one line of arithmetic. A new tool is then a row, and a price change is not a release. The test is to cover up the numbers. If the rules become identical, you have data. If they still differ, you have rules. `HourlyRate` and `FlatRate` pass that test. `HourlyRate300` and `HourlyRate400` would not.

### A rule that knows too much

The third sign is a rule that asks about its neighbours. Suppose that `VoucherOffer` contained the line "if the resident offer has already been applied, take off only half". It would have to be told about the other offer, it could not be tested alone, and removing the resident offer would change what a voucher is worth. The combination belongs in a combiner: a small `HalfAfter(first, second)` that holds both, next to `InOrder` and `BestOne`. When rules begin to mention each other by name, look for the missing rule about how they combine.

## Alternatives rejected

| Alternative | Why it is tempting | Why it was rejected |
| --- | --- | --- |
| Keep the `if` chain and add tests | No new structure | Every new rule edits the same function, and the description is a second copy of the logic |
| A subclass per tariff: `WeekdayCarPark`, `MarketDayCarPark` | Looks like the textbook diagram | Tariffs are chosen per stay and change on dates; an object cannot change its class, and Chapter 3 showed how combinations multiply |
| A `kind` field and a `switch` in one `price` method | Easy to save | Each new kind edits the switch; free periods and caps are repeated in every branch |
| A formula language the officer types in | Unlimited flexibility | The officer needs five fields, not a programming language; formulas cannot be checked for slips or tested before they go live |
| Code stored in the database | No release for any change | Unreviewable, untestable, and a security hole |
| Settings with fixed fields, built into rules in a fixed order (chosen) | Covers every change asked for so far | A new *kind* of rule needs a programmer |

The cost in the last row is worth defending. When the council wants something new, such as a price per kilowatt-hour at charging bays, the officer cannot add it alone. A new *kind* of rule is a design change and deserves a programmer and a test; a new price should need neither.

## How to test the design

Each rule is a pure calculation with a description, so its tests are rows: minutes in, cents and the exact `describe` sentence out, on both sides of every number. The tariff gets a table of stays to bands and prices, like the walkthrough; agree it with the officer, and start every complaint fix as a new row.

Test everything the builders refuse: an unknown key, both hourly and flat, a negative amount, fractional minutes, a day with no band from midnight, two bands starting together, an unknown day, a start of 25:00. Then the properties: for every band, prices are never negative, never above the cap, and never lower for a longer stay; and for every minute from 0 to 900, the `weekday` function and the weekday band agree. This chapter's code is checked in that way.

### One test for every rule there will ever be

The interface says that a rule has `price` and `describe`. It cannot say the rest: that prices are whole cents, never negative, never lower for a longer stay, the same whenever you ask, and that the description is not empty. Those are promises that the rest of the program relies on, and each new rule must keep all of them. Write them down once, as a function that takes any rule.

### Python
```python
def broken_promises(rule, on="2026-11-16", arrived=600, longest=1500):
    """What every Rule promises, checked minute by minute. An empty list is a pass."""
    broken, last = [], 0
    for minutes in range(longest + 1):
        stay = Stay(on, arrived, minutes)
        cents = rule.price(stay)
        if type(cents) is not int or cents < 0:
            return [f"{minutes} min: {cents!r} is not a whole amount of cents"]
        if cents < last:
            broken.append(f"{minutes} min costs {cents}, a minute less costs {last}")
        if rule.price(stay) != cents:
            broken.append(f"{minutes} min: asked twice, two different answers")
        last = cents
    if not rule.describe().strip():
        broken.append("no words for the sign")
    return broken
```

### TypeScript
```typescript
function brokenPromises(rule: Rule, on = "2026-11-16", arrived = 600, longest = 1500): string[] {
  // What every Rule promises, checked minute by minute. An empty list is a pass.
  const broken: string[] = [];
  let last = 0;
  for (let minutes = 0; minutes <= longest; minutes++) {
    const stay = new Stay(on, arrived, minutes);
    const cents = rule.price(stay);
    if (!Number.isSafeInteger(cents) || cents < 0) return [`${minutes} min: ${cents} is not a whole amount of cents`];
    if (cents < last) broken.push(`${minutes} min costs ${cents}, a minute less costs ${last}`);
    if (rule.price(stay) !== cents) broken.push(`${minutes} min: asked twice, two different answers`);
    last = cents;
  }
  if (rule.describe().trim() === "") broken.push("no words for the sign");
  return broken;
}
```

Feed it the rules from "When rules go wrong", and it finds what a reviewer might miss:

```text
every hundredth car free     49 min: asked twice, two different answers     (and 29 more like it)
flat 5.00 over two hours     121 min costs 500, a minute less costs 600
the seven rules in use       nothing
```

This is a *contract test*: one test, run against every implementation of an interface. A new kind of rule gets it for one line, before anybody has written a test of its own. The same can be done for the other interfaces here. Every loading strategy must choose a lane that it was offered. Every offer must leave the bill at zero or more. Every check must keep its answer when an empty box is filled in.

Be careful about which promises are universal. "A longer stay never costs less" is true of this car park and is not part of being a price rule: a hire shop that charges 30 a day and 100 for a full week breaks it on day seven, on purpose. If one honest rule cannot keep a promise, the promise belongs to the settings that use it and not to the interface.

### Do the tests notice?

A row of green ticks says that the code passes. It does not say that wrong code would fail. To find out, write wrong code. Below are six small mistakes in the weekday rule and two tables of test rows, one with typical stays and one with stays at the edges.

```python
MUTANTS = {
    "free ends a minute early": lambda m: 0 if m < 20 else min(1500, ceil(m / 60) * 300),
    "whole hours only": lambda m: 0 if m <= 20 else min(1500, m // 60 * 300),
    "always one hour more": lambda m: 0 if m <= 20 else min(1500, (m // 60 + 1) * 300),
    "cap forgotten": lambda m: 0 if m <= 20 else ceil(m / 60) * 300,
    "cap a cent too high": lambda m: 0 if m <= 20 else min(1501, ceil(m / 60) * 300),
    "20 minutes off the clock": lambda m: min(1500, ceil(max(0, m - 20) / 60) * 300),
}


def survivors(rows):
    """The mutants that a table of (minutes, cents) rows fails to notice."""
    return [name for name, rule in MUTANTS.items()
            if all(rule(minutes) == cents for minutes, cents in rows)]


TYPICAL_ROWS = [(10, 0), (45, 300), (90, 600), (170, 900)]
EDGE_ROWS = [(20, 0), (21, 300), (60, 300), (61, 600), (300, 1500), (301, 1500)]
```

```text
survivors(TYPICAL_ROWS)     free ends a minute early, always one hour more, cap forgotten,
                            cap a cent too high, 20 minutes off the clock
survivors(EDGE_ROWS)        none
```

Four sensible-looking rows catch one mistake out of six. A driver could be overcharged by an hour on the hour, or never reach the cap, and the suite would stay green. Six rows chosen at the edges catch all six. The two tables cost the same to write.

It is worth asking the reverse too: which row caught what? The row for 20 minutes catches the early end of the free period, 60 catches the extra hour, 61 catches the minutes taken off the clock, and 301 catches both mistakes with the cap. The row for 300 minutes caught nothing at all, since five hours at 3.00 come to exactly the cap and hide it. Keep it if you like, for the reader. If a row must go, it is that one.

Changing the code on purpose to see whether the tests object is called *mutation testing*, and there are tools that do it by the thousand. Six by hand, for the rule that takes the money, are a good afternoon's work.

### Replay the past

Before a tariff goes live, price last month's stays under old and new tariffs, and report how many drivers pay more, how many less, and the largest change.

```python
def november_stays(count=2000, seed=11):
    """Invented visits: mostly short daytime shopping, some evenings, a few all-day stays."""
    rng, stays = random.Random(seed), []
    for _ in range(count):
        on = f"2026-11-{rng.randint(2, 28):02d}"
        kind = rng.random()
        if kind < 0.65:
            stays.append(Stay(on, rng.randrange(8 * 60, 17 * 60), rng.randint(5, 180)))
        elif kind < 0.9:
            stays.append(Stay(on, rng.randrange(16 * 60, 21 * 60), rng.randint(60, 260)))
        else:
            stays.append(Stay(on, rng.randrange(7 * 60, 9 * 60), rng.randint(420, 600)))
    return stays


def replay(stays, old, new):
    """What a change of tariff would have done to visits that already happened."""
    changes = [(new.quote(stay).cents - old.quote(stay).cents, stay) for stay in stays]
    return {
        "dearer": sum(change > 0 for change, _ in changes),
        "cheaper": sum(change < 0 for change, _ in changes),
        "the same": sum(change == 0 for change, _ in changes),
        "takings before": sum(old.quote(stay).cents for stay in stays),
        "takings after": sum(new.quote(stay).cents for stay in stays),
        "worst rise": max(changes, key=lambda pair: pair[0]),
    }
```

With 2,000 invented November stays, going from the winter tariff to the spring one looks like this:

```text
dearer             26        takings before    12,674.00
cheaper           339        takings after     11,729.00
the same        1,635        worst rise             1.00   Thu 26 Nov, 18:01, 259 minutes
```

![Bars counting how much each stay's price changes from the winter to the spring tariff: 1,635 unchanged, 339 cheaper by 1.00 to 8.00, 26 dearer by 1.00](04-replay.svg)
<p align="center">Figure 16: what the spring tariff would have done to one month of stays; the bar for "no change" is cut short to leave the others visible</p>

Now the council can vote on something. The new tariff is kinder to anyone whose afternoon runs into the evening, costs the town about 7% of its takings in such a month, and makes 26 drivers pay 1.00 more. Who are they? The worst case tells you: they come after six and stay beyond four hours, so five evening hours at 1.00 have replaced a flat 4.00. If that is the audience of the theatre next door, somebody may want an evening cap, and it is better to find that out from a table than from the theatre.

A replay is not a forecast. People change their habits when prices change, and last November had no stays by drivers who were put off by the old prices. It answers a smaller question exactly: the same stays, the other rules.

## Python and TypeScript, where they differ

The two versions in this chapter read almost alike. These are the places where they behave differently, or where the same-looking code hides a different trap.

**Who checks the shape.** In TypeScript, a class that lacks `describe` does not compile where a `Rule` is expected. In Python, `Rule` is a `Protocol`, which a type checker such as mypy reads and the interpreter ignores. Without a type checker the mistake appears when the sign is printed. Marking a protocol `runtime_checkable` allows `isinstance` to look, but it only looks for the *names* of the methods, not for their arguments or results. The contract test above does more than either.

**Methods as functions.** In Python, `rule.price` is a function that remembers its `rule`, so `prices = map(rule.price, stays)` works. In JavaScript, `stays.map(rule.price)` loses the object, and `this` is undefined inside. Write `stays.map((stay) => rule.price(stay))`. Functions made by functions, such as `hourly(300)`, have no `this` and are safe in both.

**Closures in a loop.** Build three rules in a Python loop with `lambda minutes: rate * minutes` and all three use the *last* rate, because the lambda looks the variable up when it runs. A factory function such as `hourly(cents)` fixes the value, since each call has a variable of its own. JavaScript's `for (const rate of rates)` makes a new variable for each turn and does not have the problem.

**Parameters may be missing.** `FlatRate.price()` takes no argument in the TypeScript version and still implements `Rule`: a function that ignores its arguments is acceptable where one that uses them is expected. Python insists on the same number of arguments, so its `FlatRate.price` accepts a `stay` and leaves it alone.

**A gap in the checking.** TypeScript compares parameters written as *properties* strictly and parameters written as *methods* loosely. A rule whose method demanded a `ChargingStay`, some narrower type with an extra field, would be accepted where a `Rule` is wanted, and would fail when it met an ordinary stay. If that worries you, declare the interface with `price: (stay: Stay) => number`.

**Whole numbers.** Python's integers are exact at any size, and `type(value) is not int` is needed instead of `isinstance`, because `True` counts as an integer. JavaScript has one number type for both whole numbers and fractions. It is exact for whole numbers up to about nine thousand million million, which is enough for car parks, and nothing stops a fraction from getting in. `Number.isSafeInteger` at the door does.

**What frozen means.** `@dataclass(frozen=True)` raises an error when a field is assigned. `readonly` is a promise to the compiler and leaves no trace at run time, so a caller written in plain JavaScript can change a `Stay` after it was checked. And neither goes deep: a frozen `Tariff` that held a *list* of bands could still have a band added to the list. Tuples and copies close that door.

## Extensions an interviewer might ask for

**"The council wants the price to depend on how full the car park is."** The rule needs a new fact, so `Stay` gets a field `full_percent`, filled in when the car *arrives*, printed on the ticket and never looked up again. That last part is the design. If the rule asked for the present number, the price would change while the driver walked to the machine, and nobody could explain it a month later. A changing number that is written down once becomes an ordinary fact.

**"Season tickets: pay once a month, park as often as you like."** A season ticket looks like a permit with `FlatRate(0)`, and for the exit machine that is what it is. The interesting part is that it has a life of its own, bought, valid, expired and refunded, which is Chapter 5. Keep the two apart: something else decides whether the ticket is valid today, and puts a permit on the stay.

**"The officer wants to see how a price was reached, step by step."** Give rules a third method, `explain(stay)`, that returns lines: "2 started hours at 3.00: 6.00", "cap of 15.00 not reached". Each wrapper adds its line to those from the rule inside it, as `describe` does. This is where objects beat functions most clearly. The same change to the function version would mean returning a pair from every function and unpacking it in every wrapper.

**"Three car parks, each with its own tariffs."** One `TariffHistory` for each, chosen by the car park's name, and nothing inside changes. If the interviewer goes on to "and they share the permits", say so aloud: the permit rules are then settings that several tariffs refer to, and a change to one shared rule now has a date in three histories. Copying the permit rules into each tariff is duller and easier to explain to an auditor.

### Questions to ask about any rule

Most of the trouble in this chapter came from sentences that everybody had agreed to. Here is an innocent one from another place. A swimming pool says: *"Members may book up to two lanes a week, at most seven days ahead. Lessons go first."* Before writing any code, put it through these questions.

| Ask | What it uncovers here |
| --- | --- |
| Is the edge inside or outside? | On Monday at 09:00, can I book for next Monday at 10:00? That is seven days and an hour. |
| Counted from when to when? | Is a week Monday to Sunday, or any seven days? With calendar weeks, somebody can swim four times between Friday and Tuesday. |
| Counted when? | Does a booking count in the week when it is made or the week when it takes place? |
| Counted for whom? | A family has one membership and four swimmers. |
| What does going back do? | If I cancel, do I get my booking back? Ten minutes before the start as well? |
| Which rule wins when two apply? | A lesson is planned for a lane that a member has already booked. "First" at the time of booking, or at any time? |
| What if nobody qualifies? | Lanes stay empty at noon although people without a card are waiting in the hall. |
| What if a fact is missing? | The membership has expired but the renewal is being processed. |
| Who may break it? | The person at the desk will, for a child in tears. Can the software record that, or only refuse it? |
| Who changes it, and from when? | The two becomes three in summer. What happens to bookings already made for July? |
| How will we explain a refusal? | "You cannot book" is not an answer. "Your two bookings this week are on Tuesday and Thursday" is. |

Eleven questions, one sentence. Nobody at the pool was hiding anything. They had simply never needed to say it, because a person at a desk filled the gaps without noticing. A program cannot do that. It will fill each gap with whatever the first programmer happened to type.

Do not ask all eleven in an interview. Ask the two or three that would change your design, usually the ones about counting, conflict and change, and mention that you know about the others.

## Mock interview: the print shop's queue

This one goes well. It lasts about forty minutes in real life; the pauses are left out. The remarks in italics say what the interviewer is weighing.

**Interviewer:** A college has a print shop with one large-format printer. Students send in posters and banners. I'd like you to design the part that decides which job prints next.
**Candidate:** Before I draw anything: what happens today?
**Interviewer:** First come, first served. On Monday somebody sent in a three-hour banner at nine, and by noon there were twenty people waiting for ten-minute posters.
**Candidate:** So the complaint is about short jobs behind long ones. Does anybody complain about the opposite?
**Interviewer:** Not yet.
**Candidate:** They will if I simply reverse it, so I'll keep that in mind. Do we know how long a job takes before it runs?
**Interviewer:** Quite well. It depends on the length of the paper.
**Candidate:** Deadlines? Payment for priority? Can a running job be interrupted?
**Interviewer:** Some jobs have a deadline, for exhibitions. No payment. A running job always finishes.

*She has asked five questions, and each of the answers changes the design. She has also named the opposite complaint before anyone raised it. That is what "considers trade-offs" looks like from the other side of the table.*

**Candidate:** Then the thing that varies is the order of the waiting jobs, and it varies because the shop will want to tune it. I'd have a queue that owns the jobs, and a policy that is asked one question, "which of these goes next?". The queue makes sure that each job is printed exactly once. The policy only looks.
**Interviewer:** Interface?
**Candidate:** I'd like the policy to be a key instead of a comparison: a function from a job to something sortable, smallest first. That way it cannot contradict itself. First come, first served is the arrival time. Shortest first is the number of minutes. And I'd always finish the key with the job number, so there are no ties.

```text
key(job) -> tuple          smallest goes first, job number always last

first_come(job)     = (job.arrived, job.number)
shortest(job)       = (job.minutes, job.number)
```

**Interviewer:** Show me that shortest-first helps.
**Candidate:** Take the banner, 180 minutes, and three posters of 10, all waiting when the printer becomes free. In order of arrival the waits are 0, 180, 190 and 200, so 142.5 minutes on average. Shortest first gives 0, 10, 20, and 30 for the banner: 15 on average.
**Interviewer:** Sold. Ship it?
**Candidate:** No. If a ten-minute poster arrives every ten minutes, the banner never prints. I need the wait to count for something.

*This is the point of the question. Many candidates stop at "shortest first is optimal". The interviewer offered an easy exit and she did not take it.*

**Candidate:** One way is ageing: every two minutes of waiting count as one minute less of printing. The key becomes the minutes minus half the time waited.
**Interviewer:** The time waited changes every minute. Do you sort again every minute?
**Candidate:** Let me write it out. Minutes minus half of now-minus-arrived. That is minutes, plus half the arrival time, minus half of now. And "now" is the same for every job in the queue, so it drops out of any comparison. The key is `minutes + arrived / 2`, and it never changes. One sort, or a heap.

*A calculation at the board, short and correct, that removes a whole mechanism. The interviewer will remember this line.*

**Interviewer:** So what can you promise the student with the banner?
**Candidate:** She arrives at nine, which is minute 540, so her key is 180 plus 270, that's 450. A ten-minute poster gets ahead of her if 10 plus half its arrival time is under 450. Arrival before minute 880, so 14:40. Every poster sent in before twenty to three may overtake her, and none after that. I think that's a promise you could put on the wall. If it's too harsh, change the half.
**Interviewer:** And the exhibition deadlines?
**Candidate:** A deadline isn't a preference to be mixed in with the others. I'd put it in front: a job that must start now to be ready in time goes first. "Must start now" depends on the clock, so that part isn't a fixed key. I'd check it when the printer becomes free, which is every ten minutes or so. If two jobs are urgent, the one with the earlier deadline goes first. If they can't both make it, the policy can't fix that, and the shop should be told as early as possible.
**Interviewer:** Where does that go in your code?
**Candidate:** A wrapper around the policy. `urgent_first(policy)` looks for jobs that must start now, and if there are none it asks the policy inside. Then shortest-first and ageing don't need to know about deadlines.

*Composition, chosen for a stated reason and in one sentence.*

**Interviewer:** The shop wants to compare policies before choosing one.
**Candidate:** They have last term's jobs with arrival times. Replay them under each policy and print the average wait, the longest wait, and how many deadlines were missed. I'd look hardest at the longest wait, because the average is where a bad policy hides. And I'd say beforehand that the total work doesn't change: no policy makes the printer faster.
**Interviewer:** How would you test the policy?
**Candidate:** Three things. A few hand-made queues with the expected order, including two jobs that arrive together. A property: shuffling the jobs before asking gives the same answer. And the promise on the wall, as a test: a banner at nine with posters arriving all day is printed ahead of every poster that came after 14:40.
**Interviewer:** What would you do differently with ten printers?
**Candidate:** The policy, nothing. The queue, a lot: two printers becoming free at the same moment must not take the same job. I'd make "take the next job" one atomic step in the queue, in one transaction if it's in a database.

*She knew which part of her design would survive the change and which would not. Overall: strong. If there is something to improve, she could have asked earlier who sets the policy, since "the shop will want to tune it" was an assumption that happened to be right.*

## Mock interview: watering the glasshouses

This one goes wrong, and is recovered. Recovery is worth studying, because most interviews need some.

**Interviewer:** A botanic garden has forty beds under glass. Each bed has a valve and a moisture sensor. Design the software that waters them.
**Candidate:** OK. So we have an abstract class `Bed`, with a method `water()`. Then `CactusBed`, `OrchidBed`, `FernBed`...

*He began to draw eleven seconds after the question ended. The interviewer lets him.*

**Candidate:** ...and each overrides `water()`. Cactus every fourteen days, fern every day, orchid when the moisture is below 40%.
**Interviewer:** In winter, the orchids are watered on a timer as well. The heating dries the sensors out.
**Candidate:** Then a `WinterOrchidBed`.
**Interviewer:** And in April?
**Candidate:** We'd make it an `OrchidBed` again. We'd have to... replace the object. Hmm. And everything that points to it.

*The first crossroads. He has noticed the smell himself. Now he can defend the drawing or put it aside.*

**Candidate:** Let me stop there, because I skipped a step. I made the *plant* the type, but what changes is how we decide on water, and that changes with the season while the bed stays the same bed. May I ask a few questions and start again?
**Interviewer:** Please.
**Candidate:** Who decides which way a bed is watered? What does the decision need to know? And what is the worst thing that can happen?
**Interviewer:** The head gardener decides, bed by bed, several times a year. Moisture, temperature, when it was last watered. The worst: two years ago a sensor stuck at zero and a valve ran all night. They lost the orchids.
**Candidate:** Then a bed *has* a rule for watering, and the rule can be replaced. The rule answers "how many minutes of water now?".

*Good. "Let me stop there" cost him two minutes and gained him the interview. Interviewers do not mark down a restart that has a reason. They mark down the wall that is built higher because it has been begun.*

He writes the following.

```text
class WhenDry:
    def __init__(self, below, minutes):
        self.below, self.minutes, self.last = below, minutes, None

    def minutes_now(self, moisture, now):
        if self.last is not None and now - self.last < 6 * 60:
            return 0                       # let the last watering soak in
        if moisture < self.below:
            self.last = now
            return self.minutes
        return 0

orchids = WhenDry(below=40, minutes=5)
beds = [Bed("A1", orchids), Bed("A2", orchids), Bed("A3", orchids)]
```

**Interviewer:** All three beds are dry at six in the morning. Walk me through it.
**Candidate:** A1 asks: `last` is None, moisture is low, so five minutes, and `last` is six o'clock. A2 asks: `last`... is six o'clock. Zero. It gets nothing. And A3 gets nothing. It's the same object. The rule remembers, and it remembers for all of them.

*He found it by running the program aloud, line by line, and not by staring at it. The interviewer only had to choose the right question.*

**Interviewer:** How would you fix it?
**Candidate:** The quick fix is one `WhenDry` for each bed. But the next person will share one again, because it looks shareable. The memory is in the wrong place. When a bed was last watered is a fact about the *bed*, so the bed should keep it and pass it in. Then a rule has only settings, and sharing it is harmless.

```text
Reading: moisture, temperature, minutes_since_watered        (made by the bed)

WhenDry(below, minutes).minutes_now(reading)
Every(days, minutes).minutes_now(reading)
```

**Candidate:** That also makes testing easy: a reading goes in, a number comes out.
**Interviewer:** What about the night the sensor stuck?
**Candidate:** With `WhenDry`, a sensor at zero means five minutes of water every six hours, for ever. That's twenty minutes a day. I could check for zero in the rule, but every rule would need it. No, this is a promise about the valve: never more than so many minutes in a day, whatever any rule says. It goes outside the rules, where the valve is opened. The bed adds up what it has given today and cuts the answer down.
**Interviewer:** And if the sensor is stuck at 80%?
**Candidate:** Then the limit never triggers and the orchids dry out. Quietly. So "no water for longer than this bed's longest gap" has to raise an alarm to a person. And a sensor whose value hasn't moved in a day is probably broken, wet or dry. I'd give the reading a flag for that, and let the rule fall back to a timer: `WhenDry` with an `Every` inside it, for when the sensor can't be trusted.

*From here on, he is ahead of the questions. He separated the policy, which may be wrong, from the guard, which may not, and he saw that the opposite failure needs a different guard.*

**Interviewer:** Last one. The gardener wants to change the rules from her phone.
**Candidate:** Rules have a kind and some numbers, so they can be saved as data. I'd check them when she saves, show her which beds would be watered in the next 24 hours under the new rule, and keep the old rules with their dates, so that when the ferns look bad in June we can see what we did in May.

*Result: hire, with a note. The note says: "Started with inheritance, noticed at the second question, restarted cleanly. Found his own bug by tracing. Good on failure." Nobody wrote down that the first five minutes were lost.*

## Interview questions

**What is the difference between strategy and passing a function?**
In a language where functions are values, very little. Strategy is the *role*: an interchangeable calculation, chosen from outside, behind one interface. Use a class when the rule needs more than one method or must be saved or displayed.

**How is strategy different from the state pattern?**
The diagrams look alike: an object holds another and passes work to it. The difference is who changes it. A strategy is chosen from outside and never replaces itself; a state decides which state comes next, as Chapter 5, Things That Change State, shows.

**And from the decorator, which also shows up all over this chapter?**
A decorator adds something to an object of the same interface and holds exactly one. A strategy *is* the calculation. `HourlyRate` is a strategy, `PriceCap` is a decorator, and the tariff cannot tell them apart, which is why they combine so well. The names describe roles in a conversation; one object can play two of them.

**What principle does this follow?**
The *open/closed principle*: open to extension, since a new kind of rule is a new class, and closed to modification, since adding it leaves existing rules alone. The builder still gains a field; the aim is that changes land in one known place.

**When does an `if` beat all of this?**
When the cases are few, known, and unlikely to change, and when seeing them together helps the reader. `0 if minutes <= free else rule(minutes)` is an `if`, and it is fine. The trouble at the start of the chapter came from one chain of conditions answering two questions, which rule and how much, for people who change their minds four times a year.

**Where would you keep tariffs in production?**
As versions, each a start date plus its settings. The admin screen runs `build_tariff` before saving. A started version is never edited; a correction is a new version.

**Why does a rule take a `Stay`, not separate arguments?**
So the interface survives new facts. When the evening rate needed the arrival time, only `Stay` changed, not every rule and caller.

**Doesn't one big argument let a rule read things it should not?**
Yes, and that is the price. A rule that needs only minutes can see the permit too, and somebody will use it. Keep the value small and made of plain facts, with no services and no database handle in it, so that the worst a rule can do is read. If a family of rules really needs less, give it less: preferences in the harbour see an application and not the berth.

**Who should choose the strategy?**
Whoever has the facts for the choice, and that is rarely the object that uses the result. The tariff chooses by day and time since that is what a tariff is. The committee chooses the berth policy, so it is fixed when the policy is made. If you find the choice inside the rule itself ("if it is Saturday, do something else"), there are two rules in there.

**How do you add a new kind of rule while the system is running?**
In two releases. The first teaches every machine to *read* the new kind, and nobody uses it. When all of them have it, the second allows the officer to choose it. Do it in one step, and the first tariff of the new kind will reach a machine that has never heard of it. The same order in reverse takes a kind out: stop choosing it, wait until no stored tariff in use needs it, then remove the code. Old charges still need the old kind to be explained, so in practice you keep it.

**Two rules give the same answer for every input. Is that a problem?**
Only if you are paying for both. The ferry had two loading strategies that differed four times in a thousand sailings. Delete one, unless they are expected to grow apart. The opposite is the dangerous case: two rules that everybody *believes* are the same, such as the two meanings of "free".

**How do you explain a strategy's decision to a person who lost by it?**
Design for it before the first complaint. Name each rule in the words of the people who made it, keep the decision a list of named steps, and give it a method that finds the step that decided. Then store the answer with its reason on the day, since the rules will change.

**Would you ever let a strategy keep state?**
Settings, yes: they are fixed when it is made. Memory of past requests, no. It makes the answer depend on who else asked, it breaks when one strategy is shared or copied to a second machine, and it cannot be replayed. If a rule needs history, the caller counts and passes the count in.

**Isn't a table of functions just a `switch` in disguise?**
It chooses in the same way, and it differs in who can add to it and what happens when an entry is missing. With a union type and `never`, TypeScript can prove that a `switch` handles every kind, which a table filled at run time cannot offer. Use the `switch` when the list of kinds belongs to one team and should be complete. Use the table when others add to it, or when tests want to put in a fake.

**What would you measure after changing a rule in production?**
The share of requests taking each path, before and after, and not only the total. Takings can stay level while every evening visitor pays double and every morning visitor pays nothing. Count by band, by offer and by "no rule found", and put an alarm on a path that suddenly gets no traffic or all of it.

**The interviewer says, "This feels like too much for a price calculation."**
Agree about the first day. With one rule, write a function. Then show the history: which requests came, how each was absorbed, and which line changed. The pattern is an answer to change, and if there is no change in the story, it is the wrong answer.

## Try it

1. Add a rule that charges double on event days. Does it go inside or outside `at_most`?
2. Write the rules for a cinema: a base price, a student discount and an extra charge for 3D.
3. A car is left for 50 hours. Write a wrapper that applies a cap to each 24-hour day instead of to the whole stay.
4. "An hour should only count once it is more than five minutes old." Do you need a new rule? Write a function that finds the first stay on which two rules disagree, and use it to show whether the order of the grace and the free period matters.
5. Another town charges 2.00 for the first hour, 3.00 for each of the next two, and 1.00 for every hour after that. Write a rule for any such list of tiers.
6. A rule from exercise 5 is wrapped in a free period and a cap. Which promises from the contract test can a list of tiers break, and which can it not?
7. Build the harbour committee's compromise: residents are treated as having applied 200 days earlier. Who gets berth Q3 now?
8. The ferry's loader has a theory: small vehicles should keep out of the last lane that could still take a lorry. Write it as a wrapper and measure it.
9. The festival adds a "taster" category: a choir may enter if at least two of three things are true. Write `AtLeast(count, *checks)` with three answers.
10. The shops add 2.00 off any bill still standing at 10.00 or more. Is there one order of the offers that is always kindest to the driver?
11. After a street party the baker's average sends her 31 loaves for an ordinary Monday. Write a wrapper that keeps any forecast within a percentage of last week's sales.
12. `publish` refuses when somebody else was faster. Write `amend`, which tries again. What does it need from the caller that a filled-in form cannot give it?

### Worked answers

**1. Double on event days.** Write the wrapper, then try it in both positions.

### Python
```python
def doubled(rule):
    return lambda minutes: 2 * rule(minutes)

event_inside_cap = free_first(20, at_most(1500, doubled(hourly(300))))
event_outside_cap = doubled(free_first(20, at_most(1500, hourly(300))))
```

### TypeScript
```typescript
const doubled = (rule: PriceRule): PriceRule => (minutes) => 2 * rule(minutes);

const eventInsideCap = freeFirst(20, atMost(1500, doubled(hourly(300))));
const eventOutsideCap = doubled(freeFirst(20, atMost(1500, hourly(300))));
```

Inside the cap, six hours cost min(1500, 3600) = 15.00, and only shorter stays get dearer: two hours cost 12.00 instead of 6.00. Outside, the cap doubles too, and six hours cost 30.00. A free stay is free either way. The code cannot choose: the council must say whether the 15.00 cap is a promise to drivers. If it is, the doubling goes inside.

**2. A cinema.** The base price is the strategy; the student discount and the 3D charge are adjustments, and the real question is their order. Build it with `adjust` and a list of steps: `percent_off(20)` for students, and a one-line `surcharge(250)` that adds the 3D charge.

Take a 9.00 ticket, 2.50 for 3D and 20% off for students. Charge first: 11.50 less 2.30 is 9.20. Discount first: 7.20 plus 2.50 is 9.70. The cinema decides whether students get 20% off the 3D charge; the agreed order goes into the list, with the 9.20 example as its test.

**3. A cap per day.** Split the stay into whole days and a remainder. Each whole day costs the cap; the remainder is priced by the normal rule, and capped as well.

### Python
```python
def per_day_cap(cap, rule):
    def price(minutes):
        days, rest = divmod(minutes, MINUTES_PER_DAY)
        return days * cap + min(cap, rule(rest))
    return price

long_stay = per_day_cap(1500, weekday)
```

### TypeScript
```typescript
const perDayCap = (cap: number, rule: PriceRule): PriceRule => (minutes) => {
  const days = Math.floor(minutes / MINUTES_PER_DAY);
  return days * cap + Math.min(cap, rule(minutes % MINUTES_PER_DAY));
};

const longStay = perDayCap(1500, weekday);
```

Fifty hours at weekday prices is two days at 15.00 plus two hours at 6.00: 36.00. Exactly 24 hours costs 15.00. Show the council one edge: 24 hours and 10 minutes also costs 15.00, because the extra minutes fall in the free period. If that is not wanted, price the remainder with a rule that has no free period.

**4. Five minutes' grace.** An hour that counts from its sixth minute is the same as a clock that starts five minutes late, and `minutes_off(5, …)` already does that. No new rule. A search shows whether the order matters.

### Python
```python
def where_they_differ(one, other, longest=1500):
    """The first length of stay at which two rules disagree, with both prices, or None."""
    for minutes in range(longest + 1):
        if one(minutes) != other(minutes):
            return minutes, one(minutes), other(minutes)
    return None
```

### TypeScript
```typescript
function whereTheyDiffer(one: PriceRule, other: PriceRule, longest = 1500): [number, number, number] | null {
  // The first length of stay at which two rules disagree, with both prices, or null.
  for (let minutes = 0; minutes <= longest; minutes++) {
    if (one(minutes) !== other(minutes)) return [minutes, one(minutes), other(minutes)];
  }
  return null;
}
```

### Python
```python
grace_then_free = free_first(20, minutes_off(5, hourly(300)))
free_then_grace = minutes_off(5, free_first(20, hourly(300)))
```

### TypeScript
```typescript
const graceThenFree = freeFirst(20, minutesOff(5, hourly(300)));
const freeThenGrace = minutesOff(5, freeFirst(20, hourly(300)));
```

The first disagreement is at 21 minutes: 3.00 with the free period outside, and nothing with the grace outside. In the second arrangement the five minutes are taken off before the free period looks, so the free period has quietly become 25 minutes. From 26 minutes on, the two agree. The sign says 20, so the free period goes outside. `where_they_differ` is worth keeping: it settles in a moment what two people can discuss for an afternoon, and it returns an example that both can check by hand.

**5. Tiers.** Walk the list, taking from each tier as many hours as are left.

### Python
```python
def tiered(tiers, then):
    """tiers: (hours, cents an hour) pairs in order. `then` is the hourly price after the last one."""
    def price(minutes):
        hours, total = ceil(minutes / 60), 0
        for size, cents in tiers:
            used = min(hours, size)
            total += used * cents
            hours -= used
        return total + hours * then
    return price
```

### TypeScript
```typescript
const tiered = (tiers: readonly (readonly [hours: number, cents: number])[], then: number): PriceRule => (minutes) => {
  // Each tier is a number of hours and their price per hour. `then` is the price after the last one.
  let hours = Math.ceil(minutes / 60);
  let total = 0;
  for (const [size, cents] of tiers) {
    const used = Math.min(hours, size);
    total += used * cents;
    hours -= used;
  }
  return total + hours * then;
};
```

With `tiered([(1, 200), (2, 300)], 100)`, one hour costs 2.00, two cost 5.00, three cost 8.00, and ten cost 15.00. `hourly(300)` is the special case of no tiers and 300 afterwards. That does not mean `hourly` should be deleted. Its name says what it does.

**6. Promises and tiers.** Every hour adds its own price to the total, so as long as no price in the list is negative, a longer stay never costs less, however the tiers rise and fall. A later tier may be *cheaper*, as here, and the promise still holds, because cheaper hours still cost something. The free period and the cap keep it too. What would break it is a tier that replaces the total instead of adding to it, "seven hours or more: 10.00 flat", since six hours already cost 11.00. That is a different kind of rule, and the contract test is the thing that tells you so.

**7. A head start.** Move the date back and compare as before. The compromise replaces `RESIDENTS_FIRST` and leaves the final two preferences where they were.

### Python
```python
def head_start(days, words, deserves):
    """Those who deserve it are treated as if they had applied `days` earlier."""
    def key(a):
        applied = date.fromisoformat(a.applied_on)
        return (applied - timedelta(days=days) if deserves(a) else applied).isoformat()
    return Preference(words, key)


RESIDENTS_200 = BerthPolicy(head_start(
    200, "the earlier application goes first, a resident's counting as 200 days older", lambda a: a.resident))
```

### TypeScript
```typescript
const headStart = (days: number, words: string, deserves: (a: Application) => boolean): Preference => ({
  // Those who deserve it are treated as if they had applied `days` earlier.
  words,
  key: (a) => LONGEST_WAIT.key(a) - (deserves(a) ? days * 86_400_000 : 0),
});

const RESIDENTS_200 = new BerthPolicy(
  headStart(200, "the earlier application goes first, a resident's counting as 200 days older", (a) => a.resident),
);
```

For berth Q3, with only the three leisure boats Kittiwake, Patience and Sandpiper on the list, Patience is first, Kittiwake second and Sandpiper third. Patience applied 196 days after Kittiwake, and 200 days of head start put her four days in front. Sandpiper applied 444 days after Kittiwake, and the head start does not reach. Under "residents first" both would have been ahead. The reason that the policy gives is true in both cases, since the sentence says exactly what was compared.

**8. Sparing the long gap.** The wrapper removes the last lane with a long gap from the choice, unless the vehicle is itself long or there is nowhere else to go.

```python
def spare_the_long_gap(long_cm, strategy):
    """Avoids the last lane that could still take a long vehicle, unless this vehicle is long."""
    def choose(boarding):
        long_lanes = [lane for lane in boarding.lanes if lane.free_cm >= long_cm]
        if boarding.vehicle.length_cm < 750 and len(long_lanes) == 1 and len(boarding.lanes) > 1:
            others = tuple(lane for lane in boarding.lanes if lane != long_lanes[0])
            return strategy(replace(boarding, lanes=others))
        return strategy(boarding)
    return choose
```

Wrapped around `first_lane` with a gap of 8.50, 10.50 or 12.50 m, it loads 137.9 metres on average, the same as `first_lane` alone. The theory changes nothing. `first_lane` already fills the lanes in order, so the last long gap is in the last lane, and small vehicles do not reach it until no other lane can take them. There was nothing left to spare. Report that as cheerfully as an improvement. It saves the company a feature, and it took ten lines and a second of computing to find out.

**9. At least two of three.** Count the answers. Enough *yes* settles it. If even every *unknown* turning into *yes* would not be enough, it is *no*. Otherwise it is open.

### Python
```python
class AtLeast:
    """Yes when enough of the checks say yes, no when that can no longer happen."""

    def __init__(self, count, *checks):
        self.count, self.checks = count, checks

    def check(self, entry):
        findings = [check.check(entry) for check in self.checks]
        yes = sum(finding.answer == "yes" for finding in findings)
        unknown = sum(finding.answer == "unknown" for finding in findings)
        if yes >= self.count:
            return Finding("yes")
        if yes + unknown >= self.count:
            return Finding("unknown", notes_of(findings, "unknown"))
        return Finding("no", notes_of(findings, "no"))
```

### TypeScript
```typescript
class AtLeast implements Check {
  // Yes when enough of the checks say yes, no when that can no longer happen.
  readonly count: number;
  readonly checks: readonly Check[];
  constructor(count: number, ...checks: Check[]) {
    this.count = count;
    this.checks = checks;
  }
  check(entry: Entry): Finding {
    const findings = this.checks.map((check) => check.check(entry));
    const yes = findings.filter((finding) => finding.answer === "yes").length;
    const unknown = findings.filter((finding) => finding.answer === "unknown").length;
    if (yes >= this.count) return YES;
    const answer: Answer = yes + unknown >= this.count ? "unknown" : "no";
    return { answer, notes: notesOf(findings, answer) };
  }
}
```

`AtLeast(1, …)` is `AnyOf`, and `AtLeast` with the count equal to the number of checks is `AllOf`. Testing it against those two, on every combination of answers, is quicker than thinking of examples and covers more.

**10. The kindest order.** Try all of them. Three offers have six orders.

### Python
```python
from itertools import permutations


class OverOffer:
    """Something off, but only while the bill still stands at `least` or more."""

    def __init__(self, least, value):
        self.least, self.value = least, value

    def lines(self, stay, cents):
        return [Line(f"over {money(self.least)}", -self.value)] if cents >= self.least else []


def kindest_order(offers, stay, cents):
    """Tries every order of the offers. Returns the one that leaves least to pay, and that amount."""
    def to_pay(order):
        return cents + total_of(InOrder(*order).lines(stay, cents))
    best = min(permutations(offers), key=to_pay)
    return best, to_pay(best)
```

### TypeScript
```typescript
class OverOffer implements Offer {
  // Something off, but only while the bill still stands at `least` or more.
  readonly least: number;
  readonly value: number;
  constructor(least: number, value: number) {
    this.least = least;
    this.value = value;
  }
  lines(_stay: Stay, cents: number): Line[] {
    return cents >= this.least ? [{ text: `over ${money(this.least)}`, cents: -this.value }] : [];
  }
}

function* ordersOf<T>(items: readonly T[]): Generator<T[]> {
  if (items.length === 0) yield [];
  for (const [at, first] of items.entries()) {
    for (const rest of ordersOf(items.filter((_, i) => i !== at))) yield [first, ...rest];
  }
}

function kindestOrder(offers: readonly Offer[], stay: Stay, cents: number): { order: Offer[]; toPay: number } {
  // Tries every order of the offers. Returns the one that leaves least to pay, and that amount.
  const tried = [...ordersOf(offers)].map((order) => (
    { order, toPay: cents + totalOf(new InOrder(...order).lines(stay, cents)) }));
  return tried.reduce((best, each) => (each.toPay < best.toPay ? each : best));
}
```

There is no order that is always kindest. For a 15.00 stay, the resident's 10% first, then the 2.00, then the voucher leaves 6.50, and every other order leaves more. For an 11.00 stay, that order leaves 4.90, because the 10% takes the bill below 10.00 before the 2.00 is considered; taking the 2.00 first leaves 3.10. The proof in "Which order is kinder?" needed discounts that never shrink as the bill grows. This one jumps from nothing to 2.00 at a threshold, and the argument no longer applies. With six orders a machine can try them all. Whether a driver should have to read about it is another matter, and a council that prefers a short sign will fix one order and live with the unkind cases.

**11. A steady forecast.** Clamp the inner forecast between two bounds taken from last week.

### Python
```python
def steady(limit_percent, forecast):
    """Never more than `limit_percent` away from last week's sales, in either direction."""
    def count(past):
        guess, last = forecast(past), past[0]
        most = last + last * limit_percent // 100
        least = last - last * limit_percent // 100
        return min(most, max(least, guess))
    return count
```

### TypeScript
```typescript
const steady = (limitPercent: number, forecast: Forecast): Forecast => (past) => {
  // Never more than `limitPercent` away from last week's sales, in either direction.
  const step = Math.floor((past[0] * limitPercent) / 100);
  return Math.min(past[0] + step, Math.max(past[0] - step, forecast(past)));
};
```

After sales of 4, 40, 40 and 40, the average of four weeks says 31. `steady(50, average(4))` says 6, half as much again as last week's 4. It cuts both ways: after 20, 2, 2 and 2, the average says 6 and the wrapper raises it to 10. It reads `past[0]`, so it needs at least one week of history, and `with_no_history` must go around it and not inside.

Notice what the wrapper assumes: that last week was normal. Had the party been *last* week, the clamp would hold the forecast near the party's figure. A rule against surprises is only as good as the thing that it calls unsurprising.

**12. Trying again.** Read the current history, apply the change, publish, and start over if somebody was faster.

### Python
```python
class Overtaken(RuntimeError):
    """Someone else published first, on every try."""


def amend(live, change, tries=5):
    """Applies `change`, a function from history to history, to whatever is current."""
    for _ in range(tries):
        number, history = live.now()
        changed = change(history)
        try:
            return live.publish(number, changed)
        except RuntimeError:
            continue  # published in between: read again, apply the same change again
    raise Overtaken(f"gave up after {tries} tries")
```

### TypeScript
```typescript
class Overtaken extends Error {}

async function amend(
  live: LiveTariffs, change: (history: TariffHistory) => Promise<TariffHistory>, tries = 5,
): Promise<number> {
  // Applies `change`, a function from history to history, to whatever is current.
  for (let attempt = 0; attempt < tries; attempt++) {
    const { number, history } = live.now();
    const changed = await change(history); // somebody may publish while we wait
    if (live.now().number === number) return live.publish(number, changed);
  }
  throw new Overtaken(`gave up after ${tries} tries`);
}
```

What it needs is the *change* and not the result. "Add this tariff on 3 April" can be applied to whatever the history has become in the meantime. A finished history made from version 7 already contains the decision to leave out whatever version 8 added. The TypeScript version makes the gap visible: while `change` is awaited, another publisher may run, so the number is checked afterwards.

Trying again is right only when the change still makes sense on the new history. If the other person has added a tariff on the same date, `with_tariff` raises an error, the loop does not hide it, and a human being gets to look. That is as it should be.

## Summary

Find the part that varies and give it a shape: a stay goes in, a price comes out. Rules are small functions or objects of that shape, and wrappers add one idea each, such as a free period or a cap. Move to small classes behind one interface when a rule needs a description or must be saved, and keep `price` and `describe` together. Give rules one value that holds everything about the request.

Keep choosing apart from calculating, in one place that checks itself. When a requirement seems to break the design, ask which box it belongs in: hours at their own rates turned out to be a new base rule, permits a wrapper around the whole tariff, and offers a list with a combiner. Agree the order of wrappers and discounts, and the rounding, with an example that somebody has signed.

Rules meet in four ways: one is chosen, one wraps another, all run in a row, or all run independently and their answers are combined. A ranking needs keys, a last tie-break and a reason to give. Where every rule is legal and the question is which is better, put a referee outside and measure. Where facts may be missing, let a rule say that it cannot tell yet.

Let people who do not program change prices through settings, built into rules in a fixed, tested order, and never through code. Keep old tariffs with their dates, keep charges with their terms, upgrade old formats when they are read, and swap a whole history with one assignment. Measure length in elapsed time and choose rates by the clock on the wall.

Test both sides of every boundary, run one contract test against every rule, break the code on purpose to see whether anything notices, and replay the past before a change goes live. Take tangled code apart in steps that a comparison can check, and never mix a repair with a change of behaviour. And wait for the second real rule before building any of it.
