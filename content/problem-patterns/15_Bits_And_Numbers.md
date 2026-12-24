# 15. Bits and Numbers

A whole number is also a row of switches. Now and then that second view turns a long solution into a couple of lines.

The thirteen written as `1101` in binary is three switches on and one off, and a computer can test, flip or combine all of them in a single step. That makes some questions surprisingly cheap: finding the one ticket without a partner among a million needs no extra memory, and listing every choice of toppings is a loop over plain numbers. The second half of the chapter turns to arithmetic itself: common multiples, huge powers, and how to stay within the limits of the numbers a language can hold. Seven problems cover the tricks that come up most in interviews, and each one says when the trick is worth it and when a plainer method is better.

## When it fits

| What the statement says | What it suggests |
| --- | --- |
| "every item appears twice except one", "pairs cancel" | Exclusive or |
| "how many 1 bits", "in how many positions do two codes differ" | Counting set bits |
| "every subset", "every combination", with at most about 20 items | Whole numbers as sets |
| "is it a power of two", "the lowest set bit" | `n & (n - 1)` and `n & -n` |
| "together again", "every `a` and every `b`", "in lowest terms" | Greatest common divisor |
| "modulo 1,000,000,007", "the last digits of a huge power" | Modular arithmetic and fast powers |
| "assign up to 15 people to 15 tasks", "visit every stop once" | A table indexed by subsets |

One signal points away. If a bit trick only saves a little memory on a small input, a set or a map is clearer, and clear code is worth more in an interview than a clever line. Use bits when they change the complexity or when the question demands constant memory.

## How a number is stored

A whole number in binary is a sum of powers of two, one for each switch that is on. `1101` is $8 + 4 + 0 + 1 = 13$. Switch `i`, counting from 0 on the right, is worth $2^i$. A *bit* is one switch, and the switch worth $2^0$ is the *lowest* bit.

Negative numbers use *two's complement*: to negate a number, flip every bit and add 1. In eight bits, 13 is `00001101` and −13 is `11110011`. The leftmost bit then says whether the number is negative, and ordinary binary addition works for negative numbers without any special case. One consequence is used again and again below: `-n` has the same lowest set bit as `n`, and every bit above it flipped.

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

## The useful moves

| Goal | Expression |
| --- | --- |
| Is switch `i` on? | `(n >> i) & 1` |
| Turn switch `i` on | `n \| (1 << i)` |
| Turn switch `i` off | `n & ~(1 << i)` |
| Flip switch `i` | `n ^ (1 << i)` |
| Turn off the lowest switch that is on | `n & (n - 1)` |
| Keep only the lowest switch that is on | `n & -n` |
| Is `n` a power of two? | `n > 0` and `n & (n - 1) == 0` |

In JavaScript these operators work on 32-bit signed integers. Use `BigInt` for anything larger.

Operator precedence is a trap. In JavaScript, as in C and Java, `===` binds tighter than `&`, so `n & 1 === 0` means `n & (1 === 0)`, which is always 0. Python's rules are the other way round, so the same line works there, which makes the bug easy to carry from one language to the other. Put brackets around every bit expression that meets a comparison.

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

A set would work too, but it needs $O(n)$ memory and this needs $O(1)$.

**Complexity.** $O(n)$ time, one operation per number, and $O(1)$ extra space.

**Edge cases.** A list with only the lost ticket returns it. An empty list returns 0, which is indistinguishable from a lost ticket numbered 0, so check for emptiness first if 0 is a valid ticket. If a number appears three times, two copies cancel and one remains, so the method finds "the number that appears an odd number of times", which is not always the question. In JavaScript the numbers must fit in 32 bits: ticket 4,294,967,297 is quietly treated as 1.

## Problem 2: Counting the lights that are on

A theatre's lighting desk stores which of its spotlights are on as one number, switch `i` for spotlight `i`. How many spotlights are on? Then, for a report, list the count for every setting from 0 to `n`.

The setting 44 is `101100` in binary, so 3 spotlights are on.

**The slow way.** Check every bit position: $O(w)$ for a number of $w$ bits. That is already fast, 32 steps for a 32-bit number, but there is a neater method whose cost depends on how many lights are on, not how many exist.

