# 03. Parts Instead of Parents

Inheritance looks like the natural way to share code, because it is the feature that object-oriented languages are famous for. It works in a few cases and causes lasting trouble in many others.

This chapter shows why, and what to do instead. You will watch a small class hierarchy grow out of control, replace it with parts, and turn the menu into data that a café manager can edit without a programmer. You will see two quieter ways inheritance breaks, one where a subclass surprises its callers and one where a parent's change silently breaks its child, and you will learn a test for the cases where inheritance really is the right tool.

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
        return Drink(self.name, self.price, self.extras + (extra,))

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

Figure 2 shows the result. Notice the multiplicities, the small numbers at the ends of each line: each drink has zero or more extras, and the menu holds both the drinks and the extras and the rules that join them.

![Class diagram: Menu holds drinks, extras and limits; a Drink has zero or more Extras](03-menu-parts.svg)
<p align="center">Figure 2: the menu owns the rules; drinks and extras are plain values</p>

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

This rule is the *Liskov substitution principle*, named after Barbara Liskov, who described it in the 1980s. Stated as a checklist, a subclass must not demand more than its parent (stronger preconditions), must not deliver less (weaker results), and must keep every invariant the parent keeps.

Here is the café's version of the mistake. Children's drinks must never contain coffee, and it looks natural to make them a special kind of drink.

### Python
```python
class KidsDrink(Drink):
    def with_extra(self, extra):
        if extra.name == "extra shot":
            raise ValueError("no coffee in a children's drink")
        return KidsDrink(self.name, self.price, self.extras + (extra,))
```

### TypeScript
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

### Python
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

### TypeScript
```typescript
class Tab {
  protected drinks: Drink[] = [];

  add(drink: Drink): void {
    this.drinks.push(drink);
  }

  addRound(drinks: readonly Drink[]): void {
    for (const drink of drinks) this.add(drink);
  }

  total(): number {
    return this.drinks.reduce((sum, drink) => sum + drink.total(), 0);
  }
}

class StampedTab extends Tab {
  stamps = 0;

  add(drink: Drink): void {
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
<p align="center">Figure 3: the same subclass under two releases of its parent; the stamps depended on a detail the parent never promised</p>

This is called the *fragile base class* problem. A subclass that overrides methods depends not only on what its parent promises, but on how the parent calls its own methods internally. The parent's author cannot see those dependencies, because they live in other people's code, so every internal change is a gamble.

The fix is to hold the tab as a part, and the stamp card as another part, and to call only their public methods.

### Python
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
        self._tab.add_round(drinks)
        self._card.stamp(len(drinks))

    def total(self):
        return self._tab.total()
```

### TypeScript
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

class LoyalTab {
  private readonly tab = new Tab();
  private readonly card: StampCard;

  constructor(card: StampCard) {
    this.card = card;
  }

  add(drink: Drink): void {
    this.tab.add(drink);
    this.card.stamp();
  }

