# 15. Bits and Numbers

A whole number is also a row of switches. Now and then that second view turns a long solution into a couple of lines.

The thirteen written as `1101` in binary is three switches on and one off, and a computer can test, flip or combine all of them in a single step. That makes some questions surprisingly cheap: finding the one ticket without a partner among a million needs no extra memory, and listing every choice of toppings is a loop over plain numbers. The other half of the chapter turns to arithmetic itself: common divisors, huge powers, remainders and primes, and how to stay within the limits of the numbers a language can hold. There are nineteen problems, and each says when the trick is worth it and when a plainer method is better.

## How to read this chapter

You need the next three sections first. After Problem 6 most of the chapter can be read in any order, and a problem that leans on another names it.

| Reading | Take | Roughly |
| --- | --- | --- |
| First | From here to Problem 6, then exercises 1 to 5 | 25 minutes |
| Second | Problems 7 to 13 and the random labels after them, which are about switches, and the section on why the tricks are right | 35 minutes |
| Third | Problems 14 to 19, which are about sets, remainders and repeated steps, then primes, the measurements and the harder exercises | 40 minutes |
| The night before an interview | The table of useful moves, the debugging clinic, "Which pattern is it?", the two mock interviews and the language notes | 25 minutes |

Keep a pencil at hand. Almost every step here can be checked on numbers of four or five bits, and writing `0110 ^ 1011` out in columns once teaches more than reading the result three times.

The listings are in Python and JavaScript. The two languages differ more in this chapter than in any other, because one has whole numbers of any size and the other cuts every bit operation to 32 bits. Where a listing is good only up to some size, the text says so.

## When it fits

| What the statement says | What it suggests |
| --- | --- |
| "every item appears twice except one", "pairs cancel" | Exclusive or |
| "how many 1 bits", "in how many positions do two codes differ" | Counting set bits |
| "every subset", "every combination", with at most about 20 items | Whole numbers as sets |
| "is it a power of two", "the lowest set bit" | `n & (n - 1)` and `n & -n` |
| "press a button twice and nothing has changed" | Exclusive or, and perhaps elimination |
| "the largest value of `a ^ b`" | Decide the answer from the top bit down |
| "both players play perfectly", "take any number from one pile" | Exclusive or of the pile sizes |
| "together again", "every `a` and every `b`", "in lowest terms" | Greatest common divisor |
| "remainder 3 when divided by 5 and 2 when divided by 7" | Two remainders joined into one |
| "modulo 1,000,000,007", "the last digits of a huge power" | Modular arithmetic and fast powers |
| "after exactly $10^{18}$ steps", with a few states | Powers of a matrix |
| "assign up to 15 people to 15 tasks", "visit every stop once" | A table indexed by subsets |

One signal points away. If a bit trick only saves a little memory on a small input, a set or a map is clearer, and clear code is worth more in an interview than a clever line. Use bits when they change the complexity or when the question demands constant memory.

## How a number is stored

A whole number in binary is a sum of powers of two, one for each switch that is on. `1101` is $8 + 4 + 0 + 1 = 13$. Switch `i`, counting from 0 on the right, is worth $2^i$. A *bit* is one switch, and the switch worth $2^0$ is the *lowest* bit.

Negative numbers use *two's complement*: to negate a number, flip every bit and add 1. In eight bits, 13 is `00001101` and −13 is `11110011`. The leftmost bit then says whether the number is negative, and ordinary binary addition works for negative numbers without any special case.

A ring explains why. With four bits there are sixteen patterns, and adding 1 to `1111` drops the carry and gives `0000`, so the patterns form a circle. Going one step back from 0 must be −1, and the pattern there is `1111`. Two's complement just agrees to call half of the circle negative.

![Sixteen four-bit patterns round a circle, with their unsigned and signed values](15-number-ring.svg)
<p align="center">Figure 1: The four-bit patterns in a ring; outside is the value as an unsigned number, inside as a signed one, and adding 1 is always one step clockwise</p>

On the ring of Figure 1, 6 + 3 is nine steps clockwise from 0, which is the pattern `1001`. Read as an unsigned number that is 9; read as a signed one it is −7. Both readings are the same pattern. An *overflow* is a sum that walks across the boundary between 7 and −8, and most hardware does not stop you there.

One consequence of the flip-and-add rule is used again and again below: `-n` has the same lowest set bit as `n`, and every bit above it flipped.

Python and JavaScript treat these bits very differently, and most bit bugs in interviews come from forgetting which rules apply.

| | Python | JavaScript |
| --- | --- | --- |
| Size of a whole number | Unlimited | Exact up to $2^{53}$, about $9 \times 10^{15}$ |
| Width used by `&`, `\|`, `^`, `~`, `<<`, `>>` | Unlimited; negatives act as if they had endless 1s on the left | 32 bits, signed: values are cut to 32 bits first |
| `1 << 31` | 2147483648 | −2147483648 |
| `1 << 32` | 4294967296 | 1, because the shift count is taken modulo 32 |
| `-13 >> 1` | −7, rounding down | −7, rounding down |
| Unsigned shift | none needed | `>>>`: `-13 >>> 1` is 2147483641 |
| Very large whole numbers | built in | `BigInt`, written `13n` |
| `bin(-13)` or `(-13).toString(2)` | `-0b1101`, sign and size | `-1101`, sign and size |

The last row matters when debugging: neither language prints the two's complement form of a negative number. In Python, `bin(-13 & 0xFF)` prints `0b11110011`, the eight-bit pattern.

A few powers of two are worth knowing by heart, because they turn a limit in a statement into a judgement. Every ten doublings multiply by about a thousand.

| Power | Value | Where you meet it |
| --- | --- | --- |
| $2^{10}$ | 1,024 | All subsets of ten things |
| $2^{16}$ | 65,536 | All subsets of sixteen; every pattern of two bytes |
| $2^{20}$ | about a million | All subsets of twenty, still comfortable |
| $2^{31}$ | about 2.1 thousand million | The first value that turns negative in a signed 32-bit number |
| $2^{32}$ | about 4.3 thousand million | The number of 32-bit patterns |
| $2^{53}$ | about $9 \times 10^{15}$ | Where JavaScript's ordinary numbers stop being exact |
| $2^{63}$ | about $9.2 \times 10^{18}$ | The end of signed 64-bit numbers, as in Java and C++ |

Before you multiply, add the exponents. Two numbers of around $2^{30}$ have a product of around $2^{60}$, which fits in 64 bits and not in a JavaScript number.

## The useful moves

| Goal | Expression |
| --- | --- |
| Is switch `i` on? | `(n >> i) & 1` |
| Turn switch `i` on | `n \| (1 << i)` |
| Turn switch `i` off | `n & ~(1 << i)` |
| Flip switch `i` | `n ^ (1 << i)` |
| Turn off the lowest switch that is on | `n & (n - 1)` |
| Keep only the lowest switch that is on | `n & -n` |
| Keep only the lowest `k` switches | `n & ((1 << k) - 1)` |
| Is `n` a power of two? | `n > 0` and `n & (n - 1) == 0` |

In JavaScript these operators work on 32-bit signed integers. Use `BigInt` for anything larger.

Operator precedence is a trap. In JavaScript, as in C and Java, `===` binds tighter than `&`, so `n & 1 === 0` means `n & (1 === 0)`, which is always 0. Python's rules are the other way round, so the same line works there, which makes the bug easy to carry from one language to the other. Put brackets around every bit expression that meets a comparison.

### Several numbers in one

A bit need not be a whole piece of information. A *field* is a few neighbouring bits that hold a small number. Suppose a ferry company's handheld scanner stores each boarding stub as one number: the day of the year in 9 bits (up to 511), the gate in 5 bits (up to 31), and the seat in 10 bits (up to 1,023). That is 24 bits in all.

To pack the fields, shift each into place and combine them with `|`. To unpack one, shift it down to the bottom and mask off whatever sits above it.

### Python
```python
def pack_stub(day, gate, seat):
    if not (0 <= day < 512 and 0 <= gate < 32 and 0 <= seat < 1024):
        raise ValueError("a field does not fit")
    return day << 15 | gate << 10 | seat


def unpack_stub(stub):
    return stub >> 15, stub >> 10 & 31, stub & 1023
```

### JavaScript
```javascript
function packStub(day, gate, seat) {
  const fits = (value, limit) => Number.isInteger(value) && value >= 0 && value < limit;
  if (!fits(day, 512) || !fits(gate, 32) || !fits(seat, 1024)) {
    throw new RangeError("a field does not fit");
  }
  return (day << 15) | (gate << 10) | seat;
}

function unpackStub(stub) {
  return [stub >> 15, (stub >> 10) & 31, stub & 1023];
}
```

Day 359, gate 12, seat 431 becomes 11,776,431, which in binary is `101100111` `01100` `0110101111`: the three fields side by side.

The order of the fields is a decision. With the day in the top bits, sorting the packed numbers sorts by day, then by gate, then by seat, with no comparison function. Put the field you sort by first at the top.

The range check is not decoration. Without it, seat 1,024 would spill its top bit into the gate and turn gate 12 into gate 13, and nothing would complain. In application code a set of names or a small record is usually the better choice. Packing earns its place when there are millions of records, when a file or network format demands it, or when one comparison has to stand for three.

The same idea with fields one bit wide gives *flags*. A booking system can store a room's features, such as step-free, sea view and pets allowed, as bits of one number. "Has all of these features" is then `(room & wanted) == wanted`, and "has any of them" is `(room & wanted) != 0`.

## Problem 1: Pairs that cancel out

Every coat check ticket has a matching stub, except for one that was lost. Given all the numbers in a jumble, which one has no partner?

With numbers `[6, 11, 3, 6, 11]` the answer is 3.

**The slow way.** For each number, count how often it appears: $O(n^2)$. A set that adds a number the first time and removes it the second is $O(n)$ time but $O(n)$ memory.

**The insight.** Exclusive or, written `^`, has two handy properties: a number combined with itself gives 0, and the order does not matter. Combine everything, and each pair disappears.

Exclusive or compares two numbers bit by bit and sets a bit in the result where exactly one of them has it. So `x ^ x` is 0, `x ^ 0` is `x`, and because it works on each bit separately, grouping and order do not change the result. The running value in the middle of the list means nothing on its own; only the end result does.

| Number | In binary | Running value | In binary |
| --- | --- | --- | --- |
| start | | 0 | `0000` |
| 6 | `0110` | 6 | `0110` |
| 11 | `1011` | 13 | `1101` |
| 3 | `0011` | 14 | `1110` |
| 6 | `0110` | 8 | `1000` |
| 11 | `1011` | 3 | `0011` |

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

**Complexity.** $O(n)$ time, one operation per number, and $O(1)$ extra space. On a list of 2,000,001 shuffled tickets in Python, the set version peaked at 34 megabytes and this one at nothing worth measuring.

**Edge cases.** A list with only the lost ticket returns it. An empty list returns 0, which is indistinguishable from a lost ticket numbered 0, so check for emptiness first if 0 is a valid ticket. If a number appears three times, two copies cancel and one remains, so the method finds "the number that appears an odd number of times", which is not always the question. In JavaScript the numbers must fit in 32 bits: ticket 4,294,967,297 is quietly treated as 1.

## Problem 2: Counting the lights that are on

A theatre's lighting desk stores which of its spotlights are on as one number, switch `i` for spotlight `i`. How many spotlights are on? Then, for a report, list the count for every setting from 0 to `n`.

The setting 44 is `101100` in binary, so 3 spotlights are on.

**The slow way.** Check every bit position: $O(w)$ for a number of $w$ bits. That is already fast, 32 steps for a 32-bit number, but there is a neater method whose cost depends on how many lights are on, not how many exist.

**The insight.** Subtracting 1 from a number turns its lowest 1 bit into 0 and every 0 below it into 1. The bits above stay the same. So `n & (n - 1)` keeps the bits above and clears the lowest 1, as Figure 2 shows. Repeat until nothing is left, and count the steps.

![44, 43 and 44 AND 43 in binary, showing the lowest set bit cleared](15-clear-lowest.svg)
<p align="center">Figure 2: Subtracting 1 flips the lowest 1 and the 0s below it; AND keeps only the bits above, so the lowest light goes out</p>

| Step | `n` | In binary | `n - 1` | `n & (n - 1)` |
| --- | --- | --- | --- | --- |
| 1 | 44 | `101100` | `101011` | `101000`, 40 |
| 2 | 40 | `101000` | `100111` | `100000`, 32 |
| 3 | 32 | `100000` | `011111` | `000000`, 0 |

### Python
```python
def lights_on(n):
    if n < 0:
        raise ValueError("lights_on needs a number that is not negative")
    count = 0
    while n:
        n &= n - 1
        count += 1
    return count
```

### JavaScript
```javascript
function lightsOn(n) {
  let count = 0;
  while (n !== 0) {
    n &= n - 1;
    count++;
  }
  return count;
}
```

For the report, there is a dynamic programming shortcut in the spirit of Chapter 13. Shifting `i` right by one drops its lowest bit, so the count for `i` is the count for `i >> 1`, already computed, plus that lowest bit.

### Python
```python
def lights_on_upto(n):
    if n < 0:
        return []
    counts = [0] * (n + 1)
    for i in range(1, n + 1):
        counts[i] = counts[i >> 1] + (i & 1)
    return counts
```

### JavaScript
```javascript
function lightsOnUpto(n) {
  if (n < 0) return [];
  const counts = new Array(n + 1).fill(0);
  for (let i = 1; i <= n; i++) counts[i] = counts[i >> 1] + (i & 1);
  return counts;
}
```

For `n = 8` the counts are `[0, 1, 1, 2, 1, 2, 2, 3, 1]`. The count for 6 is the count for 3 plus 0; the count for 7 is the count for 3 plus 1.

**Complexity.** `lights_on` takes one step per light that is on, at most $w$. `lights_on_upto` is $O(n)$ for all the counts, against $O(n \log n)$ for counting each number separately.

**Edge cases.** Python's integers have no fixed width, so a negative number has endless 1s on the left and the loop would never end; the function refuses it instead. To count the 32-bit pattern of a negative number in Python, mask it first: `lights_on(n & 0xFFFFFFFF)`. JavaScript works on the 32-bit pattern directly, so `lightsOn(-1)` is 32, and it is correct for any number below $2^{32}$. Modern Python also has `n.bit_count()`, and an interviewer will usually accept a built-in once you have shown you know how it works.

## Problem 3: A number as a set

With three toppings, the numbers from 0 to 7 cover every possible pizza. Switch `i` says whether topping `i` is included.

With toppings olive, basil and chilli, the number 5 is `101`: olive and chilli, without basil. Listing every pizza means counting from 0 to 7.

**The slow way.** A recursive function that chooses "in" or "out" for each topping, as in Chapter 12, Backtracking, also gives all $2^n$ choices. It is the better tool when choices can be pruned early. When every subset is needed anyway, counting is simpler.

| Number | Binary | Pizza |
| --- | --- | --- |
| 0 | `000` | plain |
| 1 | `001` | olive |
| 2 | `010` | basil |
| 3 | `011` | olive, basil |
| 4 | `100` | chilli |
| 5 | `101` | olive, chilli |
| 6 | `110` | basil, chilli |
| 7 | `111` | olive, basil, chilli |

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

The operations on sets become operations on numbers: `a & b` is what two sets share, `a | b` is everything in either, `a ^ b` is what only one of them has, and `a & ~b` is what is left of `a` when `b` is taken away. "Is `a` contained in `b`?" is `(a & b) == a`. Several problems below need nothing more than that.

**Changing one switch at a time.** A stage crew wants to test every combination of `n` lamps, but each change on the desk should flip only one lamp, to save wear. Counting does not do that: going from 3 (`011`) to 4 (`100`) flips three lamps. The order called a *Gray code* does. Its `i`-th entry is `i ^ (i >> 1)`: each number combined with itself shifted one place right.

### Python
```python
def one_switch_order(n):
    return [i ^ (i >> 1) for i in range(1 << n)]
```

### JavaScript
```javascript
function oneSwitchOrder(n) {
  const order = [];
  for (let i = 0; i < 1 << n; i++) order.push(i ^ (i >> 1));
  return order;
}
```

For three lamps the order is 0, 1, 3, 2, 6, 7, 5, 4, which is `000, 001, 011, 010, 110, 111, 101, 100`. Each step flips one lamp, and the last setting is one flip away from the first. It works because moving from `i` to `i + 1` changes a run of low bits in `i`, and combining with the shifted copy cancels all of that run except its top bit.

![Four lamps over sixteen steps, drawn as strips, once in counting order and once in Gray order](15-gray-tracks.svg)
<p align="center">Figure 3: Four lamps through all sixteen settings; counting makes 26 changes with up to four at once, and the Gray order makes 15, one at a time</p>

The code carries the name of Frank Gray, who described it in a patent filed in 1947. Its best-known use is in sensors that read the angle of a shaft from a striped disc. With ordinary counting, a reading taken while several stripes change at once can be wildly wrong. With the lower strips of Figure 3 it can be wrong by one position at most.

**Complexity.** Both are $O(2^n)$ entries; `all_choices` also spends $O(n)$ building each list, so $O(n \cdot 2^n)$ in all.

**Edge cases.** No options give one choice, the empty one. In JavaScript, `1 << options.length` breaks at 31 options, where it turns negative, and at 32, where it becomes 1. Nobody should list $2^{31}$ subsets anyway, but a loop that silently runs once, or not at all, is a nasty way to find out.

## Problem 4: Two lost tickets

At the end of a busy night, two coat check tickets have no stubs. Given all the numbers, which two are unmatched? They are different numbers, and every other number appears exactly twice.

With numbers `[6, 9, 3, 6, 13, 3]`, the unmatched tickets are 9 and 13.

**The slow way.** A set or a count of each number: $O(n)$ time, $O(n)$ memory. Sorting first and scanning for lonely numbers: $O(n \log n)$ time.

**The insight.** Combining everything with exclusive or leaves `a ^ b`, the two lost numbers mixed together. That alone cannot be unmixed. But `a ^ b` is not 0, because `a` and `b` differ, so it has at least one bit set, and at that bit `a` and `b` disagree. Split all the numbers into two groups by that bit. `a` lands in one group and `b` in the other, and every pair lands together in one group or the other. Each group is now Problem 1.

The lowest set bit is the easiest to use: `both & -both` keeps exactly that bit, by the two's complement rule above.

![The six numbers split into two groups by bit 2, each group combining to one lost ticket](15-xor-split.svg)
<p align="center">Figure 4: 9 ^ 13 is 0100, so bit 2 separates the lost tickets; each group's pairs cancel and leave one ticket</p>

| Step | Value |
| --- | --- |
| Everything combined | 6 ^ 9 ^ 3 ^ 6 ^ 13 ^ 3 = 9 ^ 13 = `0100`, 4 |
| Lowest set bit | `0100 & 1100` = `0100`, bit 2 |
| Group with bit 2 set | 6, 6, 13: combines to 13 |
| Group without it | 9, 3, 3: combines to 9 |

### Python
```python
def two_without_partner(numbers):
    both = 0
    for number in numbers:
        both ^= number
    low_bit = both & -both
    first = 0
    for number in numbers:
        if number & low_bit:
            first ^= number
    return sorted([first, both ^ first])
```

### JavaScript
```javascript
function twoWithoutPartner(numbers) {
  let both = 0;
  for (const number of numbers) both ^= number;
  const lowBit = both & -both;
  let first = 0;
  for (const number of numbers) {
    if (number & lowBit) first ^= number;
  }
  return [first, both ^ first].sort((a, b) => a - b);
}
```

