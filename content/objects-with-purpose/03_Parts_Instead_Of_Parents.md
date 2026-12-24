# 03. Parts Instead of Parents

Inheritance looks like the natural way to share code, because it is the feature that object-oriented languages are famous for. It works in a few cases and causes lasting trouble in many others.

This chapter shows why, and what to do instead. You will watch a small class hierarchy grow out of control, replace it with parts, and turn the menu into data that a café manager can edit without a programmer. You will see two quieter ways inheritance breaks, one where a subclass surprises its callers and one where a parent's change silently breaks its child, and you will learn a test for the cases where inheritance really is the right tool. Then parts are put under pressure themselves: parts that affect each other, parts inside parts, parts that expire, parts that fail, and designs with far too many of them.

## How to read this chapter

| Part | Sections | What you get |
| --- | --- | --- |
| The idea | from the café to "The menu is data" | why hierarchies multiply, and the design that replaces them |
| Quiet failures | the next two sections | what a subclass may and may not change, and two short programs that search for trouble |
| Growth | versions two to six, and their cost | sizes, allergens, a barista's screen, interval sets and an empty milk carton, added to one design |
| Other pressures | cheese cellars, an escape room, an orchestra's lorry, a village fire engine, nine libraries | parts that wrap, parts with abilities, parts inside parts, parts with dates, parts that look upwards |
| Repair | the seed library's packets | getting from a class tree to parts without breaking the people who use it |
| Running it | from "Two parts, one promise" to the clinic | errors, threads, ownership, storage, and six short broken programs |
| Judgement | from "Choosing between them" to the end | when to inherit, when parts hurt, tests, two mock interviews, questions and exercises |

On a first reading, take the idea, the quiet failures and versions two and three, then try the first four exercises. On a second, read the five designs under other pressures, one at a sitting; each stands alone. The night before an interview, read "Eight ways to have a part", "Choosing between them", the second mock interview and the questions.

The code is in Python and TypeScript, and it runs. Shops, stations, plants, prices and incidents are invented.

## The café and its drinks

**Interviewer:** The café in a theatre foyer wants a till that builds drink orders and prices them.
**Candidate:** What can a customer choose?
**Interviewer:** A drink, such as tea, a latte or hot chocolate. Then a milk, extras such as an extra shot or a syrup, and whether it comes over ice.
**Candidate:** Can every drink have every extra?
**Interviewer:** No. Hot chocolate never gets a shot of coffee, and tea is never served over ice.
**Candidate:** Any limits on how many?
**Interviewer:** One milk. At most three extra shots. One "over ice".
**Candidate:** How are drinks priced?
**Interviewer:** Each drink has a price, and each extra adds its own. Oat milk is 40 pence, a shot is 60.
**Candidate:** How often does the menu change?
**Interviewer:** Every season. New syrups in winter, more iced drinks in summer.
**Candidate:** Who changes it?
**Interviewer:** The manager. Not a programmer.

Two answers matter more than the rest. The menu changes every season, so anything that needs a code change for a new syrup will be a burden four times a year. And the person changing it is not a programmer, so the menu must be data, not classes.

The use cases are: *build a drink* from the customer's choices, refusing combinations the café does not serve; *price it*; *print a label* for the cup, such as "latte + oat milk + extra shot"; *keep a running tab* for a table during the interval; and *give loyalty stamps*, one per drink, with a free drink after eight.

## How it goes wrong

A café sells drinks. There is a `Drink` class, and then a `HotDrink` and an `IcedDrink`. Someone asks for oat milk, so there is an `OatMilkHotDrink`. Then extra shots arrive. With two temperatures, three milks and an optional shot, you are heading for twelve classes that hardly differ.

Here is how the first few of those classes look in practice.

### Python
```python
class Beverage:
    def __init__(self, name, price):
        self.name = name
        self.price = price

    def total(self):
        return self.price

    def label(self):
        return self.name


class IcedBeverage(Beverage):
    def total(self):
        return super().total() + 30

    def label(self):
        return super().label() + " over ice"


class OatBeverage(Beverage):
    def total(self):
        return super().total() + 40

    def label(self):
        return super().label() + " with oat milk"


class OatIcedBeverage(IcedBeverage):
    def total(self):
        return super().total() + 40  # copied from OatBeverage

    def label(self):
        return super().label() + " with oat milk"  # copied again
```

### TypeScript
```typescript
class Beverage {
  readonly name: string;
  readonly price: number;

  constructor(name: string, price: number) {
    this.name = name;
    this.price = price;
  }

  total(): number {
    return this.price;
  }

  label(): string {
    return this.name;
  }
}

class IcedBeverage extends Beverage {
  total(): number {
    return super.total() + 30;
  }

  label(): string {
    return super.label() + " over ice";
  }
}

class OatBeverage extends Beverage {
  total(): number {
    return super.total() + 40;
  }

  label(): string {
    return super.label() + " with oat milk";
  }
}

class OatIcedBeverage extends IcedBeverage {
  total(): number {
    return super.total() + 40; // copied from OatBeverage
  }

  label(): string {
    return super.label() + " with oat milk"; // copied again
  }
}
```

`OatIcedBeverage` has to choose one parent. It picks `IcedBeverage`, so the oat-milk code must be copied from `OatBeverage`. When oat milk goes up to 45 pence, someone must remember to change it in two places, then four, then eight. And a latte over ice with oat milk costs 380 + 30 + 40 = 450 pence only if every copy was updated.

The problem is that inheritance gives each class one parent, while real things vary in several directions at once.

The growth is not linear. Each new kind of choice *multiplies* the number of classes, because a class is needed for every combination. With parts, each new option *adds* one value.

| Choices offered for one drink | Classes, one per combination | Parts, one per option |
| --- | --- | --- |
| hot or iced | 2 | 2 |
| and three milks (dairy, oat, soy) | 6 | 5 |
| and an optional extra shot | 12 | 7 |
| and three syrup choices (none, vanilla, hazelnut) | 36 | 10 |
| and three sizes | 108 | 13 |

Multiply the last row by four drinks on the menu and the class count passes four hundred. Nobody writes four hundred classes, of course. What happens in practice is worse: the hierarchy stops growing at a dozen classes, and the remaining combinations are handled by flags and `if` statements bolted onto the classes that exist, so the code ends up with both the cost of inheritance and the cost of conditionals.

![An inheritance tree that multiplies, next to a drink holding a list of extras](03-class-explosion.svg)
<p align="center">Figure 1: with parents, every combination needs a class; with parts, every option is one value</p>

## When a class has two parents

A Python programmer will object at this point. Python lets a class have several parents, so nothing needs to be copied.

```python
class OatThenIced(OatBeverage, IcedBeverage):
    """No line is copied: super() walks along a line of classes, not up a tree."""
```

It works. `OatThenIced("latte", 380).total()` is 450, and the label is "latte over ice with oat milk". The interesting question is how, because `OatBeverage` was written before `IcedBeverage` and knows nothing about it, and yet its `super().total()` has just added the ice.

The explanation is that `super()` does not mean "my parent". Python arranges all the ancestors of a class in a single line, called the *method resolution order*, in which every class stands before its own parents and parents keep the order in which they were listed. `super()` means "the next class in the line", and the line belongs to the *object's* class, not to the class in which the word `super` was written. For this class the line is `OatThenIced`, `OatBeverage`, `IcedBeverage`, `Beverage`, `object`.

![On the left the four classes drawn as a diamond; on the right the same classes in one line, with a call to total going down the line and 380, 410 and 450 coming back](03-one-line.svg)
<p align="center">Figure 2: the family is a diamond on paper and a line when it runs; each super() steps to the next in the line</p>

So the copying is gone. Look at what is left.

There is still a class for each combination. It has two lines instead of six, but there are still 108 of them for one drink, and somebody has to choose the class at the till.

A choice cannot be made twice. A latte with two extra shots would be `class DoubleShot(Shot, Shot)`, and Python refuses: `TypeError: duplicate base class Shot`.

Every class in the line must do its bit. If the author of `IcedBeverage` had written `return self.price + 30`, which is correct for everything he knew, the line would stop there. `Beverage.total` would not be reached, which here does no harm, and neither would any class that a later combination puts between the two, which would. The order of the parents matters too, and families that disagree about it cannot be combined. If one class lists `X, Y` as its parents and another lists `Y, X`, a class that inherits from both has no possible line, and Python says so: `Cannot create a consistent method resolution order (MRO) for bases X, Y`.

TypeScript and JavaScript allow one parent only, but classes are values there, so a function can take a class and return a new one that extends it. That is the usual way to write a *mixin*, a class meant to be mixed into others:

```typescript
type ClassOf<T> = new (...args: any[]) => T;

const iced = <B extends ClassOf<Beverage>>(Base: B) =>
  class extends Base {
    total(): number {
      return super.total() + 30;
    }
    label(): string {
      return super.label() + " over ice";
    }
  };

const withOatMilk = <B extends ClassOf<Beverage>>(Base: B) =>
  class extends Base {
    total(): number {
      return super.total() + 40;
    }
    label(): string {
      return super.label() + " with oat milk";
    }
  };

const OatThenIced = withOatMilk(iced(Beverage));
```

This version can do one thing that Python's cannot. A `shot` written in the same way could be applied twice, `shot(shot(Beverage))`, because each call makes a fresh class. It has the same remaining problem: a class for each combination, now with no name in the error messages.

Both forms are inheritance made to behave like a list. The line of classes *is* a list, with ice at one position and oat milk at another, only it is fixed when the program is written, cannot be saved to a database, and cannot be shown to the manager. If what you want is a list, use a list.

## Give it parts

Let a drink *have* a list of extras instead of *being* a special kind of drink. Each choice becomes a small value, and any combination works.

### Python
```python
from dataclasses import dataclass

@dataclass(frozen=True)
class Extra:
    name: str
    price: int

@dataclass(frozen=True)
class Drink:
    name: str
    price: int
    extras: tuple = ()

    def with_extra(self, extra):
        return Drink(self.name, self.price, (*self.extras, extra))

    def total(self):
        return self.price + sum(extra.price for extra in self.extras)

    def label(self):
        return " + ".join([self.name, *(extra.name for extra in self.extras)])
```

### TypeScript
```typescript
type Extra = Readonly<{ name: string; price: number }>;

class Drink {
  readonly name: string;
  readonly price: number;
  readonly extras: readonly Extra[];

  constructor(name: string, price: number, extras: readonly Extra[] = []) {
    this.name = name;
    this.price = price;
    this.extras = extras;
  }

  withExtra(extra: Extra): Drink {
    return new Drink(this.name, this.price, [...this.extras, extra]);
  }

  total(): number {
    return this.extras.reduce((sum, extra) => sum + extra.price, this.price);
  }

  label(): string {
    return [this.name, ...this.extras.map((extra) => extra.name)].join(" + ");
  }
}
```

A new syrup is now a line of data instead of a class. `with_extra` returns a new drink and leaves the old one alone, so a drink on the menu can be reused safely.

Walk through the code. `Extra` is a *value object*: it has no identity beyond its fields, so two extras with the same name and price are interchangeable, and it cannot change after it is made. `Drink` is a value too. It *has* a tuple of extras; this relationship is called *composition*, and in diagrams it is drawn as a line with a diamond on the owner's end. `total` asks each part for its price and adds them up; `label` asks each part for its name. Neither method knows how many kinds of extra exist, so adding a kind changes neither.

Making `with_extra` return a new drink is a deliberate choice. Suppose the menu holds a plain latte and the till adds oat milk to it in place. The next customer who orders a plain latte would get oat milk too. Because `Drink` is frozen and `with_extra` builds a new one, the menu's latte stays plain forever, and the same drink object can be shared by every order. The cost is a little copying: a drink with three extras is built four times on its way to the cup. For a till, that is nothing.

Trace the latte from before. `Drink("latte", 380)` has a total of 380. `with_extra(Extra("over ice", 30))` gives a new drink with one extra, total 410. `with_extra(Extra("oat milk", 40))` gives a third, total 450, label "latte + over ice + oat milk". The order of extras follows the order the barista pressed the buttons, which is also the order they appear on the cup label.

And two extra shots, which the diamond could not express, are two entries in the tuple.

## The menu is data

Parts solve the explosion, but the café also has rules: no shot in hot chocolate, no ice in tea, one milk, at most three shots. Where should those live?

Not in `Drink`. A drink does not know what the café serves this season; the menu does. So the rules go into a `Menu` that holds the drinks, the extras, the *kind* of each extra (milk, shot, sweetener, ice), which kinds each drink accepts, and how many of each kind one drink may have. The menu is the only way the till builds a drink, so every drink that reaches a cup has passed the rules.

### Python
```python
class Menu:
    LIMITS = {"milk": 1, "shot": 3, "ice": 1}  # kinds not listed have no limit

    def __init__(self):
        self._drinks = {}  # name -> (price, kinds of extra it accepts)
        self._extras = {}  # name -> (kind, Extra)

    def add_drink(self, name, price, accepts):
        self._drinks[name] = (price, frozenset(accepts))

    def add_extra(self, name, price, kind):
        self._extras[name] = (kind, Extra(name, price))

    def make(self, drink_name, *extra_names):
        if drink_name not in self._drinks:
            raise ValueError(f"{drink_name} is not on the menu")
        price, accepts = self._drinks[drink_name]
        drink, counts = Drink(drink_name, price), {}
        for name in extra_names:
            if name not in self._extras:
                raise ValueError(f"{name} is not on the menu")
            kind, extra = self._extras[name]
            if kind not in accepts:
                raise ValueError(f"{drink_name} cannot have {name}")
            counts[kind] = counts.get(kind, 0) + 1
            if counts[kind] > self.LIMITS.get(kind, counts[kind]):
                raise ValueError(f"too many {kind} choices for one {drink_name}")
            drink = drink.with_extra(extra)
        return drink


def foyer_menu():
    menu = Menu()
    menu.add_drink("tea", 300, accepts={"milk", "sweet"})
    menu.add_drink("latte", 380, accepts={"milk", "shot", "sweet", "ice"})
    menu.add_drink("hot chocolate", 350, accepts={"milk", "sweet", "ice"})
    menu.add_extra("oat milk", 40, kind="milk")
    menu.add_extra("soy milk", 30, kind="milk")
    menu.add_extra("extra shot", 60, kind="shot")
    menu.add_extra("vanilla syrup", 50, kind="sweet")
    menu.add_extra("honey", 60, kind="sweet")
    menu.add_extra("over ice", 30, kind="ice")
    return menu
```

### TypeScript
```typescript
class Menu {
  static readonly LIMITS: Readonly<Record<string, number>> = { milk: 1, shot: 3, ice: 1 };
  private readonly drinks = new Map<string, { price: number; accepts: ReadonlySet<string> }>();
  private readonly extras = new Map<string, { kind: string; extra: Extra }>();

  addDrink(name: string, price: number, accepts: string[]): void {
    this.drinks.set(name, { price, accepts: new Set(accepts) });
  }

  addExtra(name: string, price: number, kind: string): void {
    this.extras.set(name, { kind, extra: { name, price } });
  }

  make(drinkName: string, ...extraNames: string[]): Drink {
    const entry = this.drinks.get(drinkName);
    if (entry === undefined) throw new Error(`${drinkName} is not on the menu`);
    let drink = new Drink(drinkName, entry.price);
    const counts = new Map<string, number>();
    for (const name of extraNames) {
      const choice = this.extras.get(name);
      if (choice === undefined) throw new Error(`${name} is not on the menu`);
      if (!entry.accepts.has(choice.kind)) throw new Error(`${drinkName} cannot have ${name}`);
      const count = (counts.get(choice.kind) ?? 0) + 1;
      counts.set(choice.kind, count);
      if (count > (Menu.LIMITS[choice.kind] ?? Infinity)) {
        throw new Error(`too many ${choice.kind} choices for one ${drinkName}`);
      }
      drink = drink.withExtra(choice.extra);
    }
    return drink;
  }
}

function foyerMenu(): Menu {
  const menu = new Menu();
  menu.addDrink("tea", 300, ["milk", "sweet"]);
  menu.addDrink("latte", 380, ["milk", "shot", "sweet", "ice"]);
  menu.addDrink("hot chocolate", 350, ["milk", "sweet", "ice"]);
  menu.addExtra("oat milk", 40, "milk");
  menu.addExtra("soy milk", 30, "milk");
  menu.addExtra("extra shot", 60, "shot");
  menu.addExtra("vanilla syrup", 50, "sweet");
  menu.addExtra("honey", 60, "sweet");
  menu.addExtra("over ice", 30, "ice");
  return menu;
}
```

`foyer_menu` is written as code here so that the example runs, but every line in it is data: a name, a price, a kind. In the real till, the same lines would come from a file or a small admin screen that the manager fills in. When the winter menu adds gingerbread syrup, the manager adds one row, and no class, test or release is needed.

Figure 3 shows the result. Notice the multiplicities, the small numbers at the ends of each line: each drink has zero or more extras, and the menu holds both the drinks and the extras and the rules that join them.

![Class diagram: Menu holds drinks, extras and limits; a Drink has zero or more Extras](03-menu-parts.svg)
<p align="center">Figure 3: the menu owns the rules; drinks and extras are plain values</p>

### Walking through some orders

| Order | What `make` does | Result |
| --- | --- | --- |
| latte, oat milk, extra shot, over ice | each kind is accepted; counts are milk 1, shot 1, ice 1 | 380 + 40 + 60 + 30 = 510 pence, "latte + oat milk + extra shot + over ice" |
| tea, oat milk, honey | milk and sweet accepted | 300 + 40 + 60 = 400 pence |
| hot chocolate, extra shot | "shot" is not in hot chocolate's accepted kinds | refused: "hot chocolate cannot have extra shot" |
| tea, over ice | "ice" is not accepted for tea | refused |
| latte, oat milk, soy milk | milk count reaches 2, over the limit of 1 | refused: "too many milk choices for one latte" |
| latte, extra shot × 3 | shot count reaches 3, the limit | allowed: 380 + 180 = 560 pence |
| latte, extra shot × 4 | shot count reaches 4 | refused |
| latte, vanilla syrup, honey, vanilla syrup | "sweet" has no limit | allowed: 380 + 50 + 60 + 50 = 540 pence |
| flat white | not on the menu | refused: "flat white is not on the menu" |

Two edges are worth a second look. A drink with no extras is fine, and is simply the drink's own price. And when `make` refuses, it raises before returning anything, so a half-built drink never reaches the till. Because each `with_extra` builds a new value, there is nothing to roll back either: the partly built drink is just dropped.

## Two ways inheritance breaks quietly

The class explosion is loud: you can see it in the file list. Two other failures are quiet, and they are the ones that cost real money.

### A child that breaks its parent's promises

If you do want a subclass, ask whether it can stand in for its parent everywhere without surprising anyone.

A classic failure is a read-only list that inherits from a normal list and throws an error when you add to it. Code that accepts a list is entitled to add things, so the subclass breaks a promise its parent made. Sharing some code is not enough. The subclass has to keep every promise.

This rule is the *Liskov substitution principle*, named after Barbara Liskov, who described it in a conference talk in 1987; a paper with Jeannette Wing made it precise in 1994. Stated as a checklist, a subclass must not demand more than its parent (stronger preconditions), must not deliver less (weaker results), and must keep every invariant the parent keeps.

Here is the café's version of the mistake. Children's drinks must never contain coffee, and it looks natural to make them a special kind of drink.

#### Python
```python
class KidsDrink(Drink):
    def with_extra(self, extra):
        if extra.name == "extra shot":
            raise ValueError("no coffee in a children's drink")
        return KidsDrink(self.name, self.price, (*self.extras, extra))
```

#### TypeScript
```typescript
class KidsDrink extends Drink {
  withExtra(extra: Extra): Drink {
    if (extra.name === "extra shot") throw new Error("no coffee in a children's drink");
    return new KidsDrink(this.name, this.price, [...this.extras, extra]);
  }
}
```

`Drink.with_extra` promises: give me any extra and I return a drink that includes it. `KidsDrink.with_extra` demands more: any extra *except a shot*. Now picture the till's "make it a double" button, written last year for drinks in general. It calls `with_extra(shot)` on every drink in a round. For a round of four, it crashes on the third, leaving the first two already doubled. The button's author did nothing wrong; they relied on a promise that `Drink` made and `KidsDrink` broke.

The fix is not a cleverer subclass. The rule "no coffee for children" is a rule about which extras a drink accepts, and the menu already has a place for exactly that. A children's hot chocolate is added with `accepts={"milk", "sweet"}`, and the refusal happens in `Menu.make`, where every caller already expects refusals. Rules about what may be combined belong with the object that does the combining.

### A parent that breaks its child

The second quiet failure runs the other way. Here is a tab, a running bill for one table, and a loyalty version that inherits from it to reuse the bill and adds a stamp for every drink.

#### Python
```python
class Tab:
    """A running bill for one table."""

    def __init__(self):
        self._drinks = []

    def add(self, drink):
        self._drinks.append(drink)

    def add_round(self, drinks):
        for drink in drinks:
            self.add(drink)

    def total(self):
        return sum(drink.total() for drink in self._drinks)


class StampedTab(Tab):
    """Inherits the bill and adds a loyalty stamp for every drink."""

    def __init__(self):
        super().__init__()
        self.stamps = 0

    def add(self, drink):
        super().add(drink)
        self.stamps += 1
```

#### TypeScript
```typescript
interface Sellable {
  total(): number;
  label(): string;
}

class Tab {
  protected drinks: Sellable[] = [];

  add(drink: Sellable): void {
    this.drinks.push(drink);
  }

  addRound(drinks: readonly Sellable[]): void {
    for (const drink of drinks) this.add(drink);
  }

  total(): number {
    return this.drinks.reduce((sum, drink) => sum + drink.total(), 0);
  }
}

class StampedTab extends Tab {
  stamps = 0;

  add(drink: Sellable): void {
    super.add(drink);
    this.stamps += 1;
  }
}
```

Today it works. A round of three drinks gives three stamps, because `Tab.add_round` happens to call `self.add` for each drink, and `self.add` is the overridden one in `StampedTab`. But nothing in `Tab`'s public promises says `add_round` calls `add`. It is an internal detail.

Six months later, the person who looks after `Tab` makes a reasonable change for the next release, so that a round shows as one line on the receipt:

```text
    def add_round(self, drinks):
        self._drinks.extend(drinks)   # one step; no longer calls add()
```

Every test of `Tab` still passes. But `StampedTab` now gives no stamps for rounds. Regular customers who order by the round lose their free drinks, and nobody notices until one of them complains. The subclass broke without a single line of its own code changing.

![Two releases: in the first a round goes through add and earns stamps; in the second it bypasses add and earns none](03-fragile-base.svg)
<p align="center">Figure 4: the same subclass under two releases of its parent; the stamps depended on a detail the parent never promised</p>

This is called the *fragile base class* problem. A subclass that overrides methods depends not only on what its parent promises, but on how the parent calls its own methods internally. The parent's author cannot see those dependencies, because they live in other people's code, so every internal change is a gamble.

The fix is to hold the tab as a part, and the stamp card as another part, and to call only their public methods.

#### Python
```python
class StampCard:
    def __init__(self, stamps_for_free_drink=8):
        if stamps_for_free_drink < 1:
            raise ValueError("a free drink needs at least one stamp")
        self._needed = stamps_for_free_drink
        self.stamps = 0

    def stamp(self, count=1):
        if count < 0:
            raise ValueError("stamps cannot be taken away")
        self.stamps += count

    def free_drinks_earned(self):
        return self.stamps // self._needed


class LoyalTab:
    """A tab that also stamps a card. It holds both parts instead of extending Tab."""

    def __init__(self, card):
        self._tab = Tab()
        self._card = card

    def add(self, drink):
        self._tab.add(drink)
        self._card.stamp()

    def add_round(self, drinks):
        drinks = list(drinks)  # a generator can be read only once
        self._tab.add_round(drinks)
        self._card.stamp(len(drinks))

    def total(self):
        return self._tab.total()
```

#### TypeScript
```typescript
class StampCard {
  stamps = 0;
  private readonly needed: number;

  constructor(stampsForFreeDrink = 8) {
    if (stampsForFreeDrink < 1) throw new Error("a free drink needs at least one stamp");
    this.needed = stampsForFreeDrink;
  }

  stamp(count = 1): void {
    if (count < 0) throw new Error("stamps cannot be taken away");
    this.stamps += count;
  }

  freeDrinksEarned(): number {
    return Math.floor(this.stamps / this.needed);
  }
}

interface Stampable {
  stamp(count?: number): void;
}

class LoyalTab {
  private readonly tab = new Tab();
  private readonly card: Stampable;

  constructor(card: Stampable) {
    this.card = card;
  }

  add(drink: Sellable): void {
    this.tab.add(drink);
    this.card.stamp();
  }

  addRound(drinks: readonly Sellable[]): void {
    this.tab.addRound(drinks);
    this.card.stamp(drinks.length);
  }

  total(): number {
    return this.tab.total();
  }
}
```

`LoyalTab` relies on exactly two promises: `add_round` adds every drink to the bill, and `stamp(n)` adds `n` stamps. Whether `Tab` loops or extends is no longer its business. Passing work on to a part like this is called *delegation*.

Delegation has an honest cost: forwarding methods. `total` exists in `LoyalTab` only to pass the call on. With three methods that is nothing; with thirty it is tedious, and it is a sign the outer class is trying to *be* the inner one instead of *using* it. Often the better answer is to forward less. The till could hold a `Tab` and a `StampCard` side by side and tell both, and then no forwarding is needed at all.