**The insight.** Subtracting 1 from a number turns its lowest 1 bit into 0 and every 0 below it into 1. The bits above stay the same. So `n & (n - 1)` keeps the bits above and clears the lowest 1, as Figure 1 shows. Repeat until nothing is left, and count the steps.

![44, 43 and 44 AND 43 in binary, showing the lowest set bit cleared](15-clear-lowest.svg)
<p align="center">Figure 1: Subtracting 1 flips the lowest 1 and the 0s below it; AND keeps only the bits above, so the lowest light goes out</p>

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

**Complexity.** Both are $O(2^n)$ entries; `all_choices` also spends $O(n)$ building each list, so $O(n \cdot 2^n)$ in all.

**Edge cases.** No options give one choice, the empty one. In JavaScript, `1 << options.length` breaks at 31 options, where it turns negative, and at 32, where it becomes 1. Nobody should list $2^{31}$ subsets anyway, but a loop that silently runs once, or not at all, is a nasty way to find out.

## Problem 4: Two lost tickets

At the end of a busy night, two coat check tickets have no stubs. Given all the numbers, which two are unmatched? They are different numbers, and every other number appears exactly twice.

With numbers `[6, 9, 3, 6, 13, 3]`, the unmatched tickets are 9 and 13.

**The slow way.** A set or a count of each number: $O(n)$ time, $O(n)$ memory. Sorting first and scanning for lonely numbers: $O(n \log n)$ time.

**The insight.** Combining everything with exclusive or leaves `a ^ b`, the two lost numbers mixed together. That alone cannot be unmixed. But `a ^ b` is not 0, because `a` and `b` differ, so it has at least one bit set, and at that bit `a` and `b` disagree. Split all the numbers into two groups by that bit. `a` lands in one group and `b` in the other, and every pair lands together in one group or the other. Each group is now Problem 1.

The lowest set bit is the easiest to use: `both & -both` keeps exactly that bit, by the two's complement rule above.

![The six numbers split into two groups by bit 2, each group combining to one lost ticket](15-xor-split.svg)
<p align="center">Figure 2: 9 ^ 13 is 0100, so bit 2 separates the lost tickets; each group's pairs cancel and leave one ticket</p>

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

## Problem 5: Shrink the numbers

Two lights blink every `a` and `b` seconds. They blink together every $ab / g$ seconds, where $g$ is the largest number that divides both. Euclid's method finds $g$ by replacing the larger number with a remainder until nothing is left.

Beacons on two masts blink every 252 and 198 seconds. They blink together every 2,772 seconds, 46 minutes and 12 seconds.

**The slow way.** Count up through multiples of `a` until one is also a multiple of `b`. That can take `b` steps: for periods of a million and 999,999 seconds, nearly a million.

**The insight.** The *greatest common divisor* $g$ of two numbers divides their difference, and therefore also the remainder when one is divided by the other. So $\gcd(a, b) = \gcd(b, a \bmod b)$, and the numbers shrink fast: the larger one at least halves every two steps. The *least common multiple*, when they blink together, is then $ab / g$, because $a$ and $b$ share exactly the factor $g$, and counting it twice would overshoot.

| `x` | `y` | `x % y` |
| --- | --- | --- |
| 252 | 198 | 54 |
| 198 | 54 | 36 |
| 54 | 36 | 18 |
| 36 | 18 | 0 |
| 18 | 0 | stop: the divisor is 18 |

Then $252 / 18 \times 198 = 14 \times 198 = 2{,}772$.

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
<p align="center">Figure 3: 13 is 1101 in binary, so the answer is the product of the squares under the 1 bits, all modulo 1,000</p>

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

**Edge cases.** An exponent of 0 gives 1, except that `1 % modulus` makes it 0 when the modulus is 1, since every number leaves remainder 0 then. A negative base is made non-negative first; JavaScript's `%` keeps the sign of the number being divided, which is why the code adds `m` before the second `%`. Negative exponents need a modular inverse, which exists only when the base and modulus share no factor; this function does not handle them.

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