The second ticket never needs its own loop: `both ^ first` cancels `first` out of the mixture.

**Complexity.** Two passes: $O(n)$ time and $O(1)$ extra space.

**Edge cases.** Negative ticket numbers work in both languages, since two's complement handles them; in JavaScript they must fit in 32 bits. If the input breaks the promise and the two lost numbers are equal, `both` is 0, the split bit is 0, and the function returns `[0, 0]`; validate the input if that can happen. The JavaScript sort needs its comparison function, or −3 and 10 would be sorted as text.

**Follow-up: three lost tickets.** The mixture `a ^ b ^ c` no longer helps by itself, because its set bits are those where one or all three of the numbers have a 1, and a bit that all three share separates nothing. But some bit does separate one of the three from the other two, because they differ. So try the 32 bits in turn: split by the bit, combine each group, and count in the list how often each result occurs. A result that occurs an odd number of times is a lost ticket, and the other two are Problem 4 again. That is up to 32 rounds of a few passes each, and a set is the sensible answer unless memory really is the constraint.

## Problem 5: Shrink the numbers

Two lights blink every `a` and `b` seconds. They blink together every $ab / g$ seconds, where $g$ is the largest number that divides both. Euclid's method finds $g$ by replacing the larger number with a remainder until nothing is left.

Beacons on two masts blink every 252 and 198 seconds. They blink together every 2,772 seconds, 46 minutes and 12 seconds.

**The slow way.** Count up through multiples of `a` until one is also a multiple of `b`. That can take `b` steps: for periods of a million and 999,999 seconds, 999,999 of them.

**The insight.** The *greatest common divisor* $g$ of two numbers divides their difference, and therefore also the remainder when one is divided by the other. So $\gcd(a, b) = \gcd(b, a \bmod b)$, and the numbers shrink fast: the larger one at least halves every two steps. The *least common multiple*, when they blink together, is then $ab / g$, because $a$ and $b$ share exactly the factor $g$, and counting it twice would overshoot.

| `x` | `y` | `x % y` |
| --- | --- | --- |
| 252 | 198 | 54 |
| 198 | 54 | 36 |
| 54 | 36 | 18 |
| 36 | 18 | 0 |
| 18 | 0 | stop: the divisor is 18 |

Then $252 / 18 \times 198 = 14 \times 198 = 2{,}772$.

There is a picture behind the table, and it is close to how Euclid thought of it, as a question about lengths. Take a floor of 252 by 198 and cut off the largest square that fits. Cut the largest square from what remains, and go on. The side of the last, smallest square is the common divisor: it measures the remaining strip, so it measures the strip before that, and so on back to the whole floor.

![A rectangle of 252 by 198 filled with squares of side 198, 54, 36 and 18](15-euclid-squares.svg)
<p align="center">Figure 5: Euclid's method as squares; each size of square is one line of the table, and the smallest, 18 by 18, would tile the whole floor</p>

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

For several lights, combine them two at a time: the time when the first two meet, then when that meets the third, and so on. Lights blinking every 4, 6 and 10 seconds meet every 60.

### Python
```python
def all_blink_together(periods):
    together = 1
    for period in periods:
        together = blink_together(together, period)
    return together
```

### JavaScript
```javascript
function allBlinkTogether(periods) {
  let together = 1;
  for (const period of periods) together = blinkTogether(together, period);
  return together;
}
```

**Complexity.** Euclid's method takes $O(\log \min(a, b))$ steps; the remainder at least halves every two steps. For `k` lights, $O(k \log M)$ for a largest period $M$.

**Edge cases.** Periods must be positive. A period of 0 makes the answer 0, which means nothing, and two periods of 0 divide by zero: an error in Python and `NaN` in JavaScript. No lights at all give 1, which is the natural starting value but may not mean anything useful to the caller. Common multiples grow fast: the periods 1 to 40 seconds meet every $5.3 \times 10^{15}$ seconds, still below $2^{53}$, but adding a 41-second light gives $2.2 \times 10^{17}$, past the point where JavaScript promises exact whole numbers. That answer happens to survive, because it is a multiple of 32, but by 43 lights the JavaScript result is off by 160. Python's answer stays exact.

## Problem 6: Raising to a power quickly

A board game's rules say that the bonus code for round `d` is the last three digits of $3^d$. What is the code for round 13? And how would you compute it for round 1,000,000,000 without computing a number with half a billion digits? The rule is invented for the example.

$3^{13} = 1{,}594{,}323$, so the code for round 13 is 323.

**The slow way.** Multiply by 3, `d` times, keeping only the last three digits each time. That is correct, since the last digits of a product depend only on the last digits of the factors, but it takes `d` steps: a billion multiplications for round 1,000,000,000.

**The insight.** Write the exponent in binary. 13 is `1101`, so $3^{13} = 3^8 \times 3^4 \times 3^1$. The powers $3^1, 3^2, 3^4, 3^8, \ldots$ each come from squaring the one before. So walk through the exponent's bits from the lowest, squaring as you go, and multiply the result by the current square whenever the bit is 1. This is called *fast exponentiation*, or *square and multiply*. Taking the remainder after every multiplication keeps the numbers small.

![The bits of 13 with the squares of 3 below them, multiplied where the bit is 1](15-fast-power.svg)
<p align="center">Figure 6: 13 is 1101 in binary, so the answer is the product of the squares under the 1 bits, all modulo 1,000</p>

| Exponent left | Lowest bit | Square, mod 1,000 | Result, mod 1,000 |
| --- | --- | --- | --- |
| 13, `1101` | 1 | 3 | 1 × 3 = 3 |
| 6, `110` | 0 | 9 | 3 |
| 3, `11` | 1 | 81 | 3 × 81 = 243 |
| 1, `1` | 1 | 6,561 → 561 | 243 × 561 = 136,323 → 323 |

### Python
```python
def power_mod(base, exponent, modulus):
    result = 1 % modulus
    base %= modulus
    while exponent > 0:
        if exponent & 1:
            result = result * base % modulus
        base = base * base % modulus
        exponent >>= 1
    return result
```

### JavaScript
```javascript
function powerMod(base, exponent, modulus) {
  const m = BigInt(modulus);
  let square = ((BigInt(base) % m) + m) % m;
  let e = BigInt(exponent);
  let result = 1n % m;
  while (e > 0n) {
    if (e & 1n) result = (result * square) % m;
    square = (square * square) % m;
    e >>= 1n;
  }
  return Number(result);
}
```

The JavaScript uses `BigInt` throughout. With a modulus such as 1,000,000,007, two remainders multiplied together reach about $10^{18}$, far beyond $2^{53}$, and an ordinary JavaScript number would silently lose the low digits that the remainder depends on. Python's integers grow as needed, and Python's built-in `pow(base, exponent, modulus)` does exactly this.

**Complexity.** One step per bit of the exponent: $O(\log e)$ multiplications. Round 1,000,000,000 takes 30 steps instead of a billion.

**Edge cases.** An exponent of 0 gives 1, except that `1 % modulus` makes it 0 when the modulus is 1, since every number leaves remainder 0 then. A negative base is made non-negative first; JavaScript's `%` keeps the sign of the number being divided, which is why the code adds `m` before the second `%`. A negative exponent never enters the loop and gives 1, which is wrong: it calls for an inverse, the subject of "What survives a remainder" below. A modulus of 0 is a division by zero in both languages.

## Problem 7: Allocating stalls at a craft fair

A craft fair has `n` stalls and `n` traders. Setting up trader `t` at stall `s` costs `cost[t][s]`, depending on how far their van must unload and what power the stall has. Give each trader one stall so that the total cost is as small as possible. The costs below are invented for the example.

| Trader | Stall 0 | Stall 1 | Stall 2 |
| --- | --- | --- | --- |
| Potter | 9 | 2 | 7 |
| Baker | 6 | 4 | 3 |
| Candle maker | 5 | 8 | 1 |

The answer is 9: the potter at stall 1, the baker at stall 0 and the candle maker at stall 2. Letting each trader in turn take their cheapest free stall gives 2 + 3 + 5 = 10, because the baker takes stall 2, which the candle maker needed far more.

**The slow way.** Try every assignment: $n!$ of them. Fifteen traders give 1.3 trillion.

**The insight.** Assign traders in a fixed order: potter, then baker, then candle maker. After the first `k` have stalls, what matters for the rest is only *which* stalls are taken, not who took them. That is a set of stalls, and a set of up to about 20 items fits in one number, bit `s` for stall `s`. So the state is a number `mask`, and `best[mask]` is the cheapest way to give the first `k` traders exactly the stalls in `mask`, where `k` is the number of bits set in `mask`. From each state, the next trader tries every free stall.

| Mask (stalls taken) | Trader just placed | Options | Best |
| --- | --- | --- | --- |
| `000` | none | | 0 |
| `001`, `010`, `100` | potter | stall 0, 1 or 2 | 9, 2, 7 |
| `011` (stalls 0, 1) | baker | potter 1 + baker 0 = 8; potter 0 + baker 1 = 13 | 8 |
| `101` (stalls 0, 2) | baker | potter 2 + baker 0 = 13; potter 0 + baker 2 = 12 | 12 |
| `110` (stalls 1, 2) | baker | potter 2 + baker 1 = 11; potter 1 + baker 2 = 5 | 5 |
| `111` | candle maker | 8 + stall 2 = 9; 12 + stall 1 = 20; 5 + stall 0 = 10 | 9 |

The code reuses `lights_on` from Problem 2 to count the traders already placed. Masks are processed in increasing order, which is safe because adding a stall to a mask always makes the number larger, so every state is final before any larger state reads it. This is the invariant from Chapter 13.

### Python
```python
def cheapest_allocation(cost):
    n = len(cost)
    full = (1 << n) - 1
    best = [float("inf")] * (1 << n)
    best[0] = 0
    for mask in range(full):
        trader = lights_on(mask)
        for stall in range(n):
            if not mask & (1 << stall):
                after = mask | (1 << stall)
                best[after] = min(best[after], best[mask] + cost[trader][stall])
    return best[full]
```

### JavaScript
```javascript
function cheapestAllocation(cost) {
  const n = cost.length;
  const full = (1 << n) - 1;
  const best = new Array(1 << n).fill(Infinity);
  best[0] = 0;
  for (let mask = 0; mask < full; mask++) {
    const trader = lightsOn(mask);
    for (let stall = 0; stall < n; stall++) {
      if (!(mask & (1 << stall))) {
        const after = mask | (1 << stall);
        best[after] = Math.min(best[after], best[mask] + cost[trader][stall]);
      }
    }
  }
  return best[full];
}
```

**Complexity.** $2^n$ masks, `n` stalls tried from each: $O(n \cdot 2^n)$ time and $O(2^n)$ space. Fifteen traders take about half a million steps instead of 1.3 trillion. Beyond about 25 the table no longer fits comfortably in memory, and a different method is needed: the Hungarian algorithm solves this assignment problem in $O(n^3)$, but it is long and rarely asked for in full.

**Follow-up: who gets which stall?** The table holds costs and not plans, but the plan can be read back from it. Start at the full mask and at the last trader, and look for a stall whose cost, added to the entry without that stall, gives the entry you are at. For the candle maker, 8 + 1 = 9 fits stall 2 and the entry for `011`. From there the baker's 2 + 6 = 8 fits stall 0 and `010`, and the potter has stall 1. With costs that are decimal fractions, do not test for equality; store the chosen stall beside each entry while filling the table.

**Edge cases.** No traders cost 0. The same table answers related questions with small changes: more stalls than traders (stop when `k` traders are placed), or a ban on some trader-stall pairs (give those an infinite cost, and an infinite answer means no valid plan). The shortest round trip through every stall is the same idea with a second index in the state, for the stall you are standing at; Chapter 13 works it out for a piano tuner.

## One switch at a time

`&`, `|` and `^` never move anything sideways. What happens at switch 5 depends on switch 5 of the inputs and on nothing else. So a question about numbers of 32 bits that uses only these operations is really 32 separate questions about lists of 0s and 1s, asked at the same moment. That gives two ways of working.

The first is to solve the problem for a single switch, where every number is a 0 or a 1, and then do the same for each. Problem 1 for one switch reads: "every value appears twice except one; what is the odd value?" The answer is whether the number of 1s is odd. No property of exclusive or is needed to see it.

The second is to look for one operation on whole numbers that performs all 32 small calculations together. This is what `^` did in Problem 1. The next problem starts with the first way and ends with the second.

Addition is different, because carries do move sideways. The exact relation is worth knowing:

$$a + b = (a \oplus b) + 2\,(a \mathbin{\&} b)$$

The exclusive or is the sum with every carry forgotten. The switches on in both numbers are the places where a carry arises, and a carry counts double because it lands one place to the left. With 13 and 6: `1101 ^ 0110` is `1011`, 11, and `1101 & 0110` is `0100`, 4, and $11 + 2 \times 4 = 19$. In the same way $a \mid b = a + b - (a \mathbin{\&} b)$. Whenever a problem mixes a sum with an exclusive or, as exercise 8 does, start from this line.

## Problem 8: The reading that got through only once

A buoy measures the height of the sea and sends each reading three times, because the radio link is poor. On the night of a storm its battery failed in the middle of a transmission, so one reading arrived only once. All the numbers are in one unsorted log. Which reading is it?

From `[6, 5, 6, 9, 5, 5, 6]` the answer is 9. Readings are whole numbers and may be negative.

**What goes wrong with the old trick.** Three copies combined with exclusive or leave one copy, not zero. On the log above, everything combined gives 6 ^ 5 ^ 9 = 10, which is no reading at all.

**One switch at a time.** Look only at switch 0. The three copies of a reading contribute three 1s or none, so without the lonely reading the number of 1s would be a multiple of 3. With it, the remainder after dividing by 3 is the lonely reading's own switch. The same holds for every other switch.

| Switch | 3 | 2 | 1 | 0 |
| --- | --- | --- | --- | --- |
| 1s among 6, 5, 6, 9, 5, 5, 6 | 1 | 6 | 3 | 4 |
| Remainder modulo 3 | 1 | 0 | 0 | 1 |

The remainders spell `1001`, which is 9. That is a complete solution: 32 counters, $O(32n)$ time.

**All switches together.** Each counter only has to remember 0, 1 or 2, so two bits are enough for it. Put the first bits of all 32 counters side by side in one variable, `once`, and the second bits in another, `twice`. A switch is on in `once` if the 1s seen there so far leave remainder 1, and on in `twice` if they leave remainder 2. It is never on in both.

![Three boxes in a ring for a count of zero, one and two, with the values of twice and once in each](15-three-counts.svg)
<p align="center">Figure 7: What one switch remembers; a 1 in the reading moves it to the next box, a 0 leaves it where it is, and after three 1s it is back where it began</p>

Now turn Figure 7 into formulas. `once` should be on after this reading if the switch was in neither state and saw a 1, or was in `once` and saw a 0. That is "`once ^ reading`, unless `twice` was on". The rule for `twice` has the same shape, and reads the new value of `once`: "`twice ^ reading`, unless `once` has just come on".

### Python
```python
def sent_once(readings):
    once = twice = 0
    for reading in readings:
        once = (once ^ reading) & ~twice
        twice = (twice ^ reading) & ~once
    return once
```

### JavaScript
```javascript
function sentOnce(readings) {
  let once = 0;
  let twice = 0;
  for (const reading of readings) {
    once = (once ^ reading) & ~twice;
    twice = (twice ^ reading) & ~once;
  }
  return once;
}
```

| Reading | In binary | `once` | `twice` |
| --- | --- | --- | --- |
| 6 | `0110` | `0110` | `0000` |
| 5 | `0101` | `0011` | `0100` |
| 6 | `0110` | `0001` | `0010` |
| 9 | `1001` | `1000` | `0011` |
| 5 | `0101` | `1100` | `0010` |
| 5 | `0101` | `1001` | `0110` |
| 6 | `0110` | `1001` | `0000` |

Follow the column for switch 2, third from the right. It goes through 1, 2, back to 0 on the third reading that has it, and round once more.

**Complexity.** $O(n)$ time with six operations for each reading, and two variables of memory.

**Edge cases.** A single reading is returned as it is. An empty log gives 0, as in Problem 1. Negative readings need no special care, since the operators treat the sign as one more switch: from `[-4, 12, 12, -4, -7, 12, -4]` both listings return −7. The version with 32 counters does need care in Python. It assembles a number from 32 separate switches and never says that the top one is a sign, so it returns 4,294,967,289. The debugging clinic comes back to that.

**Follow-ups.** If the lonely reading arrived *twice* and the others three times, return `twice` instead. If every other reading arrives `k` times, count modulo `k`: any even `k` lets Problem 1 do the work, $k = 3$ needs two variables, and $k = 5$ or 7 needs three. Deriving three formulas under pressure is unpleasant, and the version with a counter for each switch is then the better thing to write.

## Problem 9: Lamps on the model village

A museum has a model village with a row of buttons in front of it. Each button is wired to certain lamps, and pressing it changes the state of each of them: a lit lamp goes out, a dark one comes on. Children do not press one button. They run a hand along the row and press a consecutive run of them, starting with the village dark. To choose a power supply, the electrician wants to know how many lamps are lit on average over all possible runs.

There are three lamps, and four buttons wired as `011`, `110`, `001` and `110`, with lamp 0 on the right. Pressing the first two gives `011 ^ 110`, which is `101`: two lamps lit. There are ten runs in all, and their lamps add up to 18, so the average is 1.8.

**The slow way.** Take every starting button, extend the run one button at a time, and count the lit lamps after each: $O(n^2)$ runs. For a wall of 100,000 buttons that is five thousand million.

**First step: running totals.** This is a question about stretches, so Chapter 4 applies, with `^` in place of `+`. Let $P_i$ be the first $i$ buttons combined. The run from button $i$ to button $j - 1$ leaves the lamps $P_i \oplus P_j$, since everything before $i$ cancels. For the example the five boundary values are `000`, `011`, `101`, `100` and `010`.

So we need the number of lit switches in $P_i \oplus P_j$, added up over every pair of boundaries. That is still $n(n+1)/2$ pairs.

**Second step: change the order of adding.** We add over pairs, and inside each pair over lamps. Do it the other way round. For one lamp, in how many pairs is it lit? In exactly those where the two boundaries disagree about it. If the lamp is on in `odd` of the $n + 1$ boundary values, it is off in the others, and every on-off pair counts once:

$$\text{lit}_{lamp} = odd \times (n + 1 - odd)$$

No pair is ever looked at. Figure 8 shows the rows for the three lamps.

![Three rows of five boxes, one row per lamp, marking the boundaries where the lamp is on](15-lamp-parity.svg)
<p align="center">Figure 8: Each lamp is on at two of the five boundaries, so it is lit after 2 × 3 = 6 of the ten runs, and the three lamps together after 18</p>

### Python
```python
def lamps_lit_by_runs(buttons, lamps):
    total = 0
    for lamp in range(lamps):
        parity = odd = 0
        for wiring in buttons:
            parity ^= wiring >> lamp & 1
            odd += parity
        total += odd * (len(buttons) + 1 - odd)
    return total
```

### JavaScript
```javascript
function lampsLitByRuns(buttons, lamps) {
  let total = 0;
  for (let lamp = 0; lamp < lamps; lamp++) {
    let parity = 0;
    let odd = 0;
    for (const wiring of buttons) {
      parity ^= (wiring >> lamp) & 1;
      odd += parity;
    }
    total += odd * (buttons.length + 1 - odd);
  }
  return total;
}
```

Here `parity` is the lamp's state at the current boundary. The boundary before the first button has every lamp off, and it is counted by the `+ 1`.