The card being a separate object has another benefit. A regular customer's card can now outlive any one tab and follow them from visit to visit. With `StampedTab`, the stamps lived inside the tab and vanished when the bill was paid, a design decision nobody actually made.

### Sixteen days without stamps

How long can such a failure stay unseen? Here is one, invented, told in the order in which people learned of it.

| When | What happened |
| --- | --- |
| Tue 3 March | The new release goes out. Receipts show a round as one line. Every test passes, and the staff like the shorter receipts. |
| Wed 4 to Sun 8 March | The weekly report shows 212 stamps, against 540 the week before. Nobody reads it. It is sent as an attachment. |
| Thu 12 March | A regular asks why her card says five. The barista believes that she has miscounted, and adds three by hand. |
| Mon 16 March | The manager sees that hardly any free drinks were claimed this month. She believes that the winter offer has stopped interesting people, and plans a new poster. |
| Thu 19 March | The quiz team, who come weekly and buy by the round, compare their cards. All four stopped on the same evening. |
| Thu 19 March | A programmer reads the change log of the till's own code since February. There is nothing in it about stamps. The search moves on to the network, and takes the rest of the day. |
| Fri 20 March | Somebody runs last month's till beside this month's, sells a round of three to each, and looks at the cards. |

Three explanations were believed on the way: a customer's bad memory, a tired offer, the network. Each fitted what was visible at the time. The one place where nobody could find the cause was the code that had failed, since `StampedTab` had not been touched for a year.

The repair took an hour. What took longer was the question of whom the café owed, and here the shorter receipts had a second price. A round was now stored as one line without its drinks, so for sixteen days there was no way to say how many stamps each card had missed. The café gave everybody four.

Afterwards the till gained one test, "a round of three gives three stamps", run against whatever object the shop is really using. And the report gained one sentence at the top: stamps given per drink sold. That ratio is 1.0 in any week, quiet or busy, so a value of 0.4 needs no comparison with last week to look wrong.

## May the child stand in?

The substitution rule is easy to nod at and hard to apply. Here are eight subclasses. For each, decide whether code written for the parent could be handed the child, before you read the verdict.

**1. A timer that counts in tenths.** `Timer.seconds_left()` promises a whole number of seconds, rounded down. `FineTimer` returns 12.4. *No.* A caller may use the result to index a list of twelve pictures. Returning something outside the promised range is delivering less, even if it is more precise.

**2. A shelf that accepts more.** `Shelf.put(book)` accepts books up to 30 cm and refuses others. `TallShelf.put` accepts up to 45 cm. *Yes.* Whoever kept to the parent's limit is served as before. A child may demand less.

**3. A notebook that sorts itself.** `Notebook.add(line)` puts a line at the end, and `lines()` returns them in the order written. `SortedNotebook` keeps them alphabetical. *No*, if the order is promised; *yes*, if the parent only ever said that every line comes back. The code can be the same in both cases. The verdict depends on the promise, so a parent whose promises are unwritten cannot be judged at all.

**4. A postcard with a different refusal.** `Postcard.send(address)` raises `BadAddress` when it cannot be delivered. `AirPostcard.send` can also raise `NoFlights`. *No.* The callers have a handler for the first error and none for the second. A child may raise the parent's errors, or narrower kinds of them, and nothing else. Making `NoFlights` a kind of `BadAddress` would satisfy the rule and tell a lie.

**5. A badge whose name can change.** `Badge` is made with a name and has no method to change it. `EditableBadge` adds `rename`. *No*, and this is the surprising one, since nothing was overridden. Whoever holds a `Badge` may rely on its never changing: it can be a key in a dictionary, or be shared by two threads without a lock. An added method that permits a change that the parent ruled out breaks a promise too. Liskov and Wing called this kind of promise a *history* constraint, because it is about how an object may change over its life.

**6. A slow door.** `Door.open()` returns when the door is open. `HeavyDoor.open()` does the same and takes nine seconds. *It depends on whether time was part of the promise*, and usually nobody has said. If the caller holds a lock while the door opens, nine seconds is a failure like any other.

**7. A register that also writes a log.** `LoggedRegister.sell` does what `Register.sell` does and adds a line to a file. *Yes*, until the disk is full. Then `sell` raises an error that no register raised before, and we are back at number 4. An addition must not be able to fail in a way that the caller can see.

**8. A ticket for two.** `Ticket.admits()` returns 1, and a `PairTicket` returns 2. The parent's description says "how many people this ticket lets in". *Yes.* It would be *no* if the description said "always 1", or if the gate counted tickets and not people, as many gates do. When you find yourself saying "but nobody would rely on that", search the callers.

The verdicts have a pattern. What a child takes in may be wider than what its parent takes, and what it gives back may be narrower, as long as it is still inside what was promised. And reading the child alone never settles it: three of the eight turned on what the parent's description says or leaves out.

### Let a program look for the surprise

Part of the question can be handed to a machine. Make a parent and a child, do the same things to both, and compare the answers. Trying every short run of calls, shortest first, has the pleasant effect that the first difference found is also the simplest one to read.

#### Python
```python
from itertools import product as runs_of


def first_surprise(parent, child, calls, longest=3):
    """The shortest run of calls that a child answers differently from its parent, or None.

    `parent` and `child` make a new object each time. `calls` maps words to functions of that object.
    """
    def answers(make, run):
        thing, given = make(), []
        for name in run:
            try:
                given.append(calls[name](thing))
            except Exception as error:
                given.append(f"{type(error).__name__}: {error}")
        return given

    for length in range(1, longest + 1):
        for run in runs_of(calls, repeat=length):
            expected, got = answers(parent, run), answers(child, run)
            if expected != got:
                return run, expected[-1], got[-1]
    return None
```

#### TypeScript
```typescript
type Calls<T> = Readonly<Record<string, (thing: T) => unknown>>;
type Surprise = Readonly<{ run: readonly string[]; expected: unknown; got: unknown }>;

function firstSurprise<T>(parent: () => T, child: () => T, calls: Calls<T>, longest = 3): Surprise | null {
  // The shortest run of calls that a child answers differently from its parent, or null.
  // `parent` and `child` make a new object each time. `calls` maps words to functions of that object.
  const answers = (make: () => T, run: readonly string[]): unknown[] => {
    const thing = make();
    return run.map((name) => {
      try {
        return calls[name](thing) ?? null;
      } catch (error) {
        return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
      }
    });
  };
  let runs: string[][] = [[]];
  for (let length = 1; length <= longest; length++) {
    runs = runs.flatMap((run) => Object.keys(calls).map((name) => [...run, name]));
    for (const run of runs) {
      const [expected, got] = [answers(parent, run), answers(child, run)];
      if (JSON.stringify(expected) !== JSON.stringify(got)) return { run, expected: expected.at(-1), got: got.at(-1) };
    }
  }
  return null;
}
```

A call that raises an error counts as an answer too, with the kind of error and its words. Here is the till's "make it a double" button, tried on both kinds of drink:

```text
calls: "total", "add oat milk", "make it a double"
Drink against KidsDrink        ("make it a double",)
                               expected 410, got "ValueError: no coffee in a children's drink"
```

One call is enough. For the tab, the calls are "add a tea", "add a round of two" and "total":

```text
Tab against StampedTab         None, after all 1,092 runs of up to six calls
```

That is worth a pause. `StampedTab` is an excellent substitute for `Tab`: no caller of `Tab` can ever be surprised by it. It was the *other* direction that failed. And if you put the parent's new release into the experiment, the answer is still `None`, because the program only asks what callers of the parent can see, and they never see stamps. The two quiet failures are independent. A child can keep every promise and break tomorrow, and a child can break a promise today with a parent that never changes.

The program has two blind spots of its own. It compares what the parent *does*, not what it *promises*, so it will complain about the sorted notebook even if nobody promised an order; which calls you give it, and what you let them return, is where the promise goes in. And it tries short runs only, over the calls that you thought of. An empty result means that no surprise was found in 1,092 runs. It is not a proof.

### Let another program look for the gamble

The second failure cannot be seen by running anything, since today everything works. It can be seen by *reading*, and reading of this kind is work for a machine. The dangerous pattern has a precise shape: a child overrides a method, and an ancestor calls that method on itself.

```python
import ast


def risky_overrides(source):
    """Every method that a child overrides and one of its ancestors calls on itself.

    Returns (child, method, ancestor, the ancestor's method that makes the call).
    """
    classes = {node.name: node for node in ast.walk(ast.parse(source)) if isinstance(node, ast.ClassDef)}
    methods = {name: {item.name: item for item in node.body if isinstance(item, ast.FunctionDef)}
               for name, node in classes.items()}

    def ancestors(name, below=()):
        for base in classes[name].bases:
            if isinstance(base, ast.Name) and base.id in classes and base.id not in (*below, name):
                yield base.id
                yield from ancestors(base.id, (*below, name))

    def calls_on_self(function):
        return {node.func.attr for node in ast.walk(function)
                if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute)
                and isinstance(node.func.value, ast.Name) and node.func.value.id == "self"}

    return sorted({(child, called, parent, caller)
                   for child in classes for parent in ancestors(child)
                   for caller, function in methods[parent].items()
                   for called in calls_on_self(function) & methods[child].keys()})
```

Python's `ast` module turns a source file into a tree of its statements, and the function walks through it three times: which methods has each class, who are its ancestors, and what does each ancestor call on `self`. Given all the Python code in this chapter, it finds eight places, in three groups: one from this section, one from a refactoring that comes later, and one from a class that was designed for the purpose.

| Child and method | Called by | Verdict |
| --- | --- | --- |
| `StampedTab.add` | `Tab.add_round` | an accident; it cost sixteen days of stamps |
| `top`, `middle` or `bottom` in five seed packets, six places | `Packet.text` | meant as hooks, and nobody wrote that down |
| `Pennant.cuts` | `CuttingJob.run` | fine: the parent promises when it calls it |

The program cannot tell the three verdicts apart. It produces a list for a person to read, and the question to ask of each entry is always the same: is this call a promise, and where is it written? In a program with four hundred classes, such a list is an afternoon's reading, and it is the best map of a hierarchy's weak points that you can get for less than thirty lines of code. It sees one file at a time, and only calls written as `self.name(...)`. TypeScript code can be searched in the same way with the compiler's own parser.

## Version two: sizes, and what is usual

The café's next season brings the first change that is not simply another row.

**Manager:** From October we sell three sizes. Small is 30 pence less, large is 50 more.
**Programmer:** Must a customer choose one?
**Manager:** Every drink has a size. But if they say nothing, it's a regular. Nobody should have to press "regular" two hundred times a night.
**Programmer:** Is it the same with milk? A latte has milk in it even if nobody mentions it.
**Manager:** Exactly. Dairy, unless they ask for something else. And I want the mocha back: a latte with chocolate syrup, 4.20.

A size looks like an extra of a new kind, and it has three properties that no extra had before. It is *required*, it has a *usual* value, and it can have a negative price.

The first menu cannot say any of this. Its limits are written into the class, as `LIMITS`, so they are the same for every season and can be changed only by a programmer. And there is no moment at which the list is finished, since `add_drink` and `add_extra` can be called at any time, so nobody can ask whether the list as a whole makes sense. The second edition takes the whole list at once, checks it, and never changes afterwards. A new season is a new object.

### Python
```python
@dataclass(frozen=True)
class HowMany:
    """How many choices of one kind a drink must have and may have."""
    at_least: int = 0
    at_most: int | None = None  # None means no limit

    def complaint(self, kind, count):
        if count < self.at_least:
            return f"choose a {kind}"
        if self.at_most is not None and count > self.at_most:
            return f"too many {kind} choices"
        return None


@dataclass(frozen=True)
class Option:
    """One line of the season's list. It has a name and a price, so a Drink can hold it."""
    name: str
    price: int
    kind: str
    contains: frozenset | None = None  # version three
    steps: tuple = ()                  # version four


@dataclass(frozen=True)
class Base:
    """A drink as the list describes it, before the customer has chosen anything."""
    name: str
    price: int
    accepts: frozenset                 # kinds of option
    usual: tuple = ()                  # names of the options it comes with
    kind: str = "coffee"               # version four
    contains: frozenset | None = None  # version three
    steps: tuple = ()                  # version four


class SeasonMenu:
    """The second edition. The whole list arrives at once, is checked once and never changes."""

    def __init__(self, bases, options, counts):
        self._bases = {base.name: base for base in bases}
        self._options = {option.name: option for option in options}
        self._counts = dict(counts)  # kind -> HowMany; a kind that is not listed has no limit
        if len(self._bases) < len(bases) or len(self._options) < len(options):
            raise ValueError("a name appears twice on the list")
        for option in options:
            if option.price < 0 and not self._only_one(option.kind):
                raise ValueError(f"{option.name} has a price below zero and could be added again and again")
        for base in bases:
            self.make(base.name)  # it must be possible to order it and say nothing more
            lowest = [min([0, *(o.price for o in options if o.kind == kind)]) for kind in base.accepts]
            if base.price + sum(lowest) < 0:
                raise ValueError(f"a {base.name} could cost less than nothing")

    def make(self, drink_name, *option_names):
        base = self._base(drink_name)
        chosen = [self._option(name) for name in option_names]
        replaced = {option.kind for option in chosen if self._only_one(option.kind)}
        usual = [self._option(name) for name in base.usual]
        parts = [option for option in usual if option.kind not in replaced] + chosen
        for option in parts:
            if option.kind not in base.accepts:
                raise ValueError(f"{drink_name} cannot have {option.name}")
        for kind in sorted(base.accepts):
            count = sum(option.kind == kind for option in parts)
            complaint = self._counts.get(kind, HowMany()).complaint(kind, count)
            if complaint:
                raise ValueError(f"{drink_name}: {complaint}")
        return Drink(base.name, base.price, tuple(parts))

    def short_label(self, drink):
        """The label without what everybody expects: "latte + large", not "latte + large + dairy milk"."""
        expected, words = list(self._base(drink.name).usual), [drink.name]
        for part in drink.extras:
            if part.name in expected:
                expected.remove(part.name)
            else:
                words.append(part.name)
        return " + ".join(words)

    def parts_of(self, drink):
        """The drink itself and everything chosen for it, as the list describes them."""
        return [self._base(drink.name), *(self._option(extra.name) for extra in drink.extras)]

    def others_like(self, option_name):
        """The other options of the same kind, cheapest first (version six)."""
        option = self._option(option_name)
        same = [o for o in self._options.values() if o.kind == option.kind and o is not option]
        return [o.name for o in sorted(same, key=lambda o: o.price)]

    def _base(self, name):
        if name not in self._bases:
            raise ValueError(f"{name} is not on the menu")
        return self._bases[name]

    def _option(self, name):
        if name not in self._options:
            raise ValueError(f"{name} is not on the menu")
        return self._options[name]

    def _only_one(self, kind):
        return self._counts.get(kind, HowMany()).at_most == 1
```

### TypeScript
```typescript
type HowMany = Readonly<{ atLeast?: number; atMost?: number }>; // what is left out is 0, or no limit

function complaint(rule: HowMany, kind: string, count: number): string | null {
  if (count < (rule.atLeast ?? 0)) return `choose a ${kind}`;
  if (count > (rule.atMost ?? Infinity)) return `too many ${kind} choices`;
  return null;
}

type Contents = ReadonlySet<string> | null; // null: nobody has said

// One line of the season's list. It has a name and a price, so a Drink can hold it.
type Option = Extra & Readonly<{ kind: string; contains: Contents; steps: readonly Step[] }>;

// A drink as the list describes it, before the customer has chosen anything.
type Base = Readonly<{
  name: string;
  price: number;
  accepts: ReadonlySet<string>; // kinds of option
  usual: readonly string[]; // names of the options it comes with
  kind: string; // version four
  contains: Contents; // version three
  steps: readonly Step[]; // version four
}>;

class SeasonMenu {
  // The second edition. The whole list arrives at once, is checked once and never changes.
  private readonly bases: ReadonlyMap<string, Base>;
  private readonly options: ReadonlyMap<string, Option>;
  private readonly counts: ReadonlyMap<string, HowMany>; // a kind that is not listed has no limit

  constructor(bases: readonly Base[], options: readonly Option[], counts: Readonly<Record<string, HowMany>>) {
    this.bases = new Map(bases.map((base) => [base.name, base]));
    this.options = new Map(options.map((option) => [option.name, option]));
    this.counts = new Map(Object.entries(counts));
    if (this.bases.size < bases.length || this.options.size < options.length) {
      throw new Error("a name appears twice on the list");
    }
    for (const { name, price, kind } of options) {
      if (price < 0 && !this.onlyOne(kind)) throw new Error(`${name} has a price below zero and could be added again and again`);
    }
    for (const base of bases) {
      this.make(base.name); // it must be possible to order it and say nothing more
      const lowest = [...base.accepts].map((kind) => Math.min(0, ...options.filter((o) => o.kind === kind).map((o) => o.price)));
      if (base.price + lowest.reduce((a, b) => a + b, 0) < 0) throw new Error(`a ${base.name} could cost less than nothing`);
    }
  }

  make(drinkName: string, ...optionNames: string[]): Drink {
    const base = this.base(drinkName);
    const chosen = optionNames.map((name) => this.option(name));
    const replaced = new Set(chosen.map((option) => option.kind).filter((kind) => this.onlyOne(kind)));
    const usual = base.usual.map((name) => this.option(name));
    const parts = [...usual.filter((option) => !replaced.has(option.kind)), ...chosen];
    const foreign = parts.find((option) => !base.accepts.has(option.kind));
    if (foreign !== undefined) throw new Error(`${drinkName} cannot have ${foreign.name}`);
    for (const kind of [...base.accepts].sort()) {
      const count = parts.filter((option) => option.kind === kind).length;
      const problem = complaint(this.counts.get(kind) ?? {}, kind, count);
      if (problem !== null) throw new Error(`${drinkName}: ${problem}`);
    }
    return new Drink(base.name, base.price, parts);
  }

  shortLabel(drink: Drink): string {
    // The label without what everybody expects: "latte + large", not "latte + large + dairy milk".
    const expected = [...this.base(drink.name).usual];
    const words = [drink.name];
    for (const { name } of drink.extras) {
      const at = expected.indexOf(name);
      if (at === -1) words.push(name);
      else expected.splice(at, 1);
    }
    return words.join(" + ");
  }

  partsOf(drink: Drink): (Base | Option)[] {
    // The drink itself and everything chosen for it, as the list describes them.
    return [this.base(drink.name), ...drink.extras.map((extra) => this.option(extra.name))];
  }

  othersLike(optionName: string): string[] {
    // The other options of the same kind, cheapest first (version six).
    const option = this.option(optionName);
    const same = [...this.options.values()].filter((o) => o.kind === option.kind && o !== option);
    return same.sort((a, b) => a.price - b.price).map((o) => o.name);
  }

  private base(name: string): Base {
    const base = this.bases.get(name);
    if (base === undefined) throw new Error(`${name} is not on the menu`);
    return base;
  }

  private option(name: string): Option {
    const option = this.options.get(name);
    if (option === undefined) throw new Error(`${name} is not on the menu`);
    return option;
  }

  private onlyOne(kind: string): boolean {
    return this.counts.get(kind)?.atMost === 1;
  }
}
```

`HowMany` turns the limits into data. `Option` is the old extra with a kind of its own, and since it has a name and a price, a `Drink` can hold it. `Drink` has not changed and will not change again in this chapter.

The new idea is `usual`: the options that a drink comes with. `make` starts from them, and an option that the customer chooses *replaces* the usual one of the same kind. An oat latte has oat milk instead of dairy, not as well.

That sentence was wrong in the first draft. Try it on the mocha, whose usual options are a regular cup, dairy milk and chocolate syrup. A customer adds vanilla. Vanilla is of the kind "sweet", and so is chocolate, so the vanilla replaced it, and the mocha was served without chocolate. Whether a choice replaces or adds is a property of the kind. Where there is room for one, choosing means replacing. Where there is room for several, choosing means adding. The menu already knew which is which, from `at_most`, and only had to look.

| Order | Total | On the cup |
| --- | --- | --- |
| mocha | 370 + 0 + 0 + 50 = 420 | mocha |
| mocha, vanilla syrup | 470 | mocha + vanilla syrup |
| mocha, large, oat milk | 510 | mocha + large + oat milk |
| mocha, chocolate syrup | 470 | mocha + chocolate syrup |
| latte, large, small | refused | latte: too many size choices |

The label leaves out what everybody expects, and only the menu can know what that is. `short_label` strikes out each usual option *once*, so the last mocha, with chocolate syrup twice, still says so. A label that left out every part with a usual name would have charged for the second syrup and never told the barista.

The check of the whole list has two parts. Each drink is made once with no choices, so the manager learns on the day she types the list, and not from a customer, that tea has no usual size. And no drink may cost less than nothing. For that, the constructor adds up the lowest price of each kind that a drink accepts, and it refuses a negative price on anything that could be ordered again and again: a syrup at minus 10 pence, added forty times, would empty the till.

One request needed no code. "I don't want any milk" cannot be said, because leaving milk out means dairy. The manager solved it herself, with an option called "no milk", of the kind "milk", at 0.

## Version three: what is in the cup

**Manager:** People with allergies ask what is in a drink, and the staff guess. The label should say.
**Programmer:** Say what, exactly?
**Manager:** Milk, soya, oats, nuts. If it's in the cup, it's on the label.

It is tempting to treat this as `total` again: each part brings something, and the drink adds it up. That is right, and the interesting word is "adds". Prices are summed. Contents are not; milk and milk is milk. Each fact about a whole has its own way of being put together from the parts, and each needs three decisions, not one.

| Fact about the drink | How two parts combine | Nothing chosen | One part has not said |
| --- | --- | --- | --- |
| price | add them | 0 | refuse the list |
| contains | everything that either contains | nothing | cannot tell |
| suitable for vegans | only if both are | yes | cannot tell |
| milligrams of caffeine | add them | 0 | "at least 80" |
| served cold | if either says so | hot | the barista asks |

The third column is easy to skip and always comes up, since the smallest drink has no options. The last column is where designs go wrong. Suppose `contains` had an empty set as its default. In November somebody adds gingerbread syrup, does not know what is in it, and leaves the box blank. The label now reads "contains: milk". It does not say that nobody looked. An empty set claims "nothing to avoid", and a blank box claims nothing at all, so they need different values.

### Python
```python
def contents(parts):
    """What is in the cup that somebody may need to avoid. None when one of the parts has not said."""
    said = [part.contains for part in parts]
    return None if None in said else frozenset().union(*said)
```

### TypeScript
```typescript
function contents(parts: readonly { contains: Contents }[]): Contents {
  // What is in the cup that somebody may need to avoid. null when one of the parts has not said.
  const all = new Set<string>();
  for (const { contains } of parts) {
    if (contains === null) return null;
    for (const thing of contains) all.add(thing);
  }
  return all;
}
```

`None` means that nobody has said, and it spreads: one part that has not said makes the whole answer unknown. Four lines, and `make`, `total` and the drinks themselves have not been touched.

| Drink | Label |
| --- | --- |
| latte | contains milk |
| latte, oat milk | contains oats |
| hot chocolate, oat milk | contains milk, oats |
| latte, gingerbread syrup | please ask: not all ingredients are known |