  addRound(drinks: readonly Drink[]): void {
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

## Choosing between them

| Situation | Better choice |
| --- | --- |
| Varies in several independent ways | Parts |
| Only wants to reuse some code | A function or a helper object |
| Several forms used in the same way | An interface with separate classes |
| Truly a special case that keeps all promises | Inheritance, one level deep |

The third row deserves an example. Suppose the till can pay by card, by cash or by a theatre gift voucher. The three payment methods are used the same way, `pay(amount)`, but share almost no code. Give them a common interface, a `Protocol` in Python or an `interface` in TypeScript, and three unrelated classes. Callers depend on the interface, and nothing is inherited, so a change to cash handling cannot break vouchers.

Inheritance is a good fit in a few well-known places. Exceptions form a hierarchy, and catching `ValueError` really does mean "any kind of value error". Frameworks often ask you to subclass one of their classes and fill in a few methods, such as a test case or a web request handler; the framework designed those *hooks* to be overridden, documented when each is called, and promised not to change the order. That design, a parent method that runs fixed steps and calls a few overridable ones, is called the *template method* pattern, and it is safe exactly because the self-calls are part of the published promise. And a small closed family of variants, all written by the same team, can share a parent one level deep without much risk.

Python adds two more tools. A *mixin* is a small class meant to be inherited alongside others to add a capability, such as `ComparableMixin`. Python's multiple inheritance makes mixins possible, and its *method resolution order* decides which parent's method wins when several define it. Mixins are useful in moderation, but every mixin is still inheritance, with the same fragile self-calls, and a class with four mixins is hard to read. TypeScript has single inheritance only; mixins there are built with functions that return classes, and the same caution applies.

### Other ways to compose extras

The tuple of extras is not the only design that uses parts. Here is how it compares with the alternatives.

| Design | How it works | Good when | Weak when |
| --- | --- | --- | --- |
| A subclass per combination | `OatIcedLatte` | almost never | anything varies in more than one direction |
| Boolean fields | `Drink(oat=True, iced=True, shots=2)` | two or three fixed options that never change | the menu grows; every option is a code change |
| A list of extras (this chapter) | `Drink(name, price, extras)` | options are data with a name and a price | extras need behaviour of their own |
| Wrapping objects | `WithOat(WithIce(Latte()))`, each wrapper adds to `total` and `label` | each extra changes *behaviour*, such as adding a preparation step | the data is simple; deep wrapping is hard to inspect and to save |

The wrapping design is called the *decorator* pattern. It is composition too, since each wrapper holds the drink inside it. It earns its keep when extras behave differently, for example if "over ice" had to change the steps the barista's screen shows, not just the price. For a café whose extras are a name and a price, the list is simpler, easier to save to a database, and easier to show on a receipt.

## Why shallow is better

With five levels of parents, reading one method means opening five files, and a change near the top can break something at the bottom that you have never heard of. With parts, the list of what a class uses is written at the top of the class.

Depth also hides behaviour. If `label` is defined at levels 1, 3 and 4, and levels 3 and 4 call `super()`, the output depends on all three, in an order you must work out by hand. Compare `LoyalTab`: its two parts are listed in its constructor, and each of its methods says exactly which part it calls.

There is one more difference that matters over the life of a program. An object's class is fixed when the object is made, but its parts can change. Suppose the café's staff are modelled as `Trainee`, `Barista` and `Supervisor` classes, each a subclass of `StaffMember`. When a trainee is promoted, you cannot change the class of the existing object; you must create a new one and copy everything across, and every reference to the old object is now out of date. Give `StaffMember` a `role` part instead, and a promotion is one assignment. Roles, plans, statuses and permissions all change over time, and all of them are better as parts. Chapter 5, Things That Change State, looks at objects whose behaviour changes as they move between states.

## Extensions an interviewer might ask for

**"Add sizes: small, regular and large, at minus 30, plus 0 and plus 50 pence."** A size is a kind of extra with a limit of exactly one, so the menu needs a new rule: some kinds are *required*. Add a `REQUIRED` set next to `LIMITS`, and have `make` refuse a drink that is missing a required kind. Note that small is a negative price; `Drink.total` handles that already, but you should decide whether any total can go below zero, and make the menu refuse a price list where it could.

**"Happy hour: all extras half price from 17:00 to 18:00."** That is a pricing rule, not a property of a drink or an extra. Keep `Drink.total` as the list price, and put discounts in a separate pricing step that takes a drink and a time. Chapter 4, Rules You Can Swap, is about exactly this kind of rule.

**"The kitchen screen needs preparation steps for each drink."** Now extras have behaviour: oat milk means "steam oat milk", ice means "fill cup with ice first". If the steps are only text, add a `step` field to each extra and keep the list. If they need logic, such as ordering steps correctly, consider extras as small objects with a `prepare` method, or the decorator design above.

**"A drink can be a combination of two drinks, such as half tea, half lemonade."** Then a drink contains drinks. This is the *composite* pattern: a part and a whole share an interface, here `total` and `label`, so a combination can be priced and labelled like any single drink. It is still composition, not inheritance.

## How to test the design

Parts are easy to test because each one is small and has no hidden connections. `Extra` and `Drink` are values, so their tests are one-liners: build one, check `total` and `label`, and check that `with_extra` left the original unchanged. `Menu.make` gets a table-driven test: a list of orders and their expected totals or refusals, exactly like the walkthrough table above. When the manager reports a wrong price, the fix starts with a new row in that table.

The loyalty design deserves a test that would have caught the fragile base class: add a round, then check the stamps. Run the same test against every tab-like class. And because `Drink` values can be compared, a property test is easy: build random orders from the menu, and check that every accepted drink's total equals its base price plus the prices of its extras, and that no accepted drink breaks a limit.

## Interview questions

**Is inheritance ever the right answer?**
Yes, when the subclass keeps every promise of its parent and the parent was designed to be extended, with its overridable methods documented. Exceptions and framework hooks are the usual examples. Keep it one level deep, and prefer interfaces when you only need several classes to be usable in the same way.

**How would you spot a fragile base class in a code review?**
Look for a subclass that overrides a method its parent also calls on itself, as `StampedTab` overrides `add`, which `Tab.add_round` called. Then ask whether the parent documents that call as a promise. If not, the subclass depends on a detail. Two habits help: make classes closed to subclassing unless they were designed for it (Python's `typing.final` marks this for type checkers), and when a class is designed for it, document which methods are hooks and when they are called.

**Isn't delegation just more code?**
A little. You write forwarding methods that inheritance would give you for free. In return, you depend only on the part's public promises, you choose exactly which methods to expose, and you can swap the part, even at run time. If forwarding becomes heavy, reconsider whether the outer class should expose the part's methods at all.

**How do you decide between a list of extras and the decorator pattern?**
Ask whether the variations are data or behaviour. Prices and names are data: use a list. Different preparation logic is behaviour: consider wrappers or small objects with methods.

**Where do the "which extras go with which drink" rules live, and why?**
In the menu, because the menu is the only object that sees both the drink and the extra at the moment they are combined, and because the rules change with the menu, every season, at the manager's request. A drink should not know what the café serves this season.

**How would you store a drink in a database?**
As data: the drink name, its price at the time of sale, and its extras as rows with their names and prices. Store the prices actually charged, not just names, so that a later price change does not rewrite history. With the list design this is a direct mapping; with wrappers or subclasses, it is not.

## Try it

1. A game has characters that can walk, swim or fly, in any mix. Design it without a `FlyingSwimmingCharacter`.
2. Should a square inherit from a rectangle whose width and height can be changed separately?
3. The café adds a "seasonal special" that is a latte with gingerbread syrup at a fixed price of 450 pence. Model it without a new class.

### Worked answers

**1. Walking, swimming, flying.** Each way of moving is a part with the terrain it can cross and a speed. A character holds a list of them. Questions such as "can it cross this river?" ask the parts.

### Python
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

### TypeScript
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

**3. A seasonal special.** It is still a latte with an extra; what is special is the price. One option is a menu entry for a drink called "gingerbread latte" at 450 pence that accepts the usual kinds, so the manager can add and remove it each season like any other row. If the business wants the receipt to show the latte and syrup separately with a discount line, that is a pricing rule, and it belongs with the other pricing rules described in Chapter 4.

## Summary

Inheritance gives each class one parent, but real things vary in several directions at once, so a hierarchy multiplies classes while parts only add values. Give objects parts instead: small, unchangeable values like `Extra`, held by objects like `Drink`. When the options change often and are chosen by people who do not program, make them data, and let one object, here the menu, own the rules about how they combine.

Inheritance also fails quietly. A subclass must keep every promise of its parent, or code written for the parent will break when handed the child; that is the Liskov substitution principle. And a subclass that overrides methods depends on how its parent calls itself, which the parent never promised, so the parent's ordinary changes can break it; that is the fragile base class. Delegating to parts depends only on public promises. Use inheritance where it was designed for, such as exceptions and framework hooks, keep it one level deep, and prefer interfaces when you only need several classes to be used the same way.
