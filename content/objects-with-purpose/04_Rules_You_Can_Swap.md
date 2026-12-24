# 04. Rules You Can Swap

Prices, discounts and rankings change far more often than the code around them. If each new rule means another `if` in the middle of a working method, every change puts the old rules at risk. Give the rule a place of its own.

This chapter follows the pay machines of a town car park through a year of price changes. You will watch a chain of `if` statements break an old rule when a new one is added, then pull the part that varies out into small rules of one shape, stack them, choose between them in one place, build them from settings a council officer can edit, and keep old tariffs so that last month's charge can still be explained. The pattern is called *strategy*, but most of the chapter is about the decisions around it.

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

    def __post_init__(self):
        check_date(self.on)
        if not 0 <= self.arrived < 24 * 60:
            raise ValueError(f"arrival {self.arrived} is not a time of day")
        if self.minutes < 0:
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

  constructor(on: string, arrived: number, minutes: number) {
    checkDate(on);
    if (!(arrived >= 0 && arrived < 24 * 60)) throw new Error(`arrival ${arrived} is not a time of day`);
    if (minutes < 0) throw new Error("a stay cannot be shorter than nothing");
    this.on = on;
    this.arrived = arrived;
    this.minutes = minutes;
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
            starts = [band.starts for band in self._bands if day in band.days]
            if 0 not in starts:
                raise ValueError(f"{name}: nothing covers arrivals on {day} from midnight")
            if len(starts) != len(set(starts)):
                raise ValueError(f"{name}: two bands start at the same time on {day}")

    def band_for(self, stay):
        day = stay.weekday()
        fits = [band for band in self._bands if day in band.days and band.starts <= stay.arrived]
        return max(fits, key=lambda band: band.starts)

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
    const known: readonly string[] = DAYS;
    for (const band of bands) {
      const unknown = [...band.days].filter((day) => !known.includes(day)).sort();
      if (unknown.length > 0) throw new Error(`${name}: unknown day ${unknown.join(", ")}`);
    }
    for (const day of DAYS) {
      const starts = bands.filter((band) => band.days.has(day)).map((band) => band.starts);
      if (!starts.includes(0)) throw new Error(`${name}: nothing covers arrivals on ${day} from midnight`);
      if (new Set(starts).size !== starts.length) throw new Error(`${name}: two bands start at the same time on ${day}`);
    }
    this.name = name;
    this.bands = bands;
  }

  bandFor(stay: Stay): Band {
    const day = stay.weekday();
    const fits = this.bands.filter((band) => band.days.has(day) && band.starts <= stay.arrived);
    return fits.reduce((best, band) => (band.starts > best.starts ? band : best));
  }

  quote(stay: Stay): Quote {
    const band = this.bandFor(stay);
    return new Quote(this.name, band.name, band.rule.price(stay), band.rule.describe());
  }
}
```

The rules do not know their days, and the tariff does not know how to price. `quote` finds the band, asks its rule for the price and the description, and returns both as a `Quote` for the screen and the receipt. `band_for` never finds an empty list, because the constructor proved every day has a band from midnight.

### Rules as settings

The officer will not write Python, so prices arrive as data and become rule objects when loaded. Store *settings*, never code: code in a database cannot be reviewed or tested, and anyone who can edit the table can make the machine do anything.

A band's settings are a few fields: a name, the days, an optional start time, an hourly or a flat price, and optional free minutes and cap. One function turns the price fields into a rule and fixes the order of wrapping: base price innermost, then the cap, then the free period. The officer fills in fields; the order is decided once, in code, where it can be tested.

### Python
```python
RULE_KEYS = {"hourly", "flat", "cap", "free_minutes"}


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
    if "cap" in settings:
        rule = PriceCap(settings["cap"], rule)
    if settings.get("free_minutes", 0) > 0:
        rule = FreePeriod(settings["free_minutes"], rule)
    return rule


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
  let rule: Rule = hourly !== undefined ? new HourlyRate(hourly) : new FlatRate(flatPrice ?? 0);
  const cap = amounts.get("cap");
  if (cap !== undefined) rule = new PriceCap(cap, rule);
  const free = amounts.get("free_minutes") ?? 0;
  if (free > 0) rule = new FreePeriod(free, rule);
  return rule;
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