![A grid of the parts of three drinks, with the price of each part and what it contains; the bottom row of each drink adds the prices and merges the contents, and gingerbread's question mark makes the whole answer a question mark](03-in-the-cup.svg)
<p align="center">Figure 5: the same parts, two ways of combining; prices add up, contents merge, and one unknown makes the merged answer unknown</p>

Look at the third row. A customer who avoids milk orders a hot chocolate with oat milk, and the label warns her, because the chocolate *powder* contains milk. Nobody had to think of that case. With classes, an `OatHotChocolate` that overrides `contains` with `{"oats"}` is an easy and serious mistake: the author replaces the parent's answer, thinking of the milk he took out and not of the powder that stayed. Parts cannot make that mistake, since no part speaks for another.

What the café promises is still only as good as its rows. The label says what somebody typed, not what is in the bottle, and a spoon that was in the hazelnut syrup a minute ago is in no table.

## Version four: the barista's screen

**Barista:** The screen shows "latte + oat milk + extra shot + over ice". I know what that means after a year. The new people don't. Can it show what to do, in order?
**Programmer:** The order in which the buttons were pressed?
**Barista:** No. The cup, then the ice, then everything else. And with ice you don't steam the milk.

Two things in there are new. The working order is not the order of the parts. And one part, the ice, changes what another part, the milk, asks for. Up to now each part spoke for itself; now parts affect each other.

The wrapping design is worth a try, since each extra now has behaviour. Let `WithOat(drink)` hold a drink and add its own step to the drink's steps.

```text
class WithOat:   def steps(self): return self.inner.steps() + ["steam the oat milk"]
class WithIce:   def steps(self): return ["fill the cup with ice"] + self.inner.steps()

WithIce(WithOat(Latte())).steps()
    fill the cup with ice / take a cup / pull a shot / steam the oat milk
```

Ice arrives before the cup, and the milk is steamed. `WithIce` receives a finished list of sentences. It can put something before it or after it. To put the ice *second*, or to take the steaming back, it would have to search the sentences that others wrote. A wrapper sees the outside of what it wraps, so wrapping suits changes at the edge and not in the middle.

What works is to let each part say *when* its step belongs, and under what condition, and to let the whole arrange them.

### Python
```python
PHASES = ("cup", "ice", "base", "flavour", "milk")


@dataclass(frozen=True)
class Step:
    """One thing to do at the counter. The two sets hold kinds of part that change whether it is done."""
    phase: str
    text: str
    only_if: frozenset = frozenset()  # done only when one of these is in the cup
    unless: frozenset = frozenset()   # not done when one of these is in the cup

    def __post_init__(self):
        if self.phase not in PHASES:
            raise ValueError(f"unknown phase {self.phase!r}")

    def applies(self, kinds):
        return not self.unless & kinds and (not self.only_if or bool(self.only_if & kinds))


def barista_steps(parts):
    """What to do, in working order, whatever order the buttons were pressed in."""
    kinds = {part.kind for part in parts}
    steps = [step for part in parts for step in part.steps if step.applies(kinds)]
    texts = [step.text for step in sorted(steps, key=lambda step: PHASES.index(step.phase))]
    return [text if texts.count(text) == 1 else f"{text} x {texts.count(text)}" for text in dict.fromkeys(texts)]
```

### TypeScript
```typescript
const PHASES = ["cup", "ice", "base", "flavour", "milk"] as const;

// One thing to do at the counter. The two lists hold kinds of part that change whether it is done.
type Step = Readonly<{
  phase: (typeof PHASES)[number];
  text: string;
  onlyIf?: readonly string[]; // done only when one of these is in the cup
  unless?: readonly string[]; // not done when one of these is in the cup
}>;

function applies(step: Step, kinds: ReadonlySet<string>): boolean {
  const present = (kind: string): boolean => kinds.has(kind);
  return !(step.unless ?? []).some(present) && (step.onlyIf === undefined || step.onlyIf.some(present));
}

function baristaSteps(parts: readonly { kind: string; steps: readonly Step[] }[]): string[] {
  // What to do, in working order, whatever order the buttons were pressed in.
  const kinds = new Set(parts.map((part) => part.kind));
  const steps = parts.flatMap((part) => part.steps).filter((step) => applies(step, kinds));
  const texts = steps.sort((a, b) => PHASES.indexOf(a.phase) - PHASES.indexOf(b.phase)).map((step) => step.text);
  const times = (text: string): number => texts.filter((other) => other === text).length;
  return [...new Set(texts)].map((text) => (times(text) === 1 ? text : `${text} x ${times(text)}`));
}
```

A step belongs to a phase of the work, and phases have a fixed order. A step can also depend on the kinds of part that are present: `only_if` one of these is in the cup, `unless` one of them is. Both are plain data, so they can sit in the same list as the prices.

The winter list, complete:

### Python
```python
def milk(name, price, *contains):
    cold = frozenset({"ice", "leaf"})
    return Option(name, price, "milk", frozenset(contains), (
        Step("milk", f"steam the {name}", unless=cold),
        Step("milk", f"add the {name} cold", only_if=cold),
    ))


def size(name, price):
    return Option(name, price, "size", frozenset(), (Step("cup", f"take a {name} cup"),))


def syrup(name, price, contains=None):
    return Option(name, price, "sweet", contains, (Step("flavour", f"add {name}"),))


def winter_menu():
    nothing, usual = frozenset(), ("regular", "dairy milk")
    shot = Step("base", "pull a shot")
    powder = Step("base", "stir the chocolate powder into a little hot water")
    return SeasonMenu(
        bases=[
            Base("tea", 300, frozenset({"size", "milk", "sweet"}), ("regular",), "leaf", nothing,
                 (Step("base", "steep the tea for four minutes"),)),
            Base("latte", 380, frozenset({"size", "milk", "shot", "sweet", "ice"}), usual, "coffee", nothing, (shot,)),
            Base("mocha", 370, frozenset({"size", "milk", "shot", "sweet", "ice"}), (*usual, "chocolate syrup"),
                 "coffee", nothing, (shot,)),
            Base("hot chocolate", 350, frozenset({"size", "milk", "sweet", "ice"}), usual, "powder",
                 frozenset({"milk"}), (powder,)),
        ],
        options=[
            size("small", -30), size("regular", 0), size("large", 50),
            milk("dairy milk", 0, "milk"), milk("oat milk", 40, "oats"), milk("soy milk", 30, "soya"),
            Option("extra shot", 60, "shot", nothing, (shot,)),
            syrup("chocolate syrup", 50, nothing), syrup("vanilla syrup", 50, nothing),
            syrup("hazelnut syrup", 50, frozenset({"nuts"})), syrup("gingerbread syrup", 50),
            syrup("honey", 60, nothing),
            Option("over ice", 30, "ice", nothing, (Step("ice", "fill it with ice"),)),
        ],
        counts={"size": HowMany(1, 1), "milk": HowMany(0, 1), "shot": HowMany(0, 3), "ice": HowMany(0, 1)},
    )
```

### TypeScript
```typescript
const NOTHING: ReadonlySet<string> = new Set();

function milk(name: string, price: number, contains: string): Option {
  const cold = ["ice", "leaf"];
  const steps: Step[] = [
    { phase: "milk", text: `steam the ${name}`, unless: cold },
    { phase: "milk", text: `add the ${name} cold`, onlyIf: cold },
  ];
  return { name, price, kind: "milk", contains: new Set([contains]), steps };
}

const size = (name: string, price: number): Option => ({
  name, price, kind: "size", contains: NOTHING, steps: [{ phase: "cup", text: `take a ${name} cup` }],
});

const syrup = (name: string, price: number, contains: Contents = null): Option => ({
  name, price, kind: "sweet", contains, steps: [{ phase: "flavour", text: `add ${name}` }],
});

function winterMenu(): SeasonMenu {
  const usual = ["regular", "dairy milk"];
  const everything = new Set(["size", "milk", "shot", "sweet", "ice"]);
  const shot: Step = { phase: "base", text: "pull a shot" };
  const powder: Step = { phase: "base", text: "stir the chocolate powder into a little hot water" };
  const steep: Step = { phase: "base", text: "steep the tea for four minutes" };
  return new SeasonMenu(
    [
      { name: "tea", price: 300, accepts: new Set(["size", "milk", "sweet"]), usual: ["regular"], kind: "leaf", contains: NOTHING, steps: [steep] },
      { name: "latte", price: 380, accepts: everything, usual, kind: "coffee", contains: NOTHING, steps: [shot] },
      { name: "mocha", price: 370, accepts: everything, usual: [...usual, "chocolate syrup"], kind: "coffee", contains: NOTHING, steps: [shot] },
      { name: "hot chocolate", price: 350, accepts: new Set(["size", "milk", "sweet", "ice"]), usual, kind: "powder", contains: new Set(["milk"]), steps: [powder] },
    ],
    [
      size("small", -30), size("regular", 0), size("large", 50),
      milk("dairy milk", 0, "milk"), milk("oat milk", 40, "oats"), milk("soy milk", 30, "soya"),
      { name: "extra shot", price: 60, kind: "shot", contains: NOTHING, steps: [shot] },
      syrup("chocolate syrup", 50, NOTHING), syrup("vanilla syrup", 50, NOTHING),
      syrup("hazelnut syrup", 50, new Set(["nuts"])), syrup("gingerbread syrup", 50),
      syrup("honey", 60, NOTHING),
      { name: "over ice", price: 30, kind: "ice", contains: NOTHING, steps: [{ phase: "ice", text: "fill it with ice" }] },
    ],
    { size: { atLeast: 1, atMost: 1 }, milk: { atMost: 1 }, shot: { atMost: 3 }, ice: { atMost: 1 } },
  );
}
```

The milk row says that it is steamed unless there is ice or leaf tea in the cup, in which case it is added cold. Nobody wrote "oat milk with ice". The oat milk knows that cold things exist; it does not know which drink it is in.

```text
latte, oat milk, extra shot, over ice, large        tea, small, soy milk
    take a large cup                                    take a small cup
    fill it with ice                                    steep the tea for four minutes
    pull a shot x 2                                     add the soy milk cold
    add the oat milk cold
```

![Parts of an iced latte on the left in the order the buttons were pressed, each sending its steps to one of five phases on the right; the oat milk's steaming step is crossed out because of the ice](03-barista-steps.svg)
<p align="center">Figure 6: parts say what and when; the whole puts the steps in order and drops the ones whose condition fails</p>

The base drink and the extra shot both bring "pull a shot", and the screen shows one line with "x 2". That is a decision for the whole as well, because no single part can see that it is the second.

How much can `only_if` and `unless` carry? Conditions on kinds were enough for everything the barista asked. If a rule arrives such as "with three shots, warm the cup first", it depends on a count, and this vocabulary cannot say it. Then there is a choice: add a word to the vocabulary, or let one function look at the whole drink for the few rules that do. The second is often better. What to avoid is a part that inspects its neighbours by name, `if "over ice" in drink.extras`, because that part cannot be used in next season's menu without reading it first.

## Version five: the interval set

**Manager:** At the interval people want two drinks and something to eat, and the queue is terrible. I want one button: two drinks and a carrot cake, 1.50 less than separately.
**Programmer:** Any two drinks?
**Manager:** Whatever they like. And schools book several sets at once, with a bit more off.

So a set contains drinks, and a school party contains sets. The *composite* pattern covers this: the whole offers the same methods as its parts, so that it can stand wherever a part can, and be a part itself.

### Python
```python
@dataclass(frozen=True)
class Treat:
    name: str
    price: int

    def total(self):
        return self.price

    def label(self):
        return self.name


@dataclass(frozen=True)
class Bundle:
    """Several things sold as one. It has a total and a label, so a Tab cannot tell the difference."""
    name: str
    items: tuple
    off: int = 0

    def __post_init__(self):
        if not 0 <= self.off <= sum(item.total() for item in self.items):
            raise ValueError(f"{self.name}: cannot take {self.off} off")

    def total(self):
        return sum(item.total() for item in self.items) - self.off

    def label(self):
        return f"{self.name} ({', '.join(item.label() for item in self.items)})"


def cups(item):
    """How many drinks there are in one thing that was sold."""
    if isinstance(item, Bundle):
        return sum(cups(part) for part in item.items)
    return 1 if isinstance(item, Drink) else 0


def receipt_lines(item, depth=0):
    if not isinstance(item, Bundle):
        return [(depth, item.label(), item.total())]
    lines = [(depth, item.name, item.total())]
    for part in item.items:
        lines += receipt_lines(part, depth + 1)
    return lines + ([(depth + 1, "saved", -item.off)] if item.off else [])
```

### TypeScript
```typescript
class Treat implements Sellable {
  readonly name: string;
  readonly price: number;

  constructor(name: string, price: number) {
    this.name = name;
    this.price = price;
  }

  total(): number {
    return this.price;
  }

  label(): string {
    return this.name;
  }
}

class Bundle implements Sellable {
  // Several things sold as one. It has a total and a label, so a Tab cannot tell the difference.
  readonly name: string;
  readonly items: readonly Sellable[];
  readonly off: number;

  constructor(name: string, items: readonly Sellable[], off = 0) {
    this.name = name;
    this.items = [...items];
    this.off = off;
    if (off < 0 || this.total() < 0) throw new Error(`${name}: cannot take ${off} off`);
  }

  total(): number {
    return this.items.reduce((sum, item) => sum + item.total(), -this.off);
  }

  label(): string {
    return `${this.name} (${this.items.map((item) => item.label()).join(", ")})`;
  }
}

function cups(item: Sellable): number {
  // How many drinks there are in one thing that was sold.
  if (item instanceof Bundle) return item.items.reduce((sum, part) => sum + cups(part), 0);
  return item instanceof Drink ? 1 : 0;
}

type ReceiptLine = readonly [depth: number, words: string, pence: number];

function receiptLines(item: Sellable, depth = 0): ReceiptLine[] {
  if (!(item instanceof Bundle)) return [[depth, item.label(), item.total()]];
  const inside = item.items.flatMap((part) => receiptLines(part, depth + 1));
  const saved: ReceiptLine[] = item.off > 0 ? [[depth + 1, "saved", -item.off]] : [];
  return [[depth, item.name, item.total()], ...inside, ...saved];
}
```

`Bundle` holds *things that can be sold*, whatever they are. Its total asks each item for its total, and an item that is itself a bundle asks its own items. With an oat-milk latte at 420, a tea at 300 and a carrot cake at 320, less 150, the set costs 890. A party of two such sets and a shortbread at 180, less 100, costs 1,860.

![A tree: the school party with a total of 1,860 holds two interval sets of 890 each and a shortbread; each set holds a latte, a tea and a cake](03-interval-set.svg)
<p align="center">Figure 7: every box answers the same question, "what do you cost?", and only the boxes at the bottom know a price</p>

Could a bundle end up inside itself, so that `total` never returns? Not here. A frozen bundle gets its items when it is made, and at that moment it does not exist yet, so it cannot be among them. The orchestra's crates, later in this chapter, are not so lucky.

The tab needed no change at all. It asks for `total`, and a bundle has one. In Python that was noticed by trying it. In TypeScript, `Tab` had first been written for `Drink[]`, the compiler refused a `Bundle`, and the type of the parameter was widened to `Sellable`, the two methods that a tab really uses. That is the version you saw above.

Then somebody looked at a stamp card.

```text
card = StampCard();  tab = LoyalTab(card)
tab.add(interval_set)                        890 on the bill, 1 stamp on the card
```

Two drinks, one stamp. Nothing failed and nothing was mistyped. `LoyalTab.add` had always meant "one drink", and said so only in the name of its parameter. A common interface lets a whole go wherever a part went, *including into code that was counting parts*. When you introduce a composite, search for every place that says "one": `+= 1`, `len(items)`, "per line".

`cups` is the repair: it counts the drinks inside whatever was sold. It is a function with a type test, and that is a choice. The alternative is a method `cups()` on `Drink`, `Treat` and `Bundle`. With a function, a new question about sales is one new function in one place, but a new kind of thing for sale needs every such function to be looked at. With methods it is the other way round. The café gets a new question twice a year (`receipt_lines` is another) and has had three kinds of thing in its life, so functions win here. A shop that added a kind of thing each week would choose methods.

## Version six: the milk runs out

It is twenty past eight, the interval has begun, and the last carton of dairy milk is empty.

**Barista:** Can I take dairy milk off the menu for tonight?
**Programmer:** The menu is the season's list. If you change it now, somebody has to remember to change it back.
**Barista:** Nobody will remember.

"We serve dairy milk" and "there is some left" are two facts, and they live for different lengths of time: one for a season, the other until the van comes in the morning. When facts with different lifetimes share an object, the short one ends up being cleaned out by hand. So the menu stays as it is, and tonight's gaps get an object of their own, which is thrown away at closing time.

### Python
```python
class Tonight:
    """The season's menu, without what has run out this evening."""

    def __init__(self, menu):
        self._menu, self._out = menu, set()

    def run_out(self, option_name):
        self._menu.others_like(option_name)  # raises when there is no such option
        self._out.add(option_name)

    def back_again(self, option_name):
        self._out.discard(option_name)

    def make(self, drink_name, *option_names):
        drink = self._menu.make(drink_name, *option_names)
        for part in drink.extras:
            if part.name in self._out:
                instead = [name for name in self._menu.others_like(part.name) if name not in self._out]
                raise ValueError(f"no {part.name} tonight" + (f", but {' or '.join(instead)}" if instead else ""))
        return drink
```

### TypeScript
```typescript
class Tonight {
  // The season's menu, without what has run out this evening.
  private readonly menu: SeasonMenu;
  private readonly out = new Set<string>();

  constructor(menu: SeasonMenu) {
    this.menu = menu;
  }

  runOut(optionName: string): void {
    this.menu.othersLike(optionName); // throws when there is no such option
    this.out.add(optionName);
  }

  backAgain(optionName: string): void {
    this.out.delete(optionName);
  }

  make(drinkName: string, ...optionNames: string[]): Drink {
    const drink = this.menu.make(drinkName, ...optionNames);
    const gone = drink.extras.find((part) => this.out.has(part.name));
    if (gone === undefined) return drink;
    const instead = this.menu.othersLike(gone.name).filter((name) => !this.out.has(name));
    throw new Error(`no ${gone.name} tonight${instead.length > 0 ? `, but ${instead.join(" or ")}` : ""}`);
  }
}
```

`Tonight` holds a menu and offers the same `make`, so it goes wherever the till had a menu. (In TypeScript, that means a till that asks for something with a `make`, and not for a `SeasonMenu` by name.) Is that allowed, by the rules of the substitution section? It refuses orders that the menu would have accepted. But `make` never promised to accept everything; every caller has been ready for a refusal since version one. That is the difference between this and `KidsDrink`, whose parent *had* promised.

The method looks at the parts of the finished drink, and that is not where the first draft looked. It checked the words that the barista had typed. She ordered "latte", nothing in the word was on the list of gaps, and the till sold a latte whose usual milk was the very thing that had run out. The parts that nobody mentions are still parts.

```text
latte                       no dairy milk tonight, but soy milk or oat milk
latte, oat milk             420
tea                         300
```

The hint comes from a new question to the menu, `others_like`: the options of the same kind, cheapest first. `Tonight` strikes out those that have run out as well. It does not choose one by itself. Swapping in soy without asking would be polite to the queue and dangerous to one person in it.

## What each version cost

Counted from the Python listings, without blank lines:

| Version | New lines | Existing code edited |
| --- | --- | --- |
| one: drinks with extras, and a menu | 53 | |
| two: sizes, usual options, a list checked whole | 82 | the first menu and its list, 37 lines, were replaced |
| three: contents | 4 | one field each on `Option` and `Base` |
| four: the barista's screen | 19, and 35 for the winter list | a field each, and a kind for `Base` |
| five: sets | 33 | the TypeScript tab's parameter; stamps are now counted with `cups` |
| six: what has run out | 16, and 5 for the menu's new question | none |

Version two was the expensive one, and the reason is visible in its first edition. `Menu` had been filled one row at a time by whoever held it, and had its limits built in. Everything after that was cheap, since the list was a value and the parts were rows.

`Extra` and `Drink` were written once, in 16 lines together, and have survived all six versions. `Drink` knows two things about its parts, a name and a price, and it was never told about sizes, allergens, phases or sets. Being told so little is what kept it alive. Compare the family it replaced, in which a size, a content and a step would each have been a new method on every one of a hundred classes.

## Wrapping a probe you cannot open

The café's extras lost the contest between wrapping and listing. Here is a case where wrapping wins.

A cheese dairy has twelve cellars with a temperature probe in each. The probes came with a small library, one class with two methods: `read()` asks the probe over an old cable and returns tenths of a degree, so 118 is 11.8°C, and `average(times)` asks several times and returns the mean. About one question in five gets no answer. One probe reads half a degree low. Three screens want to show every cellar's temperature all day long, and the maker's class cannot be changed.

Four things are needed: correct the probe that reads low, ask again when there is no answer, remember an answer for a while so that three screens do not wear out one cable, and keep a record. None of the four needs to know about the others. All of them can be said in the terms of a single question, "what is the temperature?".

### Python
```python
class Unreachable(Exception):
    """The probe did not answer."""


class MakerProbe:
    """Stands in for the maker's class, which we cannot change. None in the script means no answer."""

    def __init__(self, script):
        self._script = iter(script)
        self.asked = 0

    def read(self):
        self.asked += 1
        tenths = next(self._script, None)
        if tenths is None:
            raise Unreachable("no answer")
        return tenths

    def average(self, times):
        return sum(self.read() for _ in range(times)) // times


class Adjusted:
    """Adds what this probe was found to be wrong by."""

    def __init__(self, inner, by):
        self._inner, self._by = inner, by

    def read(self):
        return self._inner.read() + self._by


class AskingAgain:
    def __init__(self, inner, tries=3):
        if tries < 1:
            raise ValueError("ask at least once")
        self._inner, self._tries = inner, tries

    def read(self):
        for attempt in range(1, self._tries + 1):
            try:
                return self._inner.read()
            except Unreachable:
                if attempt == self._tries:
                    raise


class Remembering:
    """Hands out the last answer until it is `seconds` old. `clock` is a function that returns seconds."""

    def __init__(self, inner, seconds, clock):
        self._inner, self._seconds, self._clock = inner, seconds, clock
        self._answer = None  # (when, tenths)

    def read(self):
        now = self._clock()
        if self._answer is None or now - self._answer[0] >= self._seconds:
            self._answer = (now, self._inner.read())
        return self._answer[1]


class Noted:
    """Writes down every answer that passes through, and every silence."""

    def __init__(self, inner, notes):
        self._inner, self._notes = inner, notes

    def read(self):
        try:
            tenths = self._inner.read()
        except Unreachable:
            self._notes.append(None)
            raise
        self._notes.append(tenths)
        return tenths
```

### TypeScript
```typescript
interface Thermometer {
  read(): number; // tenths of a degree; throws Unreachable when there is no answer
}

class Unreachable extends Error {}

class MakerProbe implements Thermometer {
  // Stands in for the maker's class, which we cannot change. null in the script means no answer.
  asked = 0;
  private readonly script: readonly (number | null)[];

  constructor(script: readonly (number | null)[]) {
    this.script = script;
  }

  read(): number {
    const tenths = this.script[this.asked++] ?? null;
    if (tenths === null) throw new Unreachable("no answer");
    return tenths;
  }

  average(times: number): number {
    let sum = 0;
    for (let n = 0; n < times; n++) sum += this.read();
    return Math.floor(sum / times);
  }
}

class Adjusted implements Thermometer {
  // Adds what this probe was found to be wrong by.
  private readonly inner: Thermometer;
  private readonly by: number;

  constructor(inner: Thermometer, by: number) {
    this.inner = inner;
    this.by = by;
  }

  read(): number {
    return this.inner.read() + this.by;
  }
}

class AskingAgain implements Thermometer {
  private readonly inner: Thermometer;
  private readonly tries: number;

  constructor(inner: Thermometer, tries = 3) {
    if (tries < 1) throw new Error("ask at least once");
    this.inner = inner;
    this.tries = tries;
  }

  read(): number {
    for (let attempt = 1; ; attempt++) {
      try {
        return this.inner.read();
      } catch (error) {
        if (!(error instanceof Unreachable) || attempt >= this.tries) throw error;
      }
    }
  }
}

class Remembering implements Thermometer {
  // Hands out the last answer until it is `seconds` old. `clock` is a function that returns seconds.
  private readonly inner: Thermometer;
  private readonly seconds: number;
  private readonly clock: () => number;
  private answer: { at: number; tenths: number } | null = null;

  constructor(inner: Thermometer, seconds: number, clock: () => number) {
    this.inner = inner;
    this.seconds = seconds;
    this.clock = clock;
  }

  read(): number {
    const now = this.clock();
    if (this.answer === null || now - this.answer.at >= this.seconds) {
      this.answer = { at: now, tenths: this.inner.read() };
    }
    return this.answer.tenths;
  }
}

class Noted implements Thermometer {
  // Writes down every answer that passes through, and every silence.
  private readonly inner: Thermometer;
  private readonly notes: (number | null)[];

  constructor(inner: Thermometer, notes: (number | null)[]) {
    this.inner = inner;
    this.notes = notes;
  }

  read(): number {
    try {
      const tenths = this.inner.read();
      this.notes.push(tenths);
      return tenths;
    } catch (error) {
      if (error instanceof Unreachable) this.notes.push(null);
      throw error;
    }
  }
}
```

A wrapper that has the same interface as the thing it holds, and adds something around it, is a *decorator*. Each of the four is about ten lines, none inherits from anything, and the dairy stacks them as it likes:

```text
screen -> Remembering(30 s) -> AskingAgain(3) -> Adjusted(+5) -> MakerProbe
```

The milk could not be steamed or not steamed from the outside. A temperature can be corrected, repeated and remembered from the outside, because every one of these happens *before or after* the reading and never in the middle of it. That is the test for a wrapper.

### Where you stand decides what you see

`Noted` keeps the record. Where in the stack should it go? This function runs an invented hour: three screens, each asking every five seconds, and a probe that stays silent one time in five.

```python
import random


def one_hour(build, silent=0.2, seed=6):
    """Three screens ask every five seconds for an hour. `build` wraps the probe: build(probe, clock, notes)."""
    rng, now, notes = random.Random(seed), [0], []
    probe = MakerProbe(None if rng.random() < silent else 118 for _ in range(10_000))
    top = build(probe, lambda: now[0], notes)
    blank = 0
    for now[0] in range(0, 3600, 5):
        for _screen in range(3):
            try:
                top.read()
            except Unreachable:
                blank += 1
    return {"probe asked": probe.asked, "screens blank": blank, "notes": len(notes), "silences noted": notes.count(None)}
```

| Stack, from the screen inwards | Probe asked | Screens blank | Lines in the notes | of which silences |
| --- | --- | --- | --- | --- |
| the bare probe | 2,160 | 449 | | |
| `Noted`, `Remembering`, `AskingAgain`, probe | 146 | 1 | 2,160 | 1 |
| `Remembering`, `Noted`, `AskingAgain`, probe | 146 | 1 | 121 | 1 |
| `Remembering`, `AskingAgain`, `Noted`, probe | 146 | 1 | 146 | 26 |

The wrapping brings 2,160 questions down to 146 and 449 blank screens to one. All three orders do that equally well, and they produce three different records. On the outside, `Noted` sees what the screens saw: a cellar in excellent health, silent once. Next to the probe, it sees 26 silences in 146 questions, an instrument that ought to be replaced. The record in the middle says how often a fresh reading was needed and got.

None is wrong. But somebody who puts the record on the outside, because that is the last wrapper she wrote, will not hear about the dying probe until even three attempts fail. Before you place anything that watches, say which question it answers.

Stacking has a second trap. `AskingAgain` around `AskingAgain` is not twice as patient, it is patient squared. A dead probe is asked 3 times through one, 9 through two and 27 through three. Nobody writes that on purpose. It happens when the maker's library already repeats, the wrapper repeats, and the screen has a retry of its own.

### The steadiest cellar in the house

After the first cable failure somebody added a fifth wrapper, which repeats the last good answer when the probe is silent. It had no limit on how old that answer could be. What followed is invented, and every step of it is easy to imagine.

| When | What happened |
| --- | --- |
| Fri 21:40 | A mouse goes through the cable of cellar 9. The last answer was 11.8°C. |
| Fri 21:41 | The probe is silent. The screens say 11.8. |
| Sat 02:15 | The cooling unit of cellar 9 stops. The screens say 11.8. |
| Sat 08:00 | The cheesemaker looks at the overview. Two cellars have drifted a little, and she attends to them. Cellar 9 is "the good one". |
| Sun 17:30 | Somebody walks into cellar 9 and finds it at 19°C. The screen by the door says 11.8. |
| Mon 09:00 | The cooling firm is blamed first. The unit has no alarm of its own. The screens, everyone agrees, showed nothing unusual. |
| Mon 11:00 | A graph is drawn of what the screens showed. Eleven cellars are wavy lines. The twelfth has been perfectly straight since Friday evening. |

`Noted` was the innermost wrapper and had recorded every silence: three screens, a question every five seconds and three attempts for each make nearly 400,000 by Monday morning. Nobody was reading the notes, because the screens were what people read, and the screens had been told not to worry anyone.

Two changes followed. The wrapper may repeat an answer for ten minutes and is then silent itself (exercise 9 builds that version). And a cellar whose reading has not changed by a tenth of a degree in two hours is marked on the overview, since a real cellar is never that calm. A wrapper that hides a failure should always leave a trace in the place where people look, and not only in the place where the programmer looks.

### The wrapper that is not called

Now give the sixth cellar its correction, and ask for an average.

```text
cellar = Adjusted(probe, 5)
cellar.read()          123      right: 118 and 5
cellar.average(4)      AttributeError: 'Adjusted' object has no attribute 'average'
```

`Adjusted` has only `read`. The quick repair in Python is a few lines that hand every unknown name on to the inner object:

```text
    def __getattr__(self, name):          # added to Adjusted
        return getattr(self._inner, name)

cellar.average(4)      118      wrong, and nobody is told
```

The average ignores the correction. `average` was fetched from the probe, so inside it `self` is the *probe*, and `self.read()` is the probe's own reading. It has no idea that a wrapper exists.

![Two columns: a subclass, where average calls self.read and arrives at the child's version, giving 123; and a wrapper, where average is handed to the probe, whose self.read stays inside the probe, giving 118](03-self-calls.svg)
<p align="center">Figure 8: with a subclass, the parent's calls to itself come back to the child; with a wrapper, they stay inside</p>

This is the mirror image of the fragile base class. In the café, the parent called `self.add` and landed in the child, which nobody had promised. Here the inner object calls `self.read` and does *not* land in the wrapper, which nobody had promised either. Overriding hears an object talk to itself. Wrapping does not. Each is sometimes what you want, and you have to know which one you have.

Three repairs are possible. A subclass of `MakerProbe` that overrides `read` gives 123 today, for as long as the maker's `average` keeps calling `read`; that is the café's gamble again. Or every wrapper writes its own `average` in terms of its own `read`, which costs three lines in each of four wrappers, and again for the next method. The third is to keep the interface at one method. A mean is not something that a thermometer does. It is something that anybody can do with a thermometer:

```text
def average(thermometer, times):
    return sum(thermometer.read() for _ in range(times)) // times

average(cellar, 4)     123
```

The function works for the bare probe, for any stack, and for wrappers not yet written. A wide interface makes every wrapper pay for every method. Decide what the one essential question is, and build the rest outside.

Forwarding everything has other holes. Python looks up special methods on the class and not on the object, so `len(wrapped)`, `wrapped[0]` and `with wrapped:` do not go through `__getattr__` at all. A wrapped object is also not equal to the object inside it, so `cellars.remove(probe)` does not find a probe that was wrapped before it was put in the list. And a method that the maker adds next year is passed on unexamined, `recalibrate()` for example, right through the wrapper that was correcting the old calibration.

## The props of an escape room

In the café, each part was a fact. In the cellar, each wrapper was the whole object again with something added. The next parts are machines with abilities, and the interesting questions are asked across all of them.

**Interviewer:** A company builds escape rooms in an old warehouse. Its workshop makes the props: a chest that locks and lights up, a portrait whose eyes glow, a clock whose hands must be set to the right time. Every room is rebuilt twice a year.
**Candidate:** What does the software do with the props?
**Interviewer:** Three things. A red button by the door opens every lock at once. Between two groups, everything goes back to its starting state, and the staff have five minutes. And each morning somebody wants a list of what is broken.
**Candidate:** Is the red button the safety system?
**Interviewer:** It is the polite one. The locks are magnets, and the button also cuts their power, so they open even if your program has crashed. But then the staff need twenty minutes to get everything going again.
**Candidate:** Good. If one lock does not answer when the button is pressed?
**Interviewer:** The others open. Always.
**Candidate:** Can a prop have two of the same thing?
**Interviewer:** The wardrobe has two doors with a lock on each.
**Candidate:** And what can the software not do by itself?
**Interviewer:** It can switch magnets and lamps. It cannot push a lid shut or turn the hands of a clock.

She asked whether the software is the last line of defence, and it is not. Had the answer been yes, the right design would have started with a cable and not with a class.

A hierarchy is hopeless from the first sentence. A `LockingLightingProp` is needed for the chest and a `LightingProp` for the portrait, and the wardrobe cannot inherit from `Lock` twice. So a prop is a name and a handful of *modules*, and each module has a name of its own, because "the left lock of the wardrobe" must be a thing that one can talk about.

What do the three wishes need? Each goes through the whole room and speaks to every module that has some ability: every module that can release, every module that can be reset, every module that can say what is wrong with it. A lock has all three abilities, a lamp has two, the clock's hands have one. So let each ability be a small interface, and let the room ask for modules by ability.

### Python
```python
from abc import ABC, abstractmethod


class Releases(ABC):
    @abstractmethod
    def release(self):
        """Let go now, whatever state it is in."""


class Resets(ABC):
    @abstractmethod
    def reset(self):
        """Back to the start. Returns what a person still has to do, or None."""


class Checks(ABC):
    @abstractmethod
    def fault(self):
        """What is wrong, in words, or None."""


class Wire:
    """One numbered output of the controller box. Here it only remembers what it was told."""

    def __init__(self, number, cut=False):
        self.number, self.cut, self.on = number, cut, False

    def switch(self, on):
        if self.cut:
            raise OSError(f"no answer from wire {self.number}")
        self.on = on


class MagnetLock(Releases, Resets, Checks):
    """Holds while the current flows, so a power cut opens it."""

    def __init__(self, wire):
        self.wire = wire

    def release(self):
        self.wire.switch(False)

    def reset(self):
        self.wire.switch(True)
        return "push it shut"

    def fault(self):
        return f"no answer from wire {self.wire.number}" if self.wire.cut else None


class Glow(Resets, Checks):
    def __init__(self, wire):
        self.wire = wire

    def light(self):
        self.wire.switch(True)

    def reset(self):
        self.wire.switch(False)

    def fault(self):
        return f"no answer from wire {self.wire.number}" if self.wire.cut else None


class Dial(Resets):
    """The hands of the clock. No motor: only a person can turn them back."""

    def __init__(self, start):
        self.start = start

    def reset(self):
        return f"turn it back to {self.start}"


class Prop:
    """A thing in the room: a name, and modules that each have a name of their own."""

    def __init__(self, name, /, **modules):
        self.name, self.modules = name, dict(modules)


class Room:
    def __init__(self, props, must_release=()):
        self._props = {prop.name: prop for prop in props}
        if len(self._props) < len(props):
            raise ValueError("two props have the same name")
        self._must_release = frozenset(must_release)
        self._check_locks()

    def having(self, ability):
        """Every module that has an ability, with its full name."""
        return [(f"{prop.name}.{name}", module) for prop in self._props.values()
                for name, module in prop.modules.items() if isinstance(module, ability)]

    def release_all(self):
        """The red button. Tries every lock, whatever happens to the others, and returns the failures."""
        failed = []
        for where, module in self.having(Releases):
            try:
                module.release()
            except Exception as error:
                failed.append(f"{where}: {error}")
        return failed

    def reset(self):
        """Everything back to the start. Returns what the staff still have to do."""
        chores = []
        for where, module in self.having(Resets):
            try:
                chore = module.reset()
            except Exception as error:
                chore = f"look at this, {error}"
            if chore is not None:
                chores.append(f"{where}: {chore}")
        return chores

    def morning_check(self):
        faults = [(where, module.fault()) for where, module in self.having(Checks)]
        return [f"{where}: {fault}" for where, fault in faults if fault is not None]

    def fit(self, prop_name, module_name, module):
        """Swap one module for another, or add one."""
        if prop_name not in self._props:
            raise ValueError(f"there is no {prop_name} in this room")
        prop = self._props[prop_name]
        before, prop.modules = prop.modules, {**prop.modules, module_name: module}
        try:
            self._check_locks()
        except ValueError:
            prop.modules = before
            raise

    def _check_locks(self):
        missing = self._must_release - {where for where, _ in self.having(Releases)}
        if missing:
            raise ValueError(f"the red button would not open {', '.join(sorted(missing))}")


def attic(box):
    """The clockmaker's attic. `box` maps wire numbers to wires."""
    return Room([
        Prop("chest", lid=MagnetLock(box[1]), lamp=Glow(box[2])),
        Prop("wardrobe", left=MagnetLock(box[3]), right=MagnetLock(box[4])),
        Prop("portrait", eyes=Glow(box[5])),
        Prop("clock", hands=Dial("12:00")),
    ], must_release=("chest.lid", "wardrobe.left", "wardrobe.right"))
```

### TypeScript
```typescript
// Interfaces are gone when the program runs, so each promise leaves a mark that can be looked for.
interface Releases {
  readonly releases: true;
  release(): void; // let go now, whatever state it is in
}

interface Resets {
  readonly resets: true;
  reset(): string | null; // back to the start; returns what a person still has to do
}

interface Checks {
  readonly checks: true;
  fault(): string | null; // what is wrong, in words
}

const releases = (m: object): m is Releases => "releases" in m && m.releases === true;
const resets = (m: object): m is Resets => "resets" in m && m.resets === true;
const checks = (m: object): m is Checks => "checks" in m && m.checks === true;

class Wire {
  // One numbered output of the controller box. Here it only remembers what it was told.
  readonly number: number;
  cut: boolean;
  on = false;

  constructor(number: number, cut = false) {
    this.number = number;
    this.cut = cut;
  }

  switch(on: boolean): void {
    if (this.cut) throw new Error(`no answer from wire ${this.number}`);
    this.on = on;
  }
}

const wireFault = (wire: Wire): string | null => (wire.cut ? `no answer from wire ${wire.number}` : null);

class MagnetLock implements Releases, Resets, Checks {
  // Holds while the current flows, so a power cut opens it.
  readonly releases = true;
  readonly resets = true;
  readonly checks = true;
  readonly wire: Wire;

  constructor(wire: Wire) {
    this.wire = wire;
  }

  release(): void {
    this.wire.switch(false);
  }

  reset(): string {
    this.wire.switch(true);
    return "push it shut";
  }

  fault(): string | null {
    return wireFault(this.wire);
  }
}

class Glow implements Resets, Checks {
  readonly resets = true;
  readonly checks = true;
  readonly wire: Wire;

  constructor(wire: Wire) {
    this.wire = wire;
  }

  light(): void {
    this.wire.switch(true);
  }

  reset(): null {
    this.wire.switch(false);
    return null;
  }

  fault(): string | null {
    return wireFault(this.wire);
  }
}

class Dial implements Resets {
  // The hands of the clock. No motor: only a person can turn them back.
  readonly resets = true;
  readonly start: string;

  constructor(start: string) {
    this.start = start;
  }

  reset(): string {
    return `turn it back to ${this.start}`;
  }
}

class Prop {
  // A thing in the room: a name, and modules that each have a name of their own.
  readonly name: string;
  readonly modules: Map<string, object>;

  constructor(name: string, modules: Readonly<Record<string, object>>) {
    this.name = name;
    this.modules = new Map(Object.entries(modules));
  }
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

class Room {
  private readonly props: ReadonlyMap<string, Prop>;
  private readonly mustRelease: readonly string[];

  constructor(props: readonly Prop[], mustRelease: readonly string[] = []) {
    this.props = new Map(props.map((prop) => [prop.name, prop]));
    if (this.props.size < props.length) throw new Error("two props have the same name");
    this.mustRelease = [...mustRelease];
    this.checkLocks();
  }

  having<T>(ability: (module: object) => module is T & object): (readonly [where: string, module: T])[] {
    // Every module that has an ability, with its full name.
    return [...this.props.values()].flatMap((prop) =>
      [...prop.modules].flatMap(([name, module]) => (ability(module) ? [[`${prop.name}.${name}`, module] as const] : [])),
    );
  }

  releaseAll(): string[] {
    // The red button. Tries every lock, whatever happens to the others, and returns the failures.
    const failed: string[] = [];
    for (const [where, module] of this.having<Releases>(releases)) {
      try {
        module.release();
      } catch (error) {
        failed.push(`${where}: ${messageOf(error)}`);
      }
    }
    return failed;
  }

  reset(): string[] {
    // Everything back to the start. Returns what the staff still have to do.
    const chores: string[] = [];
    for (const [where, module] of this.having<Resets>(resets)) {
      let chore: string | null;
      try {
        chore = module.reset();
      } catch (error) {
        chore = `look at this, ${messageOf(error)}`;
      }
      if (chore !== null) chores.push(`${where}: ${chore}`);
    }
    return chores;
  }

  morningCheck(): string[] {
    return this.having<Checks>(checks).flatMap(([where, module]) => {
      const fault = module.fault();
      return fault === null ? [] : [`${where}: ${fault}`];
    });
  }

  fit(propName: string, moduleName: string, module: object): void {
    // Swap one module for another, or add one.
    const modules = this.props.get(propName)?.modules;
    if (modules === undefined) throw new Error(`there is no ${propName} in this room`);
    const before = modules.get(moduleName);
    modules.set(moduleName, module);
    try {
      this.checkLocks();
    } catch (error) {
      if (before === undefined) modules.delete(moduleName);
      else modules.set(moduleName, before);
      throw error;
    }
  }

  private checkLocks(): void {
    const open = new Set(this.having<Releases>(releases).map(([where]) => where));
    const missing = this.mustRelease.filter((where) => !open.has(where));
    if (missing.length > 0) throw new Error(`the red button would not open ${missing.sort().join(", ")}`);
  }
}

function attic(box: ReadonlyMap<number, Wire>): Room {
  // The clockmaker's attic. `box` maps wire numbers to wires.
  const wire = (number: number): Wire => {
    const found = box.get(number);
    if (found === undefined) throw new Error(`there is no wire ${number}`);
    return found;
  };
  return new Room(
    [
      new Prop("chest", { lid: new MagnetLock(wire(1)), lamp: new Glow(wire(2)) }),
      new Prop("wardrobe", { left: new MagnetLock(wire(3)), right: new MagnetLock(wire(4)) }),
      new Prop("portrait", { eyes: new Glow(wire(5)) }),
      new Prop("clock", { hands: new Dial("12:00") }),
    ],
    ["chest.lid", "wardrobe.left", "wardrobe.right"],
  );
}
```

Here is inheritance after all, and it is worth seeing why it does no harm. `Releases`, `Resets` and `Checks` have no code. A class that inherits from them receives nothing, no method that might call another, no field, and therefore nothing fragile. It only *signs* something. Python then holds it to its signature: a `MagnetLock` that forgets `release` cannot be made, `Can't instantiate abstract class MagnetLock without an implementation for abstract method 'release'`. In TypeScript the compiler holds a class to its `implements`. But TypeScript's interfaces disappear when the program runs, so the room could not ask for them. Each promise therefore leaves a mark, a field `releases` that is `true`, and a small function looks for it.

![A table of modules against abilities: chest lid and both wardrobe locks can release, reset and be checked; the lamps can reset and be checked; the clock's hands can only be reset; arrows show the red button reading the first column](03-room.svg)
<p align="center">Figure 9: a prop is a row or two, an ability is a column, and each of the room's three jobs reads one column</p>

### Asking by name, and what it missed

The first version had no such interfaces. It asked each module whether it happened to have a method called `release`:

```text
for module in every_module:
    if hasattr(module, "release"):
        module.release()
```

That is shorter, and it worked for months. Then the workshop bought a different lock for the wardrobe's left door, with a class from its supplier, and in that class the method was called `unlock`. The loop passed over it. No error, no line in a log: a lock that does not answer to the right word looks exactly like a lamp. (The mistake also happens the other way round. In sound equipment, `release` is the fading of a note, and a loudspeaker module with such a method would have been told to let go of its music.)

Declared abilities make the first half of this impossible, since a class either signs or does not. The other half is a *forgotten* signature, and no language can notice that. So the room is told, separately, which locks must open: `must_release` lists them by their full names, and a room in which one of them cannot be released is never built.

```text
room.fit("wardrobe", "left", Glow(wire))
ValueError: the red button would not open wardrobe.left
```

Two independent statements, one by the author of the module and one by the author of the room, must agree. That is deliberate repetition, for the one thing here that must not fail quietly.

### One evening in the attic

```text
attic.reset()            chest.lid: push it shut
                         wardrobe.left: push it shut
                         wardrobe.right: push it shut
                         clock.hands: turn it back to 12:00

wire 3 is torn out during the evening; somebody presses the red button

attic.release_all()      wardrobe.left: no answer from wire 3
                         (chest.lid and wardrobe.right are open)

attic.morning_check()    wardrobe.left: no answer from wire 3
```

`reset` returns chores for the staff, since a module that cannot finish the job alone should say so in place of pretending. `release_all` catches every error, whatever its type. Catching everything is usually a bad habit. Here each error is kept and reported, and the alternative is that one torn wire decides whether the *next* door opens.

And the method returns the failures instead of raising them, so the caller cannot mistake "one lock did not answer" for "nothing was done". When an operation covers many parts, its answer has to have room for "most of them".

### What was left out

The story of the room, that turning the hands to twenty to four opens the chest, is not in any module. It is a table that belongs to the room: this reading, that lock. Putting it into the clock would mean a clock that knows about a chest, and next season's clock opens a trapdoor. Chapter 6, Letting Others Know, is about how such messages travel. The sequence of puzzles, solved and unsolved, is Chapter 5's subject.

## The orchestra's crates

**Interviewer:** A youth orchestra goes on tour with a lorry. Instruments go into cases, cases into crates, crates into the lorry. They have a list on paper, and it is wrong by the second evening.
**Candidate:** What do people ask the list?
**Interviewer:** Where is the second oboe? What does crate A weigh, since two people have to lift it? And at the border: what is in here, and what is it worth?
**Candidate:** Do things move during the tour?
**Interviewer:** Every night. That is why the paper is wrong.
**Candidate:** Is there a limit on what a crate can carry?
**Interviewer:** Every container has one. The lorry too.
**Candidate:** Can a case hold cases?
**Interviewer:** There's a trunk with small cases in it, yes. As deep as people like to pack.

Containers inside containers again, so the first thought is the composite from the café: a `Case` with a list of `contents` and a `weight()` that asks each of them.

```text
class Case:
    def __init__(self, label, kg):
        self.label, self.kg, self.contents = label, kg, []
    def weight(self):
        return self.kg + sum(thing.weight() for thing in self.contents)
```

The interval set never changed after it was made. The lorry changes every night, and that opens four holes.

```text
crate_a.contents.append(oboe);  crate_b.contents.append(oboe)     the oboe is in two crates
crate_a.contents.append(trunk);  trunk.contents.append(crate_a)   weight() never returns
trunk.contents.append(scores)                                      crate A, one floor up, is now too heavy
where is the oboe?                                                 start at the lorry and open everything
```

The four have one cause. "The oboe is in crate A" is a fact about *two* things, and here it is stored inside one of them, where the other cannot see it. No case is in a position to check that a piece is nowhere else, or that something three floors above it is full.

So take the relation out of the pieces. A piece is a plain value: a label, a weight, how much it can hold, what it is worth. Who is inside whom is a single table, from each piece to the one container it is in. A table with one entry for each piece *cannot* say that the oboe is in two places.

### Python
```python
@dataclass(frozen=True)
class Piece:
    """An instrument, a case, a crate or the lorry. Whatever has room for others says how much."""
    label: str
    kg: int
    holds_kg: int = 0  # 0 for something that is not a container
    worth: int = 0


class Load:
    """Every piece once and, for each piece, the one container it is in."""

    def __init__(self):
        self._pieces = {}  # label -> Piece
        self._inside = {}  # label -> label of the container, or None

    def add(self, piece, into=None):
        if piece.label in self._pieces:
            raise ValueError(f"{piece.label} is already on the list")
        self._pieces[piece.label], self._inside[piece.label] = piece, None
        if into is not None:
            try:
                self.move(piece.label, into)
            except ValueError:
                del self._pieces[piece.label], self._inside[piece.label]
                raise

    def move(self, label, into):
        """Put a piece, with everything in it, into another. Refuses before it changes anything."""
        self._known(label)
        around = self.path(into)  # the containers it will be in, outermost first
        if label in around:
            raise ValueError(f"{label} cannot go into itself")
        if self._pieces[into].holds_kg == 0:
            raise ValueError(f"nothing can be put into {into}")
        already = self.path(label)
        weight = self.weight(label)
        for name in around:
            holds = self._pieces[name].holds_kg
            carries = self.weight(name) - self._pieces[name].kg
            if name not in already and carries + weight > holds:
                raise ValueError(f"{name} holds {holds} kg and would have {carries + weight} kg in it")
        self._inside[label] = into

    def path(self, label):
        """From the outermost container down to the piece itself."""
        found = []
        while label is not None:
            found.append(self._known(label))
            label = self._inside[label]
        return found[::-1]

    def contents(self, label):
        return [name for name, outer in self._inside.items() if outer == self._known(label)]

    def weight(self, label):
        """The piece and everything in it."""
        return self._pieces[self._known(label)].kg + sum(self.weight(name) for name in self.contents(label))

    def packing_list(self, label, depth=0):
        lines = [("  " * depth + label, self.weight(label), self._pieces[label].worth)]
        for name in self.contents(label):
            lines += self.packing_list(name, depth + 1)
        return lines

    def rows(self):
        return [(p.label, p.kg, p.holds_kg, p.worth, self._inside[p.label]) for p in self._pieces.values()]

    def _known(self, label):
        if label not in self._pieces:
            raise ValueError(f"{label} is not on the list")
        return label
```

### TypeScript
```typescript
// An instrument, a case, a crate or the lorry. Whatever has room for others says how much.
type Piece = Readonly<{ label: string; kg: number; holdsKg?: number; worth?: number }>;

class Load {
  // Every piece once and, for each piece, the one container it is in.
  private readonly pieces = new Map<string, Piece>();
  private readonly inside = new Map<string, string | null>(); // label -> label of the container

  add(piece: Piece, into: string | null = null): void {
    if (this.pieces.has(piece.label)) throw new Error(`${piece.label} is already on the list`);
    this.pieces.set(piece.label, piece);
    this.inside.set(piece.label, null);
    if (into === null) return;
    try {
      this.move(piece.label, into);
    } catch (error) {
      this.pieces.delete(piece.label);
      this.inside.delete(piece.label);
      throw error;
    }
  }

  move(label: string, into: string): void {
    // Put a piece, with everything in it, into another. Refuses before it changes anything.
    const already = this.path(label);
    const around = this.path(into); // the containers it will be in, outermost first
    if (around.includes(label)) throw new Error(`${label} cannot go into itself`);
    if (!this.known(into).holdsKg) throw new Error(`nothing can be put into ${into}`);
    const weight = this.weight(label);
    for (const name of around) {
      const { kg, holdsKg = 0 } = this.known(name);
      const carries = this.weight(name) - kg;
      if (!already.includes(name) && carries + weight > holdsKg) {
        throw new Error(`${name} holds ${holdsKg} kg and would have ${carries + weight} kg in it`);
      }
    }
    this.inside.set(label, into);
  }

  path(label: string): string[] {
    // From the outermost container down to the piece itself.
    const found: string[] = [];
    for (let at: string | null = label; at !== null; at = this.inside.get(at) ?? null) {
      this.known(at);
      found.unshift(at);
    }
    return found;
  }

  contents(label: string): string[] {
    this.known(label);
    return [...this.inside].filter(([, outer]) => outer === label).map(([name]) => name);
  }

  weight(label: string): number {
    // The piece and everything in it.
    return this.contents(label).reduce((sum, name) => sum + this.weight(name), this.known(label).kg);
  }

  packingList(label: string, depth = 0): (readonly [line: string, kg: number, worth: number])[] {
    const { worth = 0 } = this.known(label);
    const inside = this.contents(label).flatMap((name) => this.packingList(name, depth + 1));
    return [["  ".repeat(depth) + label, this.weight(label), worth], ...inside];
  }

  rows(): (Piece & { inside: string | null })[] {
    return [...this.pieces.values()].map((piece) => ({ ...piece, inside: this.inside.get(piece.label) ?? null }));
  }

  private known(label: string): Piece {
    const piece = this.pieces.get(label);
    if (piece === undefined) throw new Error(`${label} is not on the list`);
    return piece;
  }
}
```

`move` works out everything before it changes anything, and then changes one entry. It asks three questions. Is the target the piece itself, or somewhere inside it? `path(into)` lists every container around the target, and if the piece is among them, the move would close a circle. Can the target hold anything at all? And would any container on the way out be overloaded?

The third question has a detail that is easy to miss. Containers that already hold the piece are skipped. When the oboe case goes from one side of crate A into the trunk, which stands in crate A too, the crate's load does not change, and counting the oboes twice would refuse a harmless move.

```python
def tour_load():
    """A small part of the orchestra's lorry. Weights are invented."""
    load = Load()
    load.add(Piece("lorry", 0, holds_kg=1200))
    load.add(Piece("crate A", 45, holds_kg=40), "lorry")
    load.add(Piece("crate B", 60, holds_kg=400), "lorry")
    load.add(Piece("cello case", 9, holds_kg=8), "crate A")
    load.add(Piece("cello", 4, worth=9000), "cello case")
    load.add(Piece("oboe case", 2, holds_kg=3), "crate A")
    load.add(Piece("oboe 1", 1, worth=5200), "oboe case")
    load.add(Piece("oboe 2", 1, worth=4800), "oboe case")
    load.add(Piece("trunk", 10, holds_kg=30), "crate A")
    load.add(Piece("timpani", 95, worth=11000), "crate B")
    return load
```

```text
lorry                    227 kg
  crate A                 72 kg      holds 40, has 27 in it
    cello case            13 kg
      cello                4 kg      worth 9,000
    oboe case              4 kg      holds 3, has 2 in it
      oboe 1               1 kg      worth 5,200
      oboe 2               1 kg      worth 4,800
    trunk                 10 kg      holds 30, empty
  crate B                155 kg
    timpani               95 kg      worth 11,000
```

| Request | Answer |
| --- | --- |
| `path("oboe 2")` | lorry, crate A, oboe case, oboe 2 |
| a box of scores, 15 kg, into the trunk | refused: crate A holds 40 kg and would have 42 kg in it |
| crate A into the cello case | refused: crate A cannot go into itself |
| the cello into oboe 1 | refused: nothing can be put into oboe 1 |
| the oboe case into the trunk | allowed; crate A weighs 72 kg as before |

![Nested boxes for the lorry, two crates, cases and the trunk, each with its load against its limit; a box of scores of 15 kg on its way into the empty trunk is stopped at crate A, which would carry 42 of 40 kg](03-crates.svg)
<p align="center">Figure 10: the trunk has room for the scores; the crate around the trunk does not</p>

The second row is the reason for keeping everything in one object. The trunk has 30 kg of room. A trunk that checked its own limit would say yes and be right, and two people would lift 87 kg. When a promise is about nested things, the object that keeps it has to see every level.

### What asking costs

`weight` and `contents` are written to be read. `contents` goes through the whole table to find what is inside one container, and `weight` does that for every piece it visits. Count how many table entries are looked at:

| Pieces | One weighing of the lorry | Packing everything, one piece at a time |
| --- | --- | --- |
| 26 | 676 | 12,640 |
| 51 | 2,601 | 67,405 |
| 101 | 10,201 | 428,310 |
| 201 | 40,401 | 3,030,620 |

Twice the pieces, four times the work for a weighing, and seven times for packing. With 201 pieces, packing takes under half a second, and nobody on the quay will notice. With 2,000 it would take minutes. The cure is to keep a running weight for each container and to change it only in `move`, and exercise 7 does so. I would not start there. A running weight is a second copy of a fact, it has to be right after every kind of change, and the simple version is what you will compare it with.

### Borders and copies

`packing_list` returns one line for each piece, with its depth, its weight and what it is worth, and the same walk answers any question about "this and everything in it". The lorry's list for the border is `packing_list("lorry")` with the lines that have a value.

The class says nothing about *who* moved a piece, or when. If the evening's packing has to be explained afterwards, the moves are worth more than the state: a list of "at 23:10, Ada, oboe case, from crate A to trunk" can rebuild the table for any moment, and the table cannot rebuild the list.

## Who can crew the fire engine?

In a village, the fire engine is crewed by people who have other jobs. Pagers go off, whoever is near comes running, and the engine leaves as soon as it has a crew.

**Interviewer:** Design the part that says whether the engine can go, and with whom.
**Candidate:** What does it need?
**Interviewer:** A driver, somebody in command, and two people with breathing apparatus. Say four seats that must be filled. Other services do it differently.
**Candidate:** Can one person drive and command?
**Interviewer:** One seat each. But plenty of people *could* do either.
**Candidate:** How does somebody become a driver?
**Interviewer:** There's a course and a certificate. Breathing apparatus needs a test every two years. Miss it, and you're not allowed in until you've passed it again.
**Candidate:** Does anyone ask about the past?
**Interviewer:** After an accident, the first question is who was qualified on that day.

It is natural to begin with `Firefighter`, then `Driver` and `Officer`, both kinds of firefighter, and on the second day an `OfficerWhoDrives`. The combinations are the café's trouble again. There is a worse one here, and it is time. Tomas passes his driving test in March. An object cannot change its class, so a new `Driver` object has to be made, everything copied over, and every list that held the old object mended. In September his breathing test runs out, and his class would have to change again, at midnight, by itself.

"Driver" is not what Tomas *is*. It is something he may do from one day to another. The person is one thing with an identity that lasts; the qualifications are parts, and each has dates.

### Python
```python
from datetime import date


@dataclass(frozen=True)
class Ticket:
    """A qualification: what it allows, its first day, and its last day if it runs out."""
    skill: str
    since: date
    until: date | None = None

    def __post_init__(self):
        if self.until is not None and self.until < self.since:
            raise ValueError(f"the ticket for {self.skill} ends before it begins")

    def valid_on(self, day):
        return self.since <= day and (self.until is None or day <= self.until)


@dataclass(frozen=True)
class Member:
    number: int  # who this is; everything else may change
    name: str
    tickets: tuple = ()

    def can(self, skill, day):
        return any(ticket.skill == skill and ticket.valid_on(day) for ticket in self.tickets)

    def with_ticket(self, ticket):
        return Member(self.number, self.name, (*self.tickets, ticket))


ENGINE = ("drive", "command", "breathe", "breathe")


@dataclass(frozen=True)
class Crew:
    seated: tuple   # (skill, member) pairs, one for each seat that is filled
    missing: tuple  # the skills of the seats that nobody can fill


def crew_for(seats, present, day):
    """Fills as many seats as possible with the people who are here, one seat each."""
    holder = {}  # member number -> index of the seat

    def seat(index, asked):
        """Find somebody for this seat, moving others to another seat when that helps."""
        for member in present:
            if member.number not in asked and member.can(seats[index], day):
                asked.add(member.number)
                if member.number not in holder or seat(holder[member.number], asked):
                    holder[member.number] = index
                    return True
        return False

    missing = tuple(seats[index] for index in range(len(seats)) if not seat(index, set()))
    by_number = {member.number: member for member in present}
    seated = sorted((index, by_number[number]) for number, index in holder.items())
    return Crew(tuple((seats[index], member) for index, member in seated), missing)


def cannot_spare(seats, members, day):
    """Everybody whose absence alone would keep the engine in the station."""
    if crew_for(seats, members, day).missing:
        raise ValueError("there is no crew even when everybody comes")
    return [m.name for m in members if crew_for(seats, [o for o in members if o is not m], day).missing]
```

### TypeScript
```typescript
// A qualification: what it allows, its first day, and its last day if it runs out. Days are "2026-06-10".
type Ticket = Readonly<{ skill: string; since: string; until?: string }>;

const validOn = (ticket: Ticket, day: string): boolean =>
  ticket.since <= day && (ticket.until === undefined || day <= ticket.until);

class Member {
  readonly number: number; // who this is; everything else may change
  readonly name: string;
  readonly tickets: readonly Ticket[];

  constructor(number: number, name: string, tickets: readonly Ticket[] = []) {
    const wrong = tickets.find((ticket) => ticket.until !== undefined && ticket.until < ticket.since);
    if (wrong !== undefined) throw new Error(`the ticket for ${wrong.skill} ends before it begins`);
    this.number = number;
    this.name = name;
    this.tickets = [...tickets];
  }

  can(skill: string, day: string): boolean {
    return this.tickets.some((ticket) => ticket.skill === skill && validOn(ticket, day));
  }

  withTicket(ticket: Ticket): Member {
    return new Member(this.number, this.name, [...this.tickets, ticket]);
  }
}

const ENGINE = ["drive", "command", "breathe", "breathe"] as const;

type Crew = Readonly<{
  seated: readonly (readonly [skill: string, member: Member])[]; // one pair for each seat that is filled
  missing: readonly string[]; // the skills of the seats that nobody can fill
}>;

function crewFor(seats: readonly string[], present: readonly Member[], day: string): Crew {
  // Fills as many seats as possible with the people who are here, one seat each.
  const holder = new Map<number, number>(); // member number -> index of the seat
  const seat = (index: number, asked: Set<number>): boolean => {
    // Find somebody for this seat, moving others to another seat when that helps.
    for (const member of present) {
      if (asked.has(member.number) || !member.can(seats[index], day)) continue;
      asked.add(member.number);
      const held = holder.get(member.number);
      if (held === undefined || seat(held, asked)) {
        holder.set(member.number, index);
        return true;
      }
    }
    return false;
  };
  const missing = seats.filter((_, index) => !seat(index, new Set()));
  const seated = seats.flatMap((skill, index) =>
    present.filter((member) => holder.get(member.number) === index).map((member) => [skill, member] as const),
  );
  return { seated, missing };
}

function cannotSpare(seats: readonly string[], members: readonly Member[], day: string): string[] {
  // Everybody whose absence alone would keep the engine in the station.
  if (crewFor(seats, members, day).missing.length > 0) throw new Error("there is no crew even when everybody comes");
  return members
    .filter((member) => crewFor(seats, members.filter((other) => other !== member), day).missing.length > 0)
    .map((member) => member.name);
}
```

A `Ticket` is one qualification. Its last day is included, as on the paper certificate, and a ticket that never runs out has no last day. Tickets are not edited and not removed. When Olek passes the test again, he gets a second ticket, and the gap between the two stays visible. That is why the accident question can be answered: `olek.can("breathe", date(2026, 6, 10))` gives the answer for that day, whenever it is asked.

`can` takes the day as an argument and never looks at a clock. The station decides that the day is the one on which the pagers went off, and a call that begins at 23:50 does not lose its crew at midnight.

![A timeline from May to October 2026 for five people: bars for their tickets to drive, to command and to use breathing apparatus; Olek's breathing ticket has a gap from 1 to 14 June and Tomas's ends on 31 August](03-tickets.svg)
<p align="center">Figure 11: each person is one row that never changes, and what they may do is a set of bars; a vertical line is a day, and the crew must be found in what it crosses</p>

### One person, one seat

Ines can drive and command. Tomas can drive and wear breathing apparatus. Bea and Olek wear breathing apparatus. It is 20 June, and all four are here. Can the engine go?

The obvious way goes through the seats and takes the first person who fits. The driver's seat goes to Ines. For command, nobody is left: only Ines could. The engine stays, although a crew is standing beside it. Tomas should drive, so that Ines can command.

`crew_for` does what a person at the station would do. If somebody who could command is already sitting in the driver's seat, it asks whether *that* seat could be filled by somebody else, and so on down the line. Each search either ends with one more seat filled or shows that no reshuffling can fill it, and `asked` makes sure that nobody is asked twice in one search. This is a standard method for matching people to places, by *augmenting paths*, and it finds the largest possible number of filled seats.

![Two pictures of four people and four seats: on the left the first person who fits is taken, Ines drives and command is empty; on the right Tomas drives, Ines commands and all four seats are filled](03-seats.svg)
<p align="center">Figure 12: the same four people; the seat for command can be filled only by moving Ines out of the driver's seat</p>

How often does it matter? Try ten invented stations of twelve people, with two thousand calls each, where everybody turns up with an even chance.

```python
def first_who_fits(seats, present, day):
    """The obvious way: go through the seats and take the first free person who can fill each."""
    free, missing = list(present), []
    for skill in seats:
        member = next((m for m in free if m.can(skill, day)), None)
        if member is None:
            missing.append(skill)
        else:
            free.remove(member)
    return tuple(missing)


def a_year_of_calls(calls=2000, seed=12):
    """An invented station of twelve; for each call, everybody turns up with an even chance."""
    rng, day, always = random.Random(seed), date(2026, 6, 10), date(2020, 1, 1)
    likely = {"drive": 0.4, "command": 0.3, "breathe": 0.6}
    members = [Member(n, f"member {n}", tuple(Ticket(skill, always) for skill, p in likely.items() if rng.random() < p))
               for n in range(12)]
    could = obvious = 0
    for _ in range(calls):
        here = [m for m in members if rng.random() < 0.5]
        could += not crew_for(ENGINE, here, day).missing
        obvious += not first_who_fits(ENGINE, here, day)
    return {"calls": calls, "a crew was there": could, "found the obvious way": obvious}
```

Over the ten stations, a crew was there for 13,468 of 20,000 calls, and the obvious way found it for 11,543. In one call out of seven where the engine could have gone, it would have stayed. The average hides the more useful fact: at one station the two ways never differed, and at another the obvious way failed in more than a third of the possible calls. It depends on whether the people with several tickets happen to be asked first. A tester with one example station might conclude that the simple loop is fine.

### The question nobody had asked

Because a `Member` is only a value and `crew_for` only a calculation, new questions are cheap. `cannot_spare` leaves out one person at a time and asks whether there is still a crew. For five qualified people, day by day:

| Day | Who cannot be spared |
| --- | --- |
| 31 May 2026 | nobody |
| 1 to 14 June 2026 | Ines, Tomas, Bea, Ruth |
| 15 June 2026 | nobody |

Olek's ticket ran out on 31 May, and his new one begins on 15 June. During those two weeks four people out of four are needed for every call, and none of them can go to a wedding. Nothing was wrong with any single record. The gap was visible only when all the tickets were laid side by side for one day, and the calendar can be searched for such days a year ahead.

With inheritance there would have been nothing to search. A class says what somebody is now.

### What was left out

The two remaining seats, for people in training. Who drives when three can: perhaps the one who has driven least this year, which is a rule to be swapped, as in Chapter 4. And whether the crew may leave with three, which is a decision for a person. `missing` tells that person which seat is empty.

## Nine libraries and one set of rules

A town has nine library branches, and every branch has two or three desks. How long is a loan? How many items may one person have? The town decides, a branch may differ, and a desk may differ from its branch.

This sounds like inheritance in its purest form: a branch is like the town, except where it says otherwise. Many programs write it down in just that way.

```text
class TownSettings:                  loan_days = 21;  items = 12;  fine = 0
class EastBranch(TownSettings):      loan_days = 14
class EastChildrensDesk(EastBranch): items = 20
```

As a description it is perfect. As a program it means that a librarian who wants to lend for a week longer needs a release, that a tenth branch is a new class, and that nobody can ask the running program *why* the children's desk says 14. What is right about it is the looking-up: ask yourself, and if you have nothing to say, ask the one above. That can be done by objects.

### Python
```python
class Layer:
    """What one level has decided, on top of the level above it. Silence means "as above"."""

    def __init__(self, name, above=None, /, **says):
        self.name, self.above = name, above
        self._says, self._fixed = {}, set()
        for setting, value in says.items():
            self.say(setting, value)

    def say(self, setting, value):
        if self.above is not None:
            self.above.find(setting)  # raises when there is no such setting
            for level in self.above.from_the_top():
                if setting in level._fixed:
                    raise ValueError(f"{setting} is fixed by {level.name}")
        self._says[setting] = value

    def leave_to_above(self, setting):
        """Take back what this level said. Not the same as saying what the level above says."""
        if self.above is None:
            raise ValueError(f"nobody is above {self.name}, so {setting} needs a value here")
        self._says.pop(setting, None)

    def fix(self, setting):
        """From now on, no level below may differ."""
        self.find(setting)
        self._fixed.add(setting)

    def find(self, setting):
        """The value that counts here, and the name of the level that said so."""
        answer = None
        for level in self.from_the_top():
            if setting in level._says:
                answer = level._says[setting], level.name
            if setting in level._fixed:
                break
        if answer is None:
            raise ValueError(f"there is no setting called {setting}")
        return answer

    def from_the_top(self):
        return [*(self.above.from_the_top() if self.above else []), self]
```

### TypeScript
```typescript
type Setting = string | number | boolean;

class Layer {
  // What one level has decided, on top of the level above it. Silence means "as above".
  readonly name: string;
  private readonly above: Layer | null;
  private readonly says = new Map<string, Setting>();
  private readonly fixed = new Set<string>();

  constructor(name: string, above: Layer | null, says: Readonly<Record<string, Setting>> = {}) {
    this.name = name;
    this.above = above;
    for (const [setting, value] of Object.entries(says)) this.say(setting, value);
  }

  say(setting: string, value: Setting): void {
    if (this.above !== null) {
      this.above.find(setting); // throws when there is no such setting
      const fixer = this.above.fromTheTop().find((level) => level.fixed.has(setting));
      if (fixer !== undefined) throw new Error(`${setting} is fixed by ${fixer.name}`);
    }
    this.says.set(setting, value);
  }

  leaveToAbove(setting: string): void {
    // Take back what this level said. Not the same as saying what the level above says.
    if (this.above === null) throw new Error(`nobody is above ${this.name}, so ${setting} needs a value here`);
    this.says.delete(setting);
  }

  fix(setting: string): void {
    // From now on, no level below may differ.
    this.find(setting);
    this.fixed.add(setting);
  }

  find(setting: string): readonly [value: Setting, saidBy: string] {
    // The value that counts here, and the name of the level that said so.
    let answer: readonly [Setting, string] | null = null;
    for (const level of this.fromTheTop()) {
      const value = level.says.get(setting);
      if (value !== undefined) answer = [value, level.name];
      if (level.fixed.has(setting)) break;
    }
    if (answer === null) throw new Error(`there is no setting called ${setting}`);
    return answer;
  }

  fromTheTop(): Layer[] {
    return [...(this.above?.fromTheTop() ?? []), this];
  }
}
```

A layer holds only what its own level has *decided*, and a reference to the layer above. The part that it holds is shared: all nine branches point to the same town. That sharing is the purpose. When the town goes from 21 days to 28, it says so once, and every branch that has not decided otherwise lends for 28 days from the next question on.

`find` returns the value with the name of the level that said it. The screen can show "14 days (East branch)" or "28 days (the town)", and "why?" needs no detective work.

| Step | Children's desk: loan days | Why |
| --- | --- | --- |
| the town says 21, East branch says 14 | 14 | East branch |
| the town changes to 28 | 14 | East branch has decided |
| East branch takes its own back | 28 | the town |

### The button that saved too much

The first settings screen had a flaw that took a year to show. It opened with all the values that applied to the branch, the librarian changed one, and "save" wrote the whole form back.

West branch wanted 15 items in place of 12. The librarian changed that one box and saved, and from then on West branch had also *decided* that loans last 21 days, that there is no fine and that reminders go out after 3 days, because those numbers had been on the form. Nothing looked different. In the following spring the town went to 28 days, every branch that had said nothing followed, and West branch stayed at 21. Everybody was sure that somebody at West branch must have wanted it.

Saying the same thing as the level above is not the same as saying nothing. Both give 21 today, and they part company when the level above changes its mind. The form was given two buttons for each setting, "different here" and "as the town". The second calls `leave_to_above`, and "save" sends only what was touched.

![Three levels as rows and four settings as columns; filled cells are decisions, empty cells look upwards; after the save button West branch has four filled cells instead of one, and the town's new 28 days does not reach it](03-layers.svg)
<p align="center">Figure 13: a filled cell is a decision, an empty one looks up; the careless form filled every cell of West branch</p>

### What may not be changed

In the same spring the council abolished fines and wanted no branch to bring them back. `fix` marks a setting, and from that level down nobody may differ. There is a trap in the order of events: East branch had set a fine *before* the town fixed it at 0. Refusing new decisions would not have been enough, since the old one was still lying in East branch's layer. So `find` walks from the top and stops at the first level that has fixed the setting. Whatever lies below it no longer counts.

Two more refusals are deliberate. A level cannot invent a setting that the top does not have, so `lone_days` is caught when it is typed and not when somebody wonders why nothing changes. And the top must have a value for everything, so that `find` always ends with an answer.

If you write JavaScript, you have met this design in the language itself. A JavaScript object that lacks a property looks for it in its *prototype*, another object:

```text
const town = { loanDays: 21 };
const east = Object.create(town);        east.loanDays is 21
town.loanDays = 28;                      east.loanDays is 28
east.loanDays = 14;                      east.loanDays is 14
delete east.loanDays;                    east.loanDays is 28
```

Python has the same for dictionaries, `collections.ChainMap`. Neither tells you who answered or allows a value to be fixed, which is why the class above exists.

So the café's lesson needs a finer edge. What did the damage there was not "look at the parent when I have nothing to say". It was that the parent was chosen when the program was written, for *behaviour*, once and for all. Between objects, for data, with a parent that can be named on the screen, looking up is a fine idea.

## Eight ways to have a part

"Use composition" is one phrase for several designs. These are the ones you have met, lined up by what the whole knows about its parts.

| Shape | The whole holds | In this chapter | Decide on purpose |
| --- | --- | --- | --- |
| A list of values | any number of equal things | a drink and its extras | how each fact combines; what "none" and "unknown" mean |
| Named slots | one thing under each name | a prop and its modules | which names must be there |
| One inside another | a single thing with the same interface | adjusted, remembered probes | the order; what happens when the inner one calls itself |
| A tree of values | things that may hold things, fixed when made | sets and school parties | which code was counting parts |
| A tree that changes | one table of who is in what | the orchestra's lorry | circles, limits on every level |
| Parts with dates | everything that ever applied | tickets at the fire station | whether the last day counts; whose clock |
| Layers | its own decisions, and the layer above | libraries' settings | that silence and agreement differ; what may be fixed |
| Side by side | nothing: two objects told by a third | a tab and a stamp card | who tells them, and what if one fails |

Reading down the table, the whole has more and more to take care of. A list of values needs almost nothing. A tree that changes needs a guardian. When a design feels heavy, look one row up and ask what keeps you from using that one. The café could have used named slots, one each for milk, size and ice, until somebody wanted two syrups.

The last row of the table belongs there although nothing is held. It is the loosest way for two things to work together, and it moves the difficulty into the object that tells them both. That is the subject of the section after next.

### Drawing them on a whiteboard

In an interview you will be asked to draw, and four kinds of line are enough.

![Four small diagrams with their lines: a drink with a filled diamond and extras, a loyal tab with a hollow diamond and a stamp card, a pennant with a hollow triangle pointing to a cutting job, and a magnet lock with a dashed line and hollow triangle pointing to the interface Releases](03-notation.svg)
<p align="center">Figure 14: the four lines, each with the sentence to say while you draw it</p>

The diamond stands at the *whole*, not at the part; drawing it at the wrong end is the most common slip, and an interviewer will wonder whether you meant it. Filled means that the part belongs to this whole alone and goes when it goes. Hollow means borrowed. People have argued for decades about borderline cases, so do not spend interview time on them: say "it's passed in, the card outlives the tab", and the diamond hardly matters. The triangle points *to the parent*, from the one that depends to the one depended on.

Write the numbers at the ends, because they carry decisions: `0..*` extras, exactly 1 menu, `1..*` levels in a chain of settings. And draw a second picture, of objects and not of classes: the actual oat latte with its three parts, or the actual lorry with crate A. Most mistakes in a design with parts, the circle, the shared list, the piece that is in two places, cannot be seen in a class diagram at all. They are plain as soon as you draw two real objects and an arrow.

## Refactoring the seed library's packets

A seed library lends seeds. You take a packet in spring, grow the plants, and bring some seed back in autumn. A program prints the words on the packets, and it has grown a family.

```python
from textwrap import wrap


class Packet:
    """The words on a seed packet."""
    WIDTH = 30

    def __init__(self, seed):
        self.seed = seed

    def text(self):
        lines = [self.top(), *self.middle(), self.bottom()]
        return "\n".join(piece for line in lines for piece in wrap(line, self.WIDTH))

    def top(self):
        return self.seed["name"].upper()

    def middle(self):
        return [f"sow {self.seed['sow']}, {self.seed['depth_mm']} mm deep"]

    def bottom(self):
        return f"please bring some seed back by {self.seed['back_by']}"


class ColdPacket(Packet):
    """For seeds that need some weeks of cold before they will grow."""

    def middle(self):
        return [f"first {self.seed['cold_weeks']} weeks in the fridge", *super().middle()]


class GlovesPacket(Packet):
    def top(self):
        return "WEAR GLOVES: " + super().top()

    def bottom(self):
        return "the hairs on this seed make skin itch; " + super().bottom()


class LargePacket(Packet):
    """Large type: shorter lines and no capitals."""
    WIDTH = 18

    def top(self):
        return self.seed["name"]


class LargeColdPacket(ColdPacket):
    WIDTH = 18

    def top(self):
        return self.seed["name"]  # copied from LargePacket


class LargeGlovesPacket(GlovesPacket):
    WIDTH = 18

    def top(self):
        return self.seed["name"]  # copied from LargePacket


def paper_for(packet):
    return "yellow" if isinstance(packet, GlovesPacket) else "white"
```

Six classes, used in fourteen places. When a volunteer adds a seed, she chooses the class. Now the library has been given a lantern bean, which needs eight weeks of cold *and* makes the skin itch. There is no `ColdGlovesPacket`, still less a large one. Last week somebody printed a `ColdPacket` and wrote "gloves!!" on it with a felt pen.

The goal is easy to see after this chapter: notes and layout are parts. The difficulty is getting there while the library keeps printing.

### Step 1: find out who depends on the family

In a refactoring of one function, the callers know only the function. With a class tree, they may know the *tree*. Search for all the ways in which a program can depend on the shape of a family:

| Search for | Found | What it means |
| --- | --- | --- |
| the class names, being called | 14 places | they choose a class for a seed |
| `isinstance`, `type(...)`, class names in strings | 1: `paper_for` | yellow paper depends on the parent of `LargeGlovesPacket` |
| `extends` or a base class, outside this file | none | nobody else has added a child |
| saved class names, in files or a database | none | but look: some storage libraries write them without saying so |

The second row is the valuable one. If `LargeGlovesPacket` had been made a child of `LargePacket` instead of `GlovesPacket`, the words could easily have been the same and the paper white. A family tree is part of the interface as soon as somebody asks `isinstance`, and it is a part that no test of `text()` can see.

### Step 2: flatten it on paper

Before taking a hierarchy apart, find out what each class really does. Go through the methods and write down where each class gets each one.

![A table of the six packet classes against their methods top, middle, bottom and width; each cell names the class that supplies it, and the two copied top methods are marked, one of which lost the words wear gloves](03-packets.svg)
<p align="center">Figure 15: who supplies what; each marked cell is a copy, and one of the copies dropped the warning</p>

The table makes one cell jump out. `LargeGlovesPacket` has its own `top`, copied from `LargePacket`, and it returns the bare name. So the large packet for velvet vetch does not begin with "Wear gloves". Its parent put the warning into `top`, the copy replaced `top`, and the warning went with it. It is the oat-milk hot chocolate again, in a program that has been running for two years.

What now? The rule of refactoring is to change the structure and leave the behaviour alone. It is a good rule, and it is not a reason to go on printing packets without a warning. Stop, repair the *old* code in one line, test it, release it today, and tell the volunteers to look through the box. Then carry on from a version that is right.

```text
class LargeGlovesPacket(GlovesPacket):
    def top(self):
        return "Wear gloves: " + self.seed["name"]
```

### Step 3: record what it prints

For each class, take the seeds that belong to it and store the text and the paper. Seeds that do not belong would only record a volunteer's mistakes. This list of (class, seed, text, paper) is the judge for all the steps that follow. It also has to contain something that does not fit on a line, or the wrapping is never exercised.

### Step 4: pull out one direction

The family varies in two directions, what is said and how it is set. Take the layout first, because it is the one with the copies. `Packet` gets a second argument, a `Layout` with a width and a choice about capitals, and applies it in one place, in `text`. Then the three large classes are empty, and they become functions, so that no caller has to change yet:

```text
def LargeColdPacket(seed):
    return ColdPacket(seed, LARGE)
```

Run the record: all six agree. From here on, "large" is a value. It is worth releasing at this point. The next step may wait a week, and if it has to, nothing is half done.

### Step 5: pull out the other

What do cold and gloves add? Something in front of the name, a line above the sowing line, something in front of the last line, a colour of paper. That is a `Note` with four fields, each of which may be empty.

There is one more decision, and it changes who is responsible. A volunteer used to choose the class. But that a seed needs cold is a fact about the seed, already in its record as `cold_weeks`. So the packet can work out its notes itself, and choosing the wrong one is no longer possible.

### Python
```python
@dataclass(frozen=True)
class Note:
    """What one fact about a seed adds to its packet."""
    mark: str = ""   # goes in front of the name
    first: str = ""  # a line above the sowing line
    last: str = ""   # goes in front of the bottom line
    paper: str = ""  # a colour, when the fact asks for one


@dataclass(frozen=True)
class Layout:
    width: int
    capitals: bool


NORMAL, LARGE = Layout(30, True), Layout(18, False)


def notes_for(seed):
    notes = []
    if seed.get("cold_weeks"):
        notes.append(Note(first=f"first {seed['cold_weeks']} weeks in the fridge"))
    if seed.get("itchy"):
        notes.append(Note(mark="Wear gloves: ", last="the hairs on this seed make skin itch; ", paper="yellow"))
    return tuple(notes)


class SeedPacket:
    def __init__(self, seed, layout=NORMAL):
        self._seed, self._layout, self._notes = seed, layout, notes_for(seed)

    def text(self):
        seed, notes = self._seed, self._notes
        top = "".join(note.mark for note in notes) + seed["name"]
        lines = [
            top.upper() if self._layout.capitals else top,
            *(note.first for note in notes),
            f"sow {seed['sow']}, {seed['depth_mm']} mm deep",
            "".join(note.last for note in notes) + f"please bring some seed back by {seed['back_by']}",
        ]
        return "\n".join(piece for line in lines for piece in wrap(line, self._layout.width))

    def paper(self):
        return next((note.paper for note in self._notes if note.paper), "white")
```

### TypeScript
```typescript
type Seed = Readonly<{
  name: string;
  sow: string;
  depthMm: number;
  backBy: string;
  coldWeeks?: number;
  itchy?: boolean;
}>;

// What one fact about a seed adds to its packet.
type Note = Readonly<{
  mark?: string; // goes in front of the name
  first?: string; // a line above the sowing line
  last?: string; // goes in front of the bottom line
  paper?: string; // a colour, when the fact asks for one
}>;

type Layout = Readonly<{ width: number; capitals: boolean }>;

const NORMAL: Layout = { width: 30, capitals: true };
const LARGE: Layout = { width: 18, capitals: false };

function notesFor(seed: Seed): Note[] {
  const notes: Note[] = [];
  if (seed.coldWeeks) notes.push({ first: `first ${seed.coldWeeks} weeks in the fridge` });
  if (seed.itchy) notes.push({ mark: "Wear gloves: ", last: "the hairs on this seed make skin itch; ", paper: "yellow" });
  return notes;
}

function wrapWords(line: string, width: number): string[] {
  const lines: string[] = [];
  for (const word of line.split(" ").filter((part) => part !== "")) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + 1 + word.length <= width) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

class SeedPacket {
  private readonly seed: Seed;
  private readonly layout: Layout;
  private readonly notes: readonly Note[];

  constructor(seed: Seed, layout: Layout = NORMAL) {
    this.seed = seed;
    this.layout = layout;
    this.notes = notesFor(seed);
  }

  text(): string {
    const { name, sow, depthMm, backBy } = this.seed;
    const all = (field: "mark" | "last"): string => this.notes.map((note) => note[field] ?? "").join("");
    const top = all("mark") + name;
    const lines = [
      this.layout.capitals ? top.toUpperCase() : top,
      ...this.notes.map((note) => note.first ?? ""),
      `sow ${sow}, ${depthMm} mm deep`,
      `${all("last")}please bring some seed back by ${backBy}`,
    ];
    return lines.flatMap((line) => wrapWords(line, this.layout.width)).join("\n");
  }

  paper(): string {
    return this.notes.find((note) => note.paper !== undefined)?.paper ?? "white";
  }
}
```

Run the record again. Then the lantern bean, which no class could print:

```text
WEAR GLOVES: LANTERN BEAN                Wear gloves:
first 8 weeks in the fridge              Lantern bean
sow April, 30 mm deep                    first 8 weeks in
the hairs on this seed make              the fridge
skin itch; please bring some             sow April, 30 mm
seed back by October                     deep ...
```

Nobody wrote code for a cold seed with gloves in large type.

### Step 6: ask the object, and clean up

`paper_for(packet)` with its `isinstance` becomes `packet.paper()`. The question used to be "what are you?", followed by a conclusion that the caller drew. Now it is the question that the caller had in the first place. Then the fourteen callers move, one at a time, from `LargeColdPacket(seed)` to `SeedPacket(seed, LARGE)`; the six old names are deleted when a search finds nobody left; and the record is replaced by five or six rows that a person has read and agreed to.

| Step | Classes | Combinations that can be printed | Checked with |
| --- | --- | --- | --- |
| before | 6 | 6 of 8, one of them wrong | |
| 2, the repair | 6 | 6 of 8 | a packet read aloud |
| 4, layout pulled out | 3, and a value | 6 of 8 | the record |
| 5, notes pulled out | 1, and two kinds of value | 8 of 8 | the record, and the lantern bean |

The steps would be the same for sixty classes. Look for callers of the tree, flatten on paper, record, then pull out *one* direction and release. The temptation is to pull out all directions at once, because by now you can see them. Then the first difference in the record has two possible causes, and each evening you leave the program in a state that cannot be released.

## Two parts, one promise

"Every drink on the bill earns a stamp" is a promise about two objects. `Tab` cannot keep it alone, and neither can `StampCard`. As long as both live in one program and neither can fail, telling one and then the other is enough. Take either condition away and the order of the telling becomes a design decision.

### One of them fails

The café opens a second counter, and the cards move to a small computer in the office, so that both tills see the same card. Now `stamp` can fail while `add` cannot. What should happen to the sale?

Look first at what the simple `LoyalTab.add_round` would do. It adds the round to the bill and then calls the card. If the card raises an error, the drinks are on the bill, the error travels up, and the screen says "failed". The barista presses the button again, and the round is on the bill twice.

| Possibility | Bill | Stamps | For this café |
| --- | --- | --- | --- |
| stamp first, then bill | right | given, even if the sale is broken off | stamps are worth money |
| refuse the sale when the card is away | nothing sold | none | a queue of thirty people waits for an office computer |
| take the drinks off the bill again | right in the end | none | possible here; not when the first part has printed something |
| sell, write down the stamps as owed, try later | right | right, a little later | chosen |

The choice rests on which part matters more, and the café answers without hesitation: the bill must be right now, and the stamps must be right by the end of the evening. So the bill comes first, nothing that happens to the stamps may disturb it, and what is owed is written down where it can be seen.

### Python
```python
class CardAway(Exception):
    """The computer that keeps the cards does not answer."""


class Till:
    """Tells a tab and a card about the same sale. The bill comes first; the stamps may follow later."""

    def __init__(self, tab, card):
        self._tab, self._card = tab, card
        self.owed = 0  # stamps that the card has not heard about yet

    def sell(self, item):
        self._tab.add(item)
        self.owed += cups(item)
        self.pass_on_stamps()

    def pass_on_stamps(self):
        if self.owed > 0:
            try:
                self._card.stamp(self.owed)
            except CardAway:
                return  # still owed; the next sale tries again
            self.owed = 0
```

### TypeScript
```typescript
class CardAway extends Error {} // the computer that keeps the cards does not answer

class Till {
  // Tells a tab and a card about the same sale. The bill comes first; the stamps may follow later.
  owed = 0; // stamps that the card has not heard about yet
  private readonly tab: Tab;
  private readonly card: Stampable;

  constructor(tab: Tab, card: Stampable) {
    this.tab = tab;
    this.card = card;
  }

  sell(item: Sellable): void {
    this.tab.add(item);
    this.owed += cups(item);
    this.passOnStamps();
  }

  passOnStamps(): void {
    if (this.owed === 0) return;
    try {
      this.card.stamp(this.owed);
    } catch (error) {
      if (error instanceof CardAway) return; // still owed; the next sale tries again
      throw error;
    }
    this.owed = 0;
  }
}
```

`Till` is the object that the chapter has promised for a while. It holds the tab and the card side by side, counts with `cups`, and is the only place that knows the promise. With a card computer that is away for the second and third sale of four:

```text
sold                     stamps on the card     owed
latte                            1                0
tea                              1                1      no answer
tea and mocha as a set           1                3      no answer
latte                            5                0
```

Two things are still missing for a real shop. `owed` must survive a restart, so it belongs in the same file as the bill. And if the office computer records the stamps but its answer is lost, the till will send them again. Chapter 1, Start From Behaviour, deals with messages that arrive twice: each one carries a number, and the receiver remembers the numbers it has seen.

### Two hands on one card

The second counter brings another problem. A couple share a card with eight stamps, so one free drink. They stand at two tills and ask for it at the same moment.

![A timeline of two tills: both read one free drink left, both decide yes, both record it as taken, and two free drinks are given for eight stamps](03-double-claim.svg)
<p align="center">Figure 16: looking and taking are two steps, and the other till fits between them</p>

`StampCard` tells you how many free drinks have been earned. It does not know how many have been claimed. A promise is hiding between those two numbers, that no more are claimed than were earned, and nobody owns it. Give it to an object that holds both:

### Python
```python
from threading import Lock


class SharedCard:
    """A stamp card that two tills may use at the same moment. It holds the card and the claims on it."""

    def __init__(self, card):
        self._card, self._taken, self._lock = card, 0, Lock()

    def stamp(self, count=1):
        with self._lock:
            self._card.stamp(count)

    def take_free_drink(self):
        """True once for every free drink earned. Looking and taking are one step."""
        with self._lock:
            if self._taken >= self._card.free_drinks_earned():
                return False
            self._taken += 1
            return True
```

### TypeScript
```typescript
class SharedCard implements Stampable {
  // A stamp card that two tills may use. It holds the card and the claims on it.
  private readonly card: StampCard;
  private taken = 0;

  constructor(card: StampCard) {
    this.card = card;
  }

  stamp(count = 1): void {
    this.card.stamp(count);
  }

  takeFreeDrink(): boolean {
    // True once for every free drink earned. There is no await between looking and taking.
    if (this.taken >= this.card.freeDrinksEarned()) return false;
    this.taken += 1;
    return true;
  }
}
```

A lock inside `StampCard` alone would not help, and neither would one around the counting of claims. Each number would be safe, and the gap between them would remain. The lock has to belong to whoever makes the promise, and it has to cover every step from looking to taking. The same reasoning tells you where *not* to put one: `Drink`, `Extra` and `Bundle` never change, so any number of threads can share them.

The TypeScript version has no lock, and is right as it stands, because nothing else can run between two lines without an `await`. If the card moved to the office computer and `takeFreeDrink` had to wait for an answer between looking and taking, the gap would be back. The usual answer is to send the whole question, "take one if there is one", to the place where the card lives.

`SharedCard` has a method `stamp`, so it goes wherever a card goes, into a `LoyalTab` or a `Till`, and neither was changed. It did not inherit from `StampCard` to manage that. It has one.

## Whose part is it?

A `LoyalTab` holds a tab and a card, and a `Drink` holds its extras. In a class diagram the three lines look alike, and they behave quite differently on the day something is copied, closed or shared.

| The part is | Who makes it | What happens to it when the whole goes | Safe to share? | Example |
| --- | --- | --- | --- | --- |
| a value | anybody | nothing; nobody can tell two equal ones apart | yes, freely | an `Extra` in a drink |
| owned | the whole, in its constructor | it goes too | no; it must never get out | the `Tab` inside a `LoyalTab` |
| borrowed | somebody else, and it is passed in | it lives on | yes, that is the point | the `StampCard` in a `LoyalTab`, the town above a branch |

You can read the difference in the constructor. `self._tab = Tab()` owns. `self._card = card` borrows. Most trouble with parts comes from treating one kind as another.

**Handing out what you own.** If `LoyalTab` had a method that returned its `_tab`, a caller could add a drink to it and earn no stamp. Return the answer to a question, or a copy, or a read-only view. The same goes for the other direction: if a caller passes in a list and you keep it, you own a list that somebody else can change. `Bundle` in TypeScript copies its items for that reason.

**Copying the shell.** The workshop wants a second chest like the first. Python's `copy.copy(chest)` makes a new `Prop` with the *same* dictionary of modules, so releasing one chest's lid releases the other's, and fitting a new lamp in one fits it in both. A shallow copy is right for values, wrong for owned parts, and for borrowed parts it is usually what you want. That is why "copy this object" has no general answer, and why a design with values needs the question so seldom.

**Closing what you borrowed.** A probe holds a cable open. If each of two wrappers closes the probe when it is finished, the first one to finish cuts off the other. The rule is short: whoever opened it closes it. `Remembering` was given its thermometer, so it never closes one. The function that opened the cable and built the stack closes the cable, after everything that uses it.

## Parts in storage

### A kind that this release does not know

The workshop saves each prop as a line of text and loads it when the room starts. Values are easy, and the café's drinks need no thought: a name, a price, and rows of names and prices. Modules have behaviour, and behaviour cannot be saved. What is saved is a *kind* and the settings, and on loading, a table says which class goes with which kind.

### Python
```python
import json


class Unknown:
    """A module of a kind that this release has never heard of. It can do nothing, and it loses nothing."""

    def __init__(self, row):
        self.row = row


# kind -> its class, the settings to save, and how to make one from saved settings and the controller box
SAVED_KINDS = {
    "magnet lock": (MagnetLock, lambda m: {"wire": m.wire.number}, lambda row, box: MagnetLock(box[row["wire"]])),
    "glow": (Glow, lambda m: {"wire": m.wire.number}, lambda row, box: Glow(box[row["wire"]])),
    "dial": (Dial, lambda m: {"start": m.start}, lambda row, box: Dial(row["start"])),
}


def module_row(module):
    if isinstance(module, Unknown):
        return module.row
    for kind, (made_by, settings, _) in SAVED_KINDS.items():
        if type(module) is made_by:
            return {"kind": kind, **settings(module)}
    raise ValueError(f"nobody has said how to save a {type(module).__name__}")


def save_prop(prop):
    return json.dumps({"name": prop.name, "modules": {name: module_row(m) for name, m in prop.modules.items()}})


def load_prop(text, box):
    data, modules = json.loads(text), {}
    for name, row in data["modules"].items():
        if row.get("kind") not in SAVED_KINDS:
            modules[name] = Unknown(row)
            continue
        try:
            modules[name] = SAVED_KINDS[row["kind"]][2](row, box)
        except KeyError as missing:
            raise ValueError(f"{data['name']}.{name}: no {missing} in the row or in the box") from None
    return Prop(data["name"], **modules)
```

### TypeScript
```typescript
type ModuleRow = Readonly<{ kind: string; wire?: number; start?: string }>;
type Box = ReadonlyMap<number, Wire>;

class Unknown {
  // A module of a kind that this release has never heard of. It can do nothing, and it loses nothing.
  readonly row: ModuleRow;

  constructor(row: ModuleRow) {
    this.row = row;
  }
}

function wireOf(row: ModuleRow, box: Box): Wire {
  const wire = box.get(row.wire ?? -1);
  if (wire === undefined) throw new Error(`there is no wire ${row.wire} for this ${row.kind}`);
  return wire;
}

const SAVED_KINDS: ReadonlyMap<string, (row: ModuleRow, box: Box) => object> = new Map([
  ["magnet lock", (row: ModuleRow, box: Box): object => new MagnetLock(wireOf(row, box))],
  ["glow", (row: ModuleRow, box: Box): object => new Glow(wireOf(row, box))],
  ["dial", (row: ModuleRow): object => new Dial(row.start ?? "12:00")],
]);

function moduleRow(module: object): ModuleRow {
  if (module instanceof Unknown) return module.row;
  if (module instanceof MagnetLock) return { kind: "magnet lock", wire: module.wire.number };
  if (module instanceof Glow) return { kind: "glow", wire: module.wire.number };
  if (module instanceof Dial) return { kind: "dial", start: module.start };
  throw new Error(`nobody has said how to save a ${module.constructor.name}`);
}

const saveProp = (prop: Prop): string =>
  JSON.stringify({ name: prop.name, modules: Object.fromEntries([...prop.modules].map(([name, m]) => [name, moduleRow(m)])) });

function loadProp(text: string, box: Box): Prop {
  const data = JSON.parse(text) as { name: string; modules: Record<string, ModuleRow> };
  const made = Object.entries(data.modules).map(([name, row]) => {
    const make = SAVED_KINDS.get(row.kind);
    return [name, make === undefined ? new Unknown(row) : make(row, box)];
  });
  return new Prop(data.name, Object.fromEntries(made));
}
```

The interesting line is the one about `Unknown`. The warehouse has two computers, and the workshop updates them on different days. The newer one saves a wardrobe with an `electric bolt`, a kind that came with the last release. Then the older one opens the file. What should it do?

It could refuse to load: safe, and the whole room is closed because of one door. It could leave out what it does not understand, which looks friendly. Then somebody corrects a lamp on the older computer and presses save, and the bolt is gone from the file. The first anybody hears of it is on the newer computer, where the wardrobe now has one door.

So it keeps the row, exactly as it was, inside a module that has no abilities at all. Loading and saving give back the same text. And because an `Unknown` cannot release, the room's own check does the rest:

```text
Room([wardrobe], must_release=("wardrobe.left", "wardrobe.right"))
ValueError: the red button would not open wardrobe.left
```

For an unknown lamp the evening can go on. For an unknown lock it cannot. Neither the loader nor the module decides that. The room does, which knows what must open.

One gap remains. A *known* kind with a new setting, say a glow with a colour, loses the colour when an older release loads and saves it. The cure is the same: keep the settings you do not recognise, and write them back.

### Who is inside whom, in a table

The orchestra's load is a table already, so it goes into a database as it is: one row for each piece, with a column naming the container. Two questions then need some care, because each has to follow the column over and over, and SQL can do that in one statement.

```python
import sqlite3


def save_load(load):
    db = sqlite3.connect(":memory:")
    db.execute("""create table pieces (label text primary key, kg integer not null, holds_kg integer not null,
                  worth integer not null, inside text references pieces (label))""")
    db.execute("create index by_container on pieces (inside)")
    db.executemany("insert into pieces values (?, ?, ?, ?, ?)", load.rows())
    return db


def where_is(db, label):
    """From the piece outwards to the lorry, in one question."""
    return [name for name, in db.execute("""
        with recursive around (label, inside) as (
            select label, inside from pieces where label = ?
            union
            select outer_one.label, outer_one.inside
            from pieces outer_one join around on outer_one.label = around.inside)
        select label from around""", (label,))]


def weight_in(db, label):
    """The piece and everything in it, however deep."""
    return db.execute("""
        with recursive within (label, kg) as (
            select label, kg from pieces where label = ?
            union
            select inner_one.label, inner_one.kg
            from pieces inner_one join within on inner_one.inside = within.label)
        select sum(kg) from within""", (label,)).fetchone()[0]
```

`where_is(db, "oboe 2")` gives oboe 2, oboe case, crate A, lorry. `weight_in(db, "crate A")` gives 72, the number that the class gave. (For a label that is not in the table, the first gives an empty list and the second gives `None`, where the class raises an error.) A `with recursive` query starts with one row and goes on adding rows that are connected to those already found, until nothing new turns up. With `union`, a row that has been found before is not added again, so the query ends even if the table contains a circle.

And it can contain one. `Load.move` refuses circles, but two people with two computers can each make a harmless move at the same moment: Ada puts crate A into crate B while Ben puts crate B into crate A. Each checked a table in which the other move had not happened yet. No single row is wrong, and the two crates have left the lorry together. The check and the change must be one transaction, and since the check reads rows other than the one it changes, the simplest safe rule is that only one move happens at a time: lock the lorry's row first, then look, then move.

### And if it had been a hierarchy

Most relational databases know nothing of class hierarchies, so a tree of classes has to be pressed into tables. There are three ways, and each has its price. One table for the whole family, with a column for the kind, is easy to query and full of empty columns, and that a cold packet must have its weeks is a check that somebody has to write by hand. One table for each concrete class has no empty columns, and "all packets" becomes a question to six tables. One table for each class *including* the parents, joined by a key, stores nothing twice and needs a join for every level.

Whichever is chosen, an object that changes its class must move. When Tomas becomes a driver, his row leaves one table and enters another, and everything that pointed to it has to follow. With tickets, he gets one more row.

## A clinic for sick families

Six short programs, each with something wrong. For each, say what it prints or does before you read on.

**1. The sheet that numbers itself.**

```text
class Sheet:
    def __init__(self):
        self.lines = []
        self.fill()                     # lets subclasses put something on the sheet
    def fill(self): pass

class NumberedSheet(Sheet):
    def __init__(self):
        super().__init__()
        self.next = 1
    def fill(self):
        self.lines.append(f"no. {self.next}")

NumberedSheet()
```

It fails with `'NumberedSheet' object has no attribute 'next'`. The parent's constructor calls `fill`, which is already the child's version, at a moment when the child has not set anything up. In TypeScript the same program does not fail, which is worse: a class field gets its value *after* the parent's constructor has finished, so the sheet says "no. undefined". And if `fill` sets a field that the child also declares with a starting value, that value is overwritten when the field is set up a moment later. The cure is never to call an overridable method from a constructor. Let whoever makes the sheet call `fill` afterwards, or pass the first lines in.

**2. Two baskets.**

```text
class Basket:
    things = []
    def put(self, thing): self.things.append(thing)

first, second = Basket(), Basket()
first.put("pear")
second.things                           ['pear']
```

The list belongs to the class, so all baskets share it, and so do all the baskets of every subclass. An assignment in the class body makes one part for everybody. `self.things = []` in the constructor makes one part for each. TypeScript's class fields look the same on the page and mean the second. A list as a default argument, `def __init__(self, things=[])`, is the same illness in Python: the list is made once, when the function is defined.

**3. Which labels are equal?** A plain `Label` compares its text. `ColouredLabel` compares text and colour with another coloured label, and only the text with a plain one, so as to be fair to its parent.

```text
Label("jam") == ColouredLabel("jam", "red")                       True
Label("jam") == ColouredLabel("jam", "green")                     True
ColouredLabel("jam", "red") == ColouredLabel("jam", "green")      False
```

The first equals the second and the first equals the third, and the second does not equal the third. Take the duplicates out of a list of labels, and what is left depends on the order of the list. There is no repair inside the hierarchy: as soon as a child adds a field that matters for equality, it cannot be equal to its parent *and* consistent. Frozen dataclasses in Python choose safely, since two objects are equal only if their classes are the same. With parts the question disappears. A label *has* a text and perhaps a colour, and all labels are compared in one way.

**4. The jar that has a limit.** `Jar` has `add(coins)` and `count()`. `CheckedJar` inherits, and overrides `add` so that more than 100 is refused. It has passed every test for a year. The next release of `Jar` offers a new convenience:

```text
    def add_note(self, worth): self._coins += worth

jar = CheckedJar();  jar.add_note(500);  jar.count()              500
```

Nothing that existed was changed, so this is not quite the fragile base class that you know. The parent opened a *new door*, and the child inherited it without a lock. A subclass that guards something has to guard every method its parent has now, and every method it will ever get. A `CheckedJar` that *has* a jar offers what it lists, and a new method on `Jar` reaches nobody until somebody passes it on.

**5. The quiet room that forgot.**

```text
@dataclass(frozen=True)
class Room:
    name: str
    seats: int
    def with_seats(self, seats): return Room(self.name, seats)

class QuietRoom(Room):
    def rule(self): return "no phones"

QuietRoom("reading room", 12).with_seats(14).rule()
AttributeError: 'Room' object has no attribute 'rule'
```

The parent names itself when it makes a copy, so one harmless change of a number turns a quiet room into an ordinary one. `KidsDrink` had to override `with_extra` for this reason alone, even without a rule about coffee. `dataclasses.replace(self, seats=seats)` keeps the class of the object that it is given. And "quiet" is one more thing that a room *has*.

**6. A wrapper that cannot be copied.**

```text
class Polite:
    def __init__(self, inner): self._inner = inner
    def __getattr__(self, name): return getattr(self._inner, name)

copy.copy(Polite(probe))                RecursionError: maximum recursion depth exceeded
```

`copy` makes an empty object without calling the constructor and then asks it a few questions. `__getattr__` runs for every name that is not found, and the first thing it needs is `self._inner`, which has not been set either, so it asks itself for `_inner`, for ever. Refusing names that begin with an underscore stops the circle. Better still is to write out the few methods that you mean to pass on.

Four of the six come from the same source. A subclass is entangled with its parent at times and in places that neither author sees: during construction, in comparison, in copying, in a release that has not been written.

## Choosing between them

| Situation | Better choice |
| --- | --- |
| Varies in several independent ways | Parts |
| Only wants to reuse some code | A function or a helper object |
| Several forms used in the same way | An interface with separate classes |
| Truly a special case that keeps all promises | Inheritance, one level deep |

The third row deserves an example. Suppose the till can pay by card, by cash or by a theatre gift voucher. The three payment methods are used the same way, `pay(amount)`, but share almost no code. Give them a common interface, a `Protocol` in Python or an `interface` in TypeScript, and three unrelated classes. Callers depend on the interface, and nothing is inherited, so a change to cash handling cannot break vouchers.

Inheritance is a good fit in a few well-known places. Exceptions form a hierarchy, and catching `ValueError` really does mean "any kind of value error". Frameworks often ask you to subclass one of their classes and fill in a few methods, such as a test case or a web request handler; the framework designed those *hooks* to be overridden, documented when each is called, and promised not to change the order. That design, a parent method that runs fixed steps and calls a few overridable ones, is called the *template method* pattern, and it is safe exactly because the self-calls are part of the published promise. The next section builds one. And a small closed family of variants, all written by the same team, can share a parent one level deep without much risk.

Mixins belong to the same table, on the side of inheritance. They are useful in moderation, for a small ability that needs no state of its own. A class with four of them is hard to read, and each one has the same hidden self-calls as any other parent.

### Other ways to compose extras

The tuple of extras is not the only design that uses parts. Here is how it compares with the alternatives.

| Design | How it works | Good when | Weak when |
| --- | --- | --- | --- |
| A subclass per combination | `OatIcedLatte` | almost never | anything varies in more than one direction |
| Boolean fields | `Drink(oat=True, iced=True, shots=2)` | two or three fixed options that never change | the menu grows; every option is a code change |
| A list of extras (this chapter) | `Drink(name, price, extras)` | options are data with a name and a price | extras need behaviour of their own that data cannot describe |
| Wrapping objects | `WithOat(WithIce(Latte()))`, each wrapper adds to `total` and `label` | each layer adds something before or after, as in the cheese cellar | a part must change what is in the middle, or the result must be inspected and saved |

### Why shallow is better

With five levels of parents, reading one method means opening five files, and a change near the top can break something at the bottom that you have never heard of. With parts, the list of what a class uses is written at the top of the class.

Depth also hides behaviour. If `label` is defined at levels 1, 3 and 4, and levels 3 and 4 call `super()`, the output depends on all three, in an order you must work out by hand. Compare `LoyalTab`: its two parts are listed in its constructor, and each of its methods says exactly which part it calls.

There is one more difference that matters over the life of a program. An object's class is fixed when the object is made, but its parts can change. Suppose the café's staff are modelled as `Trainee`, `Barista` and `Supervisor` classes, each a subclass of `StaffMember`. When a trainee is promoted, you cannot change the class of the existing object; you must create a new one and copy everything across, and every reference to the old object is now out of date. Give `StaffMember` a `role` part instead, and a promotion is one assignment, or one more ticket with a date, as at the fire station. Roles, plans, statuses and permissions all change over time, and all of them are better as parts. Chapter 5, Things That Change State, looks at objects whose behaviour changes as they move between states.

## A parent that was made to have children

What does it take to design a class for inheritance? A sail loft has a cutting table: a blade moves over cloth that is up to 150 cm wide. There will be many jobs, a pennant, a sail panel, a bag, and each knows its own cuts. All of them must keep to the same order of work, because a blade that is down at the wrong moment ruins the cloth.

### Python
```python
from typing import final


class Table:
    """Stands in for the cutting table. It remembers what it was told to do."""

    def __init__(self, width_cm=150):
        self.width_cm, self.did = width_cm, []

    def blade(self, down):
        self.did.append("blade down" if down else "blade up")

    def cut(self, start, end):
        self.did.append(f"cut {start} to {end}")


class CuttingJob(ABC):
    """One run of the cutting table. Subclasses say what to cut; this class says how a run goes.

    `run` calls `prepare` once and then `cuts` once, both with the blade up. It checks every cut before
    it makes the first. The blade is up when `run` ends, however it ends. `run` cannot be overridden.
    """

    def __init_subclass__(cls, **options):
        super().__init_subclass__(**options)
        if "run" in cls.__dict__:
            raise TypeError(f"{cls.__name__} may not change how a run goes")

    @final
    def run(self, table):
        self.prepare(table)
        cuts = list(self.cuts())
        for cut in cuts:
            if not all(0 <= x <= table.width_cm for x, _ in cut):
                raise ValueError(f"{cut} leaves the table")
        try:
            table.blade(down=True)
            for start, end in cuts:
                table.cut(start, end)
        finally:
            table.blade(down=False)
        return len(cuts)

    def prepare(self, table):
        """Hook: anything that must happen before the blade moves. Nothing, unless a job says otherwise."""

    @abstractmethod
    def cuts(self):
        """Hook: pairs of points, each point a pair of centimetres, in the order of cutting."""


class Pennant(CuttingJob):
    def __init__(self, length_cm, height_cm):
        self._length, self._height = length_cm, height_cm

    def cuts(self):
        tip = (self._length, self._height // 2)
        return [((0, 0), tip), (tip, (0, self._height))]
```

### TypeScript
```typescript
type Point = readonly [x: number, y: number];
type Cut = readonly [start: Point, end: Point];

class Table {
  // Stands in for the cutting table. It remembers what it was told to do.
  readonly did: string[] = [];
  readonly widthCm: number;

  constructor(widthCm = 150) {
    this.widthCm = widthCm;
  }

  blade(down: boolean): void {
    this.did.push(down ? "blade down" : "blade up");
  }

  cut([start, end]: Cut): void {
    this.did.push(`cut ${start} to ${end}`);
  }
}

abstract class CuttingJob {
  // One run of the cutting table. Subclasses say what to cut; this class says how a run goes.
  //
  // `run` calls `prepare` once and then `cuts` once, both with the blade up. It checks every cut before
  // it makes the first. The blade is up when `run` ends, however it ends. `run` cannot be overridden.
  constructor() {
    if (this.run !== CuttingJob.prototype.run) throw new Error(`${this.constructor.name} may not change how a run goes`);
  }

  run(table: Table): number {
    this.prepare(table);
    const cuts = [...this.cuts()];
    for (const cut of cuts) {
      if (!cut.every(([x]) => x >= 0 && x <= table.widthCm)) throw new Error(`${cut.join(" to ")} leaves the table`);
    }
    try {
      table.blade(true);
      for (const cut of cuts) table.cut(cut);
    } finally {
      table.blade(false);
    }
    return cuts.length;
  }

  // Hook: anything that must happen before the blade moves. Nothing, unless a job says otherwise.
  protected prepare(_table: Table): void {}

  // Hook: pairs of points, each point a pair of centimetres, in the order of cutting.
  protected abstract cuts(): Iterable<Cut>;
}

class Pennant extends CuttingJob {
  private readonly length: number;
  private readonly height: number;

  constructor(lengthCm: number, heightCm: number) {
    super();
    this.length = lengthCm;
    this.height = heightCm;
  }

  protected cuts(): Cut[] {
    const tip: Point = [this.length, Math.floor(this.height / 2)];
    return [[[0, 0], tip], [tip, [0, this.height]]];
  }
}
```

A pennant is two cuts, and the run is the same for every job that will ever be written:

```text
Pennant(120, 60).run(table)       blade down / cut (0, 0) to (120, 30) / cut (120, 30) to (0, 60) / blade up
Pennant(200, 60).run(table)       ValueError: ((0, 0), (200, 30)) leaves the table      (blade never moved)
```

Compare this parent with `Tab`. Both call methods on themselves. `Tab` did it by accident. Here the calls to `prepare` and `cuts` are written in the description of the class: how often, in what order, with the blade in which position. Whoever changes that later knows that they are changing a promise.

Five habits make a parent safe to inherit from.

*Say which method is fixed.* Python's `typing.final` tells type checkers that `run` must not be overridden, and does nothing when the program runs, so `__init_subclass__` checks as well. TypeScript has no such keyword, and the constructor looks for itself. The order of work is the reason why the class exists; a child that replaces `run` has thrown away what it came for.

*Keep the hooks few, and document each.* A hook without a sentence about when it is called will be used at a wrong moment by somebody reasonable.

*Collect answers, then act.* `cuts()` is called and checked in full before the blade moves. If a hook raises an error or returns nonsense, nothing has happened yet. A version that asked for one cut at a time would discover the mistake with the blade in the cloth.

*Never call a hook from the constructor.* The clinic showed why.

*Test the parent with a child made for the purpose*, one that writes down what is called and when, and one whose `cuts` fails. That is the test that would have protected the café's stamps.

And then ask whether you need a class at all. A job with one hook is a function that returns cuts, and `run_cuts(table, cuts)` can do everything that `run` does, for a list that comes from anywhere, a file for instance. The parent earns its place when there are several hooks that share settings, as `prepare` and `cuts` might share the size of the pennant, or when somebody else's program creates the objects and needs a class to start from. With one hook and no shared state, pass a function.

## When parts hurt

The advice "prefer parts" can be followed until nobody understands the program. This example is invented and the style is not. A swimming pool hires out lockers. A locker has a number, a size and a price, and it is free or taken.

```text
class Component: ...
class NumberComponent(Component):     def __init__(self, number): self.number = number
class SizeComponent(Component):       def __init__(self, size): self.size = size
class PriceComponent(Component):      def __init__(self, pence): self.pence = pence
class OccupancyComponent(Component):  def __init__(self): self.taken = False

class Locker:
    def __init__(self): self._components = {}
    def attach(self, component): self._components[type(component)] = component
    def get(self, kind): return self._components.get(kind)

def price_of(locker):
    component = locker.get(PriceComponent)
    if component is None:
        raise ValueError("this locker has no price component")
    return component.pence
```

It looks like the escape room, and it has none of the reasons. What does the reader have to deal with? A locker without a number can exist now, and so can one without a price, and every function has to say what it does then. "Which fields does a locker have?" has no answer in the code; you must find all the places that call `attach`. The type checker cannot help, because everything is a `Component`. And the flexibility is for a day when a locker might not have a size, which will not come.

```text
@dataclass
class Locker:
    number: int
    size: str
    pence: int
    taken: bool = False
```

Four fields, and each of the questions above is answered by reading them. The rule that separates the two designs is short. *What every one of them always has is a field. What some have, or have several of, or lose and gain, is a part.* Every locker has a size. Not every prop has a lamp.

Three more signs of too many parts:

**A part with one field that is never used without its owner.** `PriceComponent` has nothing to say that `pence` did not say. A value with a rule is a different matter: a price with a currency that refuses to be added to another currency has earned a class of its own.

**A tower of forwarding.** If `Locker.price()` calls `self._offer.price()`, which calls `self._tariff.price()`, which calls `self._rate.price()`, and nobody on the way adds anything, there are three layers too many. Follow one call from end to end and ask of each stop what it changed.

**Parts that cannot be understood apart.** If every method of `Engine` needs a `Gearbox` and every method of `Gearbox` needs an `Engine`, there is one thing there with two names. Cut where few threads cross, as Chapter 2, Drawing the Lines, puts it at more length.

Assembly has a cost too, even when every part is right. Somebody must choose the parts, put them together in the right order and hand them out. In the cellar, twelve stacks of four wrappers are built in one function. If that function were missing, and each screen built its own stack, there would be thirty-six caches in place of twelve.

## How to test the design

Parts are easy to test because each one is small and has no hidden connections. `Extra` and `Drink` are values, so their tests are one-liners: build one, check `total` and `label`, and check that `with_extra` left the original unchanged. `Menu.make` gets a table-driven test: a list of orders and their expected totals or refusals, exactly like the walkthrough table above. When the manager reports a wrong price, the fix starts with a new row in that table.

The loyalty design deserves a test that would have caught the fragile base class: add a round, then check the stamps. Run the same test against every tab-like class. And because `Drink` values can be compared, a property test is easy: build random orders from the menu, and check that every accepted drink's total equals its base price plus the prices of its extras, and that no accepted drink breaks a limit.

What is left is harder: the places where parts meet. Every part can be right and the whole wrong, as the steamed milk in the iced latte showed. There are more combinations than anybody will test by hand.

### Every two choices, once

Count the café's combinations: four drinks, three sizes, three milks, none to three extra shots, four kinds of sweetness, ice or no ice. That is 1,152, of which the menu accepts 684. A program can price them all, but no person will read 684 lists of steps and say whether they are right.

The mistakes between parts that this chapter has met needed only two of them: ice and milk, or mocha and a second syrup. So ask for less than everything. Ask that every two choices which *can* occur together do occur together in at least one tested drink. One row covers many such pairs at once, fifteen of them with six kinds of choice.

```python
from itertools import combinations, product


def rows_for_all_pairs(choices, allowed=lambda row: True):
    """A short list of allowed rows in which any two values that can meet do meet at least once."""
    pairs_in = {row: set(combinations(enumerate(row), 2)) for row in product(*choices.values()) if allowed(row)}
    missing, chosen = set().union(*pairs_in.values()), []
    while missing:
        best = max(pairs_in, key=lambda row: len(pairs_in[row] & missing))
        chosen.append(best)
        missing -= pairs_in[best]
    return chosen


COUNTER = {
    "drink": ("tea", "latte", "mocha", "hot chocolate"),
    "size": ("small", "regular", "large"),
    "milk": (None, "oat milk", "soy milk"),
    "shots": (0, 1, 2, 3),
    "sweet": (None, "vanilla syrup", "hazelnut syrup", "honey"),
    "ice": (False, True),
}


def names_in(row):
    """The words that the till would pass to `make` for one row of choices."""
    drink, cup_size, milk_name, shots, sweet, ice = row
    options = [cup_size, milk_name, *["extra shot"] * shots, sweet, "over ice" if ice else None]
    return [drink, *(name for name in options if name)]


def on_the_menu(row, menu=winter_menu()):
    try:
        menu.make(*names_in(row))
    except ValueError:
        return False
    return True
```

The function is greedy: it takes the row that covers the most missing pairs, and again, until none is missing. With `on_the_menu` as the filter, 23 drinks cover all 158 pairs. A barista can read 23 lists of steps in a quarter of an hour, and did.

![The number of pairs covered against the number of drinks tested: the greedy rows climb to all 158 pairs with 23 drinks, and drinks picked at random have reached about 132 by then](03-pairs.svg)
<p align="center">Figure 17: twenty-three chosen drinks cover every pair; twenty-three drinks picked at random cover about 132 of the 158</p>

The filter matters. Without it, the function finds 18 rows for all 165 pairs, and seven of those rows are orders that the menu refuses, such as iced tea with a shot. A refused order tests one refusal and nothing else, so all its other pairs go untested while the list claims to have covered them. Combinations that must be refused are a second, separate list.

And the limit: a mistake that needs *three* choices together may slip through. The 23 drinks happen to contain 347 of the 635 possible triples, a little more than half. If you know that three things interact, a large cup with ice and three shots for example, add that row by hand.

### Testing by shape

| Shape | The test that pays | What it would have caught here |
| --- | --- | --- |
| list of values | the same parts in another order give the same price and contents | a rule that depends on the order of the buttons |
| wrapper | run one set of tests against the bare object and every stack | the average without the correction |
| abilities | for every row of the plan, a module with that ability | the lock that was called `unlock` |
| tree | random moves; afterwards every piece is still there once, no limit is broken, every `path` ends at the top | circles, and the crate one floor up |
| parts with dates | the day before, the first day, the last day, the day after | the gap in June |
| layers | after `leave_to_above`, a change at the top arrives | the button that saved too much |
| two parts, one promise | let each part fail at each step, and count both sides | rounds that are billed twice |

## Python and TypeScript, where they differ

**Same shape, or same name?** Python never compares classes when you pass an object: if it has a `stamp` method, it will do. TypeScript compares *shapes*, so an unrelated class with the same public members is accepted too, until one of the two has a private field. From then on only the class itself and its subclasses fit. A constructor that asks for a `StampCard` therefore refuses a `SharedCard`, whatever methods it has, because `StampCard` has a private `needed`. Asking for the small interface `Stampable` solves it, and says more honestly what `LoyalTab` uses.

**Overriding by accident.** A child's method that happens to have the same name as a new method in the parent overrides it in both languages, and nobody hears of it. TypeScript's `override` keyword, together with the compiler option `noImplicitOverride`, turns this into an error. Python has had a decorator of the same name in `typing` since version 3.12; type checkers read it and the interpreter does not.

**Interfaces at run time.** An `isinstance` against one of Python's abstract classes asks whether the object's class *signed*. Against a `Protocol` marked `runtime_checkable` it only asks whether methods with those names are there. TypeScript's interfaces have gone by then, which is why the escape room's modules carry a mark. `instanceof` works for classes, and only when both sides come from the same copy of the library.

**When fields are set.** Python has no fields until a line of `__init__` runs, so a missing `super().__init__()` shows up as an attribute that does not exist. TypeScript insists on `super()` before `this` can be used, and sets the child's fields afterwards.

**Private.** A leading underscore in Python is a request. `private` in TypeScript is checked by the compiler and forgotten when the program runs. JavaScript's own `#name` fields are private at run time as well. A child class that declares a `private` field with the same name as its parent's does not compile. In Python it silently shares the parent's `_tab`, unless the name starts with two underscores.

**Passing methods around.** `const read = probe.read` loses the probe in JavaScript, and in Python `read = probe.read` keeps it. Wrappers that store a function in place of an object need `() => probe.read()`.

## Extensions an interviewer might ask for

**"Happy hour: all extras half price from 17:00 to 18:00."** That is a pricing rule, not a property of a drink or an extra. Keep `Drink.total` as the list price, and put discounts in a separate pricing step that takes a drink and a time. Chapter 4, Rules You Can Swap, is about exactly this kind of rule.

**"A drink can be a combination of two drinks, such as half tea, half lemonade."** Then a drink contains drinks, and the composite idea of the interval set applies: the combination offers `total` and `label` like any single drink. Exercise 6 builds it, and finds the place that was not ready for it.

**"The theatre opens a second café with its own menu."** Two `SeasonMenu` objects. If the interviewer adds "but the prices of milk are the same in both", you have two menus that share some rows, and the libraries' layers are worth mentioning: a menu for the house, and one above another for each café. Say what it would cost: a price can now come from two places, and the screen must show which.

**"Customers design a drink on their phones and save it under a name."** What is saved: the names of the options, or the prices as well? A favourite is an *intention*, so save names and make the drink afresh from today's menu, which may refuse it because the syrup has gone. A sale is a *fact*, so save prices. The two look alike on the screen, and only one of them may change.

## Mock interview: light cues for a small theatre

This one goes well. The remarks in italics say what the interviewer is weighing.

**Interviewer:** The theatre above our café wants to program its lights. A *cue* is something the lighting desk does when the stage manager says "go": bring a lamp up over ten seconds, for example. Design the cues.
**Candidate:** What can one cue do? Only one lamp?
**Interviewer:** Often many. A sunrise is the floor coming up slowly, a pause, then faster, while the sky changes the whole time.
**Candidate:** So there are things one after another and things at the same time, and they can be nested?
**Interviewer:** As deep as the designer likes.
**Candidate:** What does the desk need from a cue, whatever it consists of?
**Interviewer:** How long it takes, so that the stage manager can see it. And what each lamp does when.
**Candidate:** Is a cue changed while it is running?
**Interviewer:** No. During rehearsals they are changed all day, but never while running.

*Four questions, and each has settled something: the nesting gives a tree, the desk's needs give the interface, and the last answer lets her use values that never change.*

**Candidate:** Then I'd have two small things that do the work, a fade and a wait, and two that combine others: in turn, and together. All four answer the same two questions.

```text
Fade(lamp, to, seconds)      duration = seconds            fades(at) = one line: from, until, lamp, level
Wait(seconds)                duration = seconds            fades(at) = nothing
InTurn(cues)                 duration = sum of theirs      each starts when the one before it ends
Together(cues)               duration = longest of theirs  all start at the same moment
```

**Interviewer:** Walk me through the sunrise.
**Candidate:** Floor to 40 in ten seconds, wait five, floor to 100 in twenty: in turn, that's 35. The sky to 80 in thirty. Together, that's the longer one, 35 seconds. `fades(0)` gives the floor from 0 to 10 and from 15 to 35, and the sky from 0 to 30. And the whole thing is a cue, so I can put it in turn with another one, and everything inside shifts, because each cue is told when it starts.

*A trace with numbers, unasked. She has also explained, in passing, why the start time is an argument and not a field.*

**Interviewer:** Why not one class with a flag, sequential or parallel?
**Candidate:** With two ways of combining I could live with that. But the flag would be tested in `duration` and again in `fades`, and the two tests have to agree. As two classes, each says once what it means.
**Interviewer:** And should `InTurn` and `Together` share a parent, since both hold a tuple of cues?
**Candidate:** They share a field, which isn't much. I'd have an interface for all four, "has a duration, has fades", and leave it at that. If I notice that I write the same loop three times, I'll write a function.

*Tempted by a small hierarchy, she names what it would save and declines.*

**Interviewer:** Two parts of a `Together` both want the same lamp.
**Candidate:** One to 100 and one to 20, in the same seconds? Then the lamp flickers, or the last one wins, and nobody has decided which. Each part is fine alone, so only the whole can see it. I'd check when a `Together` is made: collect the fades of each part, and if two parts use one lamp at overlapping times, refuse and name the lamp and the seconds.
**Interviewer:** The designer says that she does it on purpose. The later one should win.
**Candidate:** Then I'd let her say so. A `Together` that refuses, and an `Over(base, top)` in which the top one wins for the lamps that it uses. I don't want the order in a list to mean something that you can't see.

*This is the strongest moment. "Which part wins?" is the question that any composite raises sooner or later, and she gave the answer a name in place of a convention.*

**Interviewer:** Now the stage manager wants to stop a running cue.
**Candidate:** That isn't a question for the cue. The cue is the score, and somebody else is playing it. I'd have a player that holds a cue and the moment at which it started. Stopping means the player stops sending. What the lamps should do then, freeze or go to a safe level, I would ask the theatre.
**Interviewer:** How do you save cues?
**Candidate:** As a tree of rows with a kind, or as nested text. Four kinds. A kind that the program doesn't know must stop the show from loading, not be skipped. A missing blackout is worse than an error message at five in the afternoon.
**Interviewer:** What would you test?
**Candidate:** Durations for a few nested ones, by hand. Then two properties: `InTurn` of a cue and `Wait(0)` is the same as the cue, and no fade ends after the duration. And the conflict: overlapping by one second is refused, touching ends are allowed.

*Overall: strong. She kept data and player apart without being asked. She could have mentioned earlier that a lamp's level at the start of a fade depends on what happened before, which matters if the cues are jumped to out of order; the interviewer noted it as a question for the next round.*

## Mock interview: the kayak shed

This one goes wrong in a way that readers of a chapter like this are prone to.

**Interviewer:** A lake has a shed that hires out boats by the hour: single and double kayaks, and a canoe for eight. They want to know which boats are out, and what a hire costs. Boats come back with damage sometimes. Design it.
**Candidate:** I want to avoid inheritance here, since the kinds of boat would multiply. So I'd make a boat an entity, with components. A `SeatComponent`, a `PriceComponent`, a `StatusComponent`, a `DamageComponent`...

*The first half of the sentence was fine. He has read the right books. But he has asked no question yet.*

He writes:

```text
class Entity:
    def __init__(self, number): self.number, self.components = number, {}
    def add(self, name, component): self.components[name] = component

double = Entity(7)
double.add("seats", SeatComponent(2))
double.add("price", PriceComponent(1800))
```

**Interviewer:** It's Sunday. What does boat 7 cost for two hours?
**Candidate:** I look up the entity, get its price component, check that it's there...
**Interviewer:** Can it not be there?
**Candidate:** In principle a boat could be without a price component. Then we'd... raise an error, I suppose. Or treat it as free. No, not free.
**Interviewer:** When would the shed have a boat without a price?
**Candidate:** ...It wouldn't.

*He hears it himself. A silence of about ten seconds, which the interviewer does not fill.*

**Candidate:** I've built something that can express boats that don't exist, and every function pays for it. May I go back a step and ask about the shed, before I draw anything?
**Interviewer:** Go ahead.
**Candidate:** What is true of every boat?
**Interviewer:** A number painted on it. How many it seats. Which price list it's on: single, double, group.
**Candidate:** And what do only some of them have?
**Interviewer:** The sea kayaks have a hatch, front and back, which has to be opened and dried when they come back. The canoe has a buoyancy bag that gets checked. Next year they'd like two boats with an electric motor.
**Candidate:** Then that's the line. What every boat has is a field. What some have is a part.

```text
Boat:     number, seats, price_list, fittings (a tuple, usually empty)

Fitting:  name, and what must be done when the boat comes back
          hatch           "open, dry, close"
          buoyancy bag    "press; it must stay hard"
          motor           "charge, and read the battery"
```

**Candidate:** A double kayak isn't a class, then. It's a boat with two seats. I was about to go wrong in the other direction there: single and double differ in a number, not in what they do.

*In two sentences he has rejected both the hierarchy and the bag of components, for the right reason each time. The lost six minutes no longer matter.*

**Interviewer:** Where is "boat 7 is out"?
**Candidate:** Not on the boat, I think. A hire has a boat, a person, a start, and an end once it's back. A boat is out if there is a hire for it without an end. If I put a flag on the boat as well, the two can disagree on a busy Sunday.
**Interviewer:** And the damage?
**Candidate:** It's found when the boat comes back, so it's a note on the hire: that's how you know who had it. And something has to keep the boat ashore until it's repaired. I'd store repairs the same way as hires, with a start and an end, and "can it go out?" asks both.
**Interviewer:** The motor. Does your fitting manage?
**Candidate:** For the list of things to do, yes. But a motor also decides whether the boat may go out: not with an empty battery. So a fitting has a second question, "is it ready?", and the hatch always says yes. If the motors turn out to need much more, a charging plan for instance, I'd make them a thing of their own, and the fitting would point to it.
**Interviewer:** Isn't that second question your `StatusComponent` again?
**Candidate:** It's the part of it that had a reason. *(laughs)* Only things that differ get to answer.
**Interviewer:** Suppose that prices depend on the day.
**Candidate:** Then the price list is a rule that takes the hours and the day, and the boat still only says which list it's on. That's a part too, a borrowed one: all doubles share it.

*Result: hire. The note says: "Began with an answer he had brought along. One simple question about real data was enough for him to see it. After that he let the shed decide." The interviewer added that the question "what is true of every one of them?" should have come first, and that she would steal it.*

## Interview questions

**Is inheritance ever the right answer?**
Yes, when the subclass keeps every promise of its parent and the parent was designed to be extended, with its overridable methods documented. Exceptions and framework hooks are the usual examples. Keep it one level deep, and prefer interfaces when you only need several classes to be usable in the same way.

**What does "favour composition over inheritance" really say?**
The sentence comes from the book *Design Patterns* of 1994, whose authors then use inheritance in many of their patterns, mostly to inherit *interfaces*. It is about where to look first. When you want to reuse behaviour, try holding an object that has it before you try being one. It does not say that every noun needs a class or that `extends` is a mistake.

**How would you spot a fragile base class in a code review?**
Look for a subclass that overrides a method its parent also calls on itself, as `StampedTab` overrides `add`, which `Tab.add_round` called. Then ask whether the parent documents that call as a promise. If not, the subclass depends on a detail. Two habits help: make classes closed to subclassing unless they were designed for it (Python's `typing.final` marks this for type checkers), and when a class is designed for it, document which methods are hooks and when they are called.

**Can a subclass satisfy the substitution principle and still be a bad idea?**
Yes. `StampedTab` could stand in for `Tab` anywhere, and no run of calls could tell them apart. It failed because it relied on how the parent worked inside. Substitution protects the callers of the parent. It says nothing about protecting the child.

**Isn't delegation just more code?**
A little. You write forwarding methods that inheritance would give you for free. In return, you depend only on the part's public promises, you choose exactly which methods to expose, and you can swap the part, even at run time. If forwarding becomes heavy, reconsider whether the outer class should expose the part's methods at all.

**Doesn't all this wrapping make a program slow?**
Each layer is one more call. On the laptop where this chapter was written, four wrappers that do almost nothing add about 0.4 millionths of a second to a reading in Python. Beside a cable, a disk or a database that is invisible; inside a loop over ten million pixels it is four seconds. Measure where it matters, and flatten there.

**How do you decide between a list of extras and the decorator pattern?**
Ask whether the variations are data or behaviour. Prices and names are data: use a list. If it is behaviour, ask *where* it acts. Before or after the thing itself: a wrapper. In the middle, or depending on the other extras: parts that describe their share, and a whole that arranges them, like the barista's steps.

**Decorator, adapter, proxy: aren't they the same picture?**
All three hold an object and pass calls to it, and they differ in purpose. A decorator has the same interface and adds something. An adapter has a *different* interface and translates. A proxy has the same interface and decides whether, when or where the real object is used; `Remembering` is close to one. The names are for talking about intentions, and nobody loses a point for calling the cellar's cache by the wrong one.

**Where do the "which extras go with which drink" rules live, and why?**
In the menu, because the menu is the only object that sees both the drink and the extra at the moment they are combined, and because the rules change with the menu, every season, at the manager's request. A drink should not know what the café serves this season.

**How would you store a drink in a database?**
As data: the drink name, its price at the time of sale, and its extras as rows with their names and prices. Store the prices actually charged, not just names, so that a later price change does not rewrite history. With the list design this is a direct mapping; with wrappers or subclasses, it is not.

**How deep may a tree of parts be?**
As deep as people make it, so code that walks it should not depend on the depth. `weight` calls itself once for each level, and Python stops at about a thousand nested calls by default. For crates that is no danger. For a tree that arrives from outside, a file for example, either limit the depth when you load it or walk it with a list of things still to visit.

**Two parts need each other. What do you do?**
First ask whether they are two. If they are, find out what flows between them. Often one needs only a value from the other, and the whole can fetch it and pass it along, as the menu does with the kinds of part in a drink. If both must react to each other, a third object that knows both keeps them apart. A pair of references in both directions is the last resort, because then neither can be made, tested or replaced alone.

**What about languages without class inheritance?**
Go has none, and lets you *embed* one struct in another, which passes the inner one's methods on without your writing the forwarding. It is the wrapper with less typing, and it has the wrapper's property from the cheese cellar: when the inner method runs, it is working on the inner object and knows nothing of the outer one. Programmers who expect overriding are surprised in just the place where our average was wrong.

**How would you move a running system from subclasses to parts?**
In the order of the seed library. Find everybody who depends on the family tree, including `isinstance` and stored class names. Record what each class does. Pull out one direction, keep the old names as functions that build the new object, and release. Only when nobody calls the old names, delete them. Stored rows get a new column first, are filled from the old class name, are read from both for a while, and lose the old one last.

## Try it

1. A game has characters that can walk, swim or fly, in any mix. Design it without a `FlyingSwimmingCharacter`.
2. Should a square inherit from a rectangle whose width and height can be changed separately?
3. The café adds a "seasonal special" that is a latte with gingerbread syrup at a fixed price of 450 pence. Model it without a new class.
4. The kitchen hatch keeps a pile of trays: last in, first out. A colleague writes `class Pile(list)` and adds nothing. What can go wrong, and what would you write?
5. Six sentences from customers. For each, say whether it calls for a subclass, a part, a field, a rule or none of these. (a) "A manager is an employee who can approve holidays." (b) "An express parcel is a parcel that costs more." (c) "A savings account is an account that cannot go below zero." (d) "A fire door is a door that must never be locked." (e) "A bassoon is a woodwind instrument." (f) "A minibus is a car with sixteen seats."
6. Build the drink that is half one and half another, at the price of the dearer. Then sell one to a customer with a stamp card.
7. Weighing the orchestra's lorry looks at every piece again and again. Keep a running weight for each container. What has to change, and how will you know that it is right?
8. A customer brings back the carrot cake from an interval set and wants her money. How much is it?
9. When a cellar probe is silent, the screens should repeat the last good answer for up to ten minutes. Write the wrapper. Where does it go in the stack, and what does the interface fail to say?
10. The village gets a second fire engine. Write a function that crews both if it can, and one if it cannot. Why not crew the first and then try the second with whoever is left?
11. In the escape room, the lamp and the lock of the chest are found to hang on one power supply, and the supply needs a reset of its own after a fault. Where does it go?
12. East branch closes for repairs, and its desks work from West branch for half a year. What has to change in the libraries' settings? What would have to change if the branches were classes?

### Worked answers

**1. Walking, swimming, flying.** Each way of moving is a part with the terrain it can cross and a speed. A character holds a list of them. Questions such as "can it cross this river?" ask the parts.

#### Python
```python
@dataclass(frozen=True)
class Movement:
    name: str
    terrains: frozenset
    speed: int  # squares per turn


WALK = Movement("walk", frozenset({"grass", "road", "sand"}), 3)
SWIM = Movement("swim", frozenset({"river", "lake"}), 2)
FLY = Movement("fly", frozenset({"grass", "road", "sand", "river", "lake", "cliff"}), 5)


class Character:
    def __init__(self, name, movements):
        self.name = name
        self._movements = tuple(movements)

    def can_cross(self, terrain):
        return any(terrain in m.terrains for m in self._movements)

    def speed_on(self, terrain):
        speeds = [m.speed for m in self._movements if terrain in m.terrains]
        if not speeds:
            raise ValueError(f"{self.name} cannot cross {terrain}")
        return max(speeds)

    def learn(self, movement):
        return Character(self.name, self._movements + (movement,))
```

#### TypeScript
```typescript
type Movement = Readonly<{ name: string; terrains: ReadonlySet<string>; speed: number }>;

const WALK: Movement = { name: "walk", terrains: new Set(["grass", "road", "sand"]), speed: 3 };
const SWIM: Movement = { name: "swim", terrains: new Set(["river", "lake"]), speed: 2 };
const FLY: Movement = { name: "fly", terrains: new Set(["grass", "road", "sand", "river", "lake", "cliff"]), speed: 5 };

class Character {
  readonly name: string;
  private readonly movements: readonly Movement[];

  constructor(name: string, movements: readonly Movement[]) {
    this.name = name;
    this.movements = movements;
  }

  canCross(terrain: string): boolean {
    return this.movements.some((m) => m.terrains.has(terrain));
  }

  speedOn(terrain: string): number {
    const speeds = this.movements.filter((m) => m.terrains.has(terrain)).map((m) => m.speed);
    if (speeds.length === 0) throw new Error(`${this.name} cannot cross ${terrain}`);
    return Math.max(...speeds);
  }

  learn(movement: Movement): Character {
    return new Character(this.name, [...this.movements, movement]);
  }
}
```

A duck is `Character("duck", [WALK, SWIM, FLY])`: on a river its best speed is 5, by flying. An otter is `[WALK, SWIM]`: it crosses a lake at speed 2 but cannot cross a cliff. Seven combinations of three abilities need no new classes, and a character that learns to swim mid-game gets a new part, which no class hierarchy allows.

**2. Squares and rectangles.** If a rectangle can have its width and height set separately, code that uses a rectangle is entitled to assume that setting the width leaves the height alone. Set the width of a 4 by 4 square to 5: either it becomes 5 by 4 and is no longer a square, or it becomes 5 by 5 and breaks the rectangle's promise. Either way the subclass surprises someone, so it should not inherit. If shapes cannot be changed after they are made, the problem disappears: a square is then a rectangle that happens to have equal sides, and a function that makes a square can simply return a rectangle. The lesson is that substitutability depends on behaviour, especially on what can change, and not on what the words mean in geometry.

The search from "May the child stand in?" finds the same thing by itself. Give it a 4 by 4 rectangle and a square of 4 that keeps its sides equal, with the calls "set the width to 5", "area" and "height":

```text
("set the width to 5", "area")          expected 20, got 25
```

**3. A seasonal special.** It is still a latte with an extra; what is special is the price. One option is a menu entry for a drink called "gingerbread latte" at 450 pence that accepts the usual kinds, so the manager can add and remove it each season like any other row. If the business wants the receipt to show the latte and syrup separately with a discount line, that is a pricing rule, and it belongs with the other pricing rules described in Chapter 4.

**4. The pile.** A `Pile` that is a list inherits eleven public methods, and only `append` and `pop` belong to a pile. Anyone can `insert` in the middle, `sort` the trays, or take the lowest with `pop(0)`. None of that is a mistake by the caller: the class offers it. It gets worse later, when somebody relies on `pile[0]` and you want to store the trays in another way. The pile should *have* a list.

#### Python
```python
class Pile:
    """Last in, first out. It has a list and shows none of it."""

    def __init__(self):
        self._things = []

    def push(self, thing):
        self._things.append(thing)

    def pop(self):
        if not self._things:
            raise ValueError("the pile is empty")
        return self._things.pop()

    def __len__(self):
        return len(self._things)
```

#### TypeScript
```typescript
class Pile<T> {
  // Last in, first out. It has an array and shows none of it.
  private readonly things: T[] = [];

  push(thing: T): void {
    this.things.push(thing);
  }

  pop(): T {
    if (this.things.length === 0) throw new Error("the pile is empty");
    return this.things.pop() as T;
  }

  get size(): number {
    return this.things.length;
  }
}
```

Three things to do, and no others. The list can be replaced by anything tomorrow.

**5. Six sentences.** (a) A part, or a ticket with dates: people become managers and stop being managers, and approving holidays is something that a deputy may do for a week in August. (b) A field or a price rule. An express parcel is handled like any other apart from its price and its deadline, and both are data. (c) A rule that the account has. As a subclass it would refuse a withdrawal that a plain account accepts, unless accounts in general may refuse, which they should: then every account *has* a limit, and for this one it is zero. (d) This one is a trap, since the sentence says what the door may *not* do. If `Door` has a method `lock`, a fire door cannot be a `Door`. Give the ability to lock to the doors that have a lock, like the props in the attic, and a fire door simply has none. (e) None of these, until you know what the program does with it. For the orchestra's lorry, a bassoon is a label, a weight and a price. A true sentence about the world is not a reason for a class. (f) A field with the number 16, and perhaps a rule about who may drive it.

**6. Half and half.**

#### Python
```python
@dataclass(frozen=True)
class HalfAndHalf:
    """Two drinks in one cup, at the price of the dearer."""
    first: Drink
    second: Drink

    def total(self):
        return max(self.first.total(), self.second.total())

    def label(self):
        return f"half {self.first.label()}, half {self.second.label()}"
```

#### TypeScript
```typescript
class HalfAndHalf implements Sellable {
  // Two drinks in one cup, at the price of the dearer.
  readonly first: Drink;
  readonly second: Drink;

  constructor(first: Drink, second: Drink) {
    this.first = first;
    this.second = second;
  }

  total(): number {
    return Math.max(this.first.total(), this.second.total());
  }

  label(): string {
    return `half ${this.first.label()}, half ${this.second.label()}`;
  }
}
```

It goes on a tab and on a receipt, since it has a total and a label. On the stamp card it earns nothing: `cups` knows about bundles and drinks, this is neither, and so it counts as no drink at all. That is the price of a type test, announced in version five, and it was paid without a sound. A line for `HalfAndHalf` that returns 1 repairs it. So does a different last line, one that raises an error for anything `cups` has never heard of, and then the next new kind will introduce itself. Do both.

What it contains is everything that either half contains, and nothing new is needed for that: `contents` takes a list of parts, so give it the parts of both.

**7. Running weights.** One more table, `_total`, from each label to the weight of the piece with everything in it. It is written in two places and read in one:

```text
in add:       self._total[piece.label] = piece.kg

in move,      for name in already[:-1]:  self._total[name] -= weight     # the containers it leaves
once nothing  for name in around:        self._total[name] += weight     # the containers it enters
can fail:     self._inside[label] = into

weight:       return self._total[self._known(label)]
```

(And `add` has to take its entry out again when `move` refuses.) A move within crate A subtracts from the crate and adds to it again, so nothing special is needed for containers on both paths. Packing 201 pieces now takes 552 updates in place of three million looks.

Is it right? The slow version knows. Build the same load twice, once with each class, make two thousand random moves on both, and after every move compare the weight of every piece and every refusal. In the test for this chapter, 1,060 of the moves were carried out and 940 refused, and the two never differed. Without the slow version there would be nothing to compare with, which is a good reason to write it first.

**8. The returned cake.** Not 320. The set cost 890 in place of 1,040, and the saving belongs to all three items. Sharing it in proportion is the usual answer, and the shares must add up to exactly 890, in whole pence. The trick is to round the *running* sum and take differences.

#### Python
```python
def paid_for(bundle):
    """What each item really cost once the saving is shared out in proportion. Whole pence, nothing lost."""
    full, paid = bundle.total() + bundle.off, bundle.total()
    shares, so_far, given = [], 0, 0
    for item in bundle.items:
        so_far += item.total()
        due = paid * so_far // full if full else 0  # what the items up to here should have cost
        shares.append(due - given)
        given = due
    return shares
```

#### TypeScript
```typescript
function paidFor(bundle: Bundle): number[] {
  // What each item really cost once the saving is shared out in proportion. Whole pence, nothing lost.
  const paid = bundle.total();
  const full = paid + bundle.off;
  let [soFar, given] = [0, 0];
  return bundle.items.map((item) => {
    soFar += item.total();
    const due = full > 0 ? Math.floor((paid * soFar) / full) : 0; // what the items up to here should have cost
    const share = due - given;
    given = due;
    return share;
  });
}
```

For the set the shares are 359, 257 and 274, so the cake is worth 274 pence. A colleague who rounds each share by itself may be a penny or two out over the whole set. Whether the shop wants to do it like this is a question for the manager: "the drinks are now full price, so you get £1.70" is also a rule, and one that some shops have on the wall. Chapter 9, Splitting the Bill, takes up who should get the odd penny.

**9. The last good answer.**

#### Python
```python
class LastGood:
    """When the thermometer inside is silent, repeats its last answer for up to `seconds`."""

    def __init__(self, inner, seconds, clock):
        self._inner, self._seconds, self._clock = inner, seconds, clock
        self._answer = None  # (when, tenths)
        self.repeating = False

    def read(self):
        try:
            tenths = self._inner.read()
        except Unreachable:
            if self._answer is None or self._clock() - self._answer[0] > self._seconds:
                self.repeating = False
                raise
            self.repeating = True
            return self._answer[1]
        self._answer, self.repeating = (self._clock(), tenths), False
        return tenths
```

#### TypeScript
```typescript
class LastGood implements Thermometer {
  // When the thermometer inside is silent, repeats its last answer for up to `seconds`.
  repeating = false;
  private readonly inner: Thermometer;
  private readonly seconds: number;
  private readonly clock: () => number;
  private answer: { at: number; tenths: number } | null = null;

  constructor(inner: Thermometer, seconds: number, clock: () => number) {
    this.inner = inner;
    this.seconds = seconds;
    this.clock = clock;
  }

  read(): number {
    this.repeating = false;
    try {
      const tenths = this.inner.read();
      this.answer = { at: this.clock(), tenths };
      return tenths;
    } catch (error) {
      if (!(error instanceof Unreachable)) throw error;
      if (this.answer === null || this.clock() - this.answer.at > this.seconds) throw error;
      this.repeating = true;
      return this.answer.tenths;
    }
  }
}
```

It goes outside `AskingAgain`, so that it speaks only when three attempts have failed, and its ten minutes must be longer than the 30 seconds of `Remembering`, or it would never have anything to say. Inside or outside `Remembering`? Inside, a repeated answer would be remembered for another 30 seconds as if it were fresh. Outside, each screen's question tries the probe again. Outside is more honest and asks more often.

And honesty is the point. `read` returns a number, and an answer from nine minutes ago looks exactly like one from now. The field `repeating` says which it is, but only to somebody who holds this very wrapper; one more layer on top and nobody can see it. If the screens must show "old", then "how old?" belongs in what `read` returns, for every thermometer. When a wrapper has something important to say that the interface has no word for, the interface is too small.

**10. Two engines.** With `crew_for`, two engines are eight seats.

#### Python
```python
def two_engines(present, day):
    """Crews for as many engines as can leave, the first one first."""
    both = crew_for(ENGINE * 2, present, day)
    if not both.missing:
        return [both.seated[:4], both.seated[4:]]
    one = crew_for(ENGINE, present, day)
    return [] if one.missing else [one.seated]
```

#### TypeScript
```typescript
function twoEngines(present: readonly Member[], day: string): Crew["seated"][] {
  // Crews for as many engines as can leave, the first one first.
  const both = crewFor([...ENGINE, ...ENGINE], present, day);
  if (both.missing.length === 0) return [both.seated.slice(0, 4), both.seated.slice(4)];
  const one = crewFor(ENGINE, present, day);
  return one.missing.length > 0 ? [] : [one.seated];
}
```

Crewing one engine first and the second from the rest can fail when a crew for both exists. Take eight people. Petra and Bo can drive and wear breathing apparatus, Cleo and Dan can command, and four more can only wear breathing apparatus. The first engine, unaware of the second, puts one of the two drivers at the wheel and the other in a back seat, and the second engine has no driver. Asking for all eight seats at once lets the search put both at a wheel. Only if that fails does the first engine get its own search. It also returns the first four seats together with the last four, so the station has to decide which crew leaves first when some of the eight are still putting on their boots.

**11. The shared supply.** It is a third module, borrowed by the other two: `supply = Supply(...)`, and both the lamp and the lock are given it when the chest is put together. Neither owns it, so neither resets it. If each of them did, one press of "reset" would restart the supply twice, and the second time in the middle of the lock's work. The room finds the supply like any other module that can be reset, provided that it is listed under the chest with a name of its own. The order matters now, supply before lamp and lock, and a prop keeps its modules in the order in which they were listed. That is a promise which until today was an accident. Write it into the description of `Prop`, and test it.

**12. A branch on the move.** The desks' `above` has to point to West branch, for half a year and then back. In the listing, `above` is set when a layer is made, so add a method `move_under(level)` that does two checks first: every setting that the desk has decided must exist above, and the new parent must not be the desk itself or something below it, or `from_the_top` would never end. It is the orchestra's `move` again, in a chain in place of a tree. Decisions of the desk stay; whatever it had left to East branch is now answered by West. Somebody should look at a list of the values that change *before* it happens, and since `find` can be asked under both parents, that list is easy to print.

With classes, `EastChildrensDesk(EastBranch)` would have to become `EastChildrensDesk(WestBranch)`: an edit, a release, and another of each in half a year. Python allows a class's parents to be changed while the program runs. If you ever find that in a program, somebody needed a part.

## Summary

Inheritance gives each class one parent, but real things vary in several directions at once, so a hierarchy multiplies classes while parts only add values. Give objects parts instead: small, unchangeable values like `Extra`, held by objects like `Drink`. When the options change often and are chosen by people who do not program, make them data, and let one object, here the menu, own the rules about how they combine.

Inheritance also fails quietly. A subclass must keep every promise of its parent, or code written for the parent will break when handed the child; that is the Liskov substitution principle. And a subclass that overrides methods depends on how its parent calls itself, which the parent never promised, so the parent's ordinary changes can break it; that is the fragile base class. Use inheritance where it was designed for, such as exceptions and framework hooks, keep it one level deep, and prefer interfaces when you only need several classes to be used the same way.

Parts bring questions of their own. How does each fact combine, and what does it mean when a part says nothing? Does this layer act around the thing or in the middle of it? Who sees every level of a tree? Which promise needs two parts, and who keeps it when one of them fails? Is this part a value, owned or borrowed? Each question has a plain answer once it is asked, and most of the failures in this chapter came from not asking.

Before you give something a part, ask what is true of every one of them. That is a field. What some have, or have several of, or gain and lose, is a part.