**Edge cases.** No traders cost 0. The same table answers related questions with small changes: more stalls than traders (stop when `k` traders are placed), or a ban on some trader-stall pairs (give those an infinite cost, and an infinite answer means no valid plan). The shortest round trip through every stall is the same idea with a second index in the state, for the stall you are standing at.

## Variations

**Primes up to a limit.** A bus company only gives prime numbers to its night routes. To list the primes up to `n`, the *sieve of Eratosthenes* crosses out multiples. Start at 2. Whenever a number is still uncrossed, it is prime, so cross out its multiples, starting from its square, since smaller multiples were already crossed out by smaller primes. Stop once the square passes `n`.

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

Up to 30 the primes are 2, 3, 5, 7, 11, 13, 17, 19, 23 and 29. The sieve takes $O(n \log \log n)$ time, barely more than linear, against $O(n \sqrt{n})$ for testing each number by trial division.

**Flags in one number.** A booking system can store a room's features, such as step-free, sea view and pets allowed, as bits of one number. "Has all of these features" is `(room & wanted) == wanted`, and "has any of them" is `(room & wanted) != 0`. It is compact and fast, at the cost of readability; in most application code a set of names is the better choice.

**Counting with a remainder.** When counts grow beyond 64 bits, interviews ask for them modulo a prime, usually 1,000,000,007. Addition, subtraction and multiplication can take the remainder at every step without changing the final remainder. Division cannot; it needs a modular inverse, which by Fermat's little theorem is $a^{p-2} \bmod p$ for a prime $p$, computed with Problem 6.

## Common slips

- Forgetting brackets: in JavaScript, `n & 1 === 0` is not `(n & 1) === 0`.
- Assuming JavaScript bit operators work on 53-bit numbers. They cut values to 32 bits first, silently.
- Writing `1 << 32` in JavaScript and getting 1.
- Using `>>` where `>>>` was meant, or the other way round, on negative numbers in JavaScript.
- Looping `while n:` over the bits of a negative Python integer, which never ends.
- Multiplying two large remainders in JavaScript without `BigInt`, which silently loses precision.
- Using exclusive or to find "the one without a partner" when some numbers appear three times.
- Calling a bit trick a win when a set would be clearer and the memory saving does not matter.

## Explaining it in an interview

Say why bits help before writing any: "Exclusive or cancels pairs, and it is order-independent, so the unmatched ticket is whatever is left." Then show one step on a tiny example in binary; interviewers trust a trick much more after seeing `0110 ^ 1011` worked out.

State the language's limits unprompted. In JavaScript, mention the 32-bit operators and `BigInt`; in Python, mention that negative numbers have no fixed width. For number theory, say which identity you rely on: "$\gcd(a, b) = \gcd(b, a \bmod b)$" or "$a^{13} = a^8 \cdot a^4 \cdot a$". And for subset tables, give the size: "$2^{15}$ states with 15 choices each is half a million steps."

### Follow-up questions

**What if every number appears three times except one?** Exclusive or no longer cancels. Count, for each bit position, how many numbers have that bit set; take each count modulo 3, and the bits with a remainder of 1 belong to the lonely number. That is $O(32n)$ time and $O(1)$ space.

**How would you check whether a number is a power of four?** It must be a power of two, and its single set bit must be in an even position: `n > 0`, `(n & (n - 1)) == 0`, and `(n & 0x55555555) != 0` for 32-bit numbers, since `0x55555555` has every even bit set.

**Why does Euclid's method finish quickly?** After two steps, the larger number has at least halved: if `y` is at most half of `x`, then `x % y` is less than `y`; otherwise `x % y` is `x - y`, which is less than half of `x`. So the number of steps is at most about twice the number of bits.

**Can fast exponentiation be used for anything besides numbers?** Yes, for anything that can be multiplied associatively. The lantern counts of Chapter 13 move from one length to the next by a fixed 3-by-3 matrix, so raising that matrix to the power $n$ gives the count for $n$ lanterns in $O(\log n)$ matrix multiplications instead of $n$ steps.