**Complexity.** $O(n \cdot w)$ for `w` lamps, and constant memory. The 100,000 buttons with 30 lamps take three million steps.

**Edge cases.** With no buttons there are no runs, `odd` is 0 and the total is 0. A button wired to nothing is harmless: it adds a boundary equal to the one before. In JavaScript the count is exact as long as it stays below $2^{53}$, which allows tens of millions of buttons.

**Follow-up: the power each lamp draws differs.** Multiply each lamp's count by its wattage before adding. In particular, if lamp `i` counts $2^i$, the result is the sum of the *values* of all the runs' exclusive ors, which is the form in which this question is usually asked.

**Follow-up: what if a button only ever turns lamps on?** Then a run leaves the `|` of its buttons, and boundaries no longer help, because `|` cannot be undone. One lamp at a time still works. The lamp is dark only after runs that avoid every button wired to it, and those lie in the gaps between such buttons. A gap of $g$ buttons contains $g(g+1)/2$ runs. Count the dark runs and subtract. The habit to keep is the order: first one switch, then all runs.

## Problem 10: Stations that are furthest apart

Some computer networks have no centre and no map. Every member has a number, and the *distance* between two members is defined as the exclusive or of their numbers. The design is called Kademlia, after a paper of 2002, and BitTorrent uses it to find downloads without a central server. A group of weather stations runs a small network of this kind. For a report on the worst case, they want the largest distance between any two stations.

With stations 2, 5, 10 and 12 the answer is 15, between 5 (`0101`) and 10 (`1010`).

**A plausible wrong answer.** The furthest pair ought to be the smallest and the largest number. Here that is 2 and 12, at distance 14. This kind of distance does not follow the order of the numbers: 7 and 8 are neighbours on a ruler and as far apart as four bits allow, `0111 ^ 1000 = 1111`.

**The slow way.** Every pair: $O(n^2)$.

**The insight.** The top bit of a distance is worth more than all the bits below it together, since $8 > 4 + 2 + 1$. So if any pair at all differs in the top bit, the best pair does too, whatever that costs further down. Then, among the pairs that achieve this, the next bit is worth more than everything below it. The answer can be decided one bit at a time from the top, and each decision is final.

What remains is the test. Suppose the best three leading bits so far are `11`, and the question is whether `111` can be reached. Cut every number down to its leading three bits and call these its *start*. We want two starts `p` and `q` with `p ^ q = 111`. Exclusive or can be turned round: `q` must be `p ^ 111`. So put all the starts into a set and, for each, look up its partner. This is the pair search of Chapter 3 with `^` in the place of `+`.

| Leading bits | Starts of 2, 5, 10, 12 | Wanted | A pair that gives it | Best so far |
| --- | --- | --- | --- | --- |
| 1 | `0`, `0`, `1`, `1` | `1` | `0` and `1` | `1` |
| 2 | `00`, `01`, `10`, `11` | `11` | `00` and `11` | `11` |
| 3 | `001`, `010`, `101`, `110` | `111` | `001` and `110` | `111` |
| 4 | `0010`, `0101`, `1010`, `1100` | `1111` | `0101` and `1010` | `1111` |

Look at the third line. The pair found there belongs to stations 2 and 12, which cannot give the fourth bit. That does not matter, because the code never commits to a *pair*. It commits only to a value for the leading bits, and stations 5 and 10 share that value, `010 ^ 101 = 111`.

![A binary tree of the four stations with the two paths of the furthest pair highlighted](15-station-tree.svg)
<p align="center">Figure 9: The stations as leaves of a tree, with 0 to the left and 1 to the right; the furthest pair, 5 and 10, takes opposite turns at every level</p>

### Python
```python
def furthest_apart(stations):
    if len(stations) < 2:
        return 0
    best = 0
    for bit in range(max(stations).bit_length() - 1, -1, -1):
        best <<= 1
        starts = {station >> bit for station in stations}
        if any(start ^ (best | 1) in starts for start in starts):
            best |= 1
    return best
```

### JavaScript
```javascript
function furthestApart(stations) {
  if (stations.length < 2) return 0;
  const largest = stations.reduce((a, b) => Math.max(a, b));
  let best = 0;
  for (let bit = 31 - Math.clz32(largest); bit >= 0; bit--) {
    best <<= 1;
    const starts = new Set(stations.map((station) => station >> bit));
    for (const start of starts) {
      if (starts.has(start ^ (best | 1))) {
        best |= 1;
        break;
      }
    }
  }
  return best;
}
```

If the wanted value is not found, `best` keeps the 0 it was given by the shift, and nothing else changes.

**Complexity.** $O(n \cdot w)$ for numbers of `w` bits, and $O(n)$ memory for the set. For 100,000 stations with 30-bit numbers that is three million look-ups, against five thousand million pairs. A tree with one node for each start, as in Figure 9, does the same work and is the better choice when stations join and leave.

**Edge cases.** Fewer than two stations have no distance, and the function returns 0. So does a list of equal numbers. The numbers must not be negative, and in JavaScript they must be below $2^{31}$.

**Follow-up: a newcomer.** Station 6, `0110`, joins and asks who is furthest from it and who is nearest. One walk down the tree of Figure 9 answers each question. For the furthest, take the branch *opposite* to its own bit whenever there is one: right, then left, and from there only one way leads on, to 10, at distance 12. For the nearest, take the branch that *agrees*: left, then right, and on to 5, at distance 3. Each walk has as many steps as the numbers have bits, however many stations there are.

**The nearest pair is easier.** For the *smallest* distance, sort the numbers and look only at neighbours:

### Python
```python
def nearest_apart(stations):
    ordered = sorted(stations)
    return min((a ^ b for a, b in zip(ordered, ordered[1:])), default=None)
```

### JavaScript
```javascript
function nearestApart(stations) {
  if (stations.length < 2) return null;
  const ordered = [...stations].sort((a, b) => a - b);
  let nearest = Infinity;
  for (let i = 1; i < ordered.length; i++) {
    nearest = Math.min(nearest, ordered[i - 1] ^ ordered[i]);
  }
  return nearest;
}
```

It is not obvious that this is enough, given that sorting was no help for the largest. Take three numbers $a < b < c$, and look at the highest bit where $a$ and $c$ differ. There $a$ has 0 and $c$ has 1, and above it they agree, so $b$, being between them, agrees there too. At that bit $b$ is equal to one of the two. Its distance to that one has nothing at this bit or above, so it is smaller than $a \oplus c$. Any pair with something between them is therefore beaten by a closer pair, and the best pair must be neighbours. For the four stations the neighbours give 7, 15 and 6, so the nearest are 10 and 12.

## Problem 11: A row of flags that mends itself

Two hill forts signal to each other with a row of flags, each either up or down. In haze a flag is sometimes misread, though seldom more than one in a row. The message is four flags, `1 0 1 1`. How many extra flags are needed so that the other fort can not only notice a misread flag but say *which* one it is, and correct it?

**The obvious way** is to hoist every flag three times and let the majority decide. Four message flags need twelve in all. Eight are enough.

**The insight.** In Problem 1 the numbers being combined came from the input. Here we combine the *places*. Number the places in the row from 0, and take the exclusive or of the places of all the flags that are up. Call the result the *clue*. Suppose the sender arranges for the clue to be 0. If the reader then gets the flag at place 5 wrong, a 5 is added to the mixture or removed from it, and with exclusive or those are the same thing. The clue comes out as 5. The error announces its own address.

The sender needs some freedom to make the clue 0 whatever the message is. Places 1, 2, 4 and 8 are the right ones to reserve, because each of them controls exactly one bit of the clue. The message goes into the other places, 3, 5, 6, 7, 9 and so on.

For the message `1 0 1 1` in places 3, 5, 6 and 7, the flags at 3, 6 and 7 are up. Their clue is 3 ^ 6 ^ 7 = 2. Hoisting the check flag at place 2 makes it 0. Checks 1 and 4 stay down.

**Two errors.** If two flags are misread, at places `p` and `q`, the clue is `p ^ q`, which points at some innocent third place. Correcting that one would make things worse. Place 0 is still unused, since a flag there never affects the clue. Use it to make the total number of raised flags even. One misread flag makes the total odd, and two make it even again:

| Raised flags | Clue | What happened |
| --- | --- | --- |
| even | 0 | Nothing wrong |
| odd | `p` | Flag `p` was misread (place 0 if the clue is 0) |
| even | not 0 | Two were misread; ask for the row again |

### Python
```python
def raised_places(flags):
    clue = 0
    for place, flag in enumerate(flags):
        if flag:
            clue ^= place
    return clue


def hoist_flags(message):
    flags, sent = [0], 0
    while sent < len(message):
        if len(flags) & (len(flags) - 1):
            flags.append(message[sent])
            sent += 1
        else:
            flags.append(0)
    clue = raised_places(flags)
    check = 1
    while check < len(flags):
        flags[check] = 1 if clue & check else 0
        check *= 2
    flags[0] = sum(flags) % 2
    return flags
```

### JavaScript
```javascript
function raisedPlaces(flags) {
  return flags.reduce((clue, flag, place) => (flag ? clue ^ place : clue), 0);
}

function hoistFlags(message) {
  const flags = [0];
  let sent = 0;
  while (sent < message.length) {
    if (flags.length & (flags.length - 1)) flags.push(message[sent++]);
    else flags.push(0);
  }
  const clue = raisedPlaces(flags);
  for (let check = 1; check < flags.length; check *= 2) {
    flags[check] = clue & check ? 1 : 0;
  }
  flags[0] = flags.reduce((sum, flag) => sum + flag, 0) % 2;
  return flags;
}
```

The message becomes the row `0 0 1 1 0 0 1 1`. Say the reader sees flag 5 as raised. Five flags are up, which is odd, and the clue is 2 ^ 3 ^ 5 ^ 6 ^ 7 = 5.

![A row of eight flags numbered 0 to 7 with the places in binary and the three groups each check flag covers](15-flag-checks.svg)
<p align="center">Figure 10: Each check flag keeps one binary digit of the clue even; place 5 is 101, so misreading it upsets checks 1 and 4 and not check 2</p>

### Python
```python
def mend_flags(seen):
    flags, clue = list(seen), raised_places(seen)
    if sum(flags) % 2:
        if clue >= len(flags):
            return None
        flags[clue] ^= 1
    elif clue:
        return None
    return [flag for place, flag in enumerate(flags) if place & (place - 1)]
```

### JavaScript
```javascript
function mendFlags(seen) {
  const flags = [...seen];
  const clue = raisedPlaces(seen);
  if (flags.reduce((sum, flag) => sum + flag, 0) % 2) {
    if (clue >= flags.length) return null;
    flags[clue] ^= 1;
  } else if (clue) {
    return null;
  }
  return flags.filter((_, place) => place & (place - 1));
}
```

**What it costs.** The clue must be able to name every place, so a row with `r` ordinary checks can have at most $2^r$ places, counting place 0. The number of checks therefore grows only with the logarithm of the message:

| Message flags | 1 | 4 | 11 | 26 | 57 | 64 | 1,000 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Extra flags, with place 0 | 3 | 4 | 5 | 6 | 7 | 8 | 11 |

The column for 64 is a familiar one: 8 extra bits for every 64 is the classic layout of error-correcting computer memory. The code is Richard Hamming's, published in 1950. The addition of the overall parity flag is what lets it detect double errors.

**Complexity.** One pass over the row to build it and one to read it, $O(n)$.

**Edge cases.** An empty message gives a row of the single flag 0. A message of one flag gives four, the flag itself with three helpers that all copy it. When the row is shorter than $2^r$ places, the clue may point past the end, which one error cannot cause. The reader then refuses the row. *Three* misread flags fool the scheme. With flags 3, 5 and 6 all wrong, the clue is 3 ^ 5 ^ 6 = 0 and the total is odd, so the reader blames flag 0 and reads `0 1 0 1` without a murmur. Every such code has a limit, and you should know it before you trust a "corrected" result.

## Problem 12: A switchboard with too many buttons

A village theatre has bought an old lighting board without its manual. Each button changes the state of a fixed set of lamps. A volunteer has written down the wiring by pressing each once. The director wants lamps 3 and 0 lit and the others dark. Which buttons do that, if any?

With four lamps, lamp 0 on the right, the five buttons are wired as follows.

| Button | 0 | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- | --- |
| Lamps changed | `1100` | `1010` | `0110` | `0101` | `0011` |

The director's `1001` can be had with buttons 0 and 3: `1100 ^ 0101 = 1001`.

**The slow way.** Order does not matter, and pressing a button twice undoes it, so a solution is just a set of buttons. Try all $2^n$ sets: 32 here, and a million million for a board of 40 buttons.

**A tempting shortcut that fails.** Go through the lamps from the left; whenever one is wrong, press some button that changes it, and do not touch it again. With the wrong choice this gets stuck, because the button that mends lamp 1 may also change lamp 3, which was already right. The idea is good, but it needs better buttons: for each lamp, one that leaves every lamp to its left alone.

**The insight.** We may invent such buttons. Pressing 0 and 1 together changes `1100 ^ 1010 = 0110`, so "0 and 1" is as good as a button wired `0110`. Work through the real buttons and keep, for each lamp, at most one combination whose *leftmost* changed lamp is that one. When a new button's leftmost lamp is already spoken for, combine the two. That lamp cancels, and the leftmost changed lamp moves to the right. Continue until the combination finds a free place, or until nothing is left of it.

| Button | Combining | Result | Kept as |
| --- | --- | --- | --- |
| 0, `1100` | nothing kept yet | `1100` | lamp 3: button 0 |
| 1, `1010` | lamp 3 is taken: ^ `1100` | `0110` | lamp 2: buttons 0, 1 |
| 2, `0110` | lamp 2 is taken: ^ `0110` | `0000` | nothing new |
| 3, `0101` | lamp 2 is taken: ^ `0110` | `0011` | lamp 1: buttons 0, 1, 3 |
| 4, `0011` | lamp 1 is taken: ^ `0011` | `0000` | nothing new |

To reach a target, treat it in the same way: cancel its leftmost lamp with the kept combination for that lamp, and go on to the right. If a lamp is left that has no combination, the target is out of reach. For `1001`: lamp 3 with {0} leaves `0101`, lamp 2 with {0, 1} leaves `0011`, lamp 1 with {0, 1, 3} leaves nothing. Pressing buttons 0, then 0 and 1, then 0, 1 and 3 comes to 0 and 3, since the rest cancel in pairs. The set of buttons is itself a number whose bits flip, so one `^` keeps track of it.

![The wiring of five buttons on the left and the three kept combinations on the right, each starting one lamp further along](15-switchboard.svg)
<p align="center">Figure 11: Five buttons reduce to three combinations with different leftmost lamps; two of the buttons add nothing that the others could not do</p>

### Python
```python
def settle_lamps(basis, lamps, pressed):
    while lamps and lamps.bit_length() - 1 in basis:
        wiring, buttons = basis[lamps.bit_length() - 1]
        lamps ^= wiring
        pressed ^= buttons
    return lamps, pressed


def button_basis(buttons):
    basis = {}
    for i, wiring in enumerate(buttons):
        lamps, pressed = settle_lamps(basis, wiring, 1 << i)
        if lamps:
            basis[lamps.bit_length() - 1] = (lamps, pressed)
    return basis


def buttons_for(buttons, target):
    lamps, pressed = settle_lamps(button_basis(buttons), target, 0)
    if lamps:
        return None
    return [i for i in range(len(buttons)) if pressed >> i & 1]
```

### JavaScript
```javascript
function settleLamps(basis, lamps, pressed) {
  while (lamps && basis.has(31 - Math.clz32(lamps))) {
    const [wiring, buttons] = basis.get(31 - Math.clz32(lamps));
    lamps ^= wiring;
    pressed ^= buttons;
  }
  return [lamps, pressed];
}

function buttonBasis(buttons) {
  const basis = new Map();
  buttons.forEach((wiring, i) => {
    const [lamps, pressed] = settleLamps(basis, wiring, 1 << i);
    if (lamps) basis.set(31 - Math.clz32(lamps), [lamps, pressed]);
  });
  return basis;
}

function buttonsFor(buttons, target) {
  const [lamps, pressed] = settleLamps(buttonBasis(buttons), target, 0);
  if (lamps) return null;
  return buttons.map((_, i) => i).filter((i) => (pressed >> i) & 1);
}
```

**Why it is right.** Combining a button with a kept combination does not change what the board can do: whatever used the old button can use the new combination together with the kept one. So at every stage the kept combinations reach exactly the patterns that the buttons so far can reach. And if the settling procedure gets stuck at a lamp, no choice of combinations could have helped. Those with a leftmost lamp further left are fixed already, and those further right do not touch this lamp.

**What else it tells you.** Every subset of the kept combinations gives a different pattern, so a board with `r` of them can show exactly $2^r$ patterns. Here that is $2^3 = 8$ of the 16. A closer look says which: every button changes two lamps, so the number of lit lamps stays even, and `0111` can never appear. Mathematicians call `r` the *rank* and the method *Gaussian elimination*, here with exclusive or for subtraction.

**Complexity.** Each of the `n` buttons meets at most `w` kept combinations: $O(nw)$ steps. Forty buttons and 30 lamps take at most 1,200.

**Edge cases.** A target of all dark needs no buttons, and the function returns an empty list, which is not the same as nothing. A button wired to no lamps is never kept. In JavaScript both lamps and buttons must number at most 32.

**Follow-ups.** *The brightest value.* If the pattern is read as a number, what is the largest that any set of buttons can show? Go through the kept combinations from the top lamp down and combine whenever that makes the number larger. *The fewest buttons.* Button sets that change nothing, such as 0, 1 and 2 together, can be added to any solution without altering its effect. There are $2^{n-r}$ of them, 4 here, and trying all is fine while there are few spare buttons. No fast method is known for the general case; it is the same question as decoding an arbitrary error-correcting code, which is known to be hard.

## Problem 13: Two florists and the last stem

At closing time two florists settle who sweeps up with a game. Some buckets of tulips are left. They take turns, and on each turn a florist takes one or more stems from a *single* bucket. Whoever takes the last stem of all wins. The buckets hold 5, 9 and 14 stems. Should you want to go first, and what should you take?

**The slow way.** A position is a loss if every move leads to a win for the other side. Work through all the positions from small to large: $6 \times 10 \times 15 = 900$ of them here. Ten buckets of 99 stems have $10^{20}$.

**Small cases.** With one bucket, take everything. With two equal buckets, let the other start and copy each move in the other bucket; you always have an answer, so you take the last stem. With two unequal buckets, go first and make them equal. So for two buckets "equal" is the position to leave behind. What takes its place for three?

A first guess might be an even total. But 1, 2 and 3 have an even total, and so do 1, 1 and 4. In the first the player to move loses. In the second she takes the four and leaves two equal buckets.

**The insight.** Two equal numbers are equal *bit by bit*, which is another way to say that each column of their binary forms holds an even number of 1s. That version carries over to any number of buckets. Call a position *balanced* if every column has an even number of 1s, that is, if the exclusive or of the buckets is 0.

- *From a balanced position every move spoils the balance.* A move changes exactly one bucket, so at least one of its bits changes, and that column becomes odd.
- *From an unbalanced position some move restores it.* Let `clue` be the exclusive or of all the buckets, and look at its top bit. Some bucket has a 1 in that column, since the count there is odd. Change that bucket from `stems` to `stems ^ clue`. Every column is then even. And the new number is smaller, because the highest bit that changed went from 1 to 0. So it is a legal move.
- *The end is balanced.* No stems at all give 0.

If you leave a balanced position, your opponent must unbalance it and you can balance it again. The stems run out in the end, and the empty table is balanced, so it is you who empties it.