In Figure 2, read the diamonds as "holds": a tariff holds bands, a band holds one rule, and each wrapper holds the rule it wraps.

![Class diagram: TariffBook holds Tariffs, a Tariff holds Bands, each Band holds a Rule; HourlyRate, FlatRate, FreePeriod and PriceCap implement Rule, and the last two wrap a Rule](04-tariff-classes.svg)
<p align="center">Figure 2: choosing lives in Tariff, calculating lives in the Rule classes, and settings become objects in one builder</p>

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
class TariffBook {
  // Every tariff the car park has used, each with the date it started.
  private readonly versions: { startsOn: string; tariff: Tariff }[] = [];

  add(startsOn: string, tariff: Tariff): void {
    checkDate(startsOn);
    if (this.versions.some((version) => version.startsOn === startsOn)) {
      throw new Error(`a tariff already starts on ${startsOn}`);
    }
    this.versions.push({ startsOn, tariff });
    this.versions.sort((a, b) => (a.startsOn < b.startsOn ? -1 : 1));
  }

  inForce(on: string): Tariff {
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
<p align="center">Figure 3: each stay is priced by the tariff that was in force on the day it arrived</p>

Three hours from 11:00 on Friday 4 December cost 9.00 under the winter tariff. The same stay on Saturday 12 December costs 12.00 under the Christmas tariff, and on Sunday 27 December it is free again. A complaint in February about 12 December gets the Christmas tariff, its band and its terms, exactly as the machine saw them.

Decide three edges on purpose. A stay that crosses a change is priced by the tariff in force at arrival, like the evening band. A day before the first tariff is an error, not a free stay: a gap should fail loudly. And `add` should refuse a start date already past, since that rewrites history; it is left out here because it needs today's date, and Chapter 5 shows how to pass a clock in.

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
<p align="center">Figure 4: the same two adjustments in two orders give two different bills</p>

Rounding is part of the same decision. 10% of 12.34 is 1.234; `percent_off` rounds the discount to the nearest cent, half a cent going to the customer, so the resident pays 11.11. A voucher never takes a bill below zero, and as written, its unused part is lost. Whether it should be kept is a question for the council.

## When rules go wrong

Rule objects fail in their own ways.

**Boundaries.** Most pricing bugs sit at an edge: 20 minutes or 21, 17:59 or 18:00, the last day of one tariff or the first of the next. `free_first` uses "at most", so 20 minutes are free; if the signs say "under 20 minutes", the code is a minute wrong. Test both sides of every number.

**Rules with memory.** A rule should be a pure calculation. A rule with a counter inside, for "every hundredth car is free", counts separately on each exit machine and re-prices a disputed stay differently. Make history part of the input instead, such as a `visits_this_month` field on `Stay`.

**A longer stay that costs less.** Suppose the officer adds a flat 5.00 for anything over two hours. Two hours cost 6.00 and two hours and a minute cost 5.00, and regulars learn to wait a minute. A property test catches it: price every stay from 0 to 24 hours for each band and check the price never goes down. That is 1,441 prices per band, a moment's work.

**Choosing that leaks.** `if quote.tariff == "christmas market"` in the receipt printer means choosing has escaped its one place.

**Settings that load but mean something else.** A cap typed as 150 instead of 1500 loads happily, and every stay over 20 minutes costs 1.50. Have the admin screen warn about a cap below one hour's price, or a band nothing can reach. Warnings, not errors: the council might mean it.

## When not to bother

With one rule and no sign of a second, a plain method is best. Wait for the second rule. It will show you what really varies, and your guess beforehand is often wrong.

Here, a first guess might have been one rule per weekday; the evening rate then showed that arrival time matters too, which that design cannot express. An interface written before a second rule exists usually has the wrong signature. Waiting too long is the opposite mistake. The signs are the ones from the start of this chapter: one condition tested in two places, an `if` for one group of customers that changed the answer for another, and requests that begin "like the weekday one, but…".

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

## Extensions an interviewer might ask for

**"Blue badge holders park free."** That is a choice, so it goes where choices go. Add a `permit` field to `Stay`, and let the tariff check it before the bands: a blue badge stay gets `FlatRate(0)` and the band name "blue badge". No rule changes.

**"A lost ticket pays the day's maximum."** With no arrival time, the bands cannot price it. Give `Tariff` a `lost_ticket_quote(day)` that prices a 24-hour stay under each of that day's bands and takes the largest, so it follows the caps when they change.

**"Charging bays bill per kilowatt-hour too."** This is where `Stay` pays off. Add a `kwh` field defaulting to zero, an `EnergyRate` rule, and one combinator, `Sum(first, second)`, which adds two prices and joins two descriptions with "plus". Existing rules ignore `kwh`.

## How to test the design

Each rule is a pure calculation with a description, so its tests are rows: minutes in, cents and the exact `describe` sentence out, on both sides of every number. The tariff gets a table of stays to bands and prices, like the walkthrough; agree it with the officer, and start every complaint fix as a new row.

Test everything the builders refuse: an unknown key, both hourly and flat, a negative amount, fractional minutes, a day with no band from midnight, two bands starting together, an unknown day, a start of 25:00. Then the properties: for every band, prices are never negative, never above the cap, and never lower for a longer stay; and for every minute from 0 to 900, the `weekday` function and the weekday band agree. This chapter's code is checked exactly that way.

Before a tariff goes live, replay the past: price last month's stays under old and new tariffs, and report how many drivers pay more, how many less, and the largest change.

## Interview questions

**What is the difference between strategy and passing a function?**
In a language where functions are values, very little. Strategy is the *role*: an interchangeable calculation, chosen from outside, behind one interface. Use a class when the rule needs more than one method or must be saved or displayed.

**How is strategy different from the state pattern?**
The diagrams look alike: an object holds another and passes work to it. The difference is who changes it. A strategy is chosen from outside and never replaces itself; a state decides which state comes next, as Chapter 5, Things That Change State, shows.

**What principle does this follow?**
The *open/closed principle*: open to extension, since a new kind of rule is a new class, and closed to modification, since adding it leaves existing rules alone. The builder still gains a field; the aim is that changes land in one known place.

**Where would you keep tariffs in production?**
As versions, each a start date plus its settings. The admin screen runs `build_tariff` before saving. A started version is never edited; a correction is a new version.

**Why does a rule take a `Stay`, not separate arguments?**
So the interface survives new facts. When the evening rate needed the arrival time, only `Stay` changed, not every rule and caller.

## Try it

1. Add a rule that charges double on event days. Does it go inside or outside `at_most`?
2. Write the rules for a cinema: a base price, a student discount and an extra charge for 3D.
3. A car is left for 50 hours. Write a wrapper that applies a cap to each 24-hour day instead of to the whole stay.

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
MINUTES_PER_DAY = 24 * 60

def per_day_cap(cap, rule):
    def price(minutes):
        days, rest = divmod(minutes, MINUTES_PER_DAY)
        return days * cap + min(cap, rule(rest))
    return price

long_stay = per_day_cap(1500, weekday)
```

### TypeScript
```typescript
const MINUTES_PER_DAY = 24 * 60;

const perDayCap = (cap: number, rule: PriceRule): PriceRule => (minutes) => {
  const days = Math.floor(minutes / MINUTES_PER_DAY);
  return days * cap + Math.min(cap, rule(minutes % MINUTES_PER_DAY));
};

const longStay = perDayCap(1500, weekday);
```

Fifty hours at weekday prices is two days at 15.00 plus two hours at 6.00: 36.00. Exactly 24 hours costs 15.00. Show the council one edge: 24 hours and 10 minutes also costs 15.00, because the extra minutes fall in the free period. If that is not wanted, price the remainder with a rule that has no free period.

## Summary

Find the part that varies and give it a shape: a stay goes in, a price comes out. Rules are small functions or objects of that shape, and wrappers add one idea each, such as a free period or a cap. Move to small classes behind one interface when a rule needs a description or to be saved, keeping `price` and `describe` together. Give rules one value holding everything about the request.

Keep choosing apart from calculating, in one place that checks itself. Let non-programmers change prices through settings built into rules in a fixed, tested order, never through code. Keep old tariffs with their start dates. Agree the order of discounts and the rounding with an example. Test both sides of every boundary, check properties such as "a longer stay never costs less", and wait for the second real rule before building any of it.