**Can you add two numbers without `+`?** Yes, the way a circuit does. `a ^ b` adds each bit without carrying, and `(a & b) << 1` is the carry, moved one place left. Repeat with those two values until the carry is 0. For 13 and 6: `1101 ^ 0110` is `1011` and the carry is `0100 << 1`, which is `1000`; then `1011 ^ 1000` is `0011` with carry `10000`; then `0011 ^ 10000` is `10011`, 19, with no carry left. In Python a negative number makes the carry run forever, because there is no top bit for it to fall off; mask to 32 bits to imitate fixed-width hardware.

**How large can the subset table in Problem 7 grow?** With 20 traders it has about a million entries, each tried with 20 stalls, so 20 million steps, which is fine. At 30 it would be a billion entries, which is not.

## Try it

1. **Check whether a number is a power of two, using one of the moves in the table.**

   *Hint:* a power of two has exactly one bit set.

   *Solution:* `n > 0 and n & (n - 1) == 0`, with brackets in JavaScript: `n > 0 && (n & (n - 1)) === 0`. Clearing the lowest bit of a number with one bit leaves 0. The `n > 0` check matters, because 0 also gives 0, and in JavaScript $-2^{31}$ is a single set bit too.

2. **The numbers from 0 to `n` are in a list with one missing. Find it without sorting or using extra memory.**

   *Hint:* every number from 0 to `n` should appear once; pair each with its expected value.

   *Solution:* combine with exclusive or every number from 0 to `n` and every number in the list. Every present number appears twice and cancels; the missing one appears once. With the list `[3, 0, 1]`, `n` is 3, and $0 \oplus 1 \oplus 2 \oplus 3 \oplus 3 \oplus 0 \oplus 1 = 2$. Subtracting the list's sum from $n(n + 1)/2$ also works in Python; in JavaScript it is fine until the sum passes $2^{53}$, while exclusive or never grows.

3. **How different are two codes?** Two 32-bit access codes are compared by how many bits differ. Count them.

   *Hint:* which bits does exclusive or keep?

   *Solution:* `lights_on(a ^ b)`. Exclusive or sets exactly the bits where the codes differ, and Problem 2 counts them. For 44 (`101100`) and 37 (`100101`) the result is `001001`, so 2 bits differ.

4. **Tiling a floor.** A hall is 360 cm by 225 cm. What is the largest square tile that covers it exactly, without cutting, and how many are needed?

   *Hint:* the side of the tile must divide both lengths.

   *Solution:* the side is $\gcd(360, 225) = 45$ cm: 360 % 225 is 135, 225 % 135 is 90, 135 % 90 is 45 and 90 % 45 is 0. The floor takes $8 \times 5 = 40$ tiles.

5. **Weekday in a long time.** Today is Wednesday. What day is it in $10^{18}$ days?

   *Hint:* only the remainder after dividing by 7 matters.

   *Solution:* $10^{18} \bmod 7$ is `power_mod(10, 18, 7)`, which is 1, since $10 \equiv 3$ and $3^6 \equiv 1 \pmod 7$, and 18 is a multiple of 6. So it is one day after Wednesday: Thursday. Working with remainders from the start matters in JavaScript, where numbers near $10^{18}$ are spaced 128 apart, so arithmetic at that size can lose exactly the digits a remainder depends on.

## Summary

A whole number is a row of switches, and a handful of moves cover most bit questions: test, set, clear and flip a bit, clear the lowest set bit with `n & (n - 1)`, and keep it with `n & -n`. Exclusive or cancels pairs, which finds one or even two unmatched numbers in constant memory. Counting from 0 to $2^n - 1$ lists every subset, and a Gray code does it one change at a time. A number can also stand for a set in a dynamic programming table, which turns $n!$ assignments into $n \cdot 2^n$ steps.

On the arithmetic side, Euclid's method finds common divisors in a logarithmic number of steps, and the least common multiple follows from it. Square and multiply raises numbers to huge powers in one step per bit, taking remainders as it goes. Above all, know your language: Python's integers are unlimited, while JavaScript's bit operators work on 32 bits and its numbers are exact only to $2^{53}$, so `BigInt` is the safe choice whenever values may grow.
