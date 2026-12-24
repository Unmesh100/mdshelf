# 03. Parts Instead of Parents

Inheritance looks like the natural way to share code, because it is the feature that object-oriented languages are famous for. It works in a few cases and causes lasting trouble in many others.

## How it goes wrong

A café sells drinks. There is a `Drink` class, and then a `HotDrink` and an `IcedDrink`. Someone asks for oat milk, so there is an `OatMilkHotDrink`. Then extra shots arrive. With two temperatures, three milks and an optional shot, you are heading for twelve classes that hardly differ.

The problem is that inheritance gives each class one parent, while real things vary in several directions at once.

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

## A test for inheritance

If you do want a subclass, ask whether it can stand in for its parent everywhere without surprising anyone.

A classic failure is a read-only list that inherits from a normal list and throws an error when you add to it. Code that accepts a list is entitled to add things, so the subclass breaks a promise its parent made. Sharing some code is not enough. The subclass has to keep every promise.

| Situation | Better choice |
| --- | --- |
| Varies in several independent ways | Parts |
| Only wants to reuse some code | A function or a helper object |
| Several forms used in the same way | An interface with separate classes |
| Truly a special case that keeps all promises | Inheritance, one level deep |

## Why shallow is better

With five levels of parents, reading one method means opening five files, and a change near the top can break something at the bottom that you have never heard of. With parts, the list of what a class uses is written at the top of the class.

## Try it

1. A game has characters that can walk, swim or fly, in any mix. Design it without a `FlyingSwimmingCharacter`.
2. Should a square inherit from a rectangle whose width and height can be changed separately?