![The three buckets in binary, with the single odd column marked, before and after taking two stems](15-bucket-columns.svg)
<p align="center">Figure 12: Only the column worth 2 has an odd number of 1s; turning 14 into 12 mends it</p>

For 5, 9 and 14 the clue is 2. Only the 14 has that bit, and 14 ^ 2 = 12, so take two stems from the third bucket. Suppose the other florist now takes four from the bucket of nine, leaving 5, 5 and 12. The clue is 12: clear the last bucket, and you are back at two equal ones.

### Python
```python
def winning_take(buckets):
    clue = 0
    for stems in buckets:
        clue ^= stems
    for i, stems in enumerate(buckets):
        if (stems ^ clue) < stems:
            return i, stems - (stems ^ clue)
    return None
```

### JavaScript
```javascript
function winningTake(buckets) {
  const clue = buckets.reduce((mixed, stems) => mixed ^ stems, 0);
  for (let i = 0; i < buckets.length; i++) {
    const left = buckets[i] ^ clue;
    if (left < buckets[i]) return [i, buckets[i] - left];
  }
  return null;
}
```

The function returns the bucket and the number of stems, or nothing if the position is balanced. In that case every move loses against good play, so take one stem and hope for a mistake.

**Complexity.** $O(n)$ for `n` buckets, whatever their size, against a table with one entry for every position.

**Edge cases.** With no buckets there is no move. Empty buckets change nothing. The brackets in `(stems ^ clue) < stems` are needed in JavaScript, where `stems ^ clue < stems` compares first.

The game is known as *Nim*, and Charles Bouton published this solution in the *Annals of Mathematics*, in the volume for 1901 and 1902. It is the reason exclusive or turns up in questions about games: when a game consists of several independent parts and a move touches one of them, each part can be given a number, and the numbers combine exactly as buckets do.

**Follow-up: whoever takes the last stem loses.** Play the same way until your move would leave no bucket with more than one stem. At that point leave an *odd* number of single stems and not an even one. With 1, 1 and 4, for example, the balanced move takes all four and leaves two singles, which now loses. Take three, and leave three singles.

## Labels drawn at random

A theatre's costume store scans a costume every time it leaves or returns, and the log holds only the code. A stretch of the log changes nothing if every costume is back where it was when the stretch began. How many such stretches are there?

For the log `cape, hat, cape, hat, crown, crown` there are three: the first four lines, the last two, and all six.

Each scan flips one switch, "in" or "out", so this is the setting of Problem 9. Two boundaries of the log with the same switches on enclose a stretch that changes nothing, and counting equal boundaries takes one pass and a map. With 30 costumes, each gets a bit and the matter is closed. This store has 40,000. A boundary would then be a number of 40,000 bits, and a log of 100,000 lines would need 100,000 of those.

The switches themselves are of no interest here. All that matters is whether two rows of them are equal. So give each costume a *label*, a random number of 64 bits, and let a boundary be the exclusive or of the labels of all costumes that are out. A scan still changes it in one step, and a costume that has gone and come back still cancels itself.

### Python
```python
import random


def unchanged_stretches(log):
    label = {}
    times_seen = {0: 1}
    state = stretches = 0
    for code in log:
        if code not in label:
            label[code] = random.getrandbits(64)
        state ^= label[code]
        stretches += times_seen.get(state, 0)
        times_seen[state] = times_seen.get(state, 0) + 1
    return stretches
```

### JavaScript
```javascript
function unchangedStretches(log) {
  const half = () => BigInt(Math.floor(Math.random() * 2 ** 32));
  const label = new Map();
  const timesSeen = new Map([[0n, 1]]);
  let state = 0n;
  let stretches = 0;
  for (const code of log) {
    if (!label.has(code)) label.set(code, (half() << 32n) | half());
    state ^= label.get(code);
    stretches += timesSeen.get(state) ?? 0;
    timesSeen.set(state, (timesSeen.get(state) ?? 0) + 1);
  }
  return stretches;
}
```

**Can it be wrong?** In one direction only. Equal rows of switches always give equal numbers. Two different rows may give the same number by accident, and then a stretch is counted that should not be. Take one costume in which the two rows differ, and suppose that all the other labels have been drawn already. For an accident, this last label must be one particular number out of $2^{64}$. So the chance is $1/2^{64}$ for any two boundaries, however the log looks.

What counts is the number of *pairs* of boundaries. A log of 100,000 lines has five thousand million. With labels of 32 bits you should expect a little more than one false match, which is a wrong answer more often than not. With 64 bits the expected number is about three in ten thousand million.

I tried this on 200 invented logs, each with 20,000 lines and 2,000 costumes, or about 200 million pairs. The correct answers averaged about 10.

| Bits in a label | False matches expected per log | False matches found per log, on average |
| --- | --- | --- |
| 16 | 3,052 | 3,056 |
| 24 | 11.9 | 11.7 |
| 32 | 0.05 | 0.04 |

**Why not number the costumes 1, 2, 3?** Because $1 \oplus 2 \oplus 3 = 0$. The log `cape, hat, crown` would count as changing nothing while three costumes are out. Small numbers in order are full of such coincidences. Powers of two have none, but they need a bit for each costume.

The labels must also be drawn when the program runs. Somebody who knew them in advance could write a log that fools the count.

The same labels answer other questions about sets. Two lists hold the same items in some order, each item once, if their labels combine to the same number, so a copy of a large collection can be compared with the original by sending 8 bytes. If items may be repeated, exclusive or is the wrong choice, because three copies look like one. Add the labels modulo $2^{64}$ instead.

Tell the interviewer that the method is *randomised* and give the odds. If a wrong answer is unacceptable, use the match as a hint and compare the real sets before you rely on it. Chapter 2 does that with its fingerprints of phrases.

## Problem 14: Fish that cannot share a tank

An aquarium has to empty its main tank for cleaning. Six kinds of fish move to temporary tanks, and some kinds fight: 0 with 1, 1 with 2, 2 with 3, 3 with 4, 4 with 0, and 0 with 5. A tank can hold any number of kinds as long as no two of them fight. How few tanks are enough?

The answer is 3, for instance {0, 2}, {1, 3, 5} and {4}. No three kinds all fight each other, so it is not obvious that two tanks fail. They do: kinds 0, 1, 2, 3 and 4 form a ring, two tanks would have to alternate around it, and a ring of five cannot alternate.

**A plausible method that fails.** Take the kinds in order and put each into the first tank where it fights nobody. Take four kinds, where 0 fights 3, 3 fights 2 and 2 fights 1. Kinds 0 and 1 go into the first tank, 2 into the second because of 1, and 3 into a third because it fights both 0 and 2. Two tanks would have done: {0, 2} and {1, 3}.

**The slow way.** Try every division into groups. Six kinds can be divided in 203 ways, and fourteen in 190,899,322.

**The state.** In Problem 7 a table entry stood for a set of stalls, and each step added one of them. Here one step fills a whole *tank*, and what remains for the other tanks is the set of kinds not yet housed. So let `tanks[group]` be the fewest tanks for the kinds in `group`. Choose the contents of one tank, any peaceful subset, and add 1 to the answer for the rest:

$$tanks_{group} = 1 + \min_{tank \,\subseteq\, group} tanks_{group \setminus tank}$$

Two details make this practical.

**All subsets of a set.** We need to run through the subsets of `group`, and not through all numbers below it. The step is `company = (company - 1) & rest`. Subtracting 1 switches off the lowest 1 and switches on everything below it; the `&` then drops whatever does not belong to `rest`. The effect is to count down using only the switches of `rest`. For `rest = 1101` it goes

```text
1101  1100  1001  1000  0101  0100  0001  0000
```

which are all eight subsets, largest first. The last one needs care: from `0000` the step goes to `(-1) & rest`, which is `rest` again, so the loop must stop *after* handling zero and not before.

**Somebody must have the first fish.** The lowest-numbered kind in `group` has to be in some tank. We may as well say that it is in the tank being filled now. This loses nothing, halves the work, and stops the program from finding the same division once for every order of its tanks.

### Python
```python
def fewest_tanks(fish, quarrels):
    enemies = [0] * fish
    for a, b in quarrels:
        enemies[a] |= 1 << b
        enemies[b] |= 1 << a
    calm = [True] * (1 << fish)
    tanks = [0] * (1 << fish)
    for group in range(1, 1 << fish):
        first = group & -group
        rest = group ^ first
        calm[group] = calm[rest] and not enemies[first.bit_length() - 1] & rest
        tanks[group] = fish
        company = rest
        while True:
            if calm[first | company]:
                tanks[group] = min(tanks[group], 1 + tanks[rest ^ company])
            if company == 0:
                break
            company = (company - 1) & rest
    return tanks[-1]
```

### JavaScript
```javascript
function fewestTanks(fish, quarrels) {
  const enemies = new Array(fish).fill(0);
  for (const [a, b] of quarrels) {
    enemies[a] |= 1 << b;
    enemies[b] |= 1 << a;
  }
  const calm = new Array(1 << fish).fill(true);
  const tanks = new Array(1 << fish).fill(0);
  for (let group = 1; group < 1 << fish; group++) {
    const first = group & -group;
    const rest = group ^ first;
    calm[group] = calm[rest] && (enemies[31 - Math.clz32(first)] & rest) === 0;
    tanks[group] = fish;
    for (let company = rest; ; company = (company - 1) & rest) {
      if (calm[first | company]) {
        tanks[group] = Math.min(tanks[group], 1 + tanks[rest ^ company]);
      }
      if (company === 0) break;
    }
  }
  return tanks[tanks.length - 1];
}
```

`calm[group]` says whether nobody in the group fights. It is built up in the same loop: a group is peaceful if it is peaceful without its first member and that member has no enemy in it. Problem 3's `&` does the second test in one step.

![Six fish as circles joined by quarrels, shaded in three ways for the three tanks](15-fish-tanks.svg)
<p align="center">Figure 13: The quarrels as lines; the ring of five cannot be shared between two tanks, so a third is needed for kind 4</p>

**Complexity.** Count pairs of a group and a tank inside it. For each kind there are three possibilities: outside the group, in the group and in the tank, or in the group and left over. That makes $3^n$ pairs, and fixing the first fish halves it. For 14 kinds the inner loop turns 2,391,484 times, about a second in Python. People often guess $4^n$, all groups times all subsets, which would be 268 million. Most groups are small and have few subsets.

**Edge cases.** With no fish there are no tanks. If nobody fights, one tank is enough, and if all fight, each needs its own. A quarrel listed twice does no harm.

**The same table elsewhere.** Replace the 1 in the formula by a price for each group, and the table finds the cheapest way to divide people among taxis, jobs among machines, or parcels among vans, whatever the price depends on. Colouring a map, or a graph, with the fewest colours is this problem exactly. It is hard in general, and beyond 16 or so items this table is out of reach.

## Problem 15: Quiet days at the mill

A flour mill services its three machines every 4, 6 and 10 days: the first on days 4, 8, 12 and so on. On a *quiet day* nothing is serviced. How many of the next 60 days are quiet?

**A plausible wrong answer.** There are 15 services of the first machine, 10 of the second and 6 of the third, and 60 − 31 = 29. But day 12 is a service day for two machines and has been taken away twice. The right answer is 38.

**The slow way.** Test each day against each period, $O(nk)$. For 60 days that is what you should do. The same question is asked with $10^{15}$ in place of 60.

**The insight.** Take away the days of each machine; that removes the shared days too often. So put back the days shared by each *pair*. Now the days on which all three are serviced have been removed three times and put back three times, so take them away once more. For every subset of the machines, count the days on which all of them are serviced, add the count if the subset has an even number of members, and subtract it if odd.

Both halves of the chapter meet here. The subsets are the numbers from 0 to $2^k - 1$, as in Problem 3. The sign is the parity of the number of 1 bits, from Problem 2. And the days shared by a subset are the multiples of its least common multiple, from Problem 5.

| Machines | Together every | Days in 60 | Sign |
| --- | --- | --- | --- |
| none | 1 | 60 | + |
| 4 | 4 | 15 | − |
| 6 | 6 | 10 | − |
| 10 | 10 | 6 | − |
| 4 and 6 | 12 | 5 | + |
| 4 and 10 | 20 | 3 | + |
| 6 and 10 | 30 | 2 | + |
| all three | 60 | 1 | − |

The total is 60 − 31 + 10 − 1 = 38. Note that 4 and 6 meet every 12 days and not every 24; multiplying the periods is the usual mistake.

![Sixty days in a grid, blank where nothing is serviced and darker the more machines are serviced](15-mill-calendar.svg)
<p align="center">Figure 14: The sixty days; 14 have one service, 7 have two and day 60 has all three, which leaves 38 quiet ones</p>

### Python
```python
def quiet_days(days, periods):
    quiet = 0
    for group in range(1 << len(periods)):
        together = 1
        for i, period in enumerate(periods):
            if group >> i & 1:
                together = blink_together(together, period)
                if together > days:
                    break
        shared = days // together
        quiet += -shared if lights_on(group) % 2 else shared
    return quiet
```

### JavaScript
```javascript
function quietDays(days, periods) {
  let quiet = 0;
  for (let group = 0; group < 1 << periods.length; group++) {
    let together = 1;
    for (let i = 0; i < periods.length && together <= days; i++) {
      if ((group >> i) & 1) together = blinkTogether(together, periods[i]);
    }
    const shared = Math.floor(days / together);
    quiet += lightsOn(group) % 2 ? -shared : shared;
  }
  return quiet;
}
```

The early exit is more than a saving. Once `together` is larger than `days`, no day qualifies, and adding more machines cannot change that. In JavaScript it also keeps the multiples from growing past the range of exact whole numbers.

**Why each day is counted correctly.** Take a day on which `m` machines are serviced. It is counted once for each subset of those `m`, with a plus for the even subsets and a minus for the odd ones. If $m = 0$ there is one subset, the empty one, and the day counts 1. If $m > 0$, pick one of the machines and pair up the subsets that differ only in that machine. Each pair has one even and one odd member and cancels, so the day counts 0. The method is called *inclusion and exclusion*.

**Complexity.** $2^k$ subsets with up to `k` steps of Euclid's method each: $O(2^k \cdot k \log n)$, however many days there are. For $10^{15}$ days and these three machines it takes eight rounds, and gives 633,333,333,333,334.

**Edge cases.** No machines leave every day quiet. A period of 1 leaves none. Two machines with the same period behave like one, and so does a machine whose period is a multiple of another's, which can be dropped at the start: with 4 on the list, 8 adds nothing. That matters, because each machine doubles the work.

**Follow-up: days with exactly one service.** Let $S_1$ be the sum over single machines, 31, $S_2$ the sum over pairs, 10, and $S_3$ the one triple, 1. A day with two services is counted twice in $S_1$ and once in $S_2$, and a day with three is counted three times in each. So $S_1 - 2S_2 + 3S_3 = 14$ is the number with exactly one.

## Why the tricks are right

Problems 11 to 15 came with their own proofs. Four arguments from the earlier ones deserve the same care, because each rests on a condition that a small change in the question can take away.

### Smaller numbers first

Claim: going through the masks in numerical order, every subset is met before the sets that contain it.

If `a` is a subset of `b` and not equal to it, then `b` has all of `a`'s switches and at least one more. So as a number `b` is larger. That is the whole proof, and it is why the tables of Problems 7 and 14 need no sorting by size.

The condition is that sets only ever grow along the way from one state to the next. Suppose traders could also *give up* a stall for a fee. Then the state `011` could be reached from `111`, a cell filled later than itself. No order of filling works any more, and the problem has become a cheapest path among $2^n$ places, for Dijkstra's method in Chapter 11.

### The top bit outweighs the rest

Claim: to make a number as large as possible, get the top bit if you can, then the next, and never reconsider.

$2^k$ is one more than $2^{k-1} + \ldots + 2 + 1$. So a number with bit $k$ on beats every number with bit $k$ off, provided they agree above it. Problem 10 used this for the distance between two stations, and Problem 12 for the brightest pattern.

The condition is that the bits really are worth powers of two. Ask instead for the two stations whose numbers differ in the *most places*, and the argument is gone. Among 3 (`00011`), 12 (`01100`) and 16 (`10000`), the largest distance is 28, between 12 and 16, which differ in three places. But 3 and 12 differ in four. Deciding from the top commits to the wrong pair in the first step, and no simple repair is known: for long numbers, nobody has a method that is much better than comparing all pairs.

### What Euclid's method leaves alone

Claim: replacing $(a, b)$ by $(b, a \bmod b)$ does not change the greatest common divisor.

A little more is true, and it is easier to prove. *Every* common divisor is preserved. Write $a = qb + r$. If $d$ divides $a$ and $b$, it divides $a - qb = r$. If $d$ divides $b$ and $r$, it divides $qb + r = a$. So the two pairs have the same set of common divisors, and therefore the same greatest one. The process ends because $r$ is a whole number smaller than $b$, and whole numbers cannot fall for ever. At the end the pair is $(g, 0)$, and since everything divides 0, the common divisors are the divisors of $g$.

The condition is "whole number". Run the same loop on 0.3 and 0.1 and it does not find 0.1:

```text
0.3, 0.1
0.1, 0.09999999999999998
0.09999999999999998, 2.7755575615628914e-17
2.7755575615628914e-17, 0.0
```

A decimal fraction such as 0.1 has no exact binary form, and the method amplifies the last wrong digit until it takes over. Convert to millimetres or pence first.

### Any grouping will do

Claim: square and multiply gives $b^d$.

Watch the quantity $result \times square^{\,left}$, where `left` is what remains of the exponent. It starts as $1 \times b^d$. If `left` is odd, one factor `square` moves into `result`. If it is even, $square^{left}$ is the same as $(square^2)^{left/2}$. So the quantity never changes, and when `left` reaches 0 it is just `result`.

Nothing here used the fact that we multiply numbers. All that was needed is that the factors may be grouped in any way: $(xy)z = x(yz)$. Problem 19 uses the method on tables of numbers for that reason. When grouping matters, it fails. A savings account of £10.00 grows by 5% a year, and the bank rounds to whole pence every year. After 30 years the account holds £43.24. Squaring the yearly factor and multiplying gives £43.22, because "add 5% and round" done twice is not one step of the same kind. If the contract says "round each year", you have to go through the years.

## What survives a remainder

When counts grow beyond 64 bits, interviews ask for them modulo a number, usually 1,000,000,007. It is worth knowing exactly what you may do with a remainder, and what you may not.

Write each number as a multiple of $m$ plus its remainder. In a sum, a difference or a product, every term with an $m$ in it disappears when the remainder is taken, so only the remainders matter. That is why the remainder can be taken at every step, or at the end, with the same result.

| Operation | On remainders | Example |
| --- | --- | --- |
| Adding, subtracting, multiplying | Safe | 38 × 25 modulo 10: 8 × 5 = 40, remainder 0 |
| Raising to a power | The base may be reduced, the exponent may not | $3^{10}$ leaves 4 modulo 7, but $3^{10 \bmod 7} = 3^3$ leaves 6 |
| Comparing | Never | 12 is larger than 9, but modulo 10 it is 2 |
| Dividing | Not as it stands | 12 / 4 = 3, but modulo 8 the 12 is a 4, and 4 / 4 = 1 |
| Halving, rounding down | Never | 13 // 2 = 6, but modulo 10 the 13 is a 3, and 3 // 2 = 1 |

