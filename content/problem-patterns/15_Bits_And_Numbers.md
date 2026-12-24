# 15. Bits and Numbers

A whole number is also a row of switches. Now and then that second view turns a long solution into a couple of lines.

## The useful moves

| Goal | Expression |
| --- | --- |
| Is switch `i` on? | `(n >> i) & 1` |
| Turn switch `i` on | `n \| (1 << i)` |
| Flip switch `i` | `n ^ (1 << i)` |
| Turn off the lowest switch that is on | `n & (n - 1)` |

In JavaScript these operators work on 32-bit signed integers. Use `BigInt` for anything larger.

## Pairs that cancel out

Every coat check ticket has a matching stub, except for one that was lost. Given all the numbers in a jumble, which one has no partner?

Exclusive or, written `^`, has two handy properties: a number combined with itself gives 0, and the order does not matter. Combine everything, and each pair disappears.

### Python
```python
def without_partner(numbers):
    left_over = 0
    for number in numbers:
        left_over ^= number
    return left_over
```

### JavaScript
```javascript
function withoutPartner(numbers) {
  return numbers.reduce((leftOver, number) => leftOver ^ number, 0);
}
```

A set would work too, but it needs $O(n)$ memory and this needs $O(1)$.

## A number as a set

With three toppings, the numbers from 0 to 7 cover every possible pizza. Switch `i` says whether topping `i` is included.

### Python
```python
def all_choices(options):
    return [
        [option for i, option in enumerate(options) if mask >> i & 1]
        for mask in range(1 << len(options))
    ]
```

### JavaScript
```javascript
function allChoices(options) {
  const choices = [];
  for (let mask = 0; mask < 1 << options.length; mask++) {
    choices.push(options.filter((_, i) => (mask >> i) & 1));
  }
  return choices;
}
```

There are $2^n$ choices, so this is only practical for about twenty options or fewer.

## Shrink the numbers

Two lights blink every `a` and `b` seconds. They blink together every $ab / g$ seconds, where $g$ is the largest number that divides both. Euclid's method finds $g$ by replacing the larger number with a remainder until nothing is left.

### Python
```python
def blink_together(a, b):
    x, y = a, b
    while y:
        x, y = y, x % y
    return a // x * b
```

### JavaScript
```javascript
function blinkTogether(a, b) {
  let [x, y] = [a, b];
  while (y) [x, y] = [y, x % y];
  return (a / x) * b;
}
```

Dividing before multiplying keeps the numbers small, which matters in languages where integers can overflow.

## Try it

1. Check whether a number is a power of two, using one of the moves in the table.
2. The numbers from 0 to `n` are in a list with one missing. Find it without sorting or using extra memory.
