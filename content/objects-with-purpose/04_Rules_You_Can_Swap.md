# 04. Rules You Can Swap

Prices, discounts and rankings change far more often than the code around them. If each new rule means another `if` in the middle of a working method, every change puts the old rules at risk. Give the rule a place of its own.

## Spot the part that varies

A car park charges by the hour. Then it wants a flat evening rate, and then free parking for the first 20 minutes. What stays the same is that a stay goes in and an amount comes out. What varies is the calculation. That tells you the shape of the rule.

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

The last two are the interesting ones. They take a rule and return a rule, so they can be stacked:

```python
weekday = free_first(20, at_most(1500, hourly(300)))
```

Read it from left to right: the first 20 minutes are free, then it costs 3.00 an hour, up to 15.00.

## A function or a class?

Books on design patterns call this *strategy* and usually draw an interface with several classes. In a language with first-class functions, a function is often enough. Use a class when the rule has several methods, needs a name for display or must be saved and loaded.

## Choosing the rule

Somewhere the program must decide which rule applies today. Keep that decision apart from the rules, and in one place:

- A table from ticket type to rule is easy to read and to test.
- If managers change prices themselves, store the *settings* in a database and build the rule from them. Do not store code.

## Order can matter

Take a discount of 10% and a voucher for 5.00. On a bill of 40.00, the discount first gives 31.00, and the voucher first gives 31.50. Neither is wrong, but the business has to choose. Write down the order, and test it with an example that the business has agreed to.

## When not to bother

With one rule and no sign of a second, a plain method is best. Wait for the second rule. It will show you what really varies, and your guess beforehand is often wrong.

## Try it

1. Add a rule that charges double on event days. Does it go inside or outside `at_most`?
2. Write the rules for a cinema: a base price, a student discount and an extra charge for 3D.