The exponent of a power lives on a different ring. Modulo 7, the powers of 3 run through 3, 2, 6, 4, 5, 1 and start again after six steps, not seven. *Fermat's little theorem* says that this always works: for a prime $p$ and any $a$ that is not a multiple of it, $a^{p-1}$ leaves 1. So the exponent may be reduced modulo $p - 1$. With $10 \bmod 6 = 4$, $3^4 = 81$ leaves 4, as it should.

**Dividing by multiplying.** To divide by 3 modulo 7, look for a number that undoes multiplying by 3. It is 5, since $3 \times 5 = 15$ leaves 1. So 12 / 3 becomes 5 × 5 = 25, which leaves 4, the right answer. The 5 is called the *inverse* of 3. An inverse of $a$ modulo $m$ exists exactly when $a$ and $m$ have no common factor. Modulo 10 the multiples of 4 end in 4, 8, 2, 6 and 0 and never in 1, so nothing undoes multiplying by 4.

There are two ways to find it. If the modulus is a prime $p$, Fermat's theorem hands it over: $a \times a^{p-2}$ leaves 1, so the inverse is `power_mod(a, p - 2, p)`. Problem 18 does that. For any modulus, Euclid's method run with a little bookkeeping finds it, and that bookkeeping is the subject of the next problem.

This also explains the odd-looking 1,000,000,007. It is prime, so everything except its multiples can be divided by. Twice it is still below $2^{31}$, so two remainders can be added in a signed 32-bit number, and their product fits in a 64-bit one.

## Problem 16: A camera on a rail

A film crew's camera rides on a rail. One motor moves it by exactly 35 centimetres at a time and the other by exactly 24, each in either direction. The director wants it 1 centimetre further to the right. Can that be done, and with how few jumps?

It can: 11 jumps of 35 to the right come to 385, and 16 jumps of 24 to the left take away 384.

**The slow way.** Try 0, 1, 2, … jumps of the first motor and see whether the rest of the way is a multiple of 24. After 24 attempts the remainders repeat, so this is $O(b)$, fine for 24 and not for a period of a thousand million.

**What is possible at all.** Every position the camera can reach is a mix $35x + 24y$, and any common divisor of the two lengths divides every such mix. With motors of 36 and 24 centimetres the camera would only ever stand at multiples of 12. The surprise is the other direction: *every* multiple of the greatest common divisor can be reached. Euclid's method proves it, if you keep notes.

**The insight.** Each remainder in Euclid's method is an earlier number less a multiple of the one after it. If both of those are mixes of 35 and 24, so is the new one. So carry the two coefficients along with every number:

| Number | How it arises | Jumps of 35 | Jumps of 24 |
| --- | --- | --- | --- |
| 35 | given | 1 | 0 |
| 24 | given | 0 | 1 |
| 11 | 35 − 1 × 24 | 1 | −1 |
| 2 | 24 − 2 × 11 | −2 | 3 |
| 1 | 11 − 5 × 2 | 11 | −16 |

Read any line as a statement: −2 jumps of 35 and 3 jumps of 24 move the camera by 2. The coefficients in a line come from the two lines above it by the same subtraction as the number itself. For any other distance, multiply the last line.

### Python
```python
def bezout_pair(a, b):
    x, next_x, y, next_y = 1, 0, 0, 1
    while b:
        times = a // b
        a, b = b, a - times * b
        x, next_x = next_x, x - times * next_x
        y, next_y = next_y, y - times * next_y
    return a, x, y
```

### JavaScript
```javascript
function bezoutPair(a, b) {
  let [x, nextX, y, nextY] = [1, 0, 0, 1];
  while (b) {
    const times = Math.floor(a / b);
    [a, b] = [b, a - times * b];
    [x, nextX] = [nextX, x - times * nextX];
    [y, nextY] = [nextY, y - times * nextY];
  }
  return [a, x, y];
}
```

The function returns the common divisor and the two coefficients. That such coefficients always exist is known as *Bézout's identity*.

**The fewest jumps.** The plan is not the only one. Twenty-four jumps of 35 to the right and thirty-five of 24 to the left bring the camera back to where it was, 840 centimetres each way. So 24 can be added to the first count while 35 is taken from the second, as often as you like, forwards or backwards:

| Plan | Jumps of 35 | Jumps of 24 | In all |
| --- | --- | --- | --- |
| two steps back | −37 | 54 | 91 |
| one step back | −13 | 19 | 32 |
| from the table | 11 | −16 | 27 |
| one step on | 35 | −51 | 86 |

![The number of jumps for each plan, falling to a lowest point and rising again](15-rail-plans.svg)
<p align="center">Figure 15: The jumps of each motor and their sum along the line of all plans; the sum can only turn where one motor is close to standing still</p>

Each motor's count is a V along this line, and their sum in Figure 15 is made of straight pieces that change direction only where one of the counts passes zero. So the lowest whole step is next to one of those two places. Four candidates are enough.

### Python
```python
def fewest_jumps(a, b, target):
    shared, x, y = bezout_pair(a, b)
    if target % shared:
        return None
    x, y = x * (target // shared), y * (target // shared)
    step_x, step_y = b // shared, a // shared
    plans = []
    for turn in (-x // step_x, y // step_y):
        for t in (turn, turn + 1):
            plans.append((x + t * step_x, y - t * step_y))
    return min(plans, key=lambda plan: abs(plan[0]) + abs(plan[1]))
```

### JavaScript
```javascript
function fewestJumps(a, b, target) {
  const [shared, x, y] = bezoutPair(a, b);
  if (target % shared !== 0) return null;
  const [startX, startY] = [x * (target / shared), y * (target / shared)];
  const [stepX, stepY] = [b / shared, a / shared];
  let best = null;
  for (const turn of [Math.floor(-startX / stepX), Math.floor(startY / stepY)]) {
    for (const t of [turn, turn + 1]) {
      const plan = [startX + t * stepX, startY - t * stepY];
      const jumps = Math.abs(plan[0]) + Math.abs(plan[1]);
      if (best === null || jumps < Math.abs(best[0]) + Math.abs(best[1])) best = plan;
    }
  }
  return best;
}
```

**Complexity.** Euclid's method, $O(\log \min(a, b))$ steps, and four candidates.

**Edge cases.** A target of 0 needs no jumps. A target that is not a multiple of the common divisor returns nothing. Both lengths must be positive. In JavaScript the products must stay below $2^{53}$, which they do for distances and lengths up to tens of millions.

**What it is good for.** Take the last line of the table and forget the multiples of 24: $35 \times 11$ leaves 1 modulo 24. So 11 is the *inverse* of 35 modulo 24, the thing the last section was looking for, and the modulus did not have to be prime. In Python, `pow(35, -1, 24)` returns the same 11. And in Chapter 11, two jugs measure out water by exploring one state after another. The same argument says in advance which amounts can be measured at all.

## Problem 17: Beacons that start out of step

The two beacons of Problem 5 blink every 252 and every 198 seconds, but they were not switched on together. The first one's first flash comes at second 30 and the second one's at second 12. When do they first flash at the same moment?

The answer is second 1,794: the first beacon's eighth flash and the second's tenth. With the second beacon started one second later the answer would be *never*.

**The slow way.** Go through the first beacon's flashes and test each against the second. At most 198 / 18 = 11 flashes need testing here, but with periods of around a million it can be a million.

**When it is never.** All flashes of the first beacon come 30 seconds after a multiple of 252, so 30 after a multiple of 18. Those of the second come 12 after a multiple of 18. As 30 and 12 differ by 18, they have the same remainder, and there is hope. If the second had started at 13, one beacon's times would leave 12 modulo 18 and the other's 13, for ever.

**The insight.** Let the first beacon have flashed `k` times after its first flash. The time is $30 + 252k$, and we want it to be 12 more than a multiple of 198:

$$252k \equiv 12 - 30 = -18 \pmod{198}$$

Everything in sight is a multiple of 18, the common divisor. Divide it out:

$$14k \equiv -1 \pmod{11}$$

Now 14 and 11 have no common factor, so 14 has an inverse, and `bezout_pair(252, 198)` has already found it: it returns 18, 4 and −5, which says $4 \times 252 - 5 \times 198 = 18$, or after dividing, $4 \times 14 - 5 \times 11 = 1$. So the inverse is 4, and $k \equiv -4 \equiv 7$. Seven periods after second 30 is $30 + 1{,}764 = 1{,}794$. From then on the beacons meet every 2,772 seconds, their least common multiple.

![Two rows of flashes along a time line, meeting for the first time at second 1,794](15-beacon-times.svg)
<p align="center">Figure 16: The two beacons from the start to their first meeting; every gap is a multiple of 18 seconds, and it reaches zero once in every cycle</p>

### Python
```python
def first_together(first_a, a, first_b, b):
    shared, x, _ = bezout_pair(a, b)
    gap = first_b - first_a
    if gap % shared:
        return None
    turns = gap // shared * x % (b // shared)
    meeting, cycle = first_a + turns * a, b // shared * a
    if meeting < first_b:
        meeting += -(-(first_b - meeting) // cycle) * cycle
    return meeting


def all_first_together(beacons):
    start, every = 0, 1
    for first, period in beacons:
        start = first_together(start, every, first, period)
        if start is None:
            return None
        every = blink_together(every, period)
    return start
```

### JavaScript
```javascript
function firstTogether(firstA, a, firstB, b) {
  const [shared, x] = bezoutPair(a, b);
  const gap = firstB - firstA;
  if (gap % shared !== 0) return null;
  const every = b / shared;
  const turns = ((((gap / shared) % every) * x) % every + every) % every;
  const cycle = every * a;
  let meeting = firstA + turns * a;
  if (meeting < firstB) meeting += Math.ceil((firstB - meeting) / cycle) * cycle;
  return meeting;
}

function allFirstTogether(beacons) {
  let [start, every] = [0, 1];
  for (const [first, period] of beacons) {
    start = firstTogether(start, every, first, period);
    if (start === null) return null;
    every = blinkTogether(every, period);
  }
  return start;
}
```

If one beacon starts long after the other, the time found may lie before its first flash. The last lines move it forward by whole cycles.

**Three or more.** After their first meeting, a pair of beacons meets at regular intervals, so the pair behaves like *one* beacon, with the meeting as its first flash and the least common multiple as its period. Combine that with the third, and go on. This is what `all_first_together` does. It starts from an imaginary beacon that flashes every second from 0.

An old Chinese text, the *Sunzi Suanjing*, asks for a number that leaves 2 when counted by threes, 3 by fives and 2 by sevens. `all_first_together([[2, 3], [3, 5], [2, 7]])` gives 23. The general result is called the *Chinese remainder theorem*. Seen from the other side, it says that a number below 105 is fully described by its three remainders modulo 3, 5 and 7.

**Complexity.** One run of Euclid's method for each beacon.

**Edge cases.** Periods must be positive. Two beacons with the same period meet at once or never. With no beacons the function returns 0. In JavaScript the product inside `turns` is exact while the second period divided by the common divisor stays below about 94 million; beyond that, use `BigInt`.

## Problem 18: Rows of beads

A craft shop sells kits for rows of beads. Each bead is white or blue, and a kit for `n` beads with `k` blue ones comes with a card stating how many different rows it can make. For 5 beads with 2 blue it is 10. The shop has kits for up to 100,000 beads and needs a very large number of these cards. The counts have thousands of digits, so the card shows the remainder modulo 1,000,000,007.

**The slow way.** The first bead is white or blue, so `rows(n, k) = rows(n - 1, k) + rows(n - 1, k - 1)`. That is a table in the manner of Chapter 13, and only additions are needed, which are safe on remainders. For `n` up to 100,000 it has five thousand million cells.

**The formula.** The number of ways to choose `k` places out of `n` is

$$\binom{n}{k} = \frac{n!}{k!\,(n-k)!}$$

where $n!$ is $1 \times 2 \times \ldots \times n$. The products modulo the prime can be prepared once for all `n`, in one pass. The division is the difficulty, and we know from "What survives a remainder" what to do: multiply by inverses. An inverse for each $k!$ would cost 30 squarings each. One is enough, because the inverses are related: from $1/n!$, multiplying by $n$ gives $1/(n-1)!$. So compute the inverse of the largest product and walk down.

### Python
```python
def bead_counter(longest, prime=1_000_000_007):
    products = [1] * (longest + 1)
    for n in range(1, longest + 1):
        products[n] = products[n - 1] * n % prime
    undo = [1] * (longest + 1)
    undo[longest] = power_mod(products[longest], prime - 2, prime)
    for n in range(longest, 0, -1):
        undo[n - 1] = undo[n] * n % prime

    def rows(beads, blue):
        if blue < 0 or blue > beads:
            return 0
        return products[beads] * undo[blue] % prime * undo[beads - blue] % prime

    return rows
```

### JavaScript
```javascript
function timesMod(a, b, m) {
  const high = Math.floor(b / 65536);
  return (((a * high) % m) * 65536 + a * (b % 65536)) % m;
}

function beadCounter(longest, prime = 1_000_000_007) {
  const products = new Array(longest + 1).fill(1);
  for (let n = 1; n <= longest; n++) products[n] = timesMod(products[n - 1], n, prime);
  const undo = new Array(longest + 1).fill(1);
  undo[longest] = powerMod(products[longest], prime - 2, prime);
  for (let n = longest; n > 0; n--) undo[n - 1] = timesMod(undo[n], n, prime);

  return function rows(beads, blue) {
    if (blue < 0 || blue > beads) return 0;
    return timesMod(timesMod(products[beads], undo[blue], prime), undo[beads - blue], prime);
  };
}
```

After the preparation each card takes two multiplications. `rows(1000, 500)`, whose true value has 300 digits, leaves 159,835,829.

**The JavaScript helper.** Problem 6 used `BigInt` for products of two large remainders. That is simple, and slow when it happens millions of times. `timesMod` avoids it. It cuts `b` into a high part and a low part of 16 bits, so that $a \times b = a \times high \times 65{,}536 + a \times low$. With a modulus below $2^{31}$ every product on the way stays below $2^{53}$ and is therefore exact.

**Complexity.** $O(N)$ to prepare for up to `N` beads, and $O(1)$ for each card, against $O(N^2)$ for the table.

**Edge cases.** No beads make one row, the empty one. More blue beads than places, or fewer than none, make no rows. The modulus must be a prime larger than `longest`. If `longest` reached the prime, the product would contain it as a factor and leave 0, and 0 has no inverse. For a single small question, use the exact `math.comb(n, k)` in Python.

**Follow-up: no two blue beads may touch.** Lay out the $n - k$ white beads first. There are $n - k + 1$ gaps, counting both ends, and each gap takes at most one blue bead. So the answer is `rows(n - k + 1, k)`: for 5 beads and 2 blue it is $\binom{4}{2} = 6$. Many counting questions turn into this one once you find something to choose freely.

## Problem 19: Trips of exactly n crossings

Four islands are joined by one-way ferries: Aske to Brim and to Corl, Brim to Aske and to Corl, Corl to Brim and to Dunn, and Dunn to Aske. A tour company offers trips that start at Aske, make *exactly* `n` crossings and end at Aske again. Islands may be visited more than once. How many different trips are there, modulo 1,000,000,007?

With 4 crossings there are 3: Aske–Brim–Aske–Brim–Aske, Aske–Brim–Corl–Brim–Aske and Aske–Brim–Corl–Dunn–Aske. With 10 crossings there are 125.

**The first solution.** Keep one count for each island: the number of trips so far that end there. For the next crossing, every ferry carries the count of its departure island to its arrival island.

| Crossings | Aske | Brim | Corl | Dunn |
| --- | --- | --- | --- | --- |
| 0 | 1 | 0 | 0 | 0 |
| 1 | 0 | 1 | 1 | 0 |
| 2 | 1 | 1 | 1 | 1 |
| 3 | 2 | 2 | 2 | 1 |
| 4 | 3 | 4 | 4 | 2 |

That is one step for each ferry and crossing, and for a million crossings you should stop there. This problem is about $n = 10^{18}$.

**The insight.** Write the ferries as a table with a row for each departure and a column for each arrival, 1 for a ferry and 0 for none. It answers "how many trips of 1 crossing lead from here to there?" From it we can make the table for 2 crossings: a trip from island `i` to `j` in two crossings goes by way of some island `m`, so add up `one[i][m] × one[m][j]` over all `m`. This is what is called *multiplying* the two tables, or matrices. In the same way the table for 4 crossings is the one for 2 multiplied by itself, and then 8, 16 and so on.

So this is Problem 6 with a table in place of the 3. A trip of 13 crossings is one of 8, then one of 4, then one of 1, and the tables for those come from repeated squaring. The method needs only that grouping does not matter: for a trip of three crossings you may join the first two and then the third, or the last two onto the first.

![A map of four islands with one-way ferries and the tables for one, two and four crossings](15-ferry-squares.svg)
<p align="center">Figure 17: The ferries and the number of trips of one, two and four crossings, rows for the start and columns for the end; each table is the one before it multiplied by itself</p>

### Python
```python
def matrix_times(a, b, modulus):
    columns = list(zip(*b))
    return [[sum(x * y for x, y in zip(row, column)) % modulus for column in columns]
            for row in a]


def trips_of_length(ferries, start, end, crossings, modulus=1_000_000_007):
    row = [[1 if island == start else 0 for island in range(len(ferries))]]
    square = ferries
    while crossings > 0:
        if crossings & 1:
            row = matrix_times(row, square, modulus)
        square = matrix_times(square, square, modulus)
        crossings >>= 1
    return row[0][end] % modulus
```

### JavaScript
```javascript
function matrixTimes(a, b, modulus) {
  return a.map((row) => b[0].map((_, column) => {
    let sum = 0;
    row.forEach((x, i) => {
      sum = (sum + timesMod(x, b[i][column], modulus)) % modulus;
    });
    return sum;
  }));
}

function tripsOfLength(ferries, start, end, crossings, modulus = 1_000_000_007) {
  let row = [ferries.map((_, island) => (island === start ? 1 : 0))];
  let square = ferries;
  for (let left = BigInt(crossings); left > 0n; left >>= 1n) {
    if (left & 1n) row = matrixTimes(row, square, modulus);
    square = matrixTimes(square, square, modulus);
  }
  return row[0][end] % modulus;
}
```

There is one economy in the code. The company asks about trips from a single island, so `row` holds only that island's line of the result. Multiplying a line by a table takes 16 products here and multiplying two tables 64, so only the squarings are expensive.

**Complexity.** For `k` islands, $O(k^3 \log n)$. For $10^{18}$ crossings that is 60 squarings of a 4 by 4 table, and the answer, 611,655,534, comes back at once. The step-by-step method is better when `n` is smaller than about $k \log n$, and it holds out much longer when the islands are many and the ferries few.

**Edge cases.** With 0 crossings there is one trip from an island to itself, the one that never leaves, and none to any other. Two ferry companies on one route are two different trips: put a 2 in the table. In JavaScript pass a number of crossings beyond $2^{53}$ as a `BigInt`.

**Follow-up: at most n crossings.** Add an island called Finished, with a ferry from the destination to it and a ferry from Finished to itself. A trip that reaches the destination after any number of crossings up to `n` can go to Finished and wait there. So count the trips of exactly $n + 1$ crossings that end at Finished.

**Follow-up: the cheapest trip of exactly n crossings.** Put fares into the table, infinity where there is no ferry, and replace adding by taking the smaller and multiplying by adding. Joining still does not depend on grouping, so the same squaring works. With `n` allowed to be smaller, this becomes a shortest path, and Chapter 11 has better tools.

**Any fixed recurrence fits.** In Chapter 13 the lantern counts for one more lantern come from three counts by the same three additions every time. Think of the three states as islands and the additions as ferries, and the number of rows of $10^{18}$ lanterns is a power of a 3 by 3 table.

## Primes, by crossing out

A bus company gives only prime numbers to its night routes. To list the primes up to `n`, the *sieve of Eratosthenes* crosses out multiples. Start at 2. Whenever a number is still uncrossed, it is prime, so cross out its multiples, starting from its square, since smaller multiples were already crossed out by smaller primes. Stop once the square passes `n`.

### Python
```python
def primes_up_to(n):
    if n < 2:
        return []
    is_prime = [True] * (n + 1)
    is_prime[0] = is_prime[1] = False
    p = 2
    while p * p <= n:
        if is_prime[p]:
            for multiple in range(p * p, n + 1, p):
                is_prime[multiple] = False
        p += 1
    return [i for i in range(n + 1) if is_prime[i]]
```

### JavaScript
```javascript
function primesUpTo(n) {
  if (n < 2) return [];
  const isPrime = new Array(n + 1).fill(true);
  isPrime[0] = isPrime[1] = false;
  for (let p = 2; p * p <= n; p++) {
    if (!isPrime[p]) continue;
    for (let multiple = p * p; multiple <= n; multiple += p) isPrime[multiple] = false;
  }
  const primes = [];
  for (let i = 2; i <= n; i++) if (isPrime[i]) primes.push(i);
  return primes;
}
```

Up to 30 the primes are 2, 3, 5, 7, 11, 13, 17, 19, 23 and 29. The sieve takes $O(n \log \log n)$ time, barely more than linear. For the primes up to 100,000 it crosses out 193,078 times, some of them on numbers already crossed out. Testing every number separately, by dividing by 2, 3, 4 and so on until a divisor turns up or the square root is passed, takes 2,745,694 divisions.

### Remembering who did the crossing

A sieve throws away something useful: *which* prime crossed the number out. Keep it, and every number up to `n` can be taken apart into primes in a few steps.

A theatre wants to know in how many ways each audience size can be seated in equal rows. Sixty chairs make 12 layouts: 1 row of 60, 2 rows of 30, and so on up to 60 rows of 1. Sixty-one chairs make only 2. The number of layouts is the number of divisors, and it can be read off the prime factors. $60 = 2^2 \times 3 \times 5$, and a divisor takes zero, one or two of the 2s, the 3 or not, and the 5 or not: $3 \times 2 \times 2 = 12$.

### Python
```python
def least_primes(n):
    least = list(range(n + 1))
    p = 2
    while p * p <= n:
        if least[p] == p:
            for multiple in range(p * p, n + 1, p):
                if least[multiple] == multiple:
                    least[multiple] = p
        p += 1
    return least


def chair_layouts(chairs, least):
    layouts = 1
    while chairs > 1:
        p, times = least[chairs], 0
        while chairs % p == 0:
            chairs //= p
            times += 1
        layouts *= times + 1
    return layouts
```

### JavaScript
```javascript
function leastPrimes(n) {
  const least = Array.from({ length: n + 1 }, (_, i) => i);
  for (let p = 2; p * p <= n; p++) {
    if (least[p] !== p) continue;
    for (let multiple = p * p; multiple <= n; multiple += p) {
      if (least[multiple] === multiple) least[multiple] = p;
    }
  }
  return least;
}

function chairLayouts(chairs, least) {
  let layouts = 1;
  while (chairs > 1) {
    const p = least[chairs];
    let times = 0;
    while (chairs % p === 0) {
      chairs /= p;
      times++;
    }
    layouts *= times + 1;
  }
  return layouts;
}
```

`least[n]` is the smallest prime that divides `n`. `chair_layouts` divides by it until it no longer fits and then looks up the next. Since each step at least halves the number, a number below a million needs at most 19 divisions. Among the audiences up to 1,000 the most flexible is 840, with 32 layouts.

For a *single* number the table is a waste. Dividing by 2, 3, 4, 5 and so on, and stopping when the square of the divisor passes what is left, takes at most $\sqrt n$ steps; exercise 13 uses that. The table pays when many numbers below a known limit have to be taken apart. When the limit is too high for a table and the numbers sit in a narrow band, exercise 16 sieves only the band. And if the only question is whether a number is prime, not what divides it, exercise 17 answers it in about a thousand multiplications for a number of 15 digits.

## Counting the steps

Some costs in this chapter were argued as "at most". Here they are counted, with these two functions. The first counts the divisions of Euclid's method and the second the multiples that the slow way of Problem 5 goes through.

### Python
```python
def divisor_steps(a, b):
    steps = 0
    while b:
        a, b = b, a % b
        steps += 1
    return steps


def multiples_tried(a, b):
    time, tried = a, 1
    while time % b:
        time += a
        tried += 1
    return tried
```

### JavaScript
```javascript
function divisorSteps(a, b) {
  let steps = 0;
  while (b) {
    [a, b] = [b, a % b];
    steps++;
  }
  return steps;
}

function multiplesTried(a, b) {
  let time = a;
  let tried = 1;
  while (time % b) {
    time += a;
    tried++;
  }
  return tried;
}
```

For the beacons, 252 and 198, Euclid takes 4 divisions and the slow way 11 multiples. For periods of 1,000,000 and 999,999 it is 2 divisions against 999,999 multiples.

The next table uses 20,000 random pairs for each size. The last column is the average number of multiples the slow way would need, worked out from the divisor and not run.

| Digits | Euclid, average | Euclid, most seen | Worst possible | Slow way, average |
| --- | --- | --- | --- | --- |
| 2 | 3.8 | 9 | 9 | 29 |
| 4 | 7.6 | 16 | 18 | 2,910 |
| 6 | 11.5 | 22 | 28 | 292,000 |
| 9 | 17.4 | 29 | 42 | 291,000,000 |
| 12 | 23.2 | 37 | 57 | $2.9 \times 10^{11}$ |
| 18 | 34.9 | 54 | 85 | $2.9 \times 10^{17}$ |

![Divisions of Euclid's method against the number of digits, average, most seen and worst possible](15-divisor-steps.svg)
<p align="center">Figure 18: Every further digit adds about two divisions on average and never more than five</p>

The worst pairs are neighbours in the Fibonacci sequence, 1, 1, 2, 3, 5, 8 and so on, where each number is the sum of the two before. Then every quotient is 1 and every division achieves as little as it can: 55 and 89 take nine steps. This was understood in the first half of the nineteenth century. Gabriel Lamé proved in 1844 that the steps never exceed five times the number of decimal digits of the smaller number, and the dashed line in the figure is his bound.

**Sets.** The three ways of assigning or dividing `n` things grow like this:

| `n` | Orders, $n!$ | Set and one more, $n \cdot 2^n$ | Set and subset, $(3^n - 1)/2$ |
| --- | --- | --- | --- |
| 8 | 40,320 | 2,048 | 3,280 |
| 12 | 479,001,600 | 49,152 | 265,720 |
| 16 | $2.1 \times 10^{13}$ | 1,048,576 | 21,523,360 |
| 20 | $2.4 \times 10^{18}$ | 20,971,520 | 1,743,392,200 |

So "at most 20 items" in a statement points to the third column, and "at most 14 or 16" to the fourth. It is a hint worth reading, since somebody chose the number.

**Counting lights.** For 100,000 random 32-bit numbers, looking at each place in turn takes 31 turns of the loop on average, and clearing the lowest 1 takes 16, as you would expect when half the bits are on. Neither is the fastest. A table with the counts for 0 to 255, made once by `lights_on_upto`, needs four look-ups and no loop. And a method without table or loop adds neighbours in parallel: first every pair of bits, then every group of four, then of eight.

```text
n = n - ((n >> 1) & 0x55555555)                       each pair of bits now holds its own count, 0 to 2
n = (n & 0x33333333) + ((n >> 2) & 0x33333333)        each four bits hold a count, 0 to 4
n = (n + (n >> 4)) & 0x0F0F0F0F                       each byte holds a count, 0 to 8
count = ((n * 0x01010101) >> 24) & 0xFF               the multiplication adds the four bytes
```

It is one number used as sixteen small counters, then eight, then four, in the spirit of the packed stub at the start of the chapter. In JavaScript the multiplication must be `Math.imul`, because the ordinary product can pass $2^{53}$.

Which of these is fastest depends on the language more than on the count of steps. On one laptop, with Python 3.14, clearing the lowest bit was a little faster than going place by place, the table several times faster than either, and the built-in `n.bit_count()` more than fifty times faster than any loop written in Python. In an interview write the loop and mention the built-in; at work use the built-in.

## Debugging clinic

Seven broken programs follow. Each passes the first test most people would try. Look for the smallest input that breaks it before you read on. With bits and remainders it helps to ask three questions: what happens at 0, what happens at the top bit, and what happens when a remainder comes out smaller than you pictured it?

### 1. The buoy below zero

Problem 8 with a counter for each switch.

```text
result = 0
for i in 0 .. 31:
    ones = number of readings with switch i on
    if ones % 3 != 0:
        result = result | (1 << i)
return result
```

In Python, the log `[-1]` comes back as 4,294,967,295. The program has assembled the right 32 switches, but a Python number has no top switch that means "negative", so the pattern is read as a large positive number. JavaScript gives −1, because there the 32nd switch *is* the sign.

The fix is to say so: if `result` is $2^{31}$ or more, subtract $2^{32}$. Whenever you build a number switch by switch in Python and negative values are possible, the last line has to be that one.

### 2. The loop that comes round again

All subsets of `rest`, for Problem 14.

```text
company = rest
while company >= 0:
    visit(company)
    company = (company - 1) & rest
```

This never ends, whatever `rest` is. When `company` is 0, the next value is `(-1) & rest`. All of −1's switches are on, so the result is `rest`, and the loop starts again from the top. The obvious repair, `while company > 0`, ends too early and never visits the empty subset. For Problem 14 that means no fish is ever put in a tank alone, and a single fish keeps whatever starting value its cell had.

Visit first and test afterwards: handle `company`, stop if it was 0, and only then step down.

### 3. Dividing remainders

Problem 18 without inverses.

```text
top    = factorial(n) modulo p
bottom = (factorial(k) modulo p) * (factorial(n - k) modulo p) modulo p
return top // bottom modulo p
```

With $p = 1{,}000{,}000{,}007$ this is right for every kit of up to 12 beads. The first failure is 13 beads with 1 blue, where it returns 0 in place of 13. The reason is that $12!=479{,}001{,}600$ is still smaller than the modulus, so up to 12 no remainder has changed anything and the program divides true values. $13!$ is the first product to be cut.

A test with a small modulus finds the fault at once: with $p = 7$, 5 beads and 2 blue give $1 // 5 = 0$, where 10 leaves 3. When a program works modulo something large, test it modulo something small.

### 4. Squares that pass for primes

```text
p = 2
while p * p < n:
    if p is not crossed out: cross out p*p, p*p + p, ... up to n
    p = p + 1
return the numbers from 2 to n that are not crossed out
```

For `n = 4` it returns 2, 3 and 4. For 100 it is right, and for 1,000, and for nearly every limit you might choose. It fails when `n` is the square of a prime, 4, 9, 25, 49, 121 and so on, because the one number that needed crossing out was `n` itself. The comparison should be `<=`.

Faults of this kind hide behind round test numbers. Test every limit from 0 to 200 against plain trial division; it takes a moment.

### 5. The swap that eats the middle

Exclusive or can swap two values without a third variable. Here it reverses a row in place.

```text
left, right = 0, length - 1
while left <= right:
    row[left]  = row[left]  ^ row[right]
    row[right] = row[right] ^ row[left]
    row[left]  = row[left]  ^ row[right]
    left, right = left + 1, right - 1
```

The row `[5]` becomes `[0]`, and so does the middle of any row of odd length. When `left` and `right` are the same place, the first line combines the value with itself and wipes it out. Rows of even length are fine, which is how the fault gets through.

Changing `<=` to `<` mends it. Better still, do not swap this way. An ordinary swap is as fast, works for values that are not whole numbers, and has no such corner.

### 6. The thirty-third card

Which membership card is shown a second time? In JavaScript, with one number as the set of cards seen:

```text
seen = 0
for card in cards:
    if (seen & (1 << card)) !== 0: return card
    seen = seen | (1 << card)
return nothing
```

The cards 0 and 32 are different, and the program reports 32 as shown twice. Shift counts are taken modulo 32, so `1 << 32` is the same switch as `1 << 0`. No error is raised, and with fewer than 33 cards nothing is wrong. Python handles this list correctly.

For a larger range use a `Set`, or an array of numbers with 32 cards in each: card `c` is bit `c & 31` of cell `c >> 5`.

### 7. A meeting before the start

Problem 17 in JavaScript, with the numbers of the two beacons.

```text
turns = ((12 - 30) / 18 * 4) % 11
return 30 + turns * 252
```

It answers −978, a time long before either beacon was switched on. The same line in Python gives 1,794. The bracket is −4. Python's `%` gives 7, and JavaScript's gives −4, since it keeps the sign of the number being divided. Both are correct remainders in the sense that they differ by a multiple of 11, but only one of them counts turns.

What makes this fault hard to find is that exchanging the two starts hides it. With the first beacon at 12 and the second at 30 the difference is +18, nothing negative appears, and the answer, second 1,020, is right. Test with the later start first *and* second. The repair is to add the modulus and take the remainder once more. The same fault, in an index into a ring, reads place −1 of an array and returns `undefined`.

### Let the arithmetic check itself

Comparing with a slow version on small random inputs is still the best test. Beyond the sizes where a slow version can run, numbers offer something other subjects do not: laws that must hold whatever the answer is.

| Function | A law to test |
| --- | --- |
| Counting lights | `lights(a) + lights(b)` equals `lights(a ^ b) + 2 * lights(a & b)` |
| Furthest and nearest stations | Combine every number with the same constant by `^`; the answers do not change |
| Blinking together | Tripling both periods triples the answer |
| Fast powers | $b^{x+y}$ and $b^x \cdot b^y$ leave the same remainder |
| Flags | Spoil any one flag; the message still comes back |
| Florists | After the suggested move, the function must find no winning move |
| Quiet days | Two full cycles have twice as many quiet days as one |
| Beads | The answers for `k` from 0 to `n` add up to $2^n$ modulo the prime |
| Ferries | Trips of $m + n$ crossings, added up over the island reached after $m$ |

### Before you say "done"

- Put brackets round every bit expression that meets a comparison.
- Say how wide your numbers are. In JavaScript, bit operators cut values to 32 bits without telling you, and `1 << 32` is 1.
- Choose between `>>` and `>>>` on purpose when a JavaScript number may be negative.
- Never write `while n:` for a Python number that may be negative. Shifting right ends at −1, not at 0.
- In JavaScript, never multiply two large remainders without `BigInt` or a split.
- Ask whether "all others appear twice" is promised or merely true of the example.
- Ask whether a set would be clearer, and whether the memory saved matters to anybody.

## Which pattern is it?

Twelve invented descriptions. After each comes the pattern and what gave it away. Cover the answer and decide first.

**1.** *Every glove in a school's lost property box carries the number of its pair. List the numbers of which only one glove was found.*

A hash set, Chapter 3. It looks like Problem 1, but nobody says how many single gloves there are. Exclusive or finds one lonely number, or two; for an unknown number of them it leaves a mixture that cannot be taken apart.

**2.** *Two cogwheels with 48 and 36 teeth mesh, and a chalk mark on each touches the other. After how many turns of the larger wheel do the marks touch again?*

Greatest common divisor. The marks meet every 144 teeth, the least common multiple, which is 3 turns. "Again" with two different periods is the signal.

**3.** *A tunnel has 5,000 lamps. Each of 20,000 switch operations changes every lamp between two numbers. Which lamps are on at the end?*

Marks at the ends and a running total, Chapter 4. Lamps and switching suggest bits, but the operations cover *ranges*, and all that matters for a lamp is whether the number of ranges over it is odd.

**4.** *Which pairs of stamps in a list have numbers whose exclusive or is exactly 37?*

A hash lookup, Chapter 3. For each number the partner is known: `number ^ 37`. Only when the target is not fixed, but "as large as possible", does the search from the top bit begin.

**5.** *Eight lorries and eight loads; each lorry has its own cost for each load. Find the cheapest assignment.*

A table over sets, Problem 7. The sizes are small and equal, and the cost of a load does not depend on who had what before.

**6.** *Eight paint jobs on one machine; cleaning it between two colours takes a time that depends on both. Find the quickest order.*

A table over sets *and the last job*, Chapter 13. The one-word difference from the previous question is "between": the next cost depends on the job before it, so the set alone is too small a state.

**7.** *How many whole numbers up to a million million have exactly five 1s in binary?*

Digit by digit under a limit, as in Chapter 13, with binary digits. The number of 1s so far and "still on the limit" are the state. The binomials of Problem 18 count the free part in one step.

**8.** *A robot vacuum moves between six rooms and picks one of the open doors every minute. In how many ways can it be back at its dock after a thousand million minutes?*

Powers of a matrix, Problem 19. Few places, a fixed set of moves, and an absurd number of steps.

**9.** *Find the smallest number whose factorial ends in at least 50 zeros.*

Binary search on the answer, Chapter 6. Counting the zeros for a given number is exercise 13, and the count never falls as the number grows. The answer is 205.

**10.** *Thirty stones have whole weights of up to 100 grams. Can they be divided into two heaps of equal weight?*

A table of possible totals, Chapter 13. "Every subset" would be $2^{30}$, but there are at most 3,000 different totals. If instead there were 30 stones with weights of up to $10^{15}$, the subsets would come back, in two halves of 15.

**11.** *A row of coins lies on a table. Two players take turns to take a coin from either end, and the richer one wins.*

Range dynamic programming, Chapter 13. A game, but not one for Problem 13: the winner is decided by the *sum* taken and not by who moves last, and the row is one connected thing and not several independent ones.

**12.** *One clock chimes every 45 minutes, first at 8:10, another every 60 minutes, first at 8:25. When do they first chime together?*

Two remainders, Problem 17, or for a question this small, a list of times: 10:25. The method matters when the periods are large or the question is whether they *ever* meet.

Two habits cover most of these. When you see switches, ask whether an operation touches one item, a set, or a range. When you see a remainder, ask whether anything has to be divided or compared, because that is where remainders stop working.

## Explaining it in an interview

Say why bits help before writing any: "Exclusive or cancels pairs, and it is order-independent, so the unmatched ticket is whatever is left." Then show one step on a tiny example in binary; interviewers trust a trick much more after seeing `0110 ^ 1011` worked out.

State the language's limits unprompted. In JavaScript, mention the 32-bit operators and `BigInt`; in Python, mention that negative numbers have no fixed width. For number theory, say which identity you rely on: "$\gcd(a, b) = \gcd(b, a \bmod b)$" or "$a^{13} = a^8 \cdot a^4 \cdot a$". And for subset tables, give the size: "$2^{15}$ states with 15 choices each is half a million steps."

If you do not know the trick, say what you would do without it and start from a single switch: "Let me pretend the numbers are only 0 and 1." Most tricks in this chapter can be found that way, and an interviewer learns more from watching it than from a formula recalled whole.

### Follow-up questions

**How would you check whether a number is a power of four?** It must be a power of two, and its single set bit must be in an even position: `n > 0`, `(n & (n - 1)) == 0`, and `(n & 0x55555555) != 0` for 32-bit numbers, since `0x55555555` has every even bit set.

**Can you add two numbers without `+`?** Yes, the way a circuit does. `a ^ b` adds each bit without carrying, and `(a & b) << 1` is the carry, moved one place left. Repeat with those two values until the carry is 0. For 13 and 6: `1101 ^ 0110` is `1011` and the carry is `0100 << 1`, which is `1000`; then `1011 ^ 1000` is `0011` with carry `10000`; then `0011 ^ 10000` is `10011`, 19, with no carry left. In Python a negative number can make the carry run forever, as in −1 and 1, because there is no top bit for it to fall off; mask to 32 bits to imitate fixed-width hardware.

**How large can the subset table in Problem 7 grow?** With 20 traders it has about a million entries, each tried with 20 stalls, so 20 million steps, which is fine. At 30 it would be a billion entries, which is not.

**Where is exclusive or used outside puzzles?** Wherever something must be undone exactly. Disk arrays of the RAID 5 kind store, for each set of blocks, their exclusive or; if one disk dies, combining the survivors gives its contents, by the argument of Problem 1. Many ciphers combine the message with a stream of secret bits, and the same step with the same stream decrypts it.

**Is a remainder enough to say that two large results are equal?** Different remainders prove that they differ. Equal remainders do not prove that they are the same. For numbers chosen by chance, a wrong match modulo 1,000,000,007 has odds of about one in a thousand million, but someone who knows the modulus can construct one.

**Why not use logarithms to test for a power of two or three?** Because `math.log(243, 3)` is 4.999999999999999 in Python and not 5. Divide by 3 while it fits and look at what is left, or keep to bits for powers of two.

## Two mock interviews

Both are invented and shortened. The comments in italics say what the interviewer is weighing.

### The first: two guides for every language

**Interviewer:** A museum has a list of guides, and for each guide the languages they speak. A group tour needs two guides who between them speak *all* the languages on today's programme. How many different pairs of guides would do?

**Candidate:** How many guides are there, and how many languages?

**Interviewer:** Up to 200,000 guides, it's a large museum. Up to 16 languages.

**Candidate:** Sixteen is a suggestive number. Can two guides speak exactly the same languages? And does a guide who speaks everything pair with anybody?

**Interviewer:** Yes to both. Two guides with the same languages are still two people.

**Candidate:** And the pair has no order, so Ana with Ben is the same as Ben with Ana. Let me take three languages and write each guide as three bits. Guides `011`, `101`, `110`, `111`, `100` and `001`. The one with `111` goes with all five others. Any two of `011`, `101`, `110` cover everything, so three more pairs. Then `011` with `100`, and `110` with `001`. That makes ten.

*The limit was noticed, the ambiguities were settled in three questions, and there is now an example with a known answer. Nothing has been solved yet, and the interview is already going well.*

**Candidate:** The direct way tests every pair with `a | b == full`. That's 20 thousand million pairs, too many.

There can only be 65,536 different language sets, so I could count how many guides have each set and compare sets instead of people. That is still about two thousand million pairs of sets. Better, but not enough, at least not in Python.

**Interviewer:** So what else?

**Candidate:** Let me fix one guide and ask what I need from the partner. If the guide speaks the set `a`, the partner must speak everything that is missing, `full ^ a`. The partner may speak more. So the question for each guide is: how many guides speak *at least* this set? If I had that number for every set, one look-up per guide would do.

*This is the step the question was chosen for. "Compare everyone with everyone" has become "what must the partner have?", the same move that turns a pair sum into a hash lookup.*

**Interviewer:** And how do you get "at least this set" for every set?

**Candidate:** For a set `S`, add the counts of all sets that contain `S`. Done separately for each `S`, the total number of steps is three to the power sixteen, since each language is in neither, in the larger only, or in both. That's 43 million. It would run.

I think it can be done one language at a time, like a running total in several dimensions. Start with `speak_all[S]` as the number of guides who speak exactly `S`. Take language 0. For each set without language 0, add the entry of the same set with it. Now `speak_all[S]` counts guides who match `S` exactly on all other languages, and on language 0 have at least what `S` asks. Then the same for language 1, and so on. After all sixteen, "at least" holds everywhere.

**Interviewer:** Why isn't anybody counted twice?

**Candidate:** Because at each step I join two groups that differ in whether they speak that one language. Nobody is in both. It's the same as adding up a table first along the rows and then along the columns. Each entry of the table arrives in the corner total by one route only.

*A precise answer to a question that catches many people who have memorised the loop.*

**Interviewer:** Go ahead and write it.

### Python
```python
def covering_pairs(guides, languages):
    full = (1 << languages) - 1
    speak_all = [0] * (full + 1)
    for spoken in guides:
        speak_all[spoken] += 1
    for language in range(languages):
        for group in range(full + 1):
            if not group >> language & 1:
                speak_all[group] += speak_all[group | 1 << language]
    pairs = 0
    for spoken in guides:
        pairs += speak_all[full ^ spoken]
        if spoken == full:
            pairs -= 1
    return pairs // 2
```

### JavaScript
```javascript
function coveringPairs(guides, languages) {
  const full = (1 << languages) - 1;
  const speakAll = new Array(full + 1).fill(0);
  for (const spoken of guides) speakAll[spoken]++;
  for (let language = 0; language < languages; language++) {
    for (let group = 0; group <= full; group++) {
      if (!((group >> language) & 1)) speakAll[group] += speakAll[group | (1 << language)];
    }
  }
  let pairs = 0;
  for (const spoken of guides) {
    pairs += speakAll[full ^ spoken];
    if (spoken === full) pairs--;
  }
  return pairs / 2;
}
```

**Candidate:** Each pair is found from both sides, so I halve at the end. And a guide who speaks everything needs nothing from the partner, so she would count herself as her own partner. I take that one off. Nobody else can match themselves, since what a guide is missing is exactly what they don't have.

Let me test it on something small: two languages, guides `01`, `10`, `11` and `10`. Counts by set: 0, 1, 2, 1. After language 0: 1, 1, 3, 1. After language 1: 4, 2, 3, 1. Guide `01` needs `10`: 3. Each `10` needs `01`: 2 and 2. Guide `11` needs nothing: 4, less herself, 3. Together 10, halved 5. By hand: `01` with either `10`, `11` with all three others, that's five. The two `10`s don't work together. Right.

**Interviewer:** Cost?

**Candidate:** 16 times 65,536, about a million steps, plus one pass over the guides. The table has 65,536 numbers.

**Interviewer:** Good. Now the museum wants *three* guides who cover everything between them.

**Candidate:** What the third must have depends on the first two together, so one look-up per guide won't do. Let me count what goes wrong. A trio fails if there's a language nobody in it speaks. So take all trios, subtract the ones that miss French, the ones that miss German, add back those that miss both… that's inclusion and exclusion over sets of languages. For each set `S` I need the number of guides who speak *none* of `S`. That's the same kind of table, for subsets of the complement. If it's `c`, there are `c` choose 3 trios that all miss `S`. Sum over `S`, with a plus or minus by the parity of its size.

**Interviewer:** And would that work for pairs too?

**Candidate:** Yes, with `c` choose 2. Same answer, so it would make a good test for my code.

*The second method was found by asking for the opposite, trios that fail. Offering it unprompted as a check on the first is the habit of somebody who has been wrong before. A clear yes.*

### The second: the copier with three buttons

**Interviewer:** A print shop has an odd old machine with a tray, empty at first, and three buttons. "One more" adds a sheet to the tray, "one fewer" takes a sheet away, and "double" copies everything on the tray. What is the smallest number of presses that leaves exactly `n` sheets?

**Candidate:** I'd work backwards from `n`. If it's even, the last press was "double". If it's odd, it was "one more". In binary, each doubling adds a digit and each 1 costs one press. I'll write it down.

```text
presses = 0
while n > 0:
    if n is even: n = n / 2
    else:         n = n - 1
    presses = presses + 1
return presses
```

For 10 it goes 10, 5, 4, 2, 1, 0, so five presses.

*Quick, tidy and wrong. Working backwards is the right idea. But a button in the statement has not been mentioned, and nobody has checked whether it matters.*

**Interviewer:** You have three buttons and your program uses two.

**Candidate:** You're right, I never used "one fewer". I assumed that taking a sheet away can't help when you want more. Let me look for a case where it does. Something just below a power of two. Seven: my way is 7, 6, 3, 2, 1, 0, five presses. The other way is 7, 8, 4, 2, 1, 0, also five. Fifteen: 15, 14, 7 and then five more, seven in all. Or 15, 16, 8, 4, 2, 1, 0: six. So my answer for 15 is wrong.

*Admitted at once and tested on a case chosen for a reason. That the first attempt, seven, came out as a tie did not end the search.*

**Candidate:** So going up is better when `n` is one below a power of two. I'll add that: if `n + 1` is a power of two, go up, and otherwise go down.

**Interviewer:** How sure are you?

**Candidate:** Not very. I've just made up a second rule from one example, like the first. Try 23, which isn't next to a power of two. Down: 23, 22, 11, 10, 5, 4, 2, 1, 0, which is eight. Up: 23, 24, 12, 6, 3, 2, 1, 0: seven. So that rule fails as well.

*The turning point. The candidate has noticed the pattern in their own mistakes and tests the new rule before being told to.*

**Candidate:** Let me think about why 24 was good. It isn't a power of two, but it can be halved three times. After an odd number I always have to press something and then halve. The question is what I land on. The two neighbours of an odd number are both even, and one of them is a multiple of four. If I go to that one, I can halve twice in a row. If I go to the other, I halve once and land on an odd number, where I need another single press.

So: if `n` leaves 1 when divided by 4, go down, and if it leaves 3, go up. For 23, 23 leaves 3, so up. 15, up. 10 to 5, 5 leaves 1, so down to 4.

**Interviewer:** Always?

**Candidate:** Let me try the smallest cases. One: leaves 1, down to 0. One press. Three: leaves 3, so up: 3, 4, 2, 1, 0, four presses. Down would be 3, 2, 1, 0, three. So three is an exception.

**Interviewer:** The only one?

**Candidate:** I'd like to show that. Call the best answer `f`. One press changes `n` by one, so `f` of two neighbours differs by at most 1. Take `n = 4q + 3`. Going up costs one press and two halvings, and lands on `q + 1`: three plus `f(q + 1)`. Going down gives `4q + 2`, then `2q + 1`, which is two presses. That's odd, so it needs a single press and later a halving, at least two more, and lands on `q` or `q + 1`. So it costs at least four plus the smaller of `f(q)` and `f(q + 1)`, and since those differ by at most one, that's at least three plus `f(q + 1)`. Going up is never worse.

The step that can fail is "it needs a single press and later a halving". If `2q + 1` is 1, I'm finished after a single press and never halve. That is `q = 0`, so `n = 3`. It's the only exception. For `4q + 1` the same argument goes the other way.

*This is more than most people manage, and the exception appears in the proof just where the argument needs it. That is a sign of understanding the rule and not of patching it.*

### Python
```python
def fewest_presses(sheets):
    presses = 0
    while sheets > 0:
        if sheets % 2 == 0:
            sheets //= 2
        elif sheets % 4 == 1 or sheets == 3:
            sheets -= 1
        else:
            sheets += 1
        presses += 1
    return presses
```

### JavaScript
```javascript
function fewestPresses(sheets) {
  let presses = 0;
  while (sheets > 0) {
    if (sheets % 2 === 0) sheets /= 2;
    else if (sheets % 4 === 1 || sheets === 3) sheets -= 1;
    else sheets += 1;
    presses++;
  }
  return presses;
}
```

**Interviewer:** And even numbers? Could it pay to press "one more" twice before halving?

**Candidate:** Two single presses and then a halving move the result by one. Halving first and then one single press does the same with one press fewer. So at an even number, halve at once.

**Interviewer:** Cost? And does it matter that you're in JavaScript?

**Candidate:** At least every second press halves the number, so about twice the number of bits at most. For JavaScript I'd keep `%` and division and not write `n & 3`, because the bit operators would cut anything above 32 bits. With these it's right up to $2^{53}$.

If I had a machine here, I'd also run a breadth-first search from the empty tray for all numbers up to a thousand and compare. That would have caught both of my first rules in a second.

*The start looked like a no: a solution written before the statement had been read. What followed was careful. The notes would say "ignored a button; found the counterexample; refused to trust second rule; proved the third". Most interviewers would pass this candidate, and would mention the first two minutes.*

## Notes on Python and JavaScript

**Where JavaScript cuts.** Every bit operator first turns its operands into 32-bit signed numbers. `5 & 2 ** 32` is 0, and `(2 ** 32 + 5) | 0` is 5. The popular `~~x` and `x | 0` for dropping a fraction have the same fault, so use `Math.trunc`. To see a negative result as an unsigned pattern, write `x >>> 0`: `-1 >>> 0` is 4,294,967,295.

**`BigInt` keeps to itself.** `1n + 1` is a `TypeError`, and so is `Math.max(1n, 2n)`. `1n === 1` is false, although `1n == 1` and `1n < 2` are true. Division drops the fraction towards zero, so `-7n / 2n` is `-3n`. There is no `>>>` for `BigInt`, because it has no fixed width to shift within. `JSON.stringify` refuses them; turn them into text first. And writing `9007199254740993` without the `n` has already lost the last digit before your code runs.

**Rounding and signs.** Python's `//` rounds down and its `%` takes the sign of the divisor: `-7 // 2` is −4 and `-7 % 5` is 3. JavaScript's `%` takes the sign of the number being divided, so `-7 % 5` is −2. For a remainder that is never negative, write `((x % m) + m) % m`.

**One slash too few.** In Python, `10 ** 18 / 7` is a floating-point number with about 16 correct digits, and turning it back with `int` gives a result that is 7 too large. In any calculation with large whole numbers a single `/` is a mistake. In JavaScript the same happens without any visible sign, since all ordinary numbers are floating point.

**What is built in.** Python has `n.bit_count()` from version 3.10, `n.bit_length()`, `math.gcd` and, from 3.9, `math.lcm`, both with any number of arguments, `math.isqrt`, `math.comb`, and `pow(b, e, m)`, which from 3.8 takes an exponent of −1 for the inverse. From version 3.15 the whole-number functions of `math` also live in a module of their own, `math.integer`, and the old names remain. JavaScript has `Math.clz32`, which counts the zeros in front of a 32-bit number, so that `31 - Math.clz32(n)` is the place of the highest 1. It has `Math.imul` for 32-bit multiplication, and no greatest common divisor. Note that Python's `(-13).bit_count()` is 3: it counts the bits of 13, not of a two's complement pattern.

**Printing very large numbers.** Python refuses to turn a whole number of more than 4,300 decimal digits into text or back, unless you raise the limit. `str(3 ** 10000)` is a `ValueError`, although the number itself is no trouble. If all you want is the last digits, take the remainder first.

**Decimal fractions are not exact.** `0.1 + 0.2` is 0.30000000000000004 in both languages. Keep money in pence and lengths in millimetres, and the methods of this chapter apply again.

## Try it

Twenty problems. The first six need no code beyond what the chapter has already given, 7 to 14 are about switches and counting, and the rest are about remainders and primes. Number 17 is the hardest. The JavaScript solutions that use bit operators are good for numbers below $2^{31}$ unless the text says something else.

**1. Is it a power of two?** Use one of the moves in the table.

*Hint:* a power of two has exactly one bit set.

*Solution:* `n > 0 and n & (n - 1) == 0`, with brackets in JavaScript: `n > 0 && (n & (n - 1)) === 0`. Clearing the lowest bit of a number with one bit leaves 0. The `n > 0` check matters, because 0 also gives 0, and in JavaScript $-2^{31}$ is a single set bit too.

**2. The missing number.** The numbers from 0 to `n` are in a list with one missing. Find it without sorting or using extra memory.

*Hint:* every number from 0 to `n` should appear once; pair each with its expected value.

*Solution:* combine with exclusive or every number from 0 to `n` and every number in the list. Every present number appears twice and cancels; the missing one appears once. With the list `[3, 0, 1]`, `n` is 3, and $0 \oplus 1 \oplus 2 \oplus 3 \oplus 3 \oplus 0 \oplus 1 = 2$. Subtracting the list's sum from $n(n + 1)/2$ also works in Python; in JavaScript it is fine until the sum passes $2^{53}$, while exclusive or never grows.

**3. How different are two codes?** Two 32-bit access codes are compared by how many bits differ. Count them.

*Hint:* which bits does exclusive or keep?

*Solution:* `lights_on(a ^ b)`. Exclusive or sets exactly the bits where the codes differ, and Problem 2 counts them. For 44 (`101100`) and 37 (`100101`) the result is `001001`, so 2 bits differ.

**4. Tiling a floor.** A hall is 360 cm by 225 cm. What is the largest square tile that covers it exactly, without cutting, and how many are needed?

*Hint:* the side of the tile must divide both lengths.

*Solution:* the side is $\gcd(360, 225) = 45$ cm: 360 % 225 is 135, 225 % 135 is 90, 135 % 90 is 45 and 90 % 45 is 0. The floor takes $8 \times 5 = 40$ tiles.

**5. Weekday in a long time.** Today is Wednesday. What day is it in $10^{18}$ days?

*Hint:* only the remainder after dividing by 7 matters.

*Solution:* $10^{18} \bmod 7$ is `power_mod(10, 18, 7)`, which is 1, since $10 \equiv 3$ and $3^6 \equiv 1 \pmod 7$, and 18 is a multiple of 6. So it is one day after Wednesday: Thursday. Working with remainders from the start matters in JavaScript, where numbers near $10^{18}$ are spaced 128 apart, so arithmetic at that size can lose exactly the digits a remainder depends on.

**6. One lost, one copied.** A list should hold each number from 1 to `n` once. One of them was overwritten by a copy of another. Find both, without extra memory.

*Hint:* join the list with the numbers 1 to `n`. Which numbers now occur an odd number of times?

*Solution:* the lost number occurs once and the copied one three times, and every other number twice. Three is as odd as one, so this is Problem 4, and `two_without_partner` returns the pair. For `[1, 2, 4, 4, 5]` it returns 3 and 4. It cannot say which is which; one more pass over the list, looking for the 4, settles that.

**7. What a batch has in common.** Crates are numbered from `first` to `last`, and a scanner wants the switches that are on in *every* number of the batch. For 100 to 110 the answer is 96.

*Hint:* write 100 and 110 in binary. What do all the numbers between them share?

*Solution:* the leading digits that the two ends have in common, followed by zeros. Below that, somewhere in the range, every lower switch is off at least once: going from `first` to `last`, the highest differing switch changes from 0 to 1, and at that moment all below it are 0. Clearing the lowest 1 of `last` until it is no larger than `first` removes just those lower switches. 110 is `1101110`; it becomes 108, 104 and then 96, `1100000`. The loop runs at most once for each bit, however large the batch.

### Python
```python
def shared_by_batch(first, last):
    while last > first:
        last &= last - 1
    return last
```

### JavaScript
```javascript
function sharedByBatch(first, last) {
  while (last > first) last &= last - 1;
  return last;
}
```

**8. Two numbers from their sum.** Somebody noted the sum of two whole numbers, neither of them negative, and their exclusive or, and lost the numbers. How many ordered pairs fit? For a sum of 13 and an exclusive or of 9 there are 4.

*Hint:* $a + b = (a \oplus b) + 2(a \mathbin{\&} b)$.

*Solution:* the switches shared by both numbers must be (13 − 9) / 2 = 2, `0010`. They must not overlap with the switches of the exclusive or, `1001`, since a switch cannot be both shared and different. Each switch of the exclusive or belongs to one number or the other, two choices each: 2 and 11, 10 and 3, and the same two in the other order. If the difference is negative or odd, or there is an overlap, no pair fits.

### Python
```python
def pairs_behind(total, mixed):
    twice_shared = total - mixed
    if twice_shared < 0 or twice_shared % 2 or (twice_shared // 2) & mixed:
        return 0
    return 2 ** lights_on(mixed)
```

### JavaScript
```javascript
function pairsBehind(total, mixed) {
  const twiceShared = total - mixed;
  if (twiceShared < 0 || twiceShared % 2 || (twiceShared / 2) & mixed) return 0;
  return 2 ** lightsOn(mixed);
}
```

**9. Wear on a counter.** An electronic counter runs from 0 to `n`, and an engineer wants the total number of 1s in all the numbers it shows. Up to 7 it is 12. For `n` near $10^{15}$ a loop will not do.

*Hint:* look at one switch. In what pattern does it go on and off?

*Solution:* switch `i` is off for $2^i$ numbers and on for the next $2^i$, over and over. The $n + 1$ numbers from 0 to `n` contain a whole number of such cycles, each with $2^i$ ones, and a piece of a cycle at the end, which has ones only as far as it reaches into the second half. Add up over the switches. In JavaScript the total passes $2^{53}$ before `n` does: at $3 \times 10^{14}$ it is still exact, and at $10^{15}$ it is off by 16.

### Python
```python
def switches_worn(n):
    total, half = 0, 1
    while half <= n:
        blocks, extra = divmod(n + 1, 2 * half)
        total += blocks * half + max(0, extra - half)
        half *= 2
    return total
```

### JavaScript
```javascript
function switchesWorn(n) {
  let total = 0;
  for (let half = 1; half <= n; half *= 2) {
    const blocks = Math.floor((n + 1) / (2 * half));
    const extra = (n + 1) % (2 * half);
    total += blocks * half + Math.max(0, extra - half);
  }
  return total;
}
```

**10. Wired back to front.** A sensor's cable was soldered in reverse, so that bit 0 arrives as bit 31, bit 1 as bit 30, and so on. Put a 32-bit reading right.

*Hint:* to reverse a row, reverse each half and swap the halves.

*Solution:* a loop that moves one bit at a time takes 32 rounds. Going in halves takes five: exchange neighbouring bits, then neighbouring pairs, then groups of four, then bytes, then the two halves. Each round is two shifts and two masks and moves all the groups at once.

### Python
```python
def read_backwards(n):
    n = n >> 1 & 0x55555555 | (n & 0x55555555) << 1
    n = n >> 2 & 0x33333333 | (n & 0x33333333) << 2
    n = n >> 4 & 0x0F0F0F0F | (n & 0x0F0F0F0F) << 4
    n = n >> 8 & 0x00FF00FF | (n & 0x00FF00FF) << 8
    return (n >> 16 | n << 16) & 0xFFFFFFFF
```

### JavaScript
```javascript
function readBackwards(n) {
  n = ((n >>> 1) & 0x55555555) | ((n & 0x55555555) << 1);
  n = ((n >>> 2) & 0x33333333) | ((n & 0x33333333) << 2);
  n = ((n >>> 4) & 0x0f0f0f0f) | ((n & 0x0f0f0f0f) << 4);
  n = ((n >>> 8) & 0x00ff00ff) | ((n & 0x00ff00ff) << 8);
  return ((n >>> 16) | (n << 16)) >>> 0;
}
```

**11. All settings with the same number lit.** List, in increasing order, every setting of `lamps` lamps with exactly `lit` of them on, without going through the others. For 5 lamps and 3 lit it begins 7, 11, 13, 14, 19.

*Hint:* from `01011`, what is the next larger number with three 1s?

*Solution:* to grow as little as possible, take the lowest block of neighbouring 1s, move its top 1 one place up, and push the rest of the block down to the right end. Adding the lowest 1 to the number does the first part, as the carry runs through the block: `01011 + 1 = 01100`. The 1s that vanished on the way, less one, are the ones to put back at the bottom. The exclusive or of old and new marks the block together with its new place, and dividing by the lowest 1 and shifting by two leaves just the ones wanted. Here `01011 ^ 01100` is `00111`, which shifts down to `1`, and the next setting is `01101`. Known as *Gosper's hack*, it is the quick way to run through all teams of a given size. The JavaScript version is good for up to 30 lamps. With 31 a setting can reach the sign bit, and the loop would never end, so the function refuses.

### Python
```python
def same_number_lit(lamps, lit):
    if lit <= 0 or lit > lamps:
        return [0] if lit == 0 else []
    settings, setting = [], (1 << lit) - 1
    while setting < 1 << lamps:
        settings.append(setting)
        low = setting & -setting
        carried = setting + low
        setting = carried | (setting ^ carried) // low >> 2
    return settings
```

### JavaScript
```javascript
function sameNumberLit(lamps, lit) {
  if (lamps > 30) throw new RangeError("more than 30 lamps do not fit in 32-bit numbers");
  if (lit <= 0 || lit > lamps) return lit === 0 ? [0] : [];
  const settings = [];
  let setting = 2 ** lit - 1;
  while (setting < 2 ** lamps) {
    settings.push(setting);
    const low = setting & -setting;
    const carried = setting + low;
    setting = carried | (((setting ^ carried) / low) >> 2);
  }
  return settings;
}
```

**12. One weight of each kind.** A market trader has a balance with two pans and weights of 1, 3, 9, 27 and so on, one of each. Any whole number of pounds can be weighed if weights may also go in the pan *with* the goods. How for 47?

*Hint:* write the number in base 3, and do something about the 2s.

*Solution:* a 1 in base 3 means the weight goes in the opposite pan. A 2 is the same as 3 − 1: put one weight beside the goods and carry one to the next place. For 47: 1, 9 and 27 beside the goods, 3 and 81 opposite, and 47 + 37 = 84 on both sides. Rounding with `(goods + 1) // 3` does the carrying in all three cases.

### Python
```python
def two_pans(goods):
    beside, opposite, weight = [], [], 1
    while goods > 0:
        if goods % 3 == 1:
            opposite.append(weight)
        elif goods % 3 == 2:
            beside.append(weight)
        goods = (goods + 1) // 3
        weight *= 3
    return beside, opposite
```

### JavaScript
```javascript
function twoPans(goods) {
  const beside = [];
  const opposite = [];
  for (let weight = 1; goods > 0; weight *= 3) {
    if (goods % 3 === 1) opposite.push(weight);
    else if (goods % 3 === 2) beside.push(weight);
    goods = Math.floor((goods + 1) / 3);
  }
  return [beside, opposite];
}
```

**13. How often does it divide?** A gallery can hang 100 different pictures in $100!$ orders. How many times can that number be divided by 12 without a remainder?

*Hint:* 12 is $2^2 \times 3$. Count the 2s and the 3s in $100!$ separately.

*Solution:* among 1 to 100, 50 numbers are divisible by 2, 25 of them a second time, then 12, 6, 3 and 1, which makes 97 factors of 2. In the same way there are 33 + 11 + 3 + 1 = 48 factors of 3. Each 12 uses two 2s and one 3, so the 2s last for 48 divisions and the 3s for 48 as well. The answer is 48. For the zeros at the end of a factorial, ask about 10: only the 5s matter, and $100!$ ends in 24 zeros. A divisor of 1 divides for ever, and the function returns nothing.

### Python
```python
def prime_parts(n):
    parts, p = [], 2
    while p * p <= n:
        times = 0
        while n % p == 0:
            n //= p
            times += 1
        if times:
            parts.append((p, times))
        p += 1
    if n > 1:
        parts.append((n, 1))
    return parts


def times_divisible(pictures, divisor):
    answers = []
    for p, needed in prime_parts(divisor):
        found, left = 0, pictures
        while left:
            left //= p
            found += left
        answers.append(found // needed)
    return min(answers, default=None)
```

### JavaScript
```javascript
function primeParts(n) {
  const parts = [];
  for (let p = 2; p * p <= n; p++) {
    let times = 0;
    while (n % p === 0) {
      n /= p;
      times++;
    }
    if (times) parts.push([p, times]);
  }
  if (n > 1) parts.push([n, 1]);
  return parts;
}

function timesDivisible(pictures, divisor) {
  let answer = null;
  for (const [p, needed] of primeParts(divisor)) {
    let found = 0;
    for (let left = Math.floor(pictures / p); left > 0; left = Math.floor(left / p)) {
      found += left;
    }
    const whole = Math.floor(found / needed);
    if (answer === null || whole < answer) answer = whole;
  }
  return answer;
}
```

**14. Filling one side of a tape.** A sound archive copies old recordings of 13, 17, 9, 22, 8 and 14 minutes to a tape with 60 minutes a side. Which total comes closest without going over? Trying the longest first gives 22 + 17 + 14 = 53. The best is 60.

*Hint:* going through all subsets costs $n$ steps for each sum. In which order of the subsets does one step do?

*Solution:* the Gray order of Problem 3, where each subset differs from the one before by one recording. Add its length or take it away. The recording to change at step `i` is the lowest 1 of `i`. That is $2^n$ steps in place of $n \cdot 2^n$. When the lengths are small whole numbers, a table of reachable totals, as in Chapter 13, is better still. In JavaScript 30 recordings are the limit, as in Problem 3, and by then the loop is slow in any case.

### Python
```python
def fullest_side(lengths, side):
    playing = total = best = 0
    for step in range(1, 1 << len(lengths)):
        flip = step & -step
        playing ^= flip
        length = lengths[flip.bit_length() - 1]
        total += length if playing & flip else -length
        if best < total <= side:
            best = total
    return best
```

### JavaScript
```javascript
function fullestSide(lengths, side) {
  let playing = 0;
  let total = 0;
  let best = 0;
  for (let step = 1; step < 1 << lengths.length; step++) {
    const flip = step & -step;
    playing ^= flip;
    const length = lengths[31 - Math.clz32(flip)];
    total += playing & flip ? length : -length;
    if (best < total && total <= side) best = total;
  }
  return best;
}
```

**15. At most three stems.** The florists of Problem 13 agree that nobody may take more than three stems in one turn. When does the player to move win now?

*Hint:* with a single bucket, which sizes are lost?

*Solution:* a bucket of 4 is lost: whatever you take, 1, 2 or 3, the other takes the rest. So are 8, 12 and all multiples of 4. A single bucket therefore counts for its remainder modulo 4, and with several buckets the exclusive or of the *remainders* decides. For 5, 9 and 14 the remainders are 1, 1 and 2, whose exclusive or is 2, so the player to move wins by taking two from the 14. If a player adds to a remainder by taking from a bucket, say from 4 to 1, the other can restore it by completing the four. In general, with at most `k` stems a turn, use the remainder modulo `k + 1`.

**16. Primes in a narrow band.** List the primes between $10^{12}$ and $10^{12} + 200$. A sieve up to a million million does not fit in memory.

*Hint:* a number up to $10^{12} + 200$ that is not prime has a prime factor no larger than its square root.

*Solution:* sieve the small primes up to a million first. Then keep an array only for the band, and let each small prime cross out its multiples there, starting from the first one in the band or from its own square, whichever is larger. There are ten primes in this band, the first of them 1,000,000,000,039. The memory is the width of the band plus the square root of its upper end.

### Python
```python
import math


def primes_between(low, high):
    low = max(low, 2)
    if high < low:
        return []
    is_prime = [True] * (high - low + 1)
    for p in primes_up_to(math.isqrt(high)):
        first = max(p * p, -(-low // p) * p)
        for multiple in range(first, high + 1, p):
            is_prime[multiple - low] = False
    return [low + i for i, prime in enumerate(is_prime) if prime]
```

### JavaScript
```javascript
function primesBetween(low, high) {
  const start = Math.max(low, 2);
  if (high < start) return [];
  const isPrime = new Array(high - start + 1).fill(true);
  for (const p of primesUpTo(Math.floor(Math.sqrt(high)) + 1)) {
    const first = Math.max(p * p, Math.ceil(start / p) * p);
    for (let multiple = first; multiple <= high; multiple += p) isPrime[multiple - start] = false;
  }
  const primes = [];
  isPrime.forEach((prime, i) => {
    if (prime) primes.push(start + i);
  });
  return primes;
}
```

**17. Is it prime, without looking for a factor?** Dividing up to the square root of a 15-digit number takes some 30 million steps. Decide with about a thousand multiplications.

*Hint:* for a prime $p$, $a^{p-1}$ leaves 1. And the only numbers whose square leaves 1 are 1 and $p - 1$.

*Solution:* the first half of the hint alone is not enough. $561 = 3 \times 11 \times 17$, and yet $2^{560}$ leaves 1. The second half catches it. Write 560 as $35 \times 2^4$ and square step by step: $2^{35}$ leaves 263, then come 166, 67 and 1. So 67 is a number other than 1 and 560 whose square leaves 1, which cannot happen modulo a prime. The test tries this with several bases, called *witnesses*. A single witness can be fooled: 2 lets $2{,}047 = 23 \times 89$ through. With the first twelve primes as witnesses, 2 to 37, it has been proved that nothing below $3.18 \times 10^{23}$ gets through. The test is named after Gary Miller and Michael Rabin.

### Python
```python
def surely_prime(n):
    witnesses = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37]
    if n < 2 or any(n % w == 0 for w in witnesses):
        return n in witnesses
    odd, halvings = n - 1, 0
    while odd % 2 == 0:
        odd //= 2
        halvings += 1
    for witness in witnesses:
        x = power_mod(witness, odd, n)
        if x == 1 or x == n - 1:
            continue
        for _ in range(halvings - 1):
            x = power_mod(x, 2, n)
            if x == n - 1:
                break
        else:
            return False
    return True
```

### JavaScript
```javascript
function surelyPrime(n) {
  const witnesses = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37];
  if (n < 2 || witnesses.some((w) => n % w === 0)) return witnesses.includes(n);
  let odd = n - 1;
  let halvings = 0;
  while (odd % 2 === 0) {
    odd /= 2;
    halvings++;
  }
  return witnesses.every((witness) => {
    let x = powerMod(witness, odd, n);
    if (x === 1 || x === n - 1) return true;
    for (let i = 1; i < halvings; i++) {
      x = powerMod(x, 2, n);
      if (x === n - 1) return true;
    }
    return false;
  });
}
```

The JavaScript version is good for numbers below $2^{53}$, because `powerMod` returns an ordinary number. The Python version is good up to the bound above. When the answer is "not prime", you know that without knowing a single factor.

**18. When do the decimals repeat?** 1/7 is 0.142857142857…, a block of 6 digits over and over. 1/12 is 0.08333…, a block of one digit after a short beginning, and 1/8 is 0.125 and stops. How long is the block for 1/`parts`?

*Hint:* do the long division by hand. What do you carry from one digit to the next?

*Solution:* only the remainder. Each step multiplies it by 10, writes down a digit and keeps what is left, so the digits begin to repeat when a remainder comes back. Factors of 2 and 5 only delay the start: remove them. What remains has no factor in common with 10, so multiplying by 10 can be undone, and the first remainder to return is the one we started with, 1. The length is therefore the smallest power of 10 that leaves 1. It is smaller than `parts`, since there are no more remainders than that. For a prime other than 2 and 5 it divides `parts` − 1, by the theorem of Fermat used in Problem 18. Among all denominators below 1,000 the longest block belongs to 983, with 982 digits.

### Python
```python
def repeat_length(parts):
    if parts < 1:
        return None
    for factor in (2, 5):
        while parts % factor == 0:
            parts //= factor
    if parts == 1:
        return 0
    remainder, length = 10 % parts, 1
    while remainder != 1:
        remainder = remainder * 10 % parts
        length += 1
    return length
```

### JavaScript
```javascript
function repeatLength(parts) {
  if (parts < 1) return null;
  for (const factor of [2, 5]) {
    while (parts % factor === 0) parts /= factor;
  }
  if (parts === 1) return 0;
  let remainder = 10 % parts;
  let length = 1;
  while (remainder !== 1) {
    remainder = (remainder * 10) % parts;
    length += 1;
  }
  return length;
}
```

**19. Which slips does a check digit catch?** The number under a shop barcode has 13 digits, and the last is computed from the others. Counted from the right, the twelve data digits get the weights 3, 1, 3, 1 and so on, and the check digit brings the weighted sum up to a multiple of 10. For `400638133393` the sum is 89, so the check digit is 1. Does the check catch every single wrong digit? Every swap of two neighbours?

*Hint:* by how much does each slip change the sum? When is that a multiple of 10?

*Solution:* a digit that is wrong by `d`, from 1 to 9, changes the sum by `d` or by `3d`. Neither is a multiple of 10, because 3 has no factor in common with 10. So every single wrong digit is caught, and a weight of 2 or 5 in place of the 3 would have let some through. Swapping neighbours `a` and `b` changes the sum by twice their difference, and that is a multiple of 10 when they differ by 5. In the number above, the 3 and the 8 in the middle can change places: `400683133393` has the check digit 1 as well. The method can report an error but not mend it. For that you need more than one check, as in Problem 11.

### Python
```python
def check_digit(digits):
    total = 0
    for place, digit in enumerate(reversed(digits)):
        weight = 3 if place % 2 == 0 else 1
        total += weight * int(digit)
    return -total % 10
```

### JavaScript
```javascript
function checkDigit(digits) {
  let total = 0;
  [...digits].reverse().forEach((digit, place) => {
    const weight = place % 2 === 0 ? 3 : 1;
    total += weight * Number(digit);
  });
  return (10 - (total % 10)) % 10;
}
```

**20. Orders that cannot be packed.** A baker sells rolls in bags of 5 and bags of 8, and never opens a bag. Orders of 13 or 21 are easy and 27 is impossible. Is there a largest impossible order?

*Hint:* sort the orders by their remainder after division by 5. Which is the first in each group that can be packed?

*Solution:* within a group, once one order can be packed, all later ones can, by adding bags of 5. The groups can only be reached with bags of 8: none, one, two, three or four of them give 0, 8, 16, 24 and 32, whose remainders are 0, 3, 1, 4 and 2. All five groups are covered, because 5 and 8 have no common factor. The last group to start is the one of 32, so the largest impossible order is one step of 5 before it: 27. In general it is $ab - a - b$, and half of the numbers from 1 to $(a - 1)(b - 1)$ are impossible, here 14 of 28. The result is often credited to James Joseph Sylvester, who wrote about it in the 1880s. With bags of 6 and 9 there is no largest one, since every packable order is a multiple of 3.

## Summary

A whole number is a row of switches, and a handful of moves cover most bit questions: test, set, clear and flip a bit, clear the lowest set bit with `n & (n - 1)`, and keep it with `n & -n`. Since `&`, `|` and `^` treat every switch separately, a hard question about numbers can often be asked about a single switch first.

Exclusive or undoes itself. That finds one or two unmatched numbers in constant memory, compares any two boundaries of a running total, points at the misread flag in a row, reduces a board of buttons to its essentials, and decides a game of buckets. Counting modulo 3 takes over when things come in threes. For the largest exclusive or, decide from the top bit down; for the smallest, sort.

A number can also stand for a set. Counting from 0 to $2^n - 1$ lists every subset, a Gray code does it one change at a time, and `(s - 1) & set` lists the subsets of a set. Tables over sets take $n \cdot 2^n$ steps when one item is added at a time and about $3^n$ when a whole group is. Subsets with alternating signs count the things that avoid every condition.

On the arithmetic side, Euclid's method finds common divisors in about two steps for each decimal digit. Run with notes, it also finds inverses, plans with two step sizes, and the moment at which two rhythms meet. Square and multiply raises numbers to huge powers in one step per bit, and tables as well as numbers. Remainders survive adding, subtracting and multiplying; to divide, multiply by an inverse, and never compare.

Above all, know your language. Python's integers are unlimited and its negative numbers have no top bit. JavaScript's bit operators work on 32 bits and its numbers are exact only to $2^{53}$, so `BigInt` is the safe choice whenever values may grow.
