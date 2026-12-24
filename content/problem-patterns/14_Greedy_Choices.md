# 14. Greedy Choices

A greedy method takes the option that looks best now and never goes back. When it is right, it is short and fast. When it is wrong, it still gives an answer, which makes the mistake easy to miss.

Greedy methods usually sort the input once and then make one pass, so they run in $O(n \log n)$ time, often with $O(1)$ extra space. A dynamic programming table for the same problem, where one exists, might be $O(n^2)$ or worse. The price of that speed is a proof: a greedy rule is only as good as the argument that it can never paint itself into a corner. The code in this chapter is short. Most of the pages are about the arguments, about how to find the right rule when three sensible ones disagree, and about how to catch the ones that are wrong.

## How to read this chapter

There are eighteen worked problems. The first seven are the classic shapes: sort by end, value per unit, reach in layers, a running balance, earliest deadline, two passes that meet a bound, and joining the two smallest. After Problem 7 comes a section that takes the proofs apart, one condition at a time. Problems 8 to 18 then add one new idea each, and they get harder: rules found by swapping neighbours, building in a clever order, keeping a range open instead of choosing, choices that can be taken back, and a rule that needs to know the future.

**First reading.** Read up to and including Problem 1, then "Test before you trust", then Problems 2, 3, 5 and 7. Do the first four exercises. That is enough to recognise most greedy questions and to defend the rule you pick.

**Second reading.** Read "What breaks each proof" slowly, then Problems 8 to 14 with the listings covered up. Guess the rule, write it down, and look for an input that breaks it before you read on. The debugging clinic belongs here too.

**The night before an interview.** Read the table in "Three ways to know a rule is right", the twelve descriptions in "Which pattern is it?", and the second mock interview, where the candidate starts with a wrong rule and gets out of it.

Problems 15 to 18 and "Where best first always works" are for a third visit. Nothing before them depends on them.

All settings, names, prices and quantities in the problems are invented. The published results mentioned along the way are real.

## When it fits

Greedy methods suit problems where choices are made one after another and an early choice never needs to be undone.

| What the statement says | What it suggests |
| --- | --- |
| "as many as possible", "the most events", "fit the most" | Sort by when each item *finishes*, take what fits |
| "the fewest stops", "the fewest jumps", "the minimum number of" | Go as far as possible before committing |
| "can be split", "any fraction of", "partial amounts allowed" | Take the best value per unit first |
| "deadlines", "due times", "the worst delay" | Sort by deadline |
| "in what order", "the total waiting time" | Swap two neighbours and see which should go first |
| "join", "merge", "combine two at a time", "total cost" | Always combine the two smallest, using a heap |
| "a circular route", "fuel", "budget along the way" | Track a running balance and restart after it goes negative |
| "the first in alphabetical order", "the smallest such number" | Fill the places from the left, checking that the rest can still be done |

Two signals warn against it. If items must be taken whole and they compete for a shared budget, as in the workshops of Chapter 13, Dynamic Programming, a greedy rule usually fails. And if a small change to the input, such as one extra coin value, changes whether the obvious rule works, the problem probably needs a table.

## Three ways to know a rule is right

A greedy rule needs a reason. Three kinds of argument cover nearly every case in interviews.

| Argument | The idea | Used in |
| --- | --- | --- |
| Exchange | Take any best answer that disagrees with the greedy choice. Swap the greedy choice in; the answer gets no worse. | Talks, spices, deadlines, binding, the knife grinder |
| Staying ahead | After each step, the greedy answer is at least as far along as any other answer after the same number of steps. | Relay hops, talks, candles |
| Matching a bound | Show a limit that every valid answer must respect, then show the greedy answer reaches it exactly. | Stickers, weights, coal, trading fleeces |

If you cannot produce one of these, treat the rule as a guess and test it, as the section "Test before you trust" shows.

Most greedy solutions also share one shape:

```text
sort the items by the key the rule depends on
state = empty
for item in that order:
    if item can be added to state without breaking a rule:
        add it
return a summary of state
```

The invariant is what the proof establishes: *after each step, the choices made so far can be extended to a best answer*. In other words, no choice has yet ruled out the optimum. The work is in the sort key; the loop is nearly always this simple.

## Problem 1: The most talks on one stage

A conference has one stage and a list of talks with start and end times. How many can you attend in full?

With talks from 9 to 18, 10 to 13, 12 to 14, 13 to 16, 15 to 17 and 16 to 18 (in hours), the answer is 3: 10 to 13, 13 to 16 and 16 to 18. A talk ending at 13 and one starting at 13 do not clash.

**The slow way.** Try every subset of talks, check it for clashes, and keep the largest that has none. There are $2^n$ subsets: thirty talks give a billion.

**The insight.** Several rules sound sensible:

| Rule | Does it work? |
| --- | --- |
| Take the talk that starts first | No. It might last all day. |
| Take the shortest talk | No. It might sit across two others that fit together. |
| Take the talk that ends first | Yes. |

On the example, "starts first" takes the talk from 9 to 18 and nothing else fits: 1 talk. "Shortest first" takes 12 to 14 and then 15 to 17, which clash with everything left: 2 talks. "Ends first" leaves the stage free as early as possible, which can only help whatever comes next.

| Talk, by end time | Free from | Clash? | Taken | Count |
| --- | --- | --- | --- | --- |
| 10–13 | start of day | no | yes | 1 |
| 12–14 | 13 | starts at 12 | no | 1 |
| 13–16 | 13 | no | yes | 2 |
| 15–17 | 16 | starts at 15 | no | 2 |
| 9–18 | 16 | starts at 9 | no | 2 |
| 16–18 | 16 | no | yes | 3 |

![Six talks drawn as bars on a time line, with the three chosen ones highlighted](14-talks-timeline.svg)
<p align="center">Figure 1: Sorting by end time and taking every talk that fits chooses three talks; each choice leaves the stage free as early as possible</p>

### Python
```python
def most_talks(talks):
    count, free_from = 0, float("-inf")
    for start, end in sorted(talks, key=lambda talk: (talk[1], talk[0])):
        if start >= free_from:
            count += 1
            free_from = end
    return count
```

### JavaScript
```javascript
function mostTalks(talks) {
  let count = 0;
  let freeFrom = -Infinity;
  for (const [start, end] of [...talks].sort((a, b) => a[1] - b[1] || a[0] - b[0])) {
    if (start >= freeFrom) {
      count++;
      freeFrom = end;
    }
  }
  return count;
}
```

**Complexity.** $O(n \log n)$ for the sort and $O(n)$ for the pass. The JavaScript copies the list with `[...talks]` before sorting, because `sort` changes the array in place and the caller may not expect that.

**Edge cases.** No talks give 0. Whether a talk ending at 13 clashes with one starting at 13 is a decision; here they do not, which is why the test is `>=`. That decision has a consequence for a talk of zero length, such as an announcement from 13 to 13: it fits *after* a talk from 11 to 13 and *before* one from 13 to 14. If the two talks ending at 13 were sorted with the announcement first, it would be taken first and block the talk from 11 to 13. Breaking ties in end time by start time puts the announcement last among them, which is why the sort key has two parts.
### Prove it with a swap

Take any best schedule and look at its first talk. Replace that talk with the one that ends earliest overall. The replacement ends no later, so it cannot clash with anything that follows, and the schedule is just as long. So some best schedule starts with the greedy choice. The same argument then applies to the rest of the day.

This is called an exchange argument. The same proof can be phrased as *staying ahead*. Number the greedy talks $g_1, g_2, \ldots$ and the talks of any other valid schedule $o_1, o_2, \ldots$, both in time order. By induction, $g_k$ ends no later than $o_k$: true for $k = 1$ by the rule, and if $g_{k-1}$ ends no later than $o_{k-1}$, then $o_k$ was still available to the greedy method when it chose $g_k$, so $g_k$ ends no later than $o_k$. If the other schedule had more talks, its extra talk would also have been available to the greedy method, which would have taken it. So no schedule is longer.

## Test before you trust

Pay 6 using as few coins as possible, with coins worth 1, 3 and 4. Taking the largest coin first gives 4, 1, 1, which is three coins. The best answer is 3 and 3.

Taking the 4 left a remainder that was awkward to pay. When an early choice can spoil a later one like this, use dynamic programming. Chapter 13 solves this exact case with a table of the fewest tokens for every amount.

Try the exchange argument here and you can watch it break. Suppose a best payment does not include the largest coin that fits. Can we swap one in? Only if some group of the smaller coins in the payment adds up to exactly 4, and with coins of 3 and 3 there is no such group. For everyday coin systems, such as 1, 2, 5, 10, 20, 50, 100 and 200, the swap always works, and largest first is optimal. Such systems are called *canonical*. Whether a given system is canonical is exactly the kind of question a test can settle:

1. Write the slow version that tries everything.
2. Run both versions on thousands of tiny random inputs.
3. If they ever disagree, you have a small counterexample to study.

A few minutes of this is often quicker than arguing about whether a rule is right.

The function below does steps 2 and 3. It takes the fast rule, the slow version and a function that makes one random input, and returns the first input on which they disagree, or nothing.

### Python
```python
import random


def first_disagreement(fast, slow, make_case, trials=10_000, seed=1):
    rng = random.Random(seed)
    for _ in range(trials):
        example = make_case(rng)
        if fast(*example) != slow(*example):
            return example
    return None
```

### JavaScript
```javascript
function firstDisagreement(fast, slow, makeCase, trials = 10000) {
  for (let t = 0; t < trials; t++) {
    const example = makeCase(Math.random);
    if (JSON.stringify(fast(...example)) !== JSON.stringify(slow(...example))) return example;
  }
  return null;
}
```

Give the generator small sizes, such as three to six talks with times between 0 and 10. Small counterexamples are easy to study, and a rule that is wrong is nearly always wrong on some small input. Pitting "shortest talk first" against a brute force over all subsets finds a counterexample within a few hundred trials.

### Coins can be checked completely

Coin systems can be checked exhaustively instead of randomly, because there is only one input per amount. The next function returns the smallest amount where largest first uses more coins than the best, or nothing if there is none up to a limit. It assumes a coin worth 1, so every amount can be paid.

#### Python
```python
def largest_first_fails_at(coins, limit):
    fewest = [0]
    largest_first = sorted(coins, reverse=True)
    for amount in range(1, limit + 1):
        best = min((fewest[amount - c] + 1 for c in coins if c <= amount), default=float("inf"))
        fewest.append(best)
        left, used = amount, 0
        for coin in largest_first:
            used += left // coin
            left %= coin
        if (used if left == 0 else float("inf")) != best:
            return amount
    return None
```

#### JavaScript
```javascript
function largestFirstFailsAt(coins, limit) {
  const fewest = [0];
  const largestFirst = [...coins].sort((a, b) => b - a);
  for (let amount = 1; amount <= limit; amount++) {
    let best = Infinity;
    for (const c of coins) if (c <= amount) best = Math.min(best, fewest[amount - c] + 1);
    fewest.push(best);
    let left = amount;
    let used = 0;
    for (const coin of largestFirst) {
      used += Math.floor(left / coin);
      left %= coin;
    }
    if ((left === 0 ? used : Infinity) !== best) return amount;
  }
  return null;
}
```

| Coins | First failure | Largest first | Best |
| --- | --- | --- | --- |
| 1, 3, 4 | 6 | 4 + 1 + 1 | 3 + 3 |
| 1, 4, 5 | 8 | 5 + 1 + 1 + 1 | 4 + 4 |
| 1, 7, 10 | 14 | 10 + 1 + 1 + 1 + 1 | 7 + 7 |
| 1, 10, 25 | 30 | 25 + five 1s | 10 + 10 + 10 |
| 1, 2, 5, 10, 20, 50, 100, 200 | none | | |

How far must you check? Dexter Kozen and Shmuel Zaks proved in 1994 that if largest first ever fails, it fails on some amount smaller than the sum of the two largest coins. So a limit of that sum settles the question for good.

### How often is a wrong rule wrong?

Finding a counterexample tells you a rule is wrong. It is just as useful to know how *easily* you would have found it, because that tells you how far to trust a test that finds nothing. So here are three wrong rules for Problem 1, measured. The first function runs any "sort by this key, take what fits" rule, the second tries every set of talks, and the third counts the random cases on which two methods disagree.

#### Python
```python
def talks_in_order(talks, key):
    taken = []
    for start, end in sorted(talks, key=key):
        if all(end <= other_start or other_end <= start for other_start, other_end in taken):
            taken.append((start, end))
    return len(taken)


def most_talks_slowly(talks):
    def search(i, taken):
        if i == len(talks):
            return len(taken)
        best = search(i + 1, taken)
        start, end = talks[i]
        if all(end <= a or b <= start for a, b in taken):
            best = max(best, search(i + 1, taken + [(start, end)]))
        return best

    return search(0, [])


def count_disagreements(fast, slow, make_case, trials=2_000, seed=1):
    rng = random.Random(seed)
    wrong = 0
    for _ in range(trials):
        example = make_case(rng)
        wrong += fast(*example) != slow(*example)
    return wrong
```

#### JavaScript
```javascript
function talksInOrder(talks, key) {
  const taken = [];
  for (const [start, end] of [...talks].sort((a, b) => key(a) - key(b))) {
    if (taken.every(([otherStart, otherEnd]) => end <= otherStart || otherEnd <= start)) {
      taken.push([start, end]);
    }
  }
  return taken.length;
}

function mostTalksSlowly(talks) {
  function search(i, taken) {
    if (i === talks.length) return taken.length;
    let best = search(i + 1, taken);
    const [start, end] = talks[i];
    if (taken.every(([a, b]) => end <= a || b <= start)) {
      best = Math.max(best, search(i + 1, [...taken, [start, end]]));
    }
    return best;
  }
  return search(0, []);
}

function countDisagreements(fast, slow, makeCase, trials = 2000) {
  let wrong = 0;
  for (let t = 0; t < trials; t++) {
    const example = makeCase(Math.random);
    if (JSON.stringify(fast(...example)) !== JSON.stringify(slow(...example))) wrong++;
  }
  return wrong;
}
```

The new rule among the three is the cleverest: take the talk that clashes with the *fewest* others, since it does the least harm. Each figure in the table comes from 4,000 random days of whole-hour talks, starting between 0 and 19, lasting one to six hours, and cut off at hour 20.

| Talks in the day | Starts first is wrong | Shortest first is wrong | Fewest clashes first is wrong |
| --- | --- | --- | --- |
| 3 | 2.1% | 0.4% | never seen |
| 5 | 10.1% | 1.7% | never seen |
| 7 | 21.6% | 2.8% | 0.03% |
| 9 | 32.1% | 3.3% | 0.13% |
| 12 | 50.1% | 4.0% | 0.20% |

![Three curves of how often each wrong rule falls short as the day gets busier](14-wrong-rules.svg)
<p align="center">Figure 2: On random days, starts first fails half the time at twelve talks; fewest clashes first almost never does, and is still wrong</p>

Look at the last column. If you tried "fewest clashes" on five days drawn by hand, you would believe it. If you ran a thousand random days of twelve talks, each has a chance of 0.998 of showing nothing, and $0.998^{1000}$ is about 0.14: one run in seven would report no failure at all. With 4,000 trials that chance drops to about one in three thousand. A useful rule of thumb from statistics: if $N$ random trials show no failure, all you may say with 95% confidence is that the failure rate *on that generator* is below about $3/N$.

"On that generator" matters as much as the number. Spread the same nine talks over a day of 100 hours instead of 20 and few of them touch: starts first fails 4.5% of the time instead of 32.1%, and fewest clashes was not caught once in 4,000 days. A generator should make life crowded. Use few distinct values, so that ties and touching edges are common, and enough items that three or four choices in a row matter.

Here is a day of nine talks on which "fewest clashes" fails however its ties are broken.

![Nine talks as bars on an hour scale, each with its number of clashes, and the four that make the best day](14-nine-talks.svg)
<p align="center">Figure 3: The dashed talk has only two clashes, so the rule takes it, and loses both of the talks it stands between</p>

The best day has four talks. The talk from 3 to 6 clashes with only two others, as few as any, but those two are both in the best day. Taking it leaves room for one talk before and one after: three in all. Counting clashes treats all of them as equally harmful, and they are not.

The table should also shake your faith in the example that comes with a question. On days of three talks, all three wrong rules agree with the right one at least 97 times in a hundred. An example that a rule passes has told you very little.

## Problem 2: Filling a spice bag

A spice merchant has a bag that holds 60 grams and several spices, each with an amount in stock and the price that whole amount would fetch. Any fraction of a spice can be taken. What is the most valuable bag? The prices are invented for the example.

| Spice | Grams in stock | Value of it all | Value per gram |
| --- | --- | --- | --- |
| Saffron | 10 | 60 | 6 |
| Cardamom | 40 | 100 | 2.5 |
| Cinnamon | 30 | 45 | 1.5 |
| Pepper | 50 | 50 | 1 |

The answer is 175: all the saffron (60), all the cardamom (100), and 10 grams of cinnamon (15).

**The slow way.** Without the idea of value per gram, you might try every split of the 60 grams among the four spices, gram by gram: about 300,000 combinations here, and far more for real stock.

**The insight.** A gram is a gram. If the bag holds a gram of a cheaper spice while a dearer one is still on the shelf, swapping that gram raises the value. So fill the bag in order of value per gram, and take part of a spice only when the bag is about to overflow. That swap is the exchange argument, and it works because spices can be split. Problem 6 of Chapter 13 shows the same rule losing 7 places when the workshops it chooses must be run whole.

| Spice | Room before | Grams taken | Value added | Total |
| --- | --- | --- | --- | --- |
| Saffron | 60 | 10 | 60 | 60 |
| Cardamom | 50 | 40 | 100 | 160 |
| Cinnamon | 10 | 10 | 45 × 10 / 30 = 15 | 175 |
| Pepper | 0 | stop | | 175 |

### Python
```python
def spice_bag_value(spices, capacity):
    usable = [spice for spice in spices if spice[0] > 0]
    usable.sort(key=lambda spice: spice[1] / spice[0], reverse=True)
    total, room = 0, capacity
    for grams, value in usable:
        if room <= 0:
            break
        take = min(grams, room)
        total += value * take / grams
        room -= take
    return total
```

### JavaScript
```javascript
function spiceBagValue(spices, capacity) {
  const usable = spices.filter(([grams]) => grams > 0);
  usable.sort((a, b) => b[1] / b[0] - a[1] / a[0]);
  let total = 0;
  let room = capacity;
  for (const [grams, value] of usable) {
    if (room <= 0) break;
    const take = Math.min(grams, room);
    total += (value * take) / grams;
    room -= take;
  }
  return total;
}
```

**Complexity.** $O(n \log n)$ for the sort and $O(n)$ for the pass. A selection method that finds the spice where the bag fills up without a full sort brings this down to $O(n)$ on average, which matters only for very large inputs.

**Edge cases.** A spice with no stock would divide by zero, so it is filtered out first. A bag of size 0, or one larger than all the stock together, needs no special code. The result is a fraction in general; values in money should be kept in whole pence and rounded once at the end.

## Problem 3: Relaying a message along a valley

Radio towers stand in a line along a valley. Tower `i` can send a message up to `reach[i]` towers further along, and a tower with reach 0 can only receive. A message starts at the first tower. What is the fewest number of hops to the last tower? Return nothing if it cannot get there.

With reaches `[2, 0, 3, 1, 0, 2, 1, 0]` the answer is 3: tower 0 to tower 2, then to tower 5, then to tower 7.

**The slow way.** Treat each tower as a point and each possible hop as a link, then search outwards from tower 0 for the shortest path, as in Chapter 11, Graphs. Each tower may have up to `n` links, so this is $O(n^2)$.

**The insight.** The towers reachable within `h` hops always form an unbroken run from tower 0: if tower `j` is reached by a hop from tower `p`, the same hop could have stopped at any tower between them. So keep two numbers: `layer_end`, the furthest tower reachable within the current number of hops, and `furthest`, the furthest tower reachable with one more. Walk along the towers. When you reach `layer_end`, you must hop again, and the new layer ends at `furthest`. If `furthest` has not moved past you at that point, the message is stuck.

This is *staying ahead*: after `h` hops, no route can be further along than `layer_end`, because `layer_end` is the furthest point any tower in the previous layer could reach.

![Eight towers grouped into the blocks reachable in one, two and three hops](14-relay-layers.svg)
<p align="center">Figure 4: Each block is the set of towers reachable in that many hops; the next block ends at the furthest point any tower in the current block can reach</p>

| Tower | Reach | `furthest` after | At `layer_end`? | Hops | New `layer_end` |
| --- | --- | --- | --- | --- | --- |
| 0 | 2 | 2 | yes, 0 | 1 | 2 |
| 1 | 0 | 2 | no | 1 | 2 |
| 2 | 3 | 5 | yes, 2 | 2 | 5 |
| 3 | 1 | 5 | no | 2 | 5 |
| 4 | 0 | 5 | no | 2 | 5 |
| 5 | 2 | 7 | yes, 5 | 3 | 7, the last tower |

### Python
```python
def fewest_hops(reach):
    last = len(reach) - 1
    if last <= 0:
        return 0
    hops = layer_end = furthest = 0
    for tower in range(last):
        furthest = max(furthest, tower + reach[tower])
        if tower == layer_end:
            if furthest <= tower:
                return None
            hops += 1
            layer_end = furthest
            if layer_end >= last:
                return hops
    return None
```

### JavaScript
```javascript
function fewestHops(reach) {
  const last = reach.length - 1;
  if (last <= 0) return 0;
  let hops = 0;
  let layerEnd = 0;
  let furthest = 0;
  for (let tower = 0; tower < last; tower++) {
    furthest = Math.max(furthest, tower + reach[tower]);
    if (tower === layerEnd) {
      if (furthest <= tower) return null;
      hops++;
      layerEnd = furthest;
      if (layerEnd >= last) return hops;
    }
  }
  return null;
}
```

**Complexity.** One pass: $O(n)$ time and $O(1)$ space, against $O(n^2)$ for the general search.

**Edge cases.** A single tower, or none, needs 0 hops. A message stuck behind a tower of reach 0 returns nothing: with reaches `[1, 0, 5]`, tower 1 is reached but cannot send. A reach far beyond the end is fine; the loop stops as soon as the last tower is covered. The final `return None` is never reached for valid input, since the loop always either hops past the end or gets stuck at a layer's end, but it keeps every path through the function explicit.

## Problem 4: Water on a ring railway

A heritage steam railway runs in a loop through `n` stations. At station `i` the engine can take on `water[i]` units, and the run from station `i` to the next one uses `need[i]` units. The tank starts empty. From which station can the engine start and get all the way round? Return the lowest such station, or nothing. The numbers are invented for the example.

With water `[3, 1, 2, 5, 1]` and need `[2, 3, 3, 1, 2]`, the answer is station 3.

**The slow way.** Try each start and simulate the loop: $O(n^2)$.

**The insight.** Two facts make one pass enough. First, if the total water is less than the total need, no start works, and otherwise some start does. Second, if the engine starts at station `s` and first runs dry on the way out of station `i`, then no station between `s` and `i` works as a start either. Each of those stations was reached with a tank holding zero or more, so starting there with an empty tank can only be worse. So the next candidate is `i + 1`, and every station is looked at once.

There is a neat picture behind this. Plot the running balance, water taken minus water used, from station 0 onwards. Starting just after the balance's lowest point always works, because from there it never dips below where it started.

| Station | Water | Need | Change | Running balance | Tank from the current start |
| --- | --- | --- | --- | --- | --- |
| 0 | 3 | 2 | +1 | 1 | 1 (start 0) |
| 1 | 1 | 3 | −2 | −1 | −1: dry, restart at 2 |
| 2 | 2 | 3 | −1 | −2 | −1: dry, restart at 3 |
| 3 | 5 | 1 | +4 | 2 | 4 (start 3) |
| 4 | 1 | 2 | −1 | 1 | 3 |

The total change is +1, so some start works, and the balance is lowest, at −2, just before station 3.

![The running balance around the ring, lowest just before station 3](14-ring-balance.svg)
<p align="center">Figure 5: The running balance dips to its lowest point before station 3; starting there, the tank never falls below empty</p>

### Python
```python
def water_tower_start(water, need):
    if not water or sum(water) < sum(need):
        return None
    start = tank = 0
    for station in range(len(water)):
        tank += water[station] - need[station]
        if tank < 0:
            start, tank = station + 1, 0
    return start
```

### JavaScript
```javascript
function waterTowerStart(water, need) {
  const total = (list) => list.reduce((sum, x) => sum + x, 0);
  if (water.length === 0 || total(water) < total(need)) return null;
  let start = 0;
  let tank = 0;
  for (let station = 0; station < water.length; station++) {
    tank += water[station] - need[station];
    if (tank < 0) {
      start = station + 1;
      tank = 0;
    }
  }
  return start;
}
```

**Complexity.** $O(n)$ time and $O(1)$ space.

**Edge cases.** No stations returns nothing. If water exactly equals need in total, a start exists and the tank arrives back empty. Several stations may work; the code returns the lowest, because every station before its answer was ruled out by running dry. The code never checks the wrap-around part of the journey, from station `n - 1` back to `start`. It does not need to: the total says the whole loop has enough water, and the stretch before `start` was the deficit that the stretch after it has to cover.

## Problem 5: Alterations in the right order

A tailor has a day of alterations, each with a time it takes and a time it is promised by, in hours from opening. She works on one at a time, without breaks. An alteration finished after its promised time is late by the difference. In what order should she work to make the worst lateness as small as possible?

| Alteration | Hours | Promised at |
| --- | --- | --- |
| Coat | 5 | 4 |
| Jacket | 3 | 9 |
| Cuffs | 1 | 10 |
| Dress | 4 | 12 |
| Hem | 2 | 14 |

The best possible worst lateness is 1 hour. The coat cannot be on time whatever she does, since it takes 5 hours and is due at 4.

**The slow way.** Try every order: $n!$ of them, 3.6 million for ten alterations.

**The insight.** Work in order of promised time, earliest first. Two other rules are tempting and both fail here:

| Rule | Order | Worst lateness |
| --- | --- | --- |
| Shortest first | cuffs, hem, jacket, dress, coat | 11 (the coat) |
| Least slack first, promised time minus hours | coat, jacket, dress, cuffs, hem | 3 (the cuffs) |
| Earliest promised first | coat, jacket, cuffs, dress, hem | 1 |

The proof is an exchange of neighbours. Suppose a schedule has two neighbouring alterations out of promised order: `a` straight before `b`, although `b` is promised earlier. Swap them. Everything else finishes at the same time. After the swap, `b` finishes earlier than before, so it is no later. `a` now finishes when `b` used to, but `a` is promised later than `b`, so `a` is now less late than `b` was. The worst lateness cannot rise. Repeating such swaps turns any schedule into the earliest-promised order without making it worse.

| Alteration | Finishes at | Promised at | Late by |
| --- | --- | --- | --- |
| Coat | 5 | 4 | 1 |
| Jacket | 8 | 9 | 0 |
| Cuffs | 9 | 10 | 0 |
| Dress | 13 | 12 | 1 |
| Hem | 15 | 14 | 1 |

### Python
```python
def least_lateness(jobs):
    clock = worst = 0
    for hours, promised in sorted(jobs, key=lambda job: job[1]):
        clock += hours
        worst = max(worst, clock - promised)
    return worst
```

### JavaScript
```javascript
function leastLateness(jobs) {
  let clock = 0;
  let worst = 0;
  for (const [hours, promised] of [...jobs].sort((a, b) => a[1] - b[1])) {
    clock += hours;
    worst = Math.max(worst, clock - promised);
  }
  return worst;
}
```

**Complexity.** $O(n \log n)$ for the sort, against $O(n!)$ for trying every order.

**Edge cases.** No jobs, or all on time, give 0, because `worst` starts at 0 and lateness is never negative. Jobs promised at the same time can go in either order. Note what this rule does *not* do: it minimises the *worst* lateness, not the number of late jobs or the total lateness. Minimising the number of late jobs needs a different greedy rule with a heap, which is Problem 9 of Chapter 8. Minimising total lateness is NP-hard, as Jianzhong Du and Joseph Leung showed in 1990: no fast method for it is known, and most people who study such problems expect that none exists.

## Problem 6: Stickers for a row of pupils

A music teacher gives stickers to pupils standing in a row, after a test. Every pupil gets at least one. A pupil who scored higher than a neighbour must get more stickers than that neighbour. What is the fewest number of stickers in total?

With scores `[4, 6, 6, 3, 2, 5, 7, 1]` the answer is 15: stickers `[1, 2, 3, 2, 1, 2, 3, 1]`.

**The slow way.** Try every assignment of 1 to `n` stickers per pupil and keep the cheapest valid one: $n^n$ assignments.

**The insight.** Each pupil needs at least as many stickers as the length of the rising run that ends at them, counted from either side. A pupil at the top of a run of three rising scores from the left needs at least 3, whatever else happens. So make two passes. Left to right, give each pupil one more than the left neighbour if they scored higher, otherwise 1. Right to left, raise each pupil to one more than the right neighbour if they scored higher, keeping the larger of the two values.

The argument here is *matching a bound*. Each pupil's count after both passes is exactly the larger of their two rising-run lengths. No valid assignment can give anyone less, and this one is valid, so it is the cheapest.

| Pupil | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Score | 4 | 6 | 6 | 3 | 2 | 5 | 7 | 1 |
| After left pass | 1 | 2 | 1 | 1 | 1 | 2 | 3 | 1 |
| After right pass | 1 | 2 | 3 | 2 | 1 | 2 | 3 | 1 |

Pupil 2 is the one to study. Equal to pupil 1, so the left pass gives 1. But pupil 2 outscored pupils 3 and 4 in a falling run, so the right pass lifts it to 3. Equal neighbours, pupils 1 and 2 here, place no rule on each other.

### Python
```python
def fewest_stickers(scores):
    n = len(scores)
    stickers = [1] * n
    for i in range(1, n):
        if scores[i] > scores[i - 1]:
            stickers[i] = stickers[i - 1] + 1
    for i in range(n - 2, -1, -1):
        if scores[i] > scores[i + 1]:
            stickers[i] = max(stickers[i], stickers[i + 1] + 1)
    return sum(stickers)
```

### JavaScript
```javascript
function fewestStickers(scores) {
  const n = scores.length;
  const stickers = new Array(n).fill(1);
  for (let i = 1; i < n; i++) {
    if (scores[i] > scores[i - 1]) stickers[i] = stickers[i - 1] + 1;
  }
  for (let i = n - 2; i >= 0; i--) {
    if (scores[i] > scores[i + 1]) stickers[i] = Math.max(stickers[i], stickers[i + 1] + 1);
  }
  return stickers.reduce((sum, x) => sum + x, 0);
}
```

**Complexity.** Two passes: $O(n)$ time and $O(n)$ space for the counts. An $O(1)$-space version exists that counts the lengths of rising and falling runs directly, but it is easy to get wrong and rarely worth it in an interview.

**Edge cases.** No pupils need no stickers. One pupil needs 1. Scores that only rise need $1 + 2 + \cdots + n$. The `max` in the second pass matters: without it, the right pass would overwrite a larger count set by the left pass, as at the peak where both runs meet.

## Problem 7: Binding stacks of pages

A bookbinder has several stacks of printed pages and glues them into one book, two stacks at a time. Gluing two stacks costs one unit per page in the combined stack, because every page passes through the press. What order gives the cheapest total? The costing is invented for the example.

With stacks of 40, 80, 60, 120 and 20 pages, the answer is 700. Gluing them in the order listed costs 920.

**The slow way.** Try every sequence of pairs. Five stacks already give 10 × 6 × 3 × 1 = 180 sequences, and the count grows faster than $n!$.

**The insight.** Always glue the two smallest stacks. Each page is pressed once for every gluing it takes part in, so the total cost is the sum, over all stacks, of their size times the number of gluings they go through. Small stacks should therefore take part in the most gluings and large stacks in the fewest. In the tree of gluings in Figure 6, the two smallest stacks sit deepest. The exchange argument says that in some best tree, the two smallest stacks are glued together first: if a larger stack sits deeper than a smaller one, swapping them cannot raise the cost. This is the same method that builds Huffman codes for compressing text, where letters play the part of stacks and frequencies the part of pages.

| Step | Two smallest | Glued stack | Cost so far |
| --- | --- | --- | --- |
| 1 | 20, 40 | 60 | 60 |
| 2 | 60, 60 | 120 | 180 |
| 3 | 80, 120 | 200 | 380 |
| 4 | 120, 200 | 320 | 700 |

![The tree of gluings for stacks of 20, 40, 60, 80 and 120 pages](14-binding-tree.svg)
<p align="center">Figure 6: Each joint is one gluing and costs the pages beneath it; small stacks sit deep, large ones near the top</p>

The Python uses a heap, which hands back the smallest item in $O(\log n)$; Chapter 8, Heaps, explains how. JavaScript has no built-in heap, so its version uses a property of this problem instead: the glued stacks come out in non-decreasing order of size. Sort the original stacks once, put each new glued stack at the back of a second queue, and the smallest stack is always at the front of one queue or the other.

### Python
```python
import heapq


def cheapest_binding(stacks):
    heap = list(stacks)
    heapq.heapify(heap)
    total = 0
    while len(heap) > 1:
        size = heapq.heappop(heap) + heapq.heappop(heap)
        total += size
        heapq.heappush(heap, size)
    return total
```

### JavaScript
```javascript
function cheapestBinding(stacks) {
  const waiting = [...stacks].sort((a, b) => a - b);
  const glued = [];
  let w = 0;
  let g = 0;
  let total = 0;
  const smallest = () =>
    g >= glued.length || (w < waiting.length && waiting[w] <= glued[g]) ? waiting[w++] : glued[g++];
  for (let left = stacks.length; left > 1; left--) {
    const size = smallest() + smallest();
    total += size;
    glued.push(size);
  }
  return total;
}
```

Why do glued stacks come out in order? Each one is the sum of the two smallest stacks available at that moment. The next gluing uses two stacks that were at least as large as those, so its sum is at least as large.

**Complexity.** $O(n \log n)$ for both: the heap does $O(\log n)$ per operation, and the two-queue version sorts once and then does $O(1)$ per gluing.

**Edge cases.** One stack, or none, costs 0. Stacks of equal size can be glued in any order without changing the total. If the rule only allows gluing *neighbouring* stacks, as on a shelf that cannot be rearranged, the greedy rule fails, and the problem becomes the range table of Chapter 13's beam cutting.

### A press that takes three

The bookbinder buys a wider press that glues up to three stacks at a time, still at one unit per page. The obvious change to the rule is "take the three smallest". Try it on four stacks of 20, 40, 60 and 80 pages. The three smallest make 120. Then 120 and 80 are left, which cost 200 more: 320 in all.

There is a way that costs 260. Glue only 20 and 40 first, for 60. Then glue 60, 60 and 80 together, for 200.

What went wrong is the *last* gluing, which had only two stacks in it and so wasted a place in the press. That is the worst step to waste it on, because the last gluing moves every page in the book. If a place must stay empty, it should be in the first gluing, where the stacks are small.

So count before you start. Each gluing of three removes two stacks from the pile, and you need to finish with one. With three at a time the number of stacks must therefore be odd for every press to be full. If it is not, add an empty stack of 0 pages. It is among the smallest, so the rule puts it in the first gluing by itself, and nothing else needs to change. With a press that takes `most` stacks, add empty ones until the number of stacks minus one is a multiple of `most - 1`.

![Two gluing trees for the same four stacks, one with the empty place at the top and one with it at the bottom](14-wide-press.svg)
<p align="center">Figure 7: Both trees glue four stacks with a press that takes three; the empty place costs nothing when it is at the bottom</p>

#### Python
```python
def cheapest_wide_binding(stacks, most):
    heap = list(stacks)
    while len(heap) > 1 and (len(heap) - 1) % (most - 1):
        heap.append(0)
    heapq.heapify(heap)
    total = 0
    while len(heap) > 1:
        size = sum(heapq.heappop(heap) for _ in range(most))
        total += size
        heapq.heappush(heap, size)
    return total
```

#### JavaScript
```javascript
function cheapestWideBinding(stacks, most) {
  const waiting = [...stacks].sort((a, b) => a - b);
  while (waiting.length > 1 && (waiting.length - 1) % (most - 1) !== 0) waiting.unshift(0);
  const glued = [];
  let w = 0;
  let g = 0;
  let total = 0;
  const smallest = () =>
    g >= glued.length || (w < waiting.length && waiting[w] <= glued[g]) ? waiting[w++] : glued[g++];
  for (let left = waiting.length; left > 1; left -= most - 1) {
    let size = 0;
    for (let i = 0; i < most; i++) size += smallest();
    total += size;
    glued.push(size);
  }
  return total;
}
```

With `most` equal to 2 no padding is ever needed and this is `cheapest_binding` again. With the five stacks of Problem 7 and a press of three, the count is already odd, and the cost falls from 700 to 440. The same padding is needed when Huffman's method builds codes from three symbols instead of two, and forgetting it is the usual bug there. The smallest case that shows it is four stacks of one page: 6 with the empty stack, 7 without.

The functions need `most` to be at least 2. A press that takes one stack at a time never finishes a book.

## What breaks each proof

A proof is a list of the facts a rule relies on. Change the question a little and one of those facts may go, while the code still runs and still prints a number. Here are five small changes to problems you have just read. In each, find the sentence of the old proof that is no longer true before you read on.

### The halls are far apart

There are now two halls, North and Main, with a two-hour walk between them. Talk A is in North from 10 to 12. B is in Main from 10 to 13, and C is in Main from 13 to 15. The talk that ends first is A. From A you reach Main at 14, too late for C, so the rule attends one talk. B and then C makes two.

The old proof said that the replacement "ends no later, so it cannot clash with anything that follows". Ending early was the only thing about a talk that mattered to the future. Now where you are matters too, and one number no longer describes your position. When the future depends on two facts, no single sort key can put the choices in order of safety. Sort by end and keep a table instead: the most talks you can attend finishing with talk `i`, looking back at every earlier talk you could have walked from.

### Each hop must cross a gap

Suppose the message towers have beams that pass over their nearest neighbour, so that every hop covers two or three towers, never one. There are five towers, numbered 0 to 4. Going as far as possible reaches tower 3, and from there the message is stuck, since the only place left is one tower away. Two hops of 2 arrive.

The proof of Problem 3 needed the towers within `h` hops to form an unbroken run, which followed from "the same hop could have stopped at any tower between". Take that away and being further along is no longer always better. The repair is the slow way of Problem 3, a search in layers over the towers themselves.

### The tank is too small

Two stations supply 6 and 0 units of water, and each run between them needs 3. The totals are equal, so by Problem 4 some start must work. If the tank holds only 5, none does. From the first station the engine leaves with 5, arrives with 2, finds no water, and needs 3. From the second station it cannot leave at all.

Here the broken sentence is the one about totals: enough water *exists*, but one unit of it has to be left behind at the first station. The running balance describes the journey only while everything offered is taken on board. With a limited tank, simulate each start.

### Some of the cloth arrives later

Give each alteration of Problem 5 a time before which it cannot be started. Working strictly in promised order can now leave the tailor idle: a dress of 4 hours is ready to start at once and promised at 7, and a hem of 1 hour, promised at 6, arrives at 4. In promised order she waits until 4, finishes the hem at 5 and the dress at 9, two hours late. Dress first makes both on time.

So let her take the earliest promise among the garments *already there*. That fails too. A coat of 5 hours, promised at 20, is on the table at opening time. A torn cuff arrives at 1, needs an hour, and is promised at 2. She starts the coat because it is all she has, and the cuff is finished at 6, four hours late. The best plan is to wait an hour with her hands in her lap.

The swap of two neighbours relied on the words "everything else finishes at the same time". With idle gaps, exchanging two garments can move all the others.

### The bound is true, and nobody reaches it

Add one rule to Problem 6: neighbours with equal scores must receive equal stickers. Each pupil still needs at least the length of the rising run that ends at them, so 15 stickers remains a true lower bound for the scores `[4, 6, 6, 3, 2, 5, 7, 1]`. But the two pupils with 6 were given 2 and 3. Both must have 3, and the answer is 16.

Nothing is wrong with the bound. The step that fails is "and this one is valid". A bound that is not reached proves only that the answer is somewhere above it. Squeeze each group of equal neighbours into one pupil before the two passes, then multiply each count by the size of its group, and the bound for this new question is reached again.

### What to check when a question changes

| The proof said | It needed | Ask yourself |
| --- | --- | --- |
| The swapped-in item blocks nothing new | One number describes your position | Is there a second fact the future depends on? |
| Being further along is never worse | From a good position you can do all that a worse one could | Can being ahead ever cut off an option? |
| The total is enough, so some start works | Nothing is lost on the way | Is there a limit that throws something away? |
| Swapping neighbours leaves the others alone | No gaps, no switching costs | Does anything else move? |
| The greedy answer meets the bound | The answer built is valid | Which rule did the bound ignore? |

Interviewers like these changes as follow-up questions, because someone who learned only the code will change the sort key and carry on. Naming the sentence that fails is most of a good answer.

## Problem 8: The knife grinder's queue

A knife grinder sets up his wheel on market day. Households have come together, in groups, and each group shares one bundle of knives. He sharpens a bundle without stopping, and everybody in the group waits until their bundle is done. In what order should he take the bundles so that the total waiting time, added up over all the *people*, is as small as possible?

| Group | Minutes for the bundle | People |
| --- | --- | --- |
| A | 8 | 5 |
| B | 4 | 4 |
| C | 5 | 1 |
| D | 12 | 6 |

The best total is 249 minutes, in the order B, A, D, C.

**Two rules that sound right.** Shortest bundle first is the correct rule when every bundle belongs to one person. Here it gives B, C, A, D and 284 minutes: the lone owner of C holds up eleven others for five minutes each. Taking the largest group first gives D, A, B, C and 297. Even serving them as they stand in the table, at 279, beats both.

**Finding the rule by swapping.** You do not need to guess. Take any order and look at two neighbours, `a` straight before `b`. Exchange them and nobody else notices: the bundles before them are done at the same times, and the ones after them start when the pair is finished, which is the same moment either way. So only two things change.

- With `a` first, `b`'s people wait an extra `a.minutes` each.
- With `b` first, `a`'s people wait an extra `b.minutes` each.

So `a` should go first when `a.minutes × b.people` is smaller than `b.minutes × a.people`. Divide both sides by the two numbers of people and it reads `a.minutes / a.people < b.minutes / b.people`. The rule is fewest *minutes per person* first. Any order that disagrees with it has two neighbours the wrong way round, and swapping them lowers the total, so no other order can be better. W. E. Smith published this rule in 1956, and it is often called Smith's rule.

| Bundle | Minutes per person | Done at | People × time | Total so far |
| --- | --- | --- | --- | --- |
| B | 1 | 4 | 4 × 4 = 16 | 16 |
| A | 1.6 | 12 | 5 × 12 = 60 | 76 |
| D | 2 | 24 | 6 × 24 = 144 | 220 |
| C | 5 | 29 | 1 × 29 = 29 | 249 |

![Two staircases of people still waiting against time, with a smaller area under the second](14-grinder.svg)
<p align="center">Figure 8: The total waiting time is the area under the staircase; each step should fall as steeply as possible as early as possible</p>

The figure shows the rule without algebra. The height of the staircase is the number of people still waiting, and each bundle is one step: it runs for its minutes and falls by its people. The area is the total. To keep the area small you want the steepest fall first, and steepness is people per minute.

### Python
```python
import functools


def grinder_wait(groups):
    def compare(a, b):
        return a[0] * b[1] - b[0] * a[1]

    clock = waited = 0
    for minutes, people in sorted(groups, key=functools.cmp_to_key(compare)):
        clock += minutes
        waited += clock * people
    return waited
```

### JavaScript
```javascript
function grinderWait(groups) {
  const order = [...groups].sort((a, b) => a[0] * b[1] - b[0] * a[1]);
  let clock = 0;
  let waited = 0;
  for (const [minutes, people] of order) {
    clock += minutes;
    waited += clock * people;
  }
  return waited;
}
```

The code compares by multiplying, not by dividing. Two groups with 1 minute for 3 people and 2 minutes for 6 are equal, and with whole numbers the products say so exactly. Quotients of large numbers can differ in the last digit, or agree when they should not. Python's `sort` wants a key, so `functools.cmp_to_key` turns the comparison of two items into one.

**Complexity.** $O(n \log n)$ for the sort, against $n!$ orders for the slow way.

**Edge cases.** No groups give 0. A bundle of 0 minutes goes first and costs nobody anything. Every group needs at least one person: a group with 0 minutes and 0 people would compare as equal to everything, and the next problem shows what a comparison like that does to a sort. Drop empty groups before you call this.

## Problem 9: Engrave, then polish

A workshop has a week of trophies to finish. Each must be engraved by one craftsman and *then* polished by another. The engraver works on one trophy at a time and so does the polisher, and a trophy cannot be polished before its engraving is done. In what order should they go through the bench so that the last one is ready as soon as possible?

| Trophy | Hours to engrave | Hours to polish |
| --- | --- | --- |
| A | 5 | 9 |
| B | 3 | 8 |
| C | 4 | 2 |
| D | 6 | 1 |
| E | 8 | 9 |

The best is 32 hours. You can see that nothing beats 32 before you know the order: the polisher has 29 hours of work, and cannot start until the first engraving is finished, which takes at least 3.

Sensible rules miss it. Shortest engraving first takes 35 hours, longest polishing first 34, and shortest total first 39. The worst order of all takes 44. The loss is always time in which the polisher stands idle.

### The smallest number on the list

Look for the smallest of all ten numbers. If it is an *engraving* time, that trophy should go first: it gives the polisher something to do soonest. If it is a *polishing* time, that trophy should go last: it leaves the shortest tail after the engraver has finished. Cross the trophy off and repeat with those that remain.

On the bench above, the smallest number is D's polishing time, 1, so D goes last. Next is C's polishing time, 2, so C goes just before D. Then B's engraving time, 3: B goes first. Then A's engraving, 5: second. E takes the place left over. The order is B, A, E, C, D.

![Work charts of the engraver and the polisher for two orders, one with an idle gap](14-trophies.svg)
<p align="center">Figure 9: With the shortest engraving first the polisher waits three hours for E; in the best order he never waits after his first start</p>

This is S. M. Johnson's rule, from a paper of 1954 on two-stage schedules. The code does the same thing with two sorts: trophies whose engraving is no longer than their polishing come first, in increasing order of engraving, and the others follow, in decreasing order of polishing.

### Python
```python
def trophy_order(trophies):
    early = [trophy for trophy in trophies if trophy[0] <= trophy[1]]
    late = [trophy for trophy in trophies if trophy[0] > trophy[1]]
    early.sort(key=lambda trophy: trophy[0])
    late.sort(key=lambda trophy: -trophy[1])
    return early + late


def trophies_ready(order):
    engraved = polished = 0
    for engrave, polish in order:
        engraved += engrave
        polished = max(polished, engraved) + polish
    return polished
```

### JavaScript
```javascript
function trophyOrder(trophies) {
  const early = trophies.filter(([engrave, polish]) => engrave <= polish);
  const late = trophies.filter(([engrave, polish]) => engrave > polish);
  early.sort((a, b) => a[0] - b[0]);
  late.sort((a, b) => b[1] - a[1]);
  return [...early, ...late];
}

function trophiesReady(order) {
  let engraved = 0;
  let polished = 0;
  for (const [engrave, polish] of order) {
    engraved += engrave;
    polished = Math.max(polished, engraved) + polish;
  }
  return polished;
}
```

**Why it is right.** Take two neighbours again, `a` then `b`. When the engraver turns to the pair, suppose the polisher will be busy for another `t` hours. If `a` goes first, the polisher finishes the pair after the longest of three stretches: `t` and both polishings; or `a`'s engraving and both polishings; or both engravings and `b`'s polishing. If `b` goes first, exchange the letters. The first stretch is the same in both cases. Subtract the sum of all four times from the other two, and what is left says:

$$a \text{ may go first if } \min(\text{engrave}_a, \text{polish}_b) \le \min(\text{engrave}_b, \text{polish}_a)$$

If `a`'s engraving is the smallest number on the bench, the left side equals it, and the test holds against *every* other trophy. So `a` can be moved to the front, one swap at a time, without any harm. The same reading with polishing times sends a trophy to the back.

Could it help to polish in a different order from the engraving? No. If the polisher does `b` before `a`, while the engraver did `a` straight before `b`, swap them on the engraver's bench. `b` is ready sooner, and `a` is ready when `b` used to be, which is still before the polisher wants it.

**Complexity.** $O(n \log n)$ against $n!$. **Edge cases.** An empty bench is ready at hour 0. Times of zero are fine. The rule belongs to *two* craftsmen. With a third stage, such as boxing, finding the best order is NP-complete, as Garey, Johnson and Sethi proved in 1976, so a question with three stages is asking for a search or for a good guess, not for a cleverer key.

### Let a swap find the key

Problems 5, 8 and 9 used the same four moves, and they work for most questions that ask for an order:

1. Write the cost of `a` then `b`, and of `b` then `a`, with the same things before and after.
2. Cancel whatever the two have in common.
3. Try to collect everything about `a` on one side and everything about `b` on the other. If you can, that expression is the sort key.
4. If you cannot, you have a comparison and no key. Check that the comparison is consistent before you give it to a sort.

| What you want small | `a` goes before `b` when | Key |
| --- | --- | --- |
| The worst lateness | `promised_a ≤ promised_b` | time promised |
| Total waiting, one person per job | `minutes_a ≤ minutes_b` | minutes |
| Total waiting, groups of people | `minutes_a × people_b ≤ minutes_b × people_a` | minutes per person |
| Expected cost of a row of checks that stops at the first failure | `cost_a × chance_b ≤ cost_b × chance_a` | cost divided by chance of failing |
| The finish of two stages | `min(engrave_a, polish_b) ≤ min(engrave_b, polish_a)` | none; two groups |

The fourth row is worth remembering for real work. If a request must pass several independent checks, run them in order of cost divided by the chance of refusing. A cheap check that refuses often belongs at the front, and an expensive one that almost never refuses belongs at the back.

The last row has no key, and that is more dangerous than it looks. It is tempting to pass the comparison to the sort and be done. Take the three trophies (2, 1), (1, 1) and (1, 2), written as engraving and polishing. By the formula the first two are equal. So are the second and third. But the first and the third are *not* equal: (1, 2) must go before (2, 1). A sort compares only some pairs and trusts the rest to follow. Given the trophies in this order it sees two ties, leaves everything where it is, and the workshop finishes at 6 instead of 5.

A sort needs a comparison in which "no later than" can be chained: if `a` may go before `b`, and `b` before `c`, then `a` may go before `c`. That can be tested by trying every three items from a small set.

#### Python
```python
def order_fault(items, compare):
    for a in items:
        for b in items:
            for c in items:
                if compare(a, b) <= 0 and compare(b, c) <= 0 and compare(a, c) > 0:
                    return a, b, c
    return None
```

#### JavaScript
```javascript
function orderFault(items, compare) {
  for (const a of items) {
    for (const b of items) {
      for (const c of items) {
        if (compare(a, b) <= 0 && compare(b, c) <= 0 && compare(a, c) > 0) return [a, b, c];
      }
    }
  }
  return null;
}
```

Called on those three trophies with the formula as the comparison, it hands back the trophies in that same order as the fault. Called with the grinder's comparison on groups of one or more people it finds nothing. Allow a group of 0 minutes and 0 people, and it finds a fault at once.

## Problem 10: The statues go back on the terrace

Before a wall was repaired, the statues along a terrace were taken down. The foreman tied a tag to each with two numbers: the statue's own height in centimetres, and how many statues *at least as tall* stood somewhere to its left. The photograph of the terrace is lost. Put the row back from the tags.

The six tags read (150, 2), (190, 0), (110, 5), (170, 0), (120, 1) and (150, 1).

Nothing is being minimised here. There is one right row, and the greedy part is the order in which you rebuild it.

Starting with the shortest seems natural and goes badly: the 110 has five taller statues to its left, but which five, and with how many gaps among them? Everything you do not know yet matters to it. Now start with the *tallest*. The 190 has nobody as tall as itself, so its tag says 0 and it is, for now, the whole row. The 170 needs no statues of at least its height on its left: it goes in front of the 190. The first 150 needs one, so it goes in at place 1, just after the 170. Each statue is inserted at the place written on its tag, because the row so far consists *only* of statues at least as tall as it is.

The reason this never has to be undone is that short statues are invisible to tall ones. When the 120 goes in later, it does not alter the count on any tag already used. That is the general idea to take from this problem: **place first the items that will not notice the rest**.

![Six stages of the row, one statue added at each stage at the place its tag names](14-statues.svg)
<p align="center">Figure 10: Tallest first, each statue goes in at the place on its tag; the shorter ones that follow never change an earlier count</p>

Equal heights need care. The two statues of 150 do notice each other, since the tag counts "at least as tall". The one with the smaller count must stand further left, so it must go in first. That is the second part of the sort key.

### Python
```python
def row_from_tags(tags):
    row = []
    for tag in sorted(tags, key=lambda tag: (-tag[0], tag[1])):
        height, taller_left = tag
        if not 0 <= taller_left <= len(row) or tag in row:
            return None
        row.insert(taller_left, tag)
    return row
```

### JavaScript
```javascript
function rowFromTags(tags) {
  const row = [];
  for (const tag of [...tags].sort((a, b) => b[0] - a[0] || a[1] - b[1])) {
    const [height, tallerLeft] = tag;
    const repeated = row.some(([h, t]) => h === height && t === tallerLeft);
    if (tallerLeft < 0 || tallerLeft > row.length || repeated) return null;
    row.splice(tallerLeft, 0, tag);
  }
  return row;
}
```

**When the tags are wrong.** Two mistakes can be detected as you go. A count larger than the number of statues placed cannot be right, because nothing placed later will be tall enough to count. And two identical tags are impossible: of two equally tall statues, the one on the right sees everything the other sees, and the other as well. In both cases the function returns nothing. Every other set of tags gives exactly one row, since each insertion had one possible place.

**Complexity.** The sort is $O(n \log n)$, but inserting into the middle of a list moves everything after it, so the whole is $O(n^2)$. For a few thousand statues that is quick. Exercise 16 gets it down to $O(n \log n)$ by starting from the short end after all.

## Problem 11: Candles in rising order

Candles of different lengths stand in a row on a windowsill. You want no candle to be shorter than the one before it. You may not move any, but you may cut a candle into pieces of whole centimetres, and the pieces stay where the candle stood, side by side in any order. What is the fewest cuts?

For lengths `[9, 7, 12, 5, 8]` the answer is 5.

Here is a first attempt. Work from the right, since the last candle never needs cutting. Remember the length that must not be exceeded. When a candle is too long, cut off pieces of exactly that length, and leave the remainder at the left.

```text
8            stays                         limit 8
5            stays                         limit 5
12 -> 2,5,5  two cuts                      limit 2
7  -> 1,2,2,2  three cuts                  limit 1
9  -> nine pieces of 1  eight cuts         13 cuts in all
```

The direction is right and the cutting is wrong. The small remainder, 2, becomes the limit for everything to the left of it, and the damage spreads. The 12 must go into three pieces whatever you do, since two pieces would leave one of at least 6 beside the 5. But three pieces can be 4, 4 and 4.

So each candle has two decisions in it. How many pieces? As few as the limit allows, which is the length divided by the limit, rounded up. How long? As equal as possible, so that the shortest piece, which will be the next limit, is as long as it can be: the length divided by the number of pieces, rounded down.

| Candle | Limit | Pieces | Lengths | Cuts so far | New limit |
| --- | --- | --- | --- | --- | --- |
| 8 | 8 | 1 | 8 | 0 | 8 |
| 5 | 8 | 1 | 5 | 0 | 5 |
| 12 | 5 | 3 | 4, 4, 4 | 2 | 4 |
| 7 | 4 | 2 | 3, 4 | 3 | 3 |
| 9 | 3 | 3 | 3, 3, 3 | 5 | 3 |

![Five candles drawn as dashed outlines with the pieces each one is cut into](14-candles.svg)
<p align="center">Figure 11: Cutting into nearly equal pieces keeps the shortest one long, which spares the candles to its left</p>

### Python
```python
def cuts_for_rising_row(lengths):
    cuts = 0
    limit = lengths[-1] if lengths else 0
    for length in reversed(lengths):
        pieces = -(-length // limit)
        cuts += pieces - 1
        limit = length // pieces
    return cuts
```

### JavaScript
```javascript
function cutsForRisingRow(lengths) {
  let cuts = 0;
  let limit = lengths[lengths.length - 1];
  for (let i = lengths.length - 1; i >= 0; i--) {
    const pieces = Math.ceil(lengths[i] / limit);
    cuts += pieces - 1;
    limit = Math.floor(lengths[i] / pieces);
  }
  return cuts;
}
```

**Why it is right.** Two aims could pull against each other. You want few cuts now, and you want a long shortest piece for the sake of the candles still to come. If an extra cut now could buy a better limit, a greedy rule would be in trouble and you would need a table. It never can: more pieces from the same candle only make the shortest piece shorter. Fewest cuts and longest shortest piece are reached by the same plan. By *staying ahead*, after each candle the greedy plan has used no more cuts than any other plan and has a limit at least as long, and with a longer limit it can do whatever the other plan does next.

Look for this in any problem where a choice has a cost now and an effect later. If the choice that is cheapest now is also the one that leaves the best position, take it. If the two disagree, stop and reach for Chapter 13.

**Complexity.** One pass, $O(n)$ time and $O(1)$ space. **Edge cases.** An empty sill needs 0 cuts. Lengths must be whole and at least 1, because a candle of length 0 would become a limit of 0 and the next division would fail. Python has no rounding-up division, and `-(-length // limit)` is the usual way to write it: rounding down a negative number rounds its size up.

## Problem 12: The cave warden's wet notebook

Visitors to a show cave sign themselves in and out. The warden writes `+` for each person who enters and `-` for each who leaves. The cave is empty when the day begins and empty when it ends, and nobody can leave an empty cave. Rain has smudged some of the marks, which are copied out as `?`. Could the notebook be sound, and if so, what is one possible reading?

`+-??-?+?--` can be sound, for example as `+-++-++---`. The two-mark note `-?` cannot.

With four smudges there are $2^4 = 16$ readings to try, and with forty about a trillion.

### Deciding too early

Try to settle each smudge as you meet it. "If somebody is inside, call it an exit, otherwise an entry" keeps the count low and safe. On `+?--` it reads the smudge as an exit, the cave is empty after two marks, and the third mark is impossible. "Always an entry" fails on `+-??`, which would leave two people in the cave overnight. No rule that looks only at the past can be right every time, because the marks still to come decide what the smudge must have been.

### Keep every count that is still possible

So do not decide. Carry along all the numbers of people who *could* be inside. That sounds like the table of Chapter 13, and it would be one if the possible counts were scattered about. They are not. After `k` marks they are always every second number from a fewest to a most, so two numbers describe them all.

- A clear `+` moves both ends up by one, and a clear `-` moves both down.
- A `?` moves the fewest down and the most up.
- If the most falls below 0, no reading survives.
- If the fewest falls below 0, that one count is impossible and is dropped.

The last line has a trap in it. The count left when -1 is dropped is not 0. It is 1, because the possible counts go up in steps of two: each mark changes the count by exactly one, so after an odd number of marks the count is odd. For smudges that could also mean "no mark at all" you would set the fewest back to 0. Here you add 2.

| Mark | `+` | `-` | `?` | `?` | `-` | `?` | `+` | `?` | `-` | `-` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Fewest | 1 | 0 | 1 | 0 | 1 | 0 | 1 | 0 | 1 | 0 |
| Most | 1 | 0 | 1 | 2 | 1 | 2 | 3 | 4 | 3 | 2 |

The notebook can be sound exactly when, after the last mark, the fewest is 0.

![Possible numbers of visitors after each mark, spreading out at smudges, with one sound reading drawn through them](14-notebook.svg)
<p align="center">Figure 12: Each column shows every number of people who could be inside after that mark; a smudge spreads the column, a clear mark shifts it</p>

This is still a greedy method. It makes one pass, never returns, and keeps a summary of constant size. What it is greedy about is *postponing*: the choice is replaced by a range, and the range is as wide as the marks allow. Problems with "at most", "at least" or a wild card in them often give way to this.

### Writing down one reading

To repair the notebook you do need to choose, and now the end of the day helps. Half of all the marks must be entries, so you know how many smudges are entries: half the length, minus the clear ones. Use up the entries on the *earliest* smudges and make the rest exits. If any reading is sound, this one is. Take a sound reading in which some smudge is an exit and a later one an entry, and exchange the two. The count between them rises by 2 and nothing else changes, so it never falls below zero.

### Python
```python
def cave_counts(marks):
    fewest = most = 0
    counts = []
    for mark in marks:
        fewest += 1 if mark == "+" else -1
        most += -1 if mark == "-" else 1
        if most < 0:
            return None
        if fewest < 0:
            fewest += 2
        counts.append((fewest, most))
    return counts


def read_notebook(marks):
    entries = len(marks) // 2 - marks.count("+")
    if len(marks) % 2 or entries < 0:
        return None
    inside, reading = 0, []
    for mark in marks:
        if mark == "?":
            mark = "+" if entries > 0 else "-"
            entries -= 1
        inside += 1 if mark == "+" else -1
        if inside < 0:
            return None
        reading.append(mark)
    return "".join(reading)
```

### JavaScript
```javascript
function caveCounts(marks) {
  let fewest = 0;
  let most = 0;
  const counts = [];
  for (const mark of marks) {
    fewest += mark === "+" ? 1 : -1;
    most += mark === "-" ? -1 : 1;
    if (most < 0) return null;
    if (fewest < 0) fewest += 2;
    counts.push([fewest, most]);
  }
  return counts;
}

function readNotebook(marks) {
  let entries = Math.floor(marks.length / 2) - [...marks].filter((mark) => mark === "+").length;
  if (marks.length % 2 !== 0 || entries < 0) return null;
  let inside = 0;
  let reading = "";
  for (let mark of marks) {
    if (mark === "?") {
      mark = entries > 0 ? "+" : "-";
      entries--;
    }
    inside += mark === "+" ? 1 : -1;
    if (inside < 0) return null;
    reading += mark;
  }
  return reading;
}
```

**Which to use.** For the question "can this be sound?" the second function is enough by itself, since it returns nothing when no reading exists. The range answers more. In the middle of the afternoon, with eight marks in the notebook, it tells the warden that 0, 2 or 4 people are inside, which is what matters if the lights are about to go off. It also says "impossible" at the first mark where the story breaks.

**Complexity.** $O(n)$ for both, with $O(1)$ extra space apart from the output. **Edge cases.** An empty notebook is sound, with the empty reading. An odd number of marks never is, and the first function shows that by ending with a fewest of 1 or more.

## Problem 13: The apothecary's brass weights

An apothecary weighs powders on a balance, with the powder in one pan and brass weights in the other. She owns weights of 1, 2, 5 and 20 grams and wants to be able to weigh every whole number of grams from 1 to 40. What is the fewest weights she must buy, and which?

Two are enough: 4 grams and 13 grams.

**The slow way.** For every set of new weights, list all the totals that can be made. The number of sets explodes, and so does the list of totals.

**One number to carry.** Sort the weights she owns. Suppose that with the weights considered so far she can make every total from 1 up to some point, and call the first total not yet promised `unmade`. At the start it is 1. Now look at the next weight on the shelf.

If it is no larger than `unmade`, it extends the run without a gap. With 1 and 2 she can make 1 to 3. Add a weight of `w`, and she can also make `w` alone and `w` plus anything from 1 to 3. As long as `w` is at most 4, no total is skipped, and the new run reaches `3 + w`. In general `unmade` grows by exactly `w`.

If it is larger than `unmade`, there is a hole. Every weight left on the shelf is too heavy to help with the total `unmade`, so she *must* buy something of that size or less. Which? Any weight `x` up to `unmade` moves the run on by `x`, and further is never worse, so she buys the largest useful one: a weight of exactly `unmade`. That doubles the run.

![Six bars showing how far the run of possible weighings reaches after each weight](14-weights.svg)
<p align="center">Figure 13: Owned weights extend the run when they touch it; where they would leave a gap, buying a weight equal to the first missing total doubles the run</p>

The figure traces the example. The weights 1 and 2 give 1 to 3. The 5 would leave 4 missing, so buy 4, and the run reaches 7. Now the 5 fits, and the run reaches 12. The 20 would leave 13 missing, so buy 13, which reaches 25, and then the 20 takes it to 45.

### Python
```python
def weights_to_buy(owned, largest):
    ready = sorted(owned)
    bought, unmade, i = [], 1, 0
    while unmade <= largest:
        if i < len(ready) and ready[i] <= unmade:
            unmade += ready[i]
            i += 1
        else:
            bought.append(unmade)
            unmade += unmade
    return bought
```

### JavaScript
```javascript
function weightsToBuy(owned, largest) {
  const ready = [...owned].sort((a, b) => a - b);
  const bought = [];
  let unmade = 1;
  let i = 0;
  while (unmade <= largest) {
    if (i < ready.length && ready[i] <= unmade) {
      unmade += ready[i++];
    } else {
      bought.push(unmade);
      unmade += unmade;
    }
  }
  return bought;
}
```

**How many could it be?** Starting with an empty drawer and a target of 40, she buys 1, 2, 4, 8, 16 and 32: six weights. A bound confirms it. Each weight is either in the pan or not, so five weights have $2^5 - 1 = 31$ ways to put something in the pan, and 31 combinations cannot give 40 different totals. The powers of two are the case in which no combination is wasted.

**Complexity.** $O(n \log n)$ for the sort. The loop takes at most one step for each weight owned, plus one for each weight bought, and there are at most about $\log_2$ of the largest total of those, because each purchase doubles the run. A target of a million needs no more than 20.

**Edge cases.** A target of 0 needs nothing. Two equal weights are fine: the second extends the run like any other. The target may be passed, as here, where 45 is reached although 40 was asked for. If she owns 50 grams and wants 1 to 40, the 50 is simply never looked at.

A follow-up worth preparing: what if weights may go in *both* pans, beside the powder too? Then a weight can also be subtracted, and starting from nothing the best purchases are 1, 3, 9 and 27, which reach exactly 40. Each weight now has three positions, and $3^4 = 81$ is one more than twice 40.

## Problem 14: Beads, first in the pattern book

A maker of necklaces threads beads of amber and jet. She never puts three of the same kind in a row. Her pattern book writes each necklace as a string of `A` and `J` and lists them in alphabetical order. For a given number of each bead, which pattern comes first in the book?

For 2 ambers and 5 jets it is `JAJJAJJ`. For 2 ambers and 7 jets there is none.

"First in alphabetical order" is a strong hint. An `A` in an early place beats anything that could happen in all the later places together, so the places can be settled from the left, one at a time, taking `A` whenever `A` is allowed. The only question is what "allowed" means.

**Allowed by the last two beads?** Try 1 amber and 3 jets. The rule takes `A`, then `J`, `J`, and is left holding a jet that cannot go on. Yet `JAJJ` exists. "Allowed" has to mean two things: this bead does not make three in a row, *and the beads left afterwards can still be threaded*.

**Can the rest be threaded?** This needs an exact answer, and counting gaps gives one. Suppose the string so far ends in a run of `run` equal beads, and there remain `same` beads of that kind and `other` of the other kind. The other beads separate the string that follows into `other + 1` stretches. The first stretch continues the present run and has room for `2 - run` more; each later one has room for 2. So we need

$$\text{same} \le 2 - \text{run} + 2 \times \text{other}$$

Seen from the other side, the beads of the other kind go into the stretches between and around the `same` beads, of which there are `same + 1`:

$$\text{other} \le 2 \times (\text{same} + 1)$$

If both hold, a threading exists; if either fails, none does. The first half of that claim is easy to assert and easy to get wrong by one, so the finished function was compared with a search through every string, for up to five of each bead and eight in all.

![A grid of beads still to thread, with the path of the pattern JAJJAJJ staying on squares that can be finished](14-beads.svg)
<p align="center">Figure 14: Starting at the top left with 2 ambers and 5 jets, taking an amber first would step onto a square from which the jets cannot be spaced</p>

### Python
```python
def can_finish(same, other, run):
    return same <= 2 - run + 2 * other and other <= 2 * (same + 1)


def first_bead_string(ambers, jets):
    if not can_finish(ambers, jets, 0):
        return None
    left = {"A": ambers, "J": jets}
    string, last, run = [], "", 0
    while left["A"] or left["J"]:
        for bead, other in ("AJ", "JA"):
            longer = run + 1 if bead == last else 1
            if left[bead] and longer <= 2 and can_finish(left[bead] - 1, left[other], longer):
                break
        left[bead] -= 1
        string.append(bead)
        last, run = bead, longer
    return "".join(string)
```

### JavaScript
```javascript
function canFinish(same, other, run) {
  return same <= 2 - run + 2 * other && other <= 2 * (same + 1);
}

function firstBeadString(ambers, jets) {
  if (!canFinish(ambers, jets, 0)) return null;
  const left = { A: ambers, J: jets };
  let string = "";
  let run = 0;
  while (left.A > 0 || left.J > 0) {
    const last = string.slice(-1);
    const runWith = (bead) => (bead === last ? run + 1 : 1);
    const fits = left.A > 0 && runWith("A") <= 2 && canFinish(left.A - 1, left.J, runWith("A"));
    const bead = fits ? "A" : "J";
    run = runWith(bead);
    left[bead]--;
    string += bead;
  }
  return string;
}
```

The loop has no branch for "neither bead fits". It does not need one. The string so far can always be completed, that is the invariant, and a string that can be completed has a next bead.

**Complexity.** Each place asks at most two questions of constant cost, so the time is $O(n)$ for `n` beads. The pattern book, by contrast, may hold a number of necklaces that grows exponentially with `n`.

**Edge cases.** No beads give the empty pattern. Two jets alone give `JJ`; three jets alone give nothing.

This shape is worth keeping: *walk the places from the left, try the candidates in order, and take the first one from which the rest can be completed*. It gives the first solution in alphabetical order for any problem whatever, provided the test in the middle is exact. When the test is a formula, the method is fast. When it is a table or a search, the method still works, at the price of one test per place and candidate. An inexact test, one that sometimes says yes when it should say no, turns up as a program that gets stuck near the end.

## Where best first always works

Six paintings could be borrowed for an exhibition. Each would bring in some number of visitors, and you want the best total. There are conditions: the wall has room for three, Ada will lend at most one of her three paintings, Ben will lend both of his, and Cleo has one. The estimates are 9, 8 and 7 (hundred visitors) for Ada's, 6 and 4 for Ben's, and 5 for Cleo's.

The laziest rule is *best first*: go through the paintings from the most valuable to the least, and take each one if the conditions still allow it. It takes Ada's 9, Ben's 6 and Cleo's 5, for a total of 20, and that is the best possible. It would be the best possible for any other estimates too. For which kinds of condition is that true?

The answer has a name and a clean test. Call a set of items *allowed* if it breaks no condition, and suppose that leaving something out never breaks one, so that any part of an allowed set is allowed too. Then best first gives the greatest total, whatever the values, exactly when one more thing holds:

> If one allowed set has more items than another, some item of the larger can be added to the smaller, and the result is still allowed.

This is the *exchange property*. A family of sets that has it, and in which parts of allowed sets are allowed, is called a *matroid*. That best first characterises them was shown by Richard Rado in 1957 and, in the form used now, by Jack Edmonds in 1971.

**Why the property is enough.** Suppose best first took values $p_1 \ge p_2 \ge \ldots$, and some other allowed set has values $q_1 \ge q_2 \ge \ldots$ and does better somewhere: let `i` be the first position where $q_i > p_i$, counting a missing item as 0. Compare the first `i - 1` items taken by best first with the first `i` items of the other set. The second collection is larger, so one of its items can be added to the first. That item is worth at least $q_i$, more than $p_i$, so best first would have reached it earlier and taken it. It did not, so there is no such position, and no set does better.

**Why it is needed.** Suppose the property fails: there are allowed sets `S` with `k` items and `L` with `k + 1`, and nothing from `L` can be added to `S`. Then you can choose values that make a fool of the rule. Give each item of `S` the value `k + 2`, every other item of `L` the value `k + 1`, and everything else 0. Best first takes all of `S` first, and then is stuck, with $k(k+2) = k^2 + 2k$. The set `L` is worth at least $(k+1)^2 = k^2 + 2k + 1$. It loses by one.

So one failed exchange is a counterexample factory, and you can look for a failed exchange by machine. The first function below is the rule. The second takes a number of items and a function that says whether a set is allowed, and returns two sets that fail the exchange, or nothing.

### Python
```python
def best_first(values, allowed):
    chosen = []
    for item in sorted(range(len(values)), key=lambda i: -values[i]):
        if values[item] > 0 and allowed(chosen + [item]):
            chosen.append(item)
    return sorted(chosen)


def exchange_gap(count, allowed):
    sets = []
    for mask in range(1 << count):
        items = [i for i in range(count) if mask >> i & 1]
        if allowed(items):
            sets.append(items)
    for small in sets:
        for large in sets:
            if len(large) == len(small) + 1 and not any(
                item not in small and allowed(small + [item]) for item in large
            ):
                return small, large
    return None
```

### JavaScript
```javascript
function bestFirst(values, allowed) {
  const chosen = [];
  const order = values.map((_, i) => i).sort((a, b) => values[b] - values[a]);
  for (const item of order) {
    if (values[item] > 0 && allowed([...chosen, item])) chosen.push(item);
  }
  return chosen.sort((a, b) => a - b);
}

function exchangeGap(count, allowed) {
  const everything = Array.from({ length: count }, (_, i) => i);
  const sets = [];
  for (let mask = 0; mask < 1 << count; mask++) {
    const items = everything.filter((i) => (mask >> i) & 1);
    if (allowed(items)) sets.push(items);
  }
  for (const small of sets) {
    for (const large of sets) {
      if (large.length !== small.length + 1) continue;
      const movable = large.some((item) => !small.includes(item) && allowed([...small, item]));
      if (!movable) return [small, large];
    }
  }
  return null;
}
```

Keep the number of items small, up to eight or so: the search looks at pairs of sets, and there are $2^n$ sets. As with random tests, a small instance nearly always shows the fault if there is one.

| Which sets are allowed | Exchange that fails | Best first is safe |
| --- | --- | --- |
| At most `k` items in all | none | yes |
| At most so many from each lender, and at most `k` in all | none | yes |
| Links in a network that form no loop | none | yes; this is Kruskal's method in Chapter 11 |
| At most one per lender *and* at most one of each medium | `{0}` against `{1, 4}` | no |
| Total weight at most 4, with items of 3, 2 and 2 | `{0}` against `{1, 2}` | no |
| Talks that do not clash | one long talk against two short ones | no |

The fourth row deserves a second look, because nothing about it seems suspicious. Say that Ada's three paintings are an oil, an ink and an oil, that Ben has an ink and an oil, and that the wall may show one oil and one ink at most. If you take Ada's first oil, her ink is barred by the lender's rule and Ben's oil by the medium rule. Yet those two together are fine. One classification into groups is safe. Two that cut across each other are not, and such questions need the matching methods used for pairing people with jobs.

The last row looks like a contradiction. Problem 1 *is* greedy, and it is about talks that do not clash. But Problem 1 does not take the best first. It takes the *earliest ending* first, an order that has nothing to do with value, and it works only because every talk counts the same. Give the talks different fees and "dearest first" can lose, as Chapter 13 shows with its travelling cinema. The exchange property tells you about one particular rule. A family that fails it may still have a cleverer one.

## Problem 15: The giant leek contest

Two villages compete with their longest leeks. There are six tables, and one leek from each village goes on each. At every table the longer leek wins a point; a draw wins nothing. The other village has set out its leeks first, and you can see them. Yours may go in any order. How should you place them to win the most tables?

Theirs, table by table, measure 20, 38, 56, 39, 52 and 32 centimetres. Yours are 31, 35, 50, 37, 25 and 39.

Set your longest against their longest, your second against their second, and so on. That feels fair, and it wins one table. Your leeks are a little shorter than theirs all the way down, so an even match loses nearly everywhere. But you can win four.

The way to do it is to lose on purpose, and to lose cheaply. Take their leeks from the longest down. Their 56 beats everything you have, so that table is gone whatever you do. Send your *shortest* leek there, the 25, since it was the least use anywhere else.

| Their leek | Your longest | Can it win? | You place | Points |
| --- | --- | --- | --- | --- |
| 56 | 50 | no | 25 | 0 |
| 52 | 50 | no | 31 | 0 |
| 39 | 50 | yes | 50 | 1 |
| 38 | 39 | yes | 39 | 2 |
| 32 | 37 | yes | 37 | 3 |
| 20 | 35 | yes | 35 | 4 |

![Six tables with the two leeks on each; two tables are given up with the shortest leeks and four are won](14-leeks.svg)
<p align="center">Figure 15: The two tables that cannot be won get the two shortest leeks, which leaves a longer one for each of the others</p>

### Python
```python
from collections import deque


def place_leeks(ours, theirs):
    ready = deque(sorted(ours))
    placed = [None] * len(theirs)
    for table in sorted(range(len(theirs)), key=lambda t: -theirs[t]):
        placed[table] = ready.pop() if ready[-1] > theirs[table] else ready.popleft()
    return placed
```

### JavaScript
```javascript
function placeLeeks(ours, theirs) {
  const ready = [...ours].sort((a, b) => a - b);
  let light = 0;
  let heavy = ready.length - 1;
  const placed = new Array(theirs.length).fill(null);
  const tables = theirs.map((_, t) => t).sort((a, b) => theirs[b] - theirs[a]);
  for (const table of tables) {
    placed[table] = ready[heavy] > theirs[table] ? ready[heavy--] : ready[light++];
  }
  return placed;
}
```

**Why it is right.** There are two cases, for their longest leek still on a table, `r`, and your longest in hand, `x`.

If `x` does not beat `r`, nothing you have does. The table is lost in every plan. Take a best plan that puts some other leek there, and exchange it with your shortest: the table is still lost, and the other table now has a longer leek than before.

If `x` does beat `r`, take a best plan that puts `y` there instead, with `x` at a table against some `s` no longer than `r`. Exchange them. If `y` was beating `r`, it also beats `s`, so both tables are won. If `y` was not beating `r`, that table is gained and at most one is lost. Either way you have no fewer points.

**Complexity.** $O(n \log n)$ for two sorts, with two ends of one sorted list doing the rest, as in Chapter 1. The slow way tries $n!$ placements. **Edge cases.** The two villages must have equally many leeks. With none, there is nothing to place.

**The change that breaks it.** Let a draw be worth half a point. With your 5 and 2 against their 1 and 5, the function sees that 5 does not beat 5, gives up that table with the 2, and wins the other: one point. Placing 5 against 5 and 2 against 1 gives a point and a half. The first case of the proof said that a table you cannot win is lost anyway, and a draw is neither won nor lost. Now it can be right to spend the longest leek on half a point or to save it, depending on the rest. Taking their leeks from the longest down, each table still gets either your longest or your shortest leek in hand, so a table with one entry for each number of leeks given up so far finds the best plan in $O(n^2)$.

## Problem 16: Coal for the steam launch

A steam launch sets out along a canal of 26 miles with an empty bunker. She burns one sack of coal a mile, and the bunker holds 8 sacks. Coal is sold at five wharfs, at different prices. What is the least she can spend to reach the far end?

| Wharf at mile | 0 | 5 | 9 | 14 | 20 |
| --- | --- | --- | --- | --- | --- |
| Pounds a sack | 4 | 3 | 6 | 2 | 5 |

Two captains answer at once. The first fills the bunker at every wharf, so as never to be caught out. She pays £111 and arrives with two sacks left over. The second buys at each wharf just enough to reach the next, and pays £104. The best is £86.

Both are ignoring the same thing. A sack bought cheaply can be carried past a dear wharf, but only so far, because the bunker is small. So instead of asking what to buy at each wharf, ask what to *burn* on each mile.

**A bound, mile by mile.** Suppose she always burns her oldest coal first; the total paid does not depend on which sack is thrown in the fire. A sack loaded at mile `m` is then gone by mile `m + 8`, since no more than eight sacks are ever aboard. So the coal burnt on the mile starting at `x` came from a wharf somewhere in the last eight miles, and it cost at least the lowest price among those. Add that up over all 26 miles and you have an amount that no plan can beat: £86.

![The cheapest price that can be aboard on each of 26 miles, as bars under the reach of each wharf](14-coal.svg)
<p align="center">Figure 16: Every mile is burnt at the lowest price within eight miles behind; the area is £86, and only mile 13 has to use the dear wharf at 9</p>

**Reaching the bound.** Imagine that the wharfs let you *pay when you burn*, and take back unburnt coal for nothing. Then the plan is easy:

- At every wharf, hand back any coal aboard that costs as much as the coal sold here, or more.
- Fill the bunker with the coal sold here.
- Burn the cheapest coal aboard first, and pay for it as it burns.

At every moment the bunker holds, in order, coal at rising prices, and the front of it is the cheapest that could possibly be aboard. So each mile costs exactly its lower bound. Of course no wharf takes coal back. But the captain can work the whole thing out before she sails, and buy at each wharf only the sacks that the plan burns: 5, 8, 1, 8 and 4.

### Python
```python
def cheapest_coal(wharfs, miles, hold):
    bunker = deque()
    aboard = at = cost = 0
    for mile, price in [w for w in wharfs if w[0] < miles] + [(miles, 0)]:
        to_burn = mile - at
        if to_burn > aboard:
            return None
        aboard -= to_burn
        while to_burn:
            paid, sacks = bunker[0]
            used = min(sacks, to_burn)
            cost += used * paid
            to_burn -= used
            if used == sacks:
                bunker.popleft()
            else:
                bunker[0] = (paid, sacks - used)
        while bunker and bunker[-1][0] >= price:
            aboard -= bunker.pop()[1]
        if aboard < hold:
            bunker.append((price, hold - aboard))
            aboard = hold
        at = mile
    return cost
```

### JavaScript
```javascript
function cheapestCoal(wharfs, miles, hold) {
  const bunker = [];
  let front = 0;
  let aboard = 0;
  let at = 0;
  let cost = 0;
  for (const [mile, price] of [...wharfs.filter((w) => w[0] < miles), [miles, 0]]) {
    let toBurn = mile - at;
    if (toBurn > aboard) return null;
    aboard -= toBurn;
    while (toBurn > 0) {
      const batch = bunker[front];
      const used = Math.min(batch.sacks, toBurn);
      cost += used * batch.price;
      toBurn -= used;
      batch.sacks -= used;
      if (batch.sacks === 0) front++;
    }
    while (bunker.length > front && bunker[bunker.length - 1].price >= price) {
      aboard -= bunker.pop().sacks;
    }
    if (aboard < hold) {
      bunker.push({ price, sacks: hold - aboard });
      aboard = hold;
    }
    at = mile;
  }
  return cost;
}
```

The bunker is a queue with two ends: coal is burnt from the front, and dear coal is handed back from the back. That is the queue of candidates that Chapter 2, Sliding Windows, uses for the highest or lowest value in a window, which is no accident, since "the lowest price within the last eight miles" is such a lowest value. Coal is stored in batches of one price, so the work does not depend on how many sacks there are.

How much is a bigger bunker worth? Run the function for several sizes and you can tell the captain before she orders one.

| Sacks the bunker holds | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 or more |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Least cost in pounds | cannot arrive | 98 | 92 | 86 | 80 | 77 | 74 | 71 |

Up to nine, each extra sack saves £6. The savings then halve, and beyond twelve there are none, because from the cheap wharf at mile 14 to the end is twelve miles.

**Complexity.** Each wharf adds one batch and each batch is removed once, so the pass is $O(n)$ for wharfs listed in order along the canal; sort them first if they are not. **Edge cases.** A gap wider than the bunker returns nothing, and so does a first wharf that is not at mile 0. Wharfs at or past the end are ignored. A canal of no miles costs nothing.

## Problem 17: One fleece a day

A trader deals in fleeces. Every day has one price, at which she may buy one fleece, or sell one she owns, or do nothing. She starts with none, may store as many as she likes, and knows the prices for the week: 5, 8, 3, 9, 12, 4 and 10 pounds. What is the most profit she can make?

The best is £19.

An eager rule says: whenever today's price is above the cheapest fleece in the store, sell that one. On these prices it makes £15. On the three days 1, 2, 10 it does much worse, selling at 2 for a profit of £1 when waiting would have made £9. Selling early is a mistake you can only see later. So is not selling.

**A choice that can be taken back.** Here is a greedy rule that sells early anyway, and arranges to change its mind. Suppose she bought at 5 and sold at 8. If a price of 12 comes along, she would rather have kept the fleece until then. The difference between the two plans is `12 - 8`: exactly the profit of a pretend trade that buys at 8 and sells at 12. So after a sale at 8, write 8 on the list of things that can be bought. "Buying" it later means cancelling the sale.

Each day can be in one of three states: buy, nothing, sell. Moving a day one step from sell towards buy costs its price. A day with a sale can take two such steps, first to nothing and then to a purchase of its own, so its price goes on the list *twice*.

| Day's price | Cheapest on the list | Trade | Profit so far | List afterwards |
| --- | --- | --- | --- | --- |
| 5 | 5 | none | 0 | 5 |
| 8 | 5 | +3 | 3 | 8, 8 |
| 3 | 3 | none | 3 | 3, 8, 8 |
| 9 | 3 | +6 | 9 | 8, 8, 9, 9 |
| 12 | 8 | +4 | 13 | 8, 9, 9, 12, 12 |
| 4 | 4 | none | 13 | 4, 8, 9, 9, 12, 12 |
| 10 | 4 | +6 | 19 | 8, 9, 9, 10, 10, 12, 12 |

On the fifth day the trade used an 8, which cancels the sale of the second day. What she really does is buy at 5 and sell at 12, buy at 3 and sell at 9, and buy at 4 and sell at 10.

![Seven daily prices with arrows joining each purchase to its sale, and a line at seven pounds that all three arrows cross](14-fleeces.svg)
<p align="center">Figure 17: The three trades of the best week; the line at £7 is crossed upwards three times, once for each cheap day that a later dear day can use</p>

### Python
```python
def fleece_profit(prices):
    buyable, profit = [], 0
    for price in prices:
        heapq.heappush(buyable, price)
        if buyable[0] < price:
            profit += price - heapq.heappop(buyable)
            heapq.heappush(buyable, price)
    return profit
```

### JavaScript
```javascript
function slipInto(descending, value) {
  let low = 0;
  let high = descending.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (descending[middle] > value) low = middle + 1;
    else high = middle;
  }
  descending.splice(low, 0, value);
}

function fleeceProfit(prices) {
  const buyable = [];
  let profit = 0;
  for (const price of prices) {
    slipInto(buyable, price);
    if (buyable[buyable.length - 1] < price) {
      profit += price - buyable.pop();
      slipInto(buyable, price);
    }
  }
  return profit;
}
```

Python uses a heap. JavaScript has none, so `slipInto` keeps a list in falling order by binary search, with the cheapest at the end, where `pop` is quick. Inserting into the middle moves other entries, so that version is $O(n^2)$ in the worst case. The moving is done by the engine and is fast for some thousands of days; for more, use the heap of Chapter 8.

### Why taking back is enough

A profit of £7 on a trade from 5 to 12 can be split into seven slices of £1: from 5 to 6, from 6 to 7, and so on. Fix one slice, say from 7 to 8. Seen from there, prices have only two kinds: *cheap* days, at 7 or less, and *dear* days, above 7. A trade earns this slice if it buys on a cheap day and sells on a later dear one. So however she trades, this slice brings in at most as many pounds as there are pairs you can form of a cheap day and a later dear day, each day used once. In this week the cheap days are the first, third and sixth, and three pairs is the most.

Now watch the list at that same slice. A cheap day adds one cheap entry to it. A dear day removes a cheap entry if there is one, and adds none. So the cheap entries behave like tokens: each cheap day puts one down, each dear day picks one up if it can. That is the best pairing possible. And it happens *for every slice at once*, because the rule always takes the cheapest entry, whatever slice you are looking from.

Every slice reaches its limit, so the total does: 1, 2, 3, 3, 3, 3, 2, 1 and 1 pounds for the slices from £3 up to £12, which add to 19.

**Complexity.** $O(n \log n)$ with a heap; the table method, with a row for each day and a column for each number of fleeces in store, takes $O(n^2)$. **Edge cases.** Falling prices give 0, as does a single day. Equal prices trade nothing, because the test is strict.

Taking back is perhaps the most useful extension of the greedy method. Chapter 8 uses it when a new repair pushes the longest accepted one off the list. The recipe: make the tempting choice, and record what it would cost to undo it as one more option for later.

## Problem 18: The prop table

A small theatre has a table beside the stage with room for three props. Every scene needs one prop. If it is on the table, good. If not, somebody runs to the store to fetch it, and if the table is full, one of the others goes back. The running order is fixed. How few trips can they manage?

The scenes need, in order: drum, bell, crown, drum, apple, crown, apple, bell, crown, egg, apple, bell.

The stage manager's habit is to send back whatever has not been touched for longest. That makes 8 trips. With the script in hand, 5 are enough.

When the apple is first needed, the table holds the drum, the bell and the crown. The habit sends back the bell, untouched since the second scene, although it is wanted again three scenes later. The drum was used a moment ago and is never needed again. Past use says nothing here, and the script says everything: **send back the prop whose next use is furthest away**, counting "never" as furthest of all.

![Bars showing which props are on the table during twelve scenes under the two rules](14-prop-table.svg)
<p align="center">Figure 18: Each bar starts with a trip to the store; looking ahead lets the bell stay on the table from its first scene to its last</p>

The first pass goes backwards through the scenes to find, for each, when its prop is next wanted. The second goes forwards. The habit is written out as well, for comparison: Python dictionaries and JavaScript sets both remember the order of insertion, so removing a prop and adding it again puts it last, and the stalest is always first.

### Python
```python
def fewest_fetches(needs, room):
    if room < 1:
        return None
    never = len(needs)
    next_use, upcoming = [never] * len(needs), {}
    for i in range(len(needs) - 1, -1, -1):
        next_use[i] = upcoming.get(needs[i], never)
        upcoming[needs[i]] = i
    table, fetches = {}, 0
    for i, prop in enumerate(needs):
        if prop not in table:
            fetches += 1
            if len(table) == room:
                del table[max(table, key=table.get)]
        table[prop] = next_use[i]
    return fetches


def fetches_dropping_stalest(needs, room):
    if room < 1:
        return None
    table, fetches = {}, 0
    for prop in needs:
        if prop in table:
            del table[prop]
        else:
            fetches += 1
            if len(table) == room:
                del table[next(iter(table))]
        table[prop] = True
    return fetches
```

### JavaScript
```javascript
function fewestFetches(needs, room) {
  if (room < 1) return null;
  const never = needs.length;
  const nextUse = new Array(needs.length).fill(never);
  const upcoming = new Map();
  for (let i = needs.length - 1; i >= 0; i--) {
    nextUse[i] = upcoming.get(needs[i]) ?? never;
    upcoming.set(needs[i], i);
  }
  const table = new Map();
  let fetches = 0;
  needs.forEach((prop, i) => {
    if (!table.has(prop)) {
      fetches++;
      if (table.size === room) {
        let goes = null;
        for (const [held, next] of table) {
          if (goes === null || next > table.get(goes)) goes = held;
        }
        table.delete(goes);
      }
    }
    table.set(prop, nextUse[i]);
  });
  return fetches;
}

function fetchesDroppingStalest(needs, room) {
  if (room < 1) return null;
  const table = new Set();
  let fetches = 0;
  for (const prop of needs) {
    if (!table.delete(prop)) {
      fetches++;
      if (table.size === room) table.delete(table.values().next().value);
    }
    table.add(prop);
  }
  return fetches;
}
```

**Why it is right.** Look at the first moment when some best plan disagrees with the rule. The rule sends back `f`, the plan sends back `g`, and `g` is needed sooner. Change the plan to send back `f` and keep `g`. From then on, copy the old plan, with a table that differs in one place: where the old one has `f`, the new one has `g`. If the old plan sends back `f` at some point, send back `g`, and the tables are equal. Otherwise the day comes when `g` is needed, before `f` is. The old plan has to fetch `g`, sending something back. The new plan already has it, and uses the trip to fetch `f` instead, or saves the trip if `f` is what went back. The tables are equal again and no trip was added. So agreeing with the rule for one step longer never costs anything.

**Complexity.** For $n$ scenes and room for $k$ props, $O(nk)$ as written, because it looks over the table at each trip. A heap ordered by next use makes it $O(n \log k)$. **Edge cases.** A table without room returns nothing, since no scene could be played. No scenes need no trips.

### What not knowing the future costs

This rule is well known from computer memory, where the "table" is a cache and the "props" are pages. László Bélády described it in 1966. A proof that it is optimal came with a paper by Mattson, Gecsei, Slutz and Traiger in 1970. A real cache has no script, so it uses habits, and sending back the stalest entry is the best known of them, under the name *least recently used*. The rule that sees the future still has a job: it tells you how much room for improvement there is.

The table shows both functions on four artificial streams of 10,000 requests for 50 things.

| Requests | Room for | With the script | By habit |
| --- | --- | --- | --- |
| Some things much more popular | 10 | 2,889 | 4,892 |
| All equally popular | 10 | 5,080 | 8,026 |
| Runs that keep returning to recent things | 10 | 1,620 | 2,503 |
| The same fifty in a fixed loop | 10 | 8,170 | 10,000 |
| The same fifty in a fixed loop | 40 | 2,080 | 10,000 |

In the last two rows the habit never once finds what it needs. In a loop, the stalest thing is exactly the one wanted next, so it is always the one just sent back. The small version is easy to follow by hand: four props in a loop of 40 scenes, with room for three, need 16 trips with the script and 40 by habit.

How bad can it get? In 1985 Daniel Sleator and Robert Tarjan showed that the habit never makes more than about `k` times as many trips as the best plan, where `k` is the room on the table, and that no fixed rule without knowledge of the future can promise better than that. The loop comes close to this limit when the loop is one longer than the table.

## Good enough, and how far off

Sometimes the greedy rule is wrong and you use it anyway, because the right answer would take a week to compute. That is respectable on one condition: you can say how wrong it can be.

A mill has several identical looms and a list of orders, each needing some whole number of days on one loom. Which order goes on which loom, so that everything is finished as early as possible? Splitting the orders evenly is a hard problem in general, and the exact methods for it are the searches of Chapter 12 and the tables of Chapter 13. The rule a foreman would use needs three lines: give each order, as it comes, to the loom that is free first.

### Python
```python
def looms_finish(orders, looms):
    loads = [0] * looms
    for hours in orders:
        lightest = loads.index(min(loads))
        loads[lightest] += hours
    return max(loads)
```

### JavaScript
```javascript
function loomsFinish(orders, looms) {
  const loads = new Array(looms).fill(0);
  for (const hours of orders) {
    const lightest = loads.indexOf(Math.min(...loads));
    loads[lightest] += hours;
  }
  return Math.max(...loads);
}
```

The function returns the day on which the last loom stops, and needs at least one loom. How bad can the result be? Take seven orders on three looms: six of 1 day and then one of 3. The small ones spread out, two to a loom, and the long one starts on day 2 and ends on day 5. Putting the long order on a loom of its own finishes on day 3.

It never gets much worse than that, and the reason fits in a few lines. Look at the order that finishes last. Say it takes `p` days and started on day `s`. Until day `s` every loom was busy, or it would have started sooner. So with `m` looms there are at least $m \cdot s + p$ days of work, and even a perfect split needs at least $s + p/m$. A perfect split also needs at least `p`, for that order alone. Our finish is $s + p$, which is the first of those limits plus $p(1 - 1/m)$, and `p` is at most the best possible. So the rule never takes more than $2 - 1/m$ times the best. For three looms that is $5/3$, exactly the example above. Ronald Graham published this in 1966, in one of the first papers to give a guarantee for a rule that is not exact.

The bad example had its longest order at the end. So sort first, longest order first. Graham showed in 1969 that this version never exceeds $4/3 - 1/(3m)$ times the best. It is still not exact: orders of 3, 3, 2, 2 and 2 days on two looms take 7 days this way and can be done in 6.

![Two looms with the orders placed longest first and placed best, and a chart of how far each rule is from the best on random cases](14-looms.svg)
<p align="center">Figure 19: Above, a case in which longest first is a day late; below, how often each rule lands how far from the best</p>

A guarantee covers the worst case. The usual case is a matter of measurement. For the lower half of the figure, 3,000 random sets of nine orders, each of 1 to 20 days, were placed on three looms and compared with the best split, found by trying everything.

| Rule | Exactly right | Average excess | Worst excess seen | Worst possible |
| --- | --- | --- | --- | --- |
| In order of arrival | 4% | 14% | 63% | 67% |
| Longest first | 49% | 2.4% | 17% | 22% |

One sort takes most of the waste out. For a mill that is probably the end of the matter, since its estimates of the days are probably off by more than that.

Two more guarantees are worth knowing.

**Whole spices.** If the spices of Problem 2 must be taken whole, value per gram can fail badly. With a bag of 60 grams, 1 gram worth £2 and a 60-gram block worth £60, the rule takes the £2 and has no room for the block. But compare the rule's bag with the single most valuable spice that fits, and keep the better one. That is always worth at least half the best. Fill by value per gram until the first spice that does not fit. If you could take a part of that one, you would have the best bag for spices that can be split, which is at least as good as any bag of whole ones. So the bag plus that one spice is worth at least the best, and one of the two must be worth half of it.

**Covering a list.** A festival desk needs volunteers who between them speak six languages, and wants as few as possible. The rule is to add whoever speaks the most languages still missing. It can be fooled: if two people speak languages 1 to 3 and 4 to 6, and a third speaks 2 to 5, the rule starts with the third and needs all of them. But it never needs more than about $1 + \ln k$ times the best number, where `k` is the most languages any one person speaks. This was proved in the 1970s, by David Johnson, László Lovász and Vašek Chvátal in separate papers.

In an interview, "this rule is not exact, but it is never more than twice the best, and here is why" is a strong sentence. "It should be fine in practice" is a weak one.

## Counting the steps

How much does a greedy rule save? Problem 1 can be solved in four ways, and the steps of each can be counted. Trying every subset of talks takes $2^n$ checks. A search that adds talks one by one, and never adds one that clashes, visits only the sets without a clash. A table, sorted by end, compares each talk with every earlier one. The greedy rule sorts and makes one pass.

The first function below counts the last three: calls of the search, cells of the table, and comparisons made by the sort plus one step for each talk.

### Python
```python
def talk_steps(talks):
    compared = calls = 0

    def by_end(a, b):
        nonlocal compared
        compared += 1
        return a[1] - b[1] or a[0] - b[0]

    ordered = sorted(talks, key=functools.cmp_to_key(by_end))

    def search(i, free_from):
        nonlocal calls
        calls += 1
        if i < len(ordered):
            search(i + 1, free_from)
            if ordered[i][0] >= free_from:
                search(i + 1, ordered[i][1])

    search(0, 0)
    return calls, len(talks) * (len(talks) - 1) // 2, compared + len(talks)


def most_talks_unsorted(talks, last_minute):
    latest = [-1] * (last_minute + 1)
    for start, end in talks:
        latest[end] = max(latest[end], start)
    count = free_from = 0
    for end, start in enumerate(latest):
        if start >= free_from:
            count += 1
            free_from = end
    return count
```

### JavaScript
```javascript
function talkSteps(talks) {
  let compared = 0;
  let calls = 0;
  const ordered = [...talks].sort((a, b) => {
    compared++;
    return a[1] - b[1] || a[0] - b[0];
  });
  function search(i, freeFrom) {
    calls++;
    if (i === ordered.length) return;
    search(i + 1, freeFrom);
    if (ordered[i][0] >= freeFrom) search(i + 1, ordered[i][1]);
  }
  search(0, 0);
  return [calls, (talks.length * (talks.length - 1)) / 2, compared + talks.length];
}

function mostTalksUnsorted(talks, lastMinute) {
  const latest = new Array(lastMinute + 1).fill(-1);
  for (const [start, end] of talks) latest[end] = Math.max(latest[end], start);
  let count = 0;
  let freeFrom = 0;
  latest.forEach((start, end) => {
    if (start >= freeFrom) {
      count++;
      freeFrom = end;
    }
  });
  return count;
}
```

The talks for this table start at random minutes of a ten-hour day and last 15 to 60 minutes. Each figure is the middle one of five random days.

| Talks | Every subset | Search, no clashes | Table | Sort and pass |
| --- | --- | --- | --- | --- |
| 5 | 32 | 49 | 10 | 14 |
| 10 | 1,024 | 603 | 45 | 35 |
| 15 | 32,768 | 6,337 | 105 | 59 |
| 20 | 1,048,576 | 25,843 | 190 | 83 |
| 25 | 33,554,432 | 211,173 | 300 | 113 |
| 30 | 1,073,741,824 | 591,119 | 435 | 141 |

![Four curves on a scale where each step is ten times more; two rise steeply and two stay almost flat](14-growth.svg)
<p align="center">Figure 20: The search that skips clashes is far better than all subsets, and still grows by about ten times for every six or seven talks</p>

The search makes more calls than there are subsets at 5 talks, because it also counts its half-finished sets. By 30 it is nearly two thousand times better than trying everything, and four thousand times worse than sorting.

Between the last two columns there is less in it than you might expect. With 30 talks nobody would notice the difference between 435 steps and 141. That is a useful thing to say aloud when you are not sure of a greedy rule: for small inputs the table is safe and costs nothing. At 100,000 talks it is another matter. The table would need about five billion comparisons, and the sort made 1,531,765.

### The sort is the bill

In nearly every solution of this chapter the pass is trivial and the sort is the whole cost. So the only way to go faster is not to sort. The second function above does that for talks measured in whole minutes. Of all the talks that end at the same minute, only the one that starts *latest* can matter: if any of them fits, that one does. So one array slot for each minute holds the latest start, and walking through the array visits the ends in order.

That takes $O(n + T)$ for a period of $T$ minutes. For a million talks spread over a year it ran about eight times faster than the version with the sort, on one busy laptop, so treat the factor as a rough one. The price is in the conditions. Times must be whole numbers, the range must not be huge, and every talk must last at least a minute. An announcement from 13 to 13 would compete for a slot with the talk from 11 to 13 and push it out.

## Debugging clinic

Each program below runs without an error and passes at least one sensible example. Before reading on, find a small input that breaks it. The first five are code. The sixth is a proof.

### 1. One talk too few

```text
def most_talks_1(talks):
    count, free_from = 0, float("-inf")
    for start, end in sorted(talks, key=lambda talk: (talk[1], talk[0])):
        if start >= free_from:
            count += 1
        free_from = end
    return count
```

It is right whenever no talk is skipped, so a tidy example passes. The smallest failure has three talks: 0 to 1, 0 to 2 and 1 to 2. The answer is 2, and this returns 1.

The last line of the loop is one level too far to the left. The stage is marked as busy until the end of *every* talk, attended or not. After the talk from 0 to 2 is refused, `free_from` still moves on to 2, and the talk from 1 to 2 is refused because of a talk nobody went to.

The cure is to move the line under the `if`. The lesson is about invariants: write down what each variable *means*, here "the end of the last talk taken", and then ask at each line whether it is still true. A variable that describes the choices made may change only when a choice is made.

### 2. One hop too many

```text
def fewest_hops_2(reach):
    hops = layer_end = furthest = 0
    for tower in range(len(reach)):
        furthest = max(furthest, tower + reach[tower])
        if tower == layer_end:
            if furthest <= tower:
                return None
            hops += 1
            layer_end = furthest
    return hops
```

For reaches `[1, 1]`, two towers with one hop between them, it returns 2. For a single tower `[0]` it returns nothing, although the message is already there. Yet `[1, 2, 0]` gives the right answer, 2.

The loop visits the *last* tower as well. If a layer happens to end exactly there, the code hops once more, from the place where it should have stopped. When the last hop overshoots, `layer_end` is beyond the last tower, the test never fires, and the answer is right. So the program passes or fails depending on whether the last hop lands exactly on the end, which is a nasty property for a bug: examples with large reaches all pass.

Stop the loop one tower earlier, with `range(len(reach) - 1)`. In "how many steps to reach the end" problems, ask what happens *at* the end, and always try inputs of one and two items.

### 3. The cheap spice wins

```text
def spice_bag_value_3(spices, capacity):
    total, room = 0, capacity
    for grams, value in sorted(spices, key=lambda s: s[1] // s[0], reverse=True):
        take = min(grams, room)
        total += value * take / grams
        room -= take
    return total
```

Take a bag of 1 gram and two spices: 1 gram worth 1, and 2 grams worth 3. The second is worth 1.5 a gram, so the best bag is worth 1.5. This returns 1.

`//` rounds the value per gram down, so 1.5 becomes 1 and the two spices tie. The sort then leaves them in the order given. With prices in the hundreds and a handful of spices, two of them seldom round to the same whole number, and tests with round figures will not show it.

The rule is right and the key is damaged. A key must keep every difference that matters. Use real division, or better, compare by multiplying as in Problem 8. There is a second fault waiting in the same line: a spice with no stock divides by zero, which the version in Problem 2 filters out.

### 4. The captain who always finds something cheaper

```text
def cheapest_coal_4(wharfs, miles, hold):
    stops = wharfs + [(miles, 0)]
    here = cost = aboard = 0
    while here < len(stops) - 1:
        mile, price = stops[here]
        near = [j for j in range(here + 1, len(stops)) if stops[j][0] - mile <= hold]
        if not near:
            return None
        best = min(near, key=lambda j: stops[j][1])
        buy = max(0, stops[best][0] - mile - aboard)
        cost += buy * price
        aboard += buy - (stops[best][0] - mile)
        here = best
    return cost
```

This tries to improve on Problem 16 without a queue: look at all the wharfs within reach, sail to the cheapest, and buy just enough to get there.

Coal costs 2 at mile 0 and 1 at mile 1, the canal is 2 miles long, and the bunker holds 2. The best is one sack at each: 3. The program pays 4. The end of the canal is entered as a wharf with a price of 0, so when it is within reach it is always the cheapest, and the captain sails past the wharf at mile 1.

It is tempting to blame that made-up price. Take it away, though, and the same thing happens with real wharfs: she passes one at 3 to reach one at 2, on coal bought at 4. The rule itself is wrong. What she should look for is the *first* wharf that is cheaper than this one, and buy just enough to reach it. If there is none within reach, she should fill up. A plan built on that rule is right, and gives the same answers as the queue. "Best in sight" and "first improvement" are different rules, and here only the second has a proof.

### 5. Half a change of mind

```text
def fleece_profit_5(prices):
    buyable, profit = [], 0
    for price in prices:
        if buyable and buyable[0] < price:
            profit += price - heapq.heappop(buyable)
        heapq.heappush(buyable, price)
    return profit
```

It looks like a tidied version of Problem 17: the price goes on the list once instead of twice. It gives £19 for the prices in the text. For 1, 2, 3, 3 it gives £2, and the best is £3: buy at 1 and 2, and sell twice at 3.

Follow the second day. The program sells at 2 and lists 2 once. On the third day it uses that 2 to cancel the sale, for a total of 2 so far. Now the second day is a day on which nothing happened, and she could still have *bought* on it. That option was never written down. A day that sold can be moved two steps, from selling to nothing and from nothing to buying, and each step needs its own entry.

When a greedy method allows changes of mind, list the states each item can be in and check that every possible step between them is on the list. Then test against brute force with four or five items. Tests of up to three days would never have found this.

### 6. A proof with a hole

> Take the shortest talk first, then the shortest that still fits, and so on. *Proof.* Take any best day. If the shortest talk `s` is not in it, some talk in it must clash with `s`, otherwise `s` could be added. Exchange that talk for `s`. The number of talks is unchanged, and `s` is shorter, so it leaves more room for the others. So some best day contains `s`, and we continue in the same way.

You know that the conclusion is false: on the six talks of Problem 1 this rule attends two instead of three. Which sentence is wrong?

"Exchange that talk for `s`." There may be *two* talks in the best day that clash with `s`, one overlapping its beginning and one its end. Taking one out does not make room for `s`. In the example, `s` is the talk from 12 to 14, and it clashes with both 10 to 13 and 13 to 16.

The proof does show something. The talk the rule picks is the shortest of those still open, so no other open talk can lie strictly inside it, and it clashes with at most two members of a best day. So this rule attends at least half as many talks as the best. A proof with a hole often proves a weaker statement, and noticing which one is a good way to find the hole.

When you check an exchange argument, ask three things. How many items must come out for one to go in? Does the new item clash with anything *other* than what came out? Is the exchanged answer still valid under every rule in the question, including the ones the proof never mentions?

### Before you say "done"

- Try no items, one item, two equal items, and items that just touch.
- Check the total as well as the pass where a loop must close, as on the ring railway: with 1 unit of water and a need of 2 at a single station, the pass alone names a station that does not exist.
- Sort by what the proof uses: end and not start, value per unit and not value.
- In JavaScript, copy before you sort if the caller still needs the original order.
- Do not trust the example in the question. It was often chosen so that several rules agree.

## Which pattern is it?

Twelve short descriptions follow. For each, decide on a method before reading the answer. Several come in pairs that differ by a few words.

**1. Vehicles on a small ferry.** A ferry has one lane of 60 metres. Vehicles of different lengths are waiting, and any may be called forward. Get as many aboard as possible.

Greedy, shortest first. The items are whole and share a budget, which is usually a warning, but here every vehicle counts the same. If the best load leaves out the shortest vehicle, exchange any vehicle aboard for it: the load still fits.

**2. The same ferry, with fares.** Each vehicle now pays its own fare. Take the most money.

A table, Chapter 13. Length and fare can pull in different directions, and an exchange that helps one may hurt the other. This is the workshop problem with metres in place of pounds.

**3. The same ferry, with three lanes.** Can all fourteen waiting vehicles be loaded?

Backtracking, Chapter 12, or a table if the lengths are small whole numbers. "Longest first into the emptiest lane" is a good first try, and if it succeeds the answer is yes. If it fails you know nothing, since it is only a good guess.

**4. Sponsors on the radio.** Thirty adverts from six sponsors must be read out, never two in a row from the same one. Can it be done, and in what order?

Greedy with a heap, Chapter 8: at each step read an advert from the sponsor with the most left, unless they had the last one. The bound is easy to state. If one sponsor has more than half of the adverts, rounded up, it cannot be done.

**5. Finishing the hedges by Friday.** A list of hedges must be cut in the given order over five days, with whole hedges only. What is the shortest working day that suffices?

Binary search on the answer, Chapter 6, with a greedy check inside. For a given length of day, cut as many hedges as fit and count the days. Filling each day as far as possible stays ahead, so the check is exact.

**6. Huts across the moor.** Huts stand along a path. A walker can cover at most 20 km in a day. What is the fewest nights?

Greedy: walk to the furthest hut within reach. Being further along is never worse.

**7. The same huts, with prices.** Every hut charges differently. What is the cheapest crossing?

A table: the least cost of sleeping at hut `i` is its price plus the lowest cost among the huts a day's walk behind. Now a hut further along may be a dearer one, so being ahead is no longer enough. It resembles the coal problem, but nights cannot be stored up where they are cheap.

**8. Matching candlesticks.** An antiques dealer has 20 candlesticks of different heights and wants 10 pairs, with the differences in height adding up to as little as possible.

Greedy: sort, then pair neighbours. If two pairs cross or nest in the sorted order, exchanging partners never makes the total larger. Leave out one word, and let the dealer keep some candlesticks unpaired, and it becomes a small table.

**9. Lamps along the promenade.** Some of the lamps are broken. If at most three can be repaired, what is the longest stretch that could be lit?

A sliding window, Chapter 2. It moves forward and never goes back, like a greedy method, but it makes no choice that needs defending: it looks at the longest valid stretch ending at every lamp.

**10. Collecting milk samples.** A van must visit nine farms and return to the laboratory. Is going to the nearest farm not yet visited a safe rule?

No. It is quick and sometimes good, and the last leg home can be terrible. For nine farms, a table over sets of farms gives the exact answer, as in the piano tuner's round of Chapter 13.

**11. The quiz squad.** Choose five players with the highest total score, with no more than two from any one school.

Best first, and it is exact. The limit divides the players into groups that do not overlap, so the exchange property holds. Add "and at least two under eighteen" and stop to think: the ages cut across the schools.

**12. Pumps for nine villages.** Pipes between pairs of villages have known costs. Every village must be connected to every other as cheaply as possible.

Greedy on a network, Chapter 11: take the cheapest pipe that does not close a loop. Ask instead for the cheapest route between two particular villages, and it becomes Dijkstra's method, which is greedy too, with a different idea of "nearest".

## Explaining it in an interview

Say the rule first, then the reason: "I sort the talks by end time and take each one that fits. The earliest-ending talk is always safe, because swapping it into any best schedule cannot cause a clash." If you can, name the kind of argument: exchange, staying ahead, or a matching bound.

Then say why the obvious alternatives fail, with a tiny counterexample for each. Interviewers often ask about a rule that does not work, and having "a talk from 9 to 18 would block everything" ready shows that the choice of key was deliberate.

Finally, give the cost, usually the sort, and the edge cases: empty input, ties, touching intervals and impossible inputs.

### Follow-up questions

**How do you know your greedy rule is correct and not just lucky?** Give the exchange argument, or the bound. If time allows, say you would also compare it with a brute force on thousands of small random inputs, and say what the generator would look like.

**What if the talks have different values and you want the most valuable set?** Earliest end no longer works, because a single valuable talk can beat three cheap ones. Sort by end time and use a table: the best value up to talk `i` is the better of skipping it, or its value plus the best value up to the last talk that ends before it starts, found by binary search. That is $O(n \log n)$, and it combines Chapters 6 and 13.

**In the relay problem, what if hops have different costs?** The layers no longer line up with cost, and you need a shortest-path method that handles weights, such as Dijkstra's, from Chapter 11.

**Why does the ring railway only need one pass?** Because a failure on the way out of station `i` rules out every start from the current one up to `i`. Each station is therefore either a start candidate once or ruled out once.

**The jobs arrive while you are working. Does your order still hold?** Not in general, because the proof assumed that all the jobs were there at the start. Take the knife grinder with one person to each bundle. If he may lay a bundle aside half done, the rule becomes "always work on the bundle with the least time *left*", looking again whenever a new one arrives. If he must finish what he starts, or if the groups differ in size, that rule can fail too, and the question becomes much harder.

## Two mock interviews

Both conversations are invented. The remarks in italics say what the interviewer is weighing at that point.

### The first: walking parties on the marsh

**Interviewer:** A warden leads walks across a marsh at night. Some visitors are nervous. Each one names the smallest party they would be willing to walk in, counting themselves. I want as many separate parties as possible, and nobody in a party smaller than the number they named. How many parties can there be?

**Candidate:** Let me make sure I have it. If the numbers are 3, 1, 2, 3, 2, 5, then the person who said 1 can walk alone. The two who said 2 can go together. The two who said 3 need a third, and the only one left said 5, who would refuse a party of three. So two parties. Does everybody have to go?

**Interviewer:** No. The rest can go home.

*A small question with a large effect. If everybody had to walk, the problem would be a different one, and the candidate has found that out before choosing a method.*

**Candidate:** Then I'd like to spend the easy-going people first. My guess is: sort by the number named, smallest first, and gather people until the party is as large as the largest number in it. Then close it and start the next.

**Interviewer:** Why close it at once? You could add more people.

**Candidate:** More people would only use up walkers who might make another party. Because I go in increasing order, the person I've just added has the largest number in the party. So once the party's size reaches that person's number, everyone in it is satisfied.

**Interviewer:** You called it a guess.

**Candidate:** Yes, let me try to prove it. I'd use staying ahead. Take any plan with some number of parties, and order its parties by the most demanding member in each. I claim that my first `k` parties use up no more of the sorted list than the other plan's first `k`.

**Interviewer:** Go on.

**Candidate:** For the first party: say the other plan's first party has `d` as its largest number. It has at least `d` people, all naming `d` or less. So the sorted list starts with at least `d` people who named `d` or less, and by the time I've gathered `d` people I have certainly closed a party. For the next one, the other plan's first two parties contain people up to some number `e`, and at least `e` of them are in the second party. I've used no more people than they had in the first, so there are at least `e` left for me who named `e` or less. I close a second party by then. And so on.

*This is the heart of the interview. The proof is short, it names what is being compared, and it uses the rule at the point where it is needed. A candidate who says "it's obviously best" at this point has lost most of what the question is worth.*

**Interviewer:** I'm happy with that. Code?

**Candidate:** One counter for people waiting and one for parties.

#### Python
```python
def most_walking_parties(demands):
    parties = waiting = 0
    for smallest in sorted(demands):
        waiting += 1
        if waiting >= smallest:
            parties += 1
            waiting = 0
    return parties
```

#### JavaScript
```javascript
function mostWalkingParties(demands) {
  let parties = 0;
  let waiting = 0;
  for (const smallest of [...demands].sort((a, b) => a - b)) {
    waiting++;
    if (waiting >= smallest) {
      parties++;
      waiting = 0;
    }
  }
  return parties;
}
```

**Candidate:** On the example, sorted, it's 1, 2, 2, 3, 3, 5. After the 1, one is waiting, which is enough: party one. The first 2 waits, the second 2 makes two: party two. Then 3, 3 and 5: three people are waiting, but the 5 wants five. The loop ends with two parties.

**Interviewer:** Is there anything odd about those last three?

**Candidate:** They are left over. After the second 3, two were waiting and three were needed. Even when I have three, I check against the newest person, who said 5. That is right, since the 5 would have to be in it. With nobody at all, the answer is 0. Someone who names 0 would count as satisfied at once; I'd treat that as 1, which this does already. The cost is the sort.

*Testing by hand, unasked, on the example from the start. The candidate also noticed the odd input before being asked about it.*

**Interviewer:** Now suppose nobody may be sent home.

**Candidate:** Then leftovers have to join somebody's party. My first thought is to run the same rule and put the leftovers in the last party. Let me try 1, 1, 1, 3. The rule makes three parties of one, and the 3 is left. Adding the 3 to the last party gives two people. That isn't enough, so I'd have to merge two of the parties: 1, 1 and 3 together, and 1 alone. Two parties, not three.

**Candidate:** So being eager can hurt now, because people I used up are needed as company later. I would stop trusting the rule and go to a table. In sorted order, let `best[i]` be the most parties that the first `i` people can form with nobody left over. The last party ends with person `i`, who names `d`, so it has at least `d` people, and `best[i]` is one more than the best among `best[0]` to `best[i - d]`. If I keep a running maximum, that's still linear after the sort.

**Interviewer:** Does the last party have to be the last few people in the order?

**Candidate:** I think so, by an exchange. If somebody in the most demanding party could be swapped with a more demanding person elsewhere, both parties would still be satisfied. The other party only gets easier to please, and this one already pleases its most demanding member. I would test that against brute force before I relied on it.

**Interviewer:** Good. Let's stop there.

*Strong. The candidate saw that the change broke the argument, and said which part: using up people was no longer free. They moved to a table without being pushed, and marked the last step as believed, not known. A warmer interviewer might have offered the counterexample. This candidate built one.*

### The second: harps for two festivals

**Interviewer:** A harp maker has finished an even number of harps. Exactly half must go to a festival in the north and half to one in the south. For each harp we know what it costs to send to each place. What is the least total cost?

**Candidate:** Greedy, I think. Take each harp in turn and send it to whichever festival is cheaper for it. When one festival has its half, the rest go to the other.

*A quick answer, with no example and no reason. That is not fatal, but the interviewer now wants to see whether the candidate can doubt it.*

**Interviewer:** Would you try it on something small?

**Candidate:** Two harps. The first costs 10 to the north and 9 to the south. The second costs 8 to the north and 1 to the south. The first goes south for 9. Then the south is full, so the second goes north for 8. That's 17. The other way round is 10 plus 1, 11. So that's wrong.

**Interviewer:** What went wrong?

**Candidate:** It depends on the order they come in. The first harp took the place in the south to save 1, when the second would have saved 7. All right, so I should fill the best places first. List every cost, all harps and both places, take the cheapest on the list, then the next cheapest for a harp not yet sent, and so on, as long as there's room.

*Better: the candidate found the counterexample alone and read a cause from it. But the repair answers the example and not the cause. "Saved 1 against saved 7" was the insight, and it has just been dropped.*

**Interviewer:** Does that fix your example?

**Candidate:** The cheapest is the second harp to the south, 1. Then the first goes north, 10. Yes, 11.

**Interviewer:** Before you code it, how would you convince me?

**Candidate:** I'd want to say that if the best plan doesn't use the cheapest cost on the list, I can swap it in. Say the cheapest is harp `h` going south. In the best plan `h` goes north, and some other harp `g` goes south. Swap the two. I gain on `h`, because south was cheaper for it. But `g` now goes north, and that could cost anything. So the swap doesn't work.

**Interviewer:** So?

**Candidate:** So either the rule is wrong or I need another proof. Let me look for an example that uses that gap. `h` costs 2 to the south and 3 to the north, so it hardly matters. `g` costs 4 to the south and 9 to the north, so for `g` it matters a lot. The rule sends `h` south for 2 and then `g` north for 9: 11. The other way is 3 plus 4, 7. It's wrong as well.

*This is the turning point. The candidate tried to prove the rule, noticed the exact step where the proof failed, and used that step to build the counterexample. Recovering like this often counts for more than a rule that was right by memory.*

**Interviewer:** Take a moment. What have both examples in common?

**Candidate:** What matters is never the cost itself. It's the *difference* between the two costs for one harp. In the swap I just wrote down, `h` moves one way and `g` moves the other, and the change in the total is made up of two differences and nothing else.

**Candidate:** So let me start from a plan that is simple and illegal: everything goes north. That's a fixed total. Now I have to move exactly half of them south. Moving a harp changes the total by its south cost minus its north cost, and those changes don't affect each other. I have to pick exactly half of them, so I pick the smallest.

**Interviewer:** Proof?

**Candidate:** The total for any legal plan is the all-north cost plus the sum of the differences for the harps that go south. The first part is the same for every plan. The second is a sum of `n` numbers out of a list, and that is smallest when they're the `n` smallest. There's nothing left to argue about.

**Interviewer:** Write it. Make the number going south an argument.

#### Python
```python
def cheapest_harp_split(costs, to_second):
    total = sum(first for first, _ in costs)
    extras = sorted(second - first for first, second in costs)
    return total + sum(extras[:to_second])
```

#### JavaScript
```javascript
function cheapestHarpSplit(costs, toSecond) {
  const extras = costs.map(([first, second]) => second - first).sort((a, b) => a - b);
  const allFirst = costs.reduce((sum, [first]) => sum + first, 0);
  return extras.slice(0, toSecond).reduce((sum, extra) => sum + extra, allFirst);
}
```

**Candidate:** Let me run it on four harps, written as north and south: 9 and 4, 3 and 2, 7 and 8, 5 and 1. All north costs 24. The differences are -5, -1, 1 and -4. The two smallest are -5 and -4, so the total is 15. My second rule would have taken the 1, then the 2, and then had to pay 7 and 9 in the north: 19.

*The check uses the failed rule as a comparison, on a new example. It costs half a minute and shows that the candidate now understands why the two differ.*

**Interviewer:** What does it cost, and can you do better than sorting?

**Candidate:** $O(n \log n)$. I don't need the order, only the smallest half, so a selection method would do it in linear time on average. I wouldn't bother unless this were shown to be slow.

**Interviewer:** And if there were three festivals?

**Candidate:** Then a harp has two differences and not one, and I can't put them in a single order. Moving one harp could start a chain: this one to the west, that one from the west to the south. I don't believe any sort does it. It's a problem of assigning things to places with limited room, which has its own methods, built on flows through a network. For a handful of harps, I could use a table on how many have gone to each place.

**Interviewer:** Thank you. That's a good place to stop.

*A pass, and perhaps a better one than if the first answer had been right. The final answer is correct, short and proved. The candidate also knew where it ends. What cost marks was answering before thinking: one minute on a two-harp example at the start would have saved ten. If you notice that you have named a rule and not a reason, say so yourself: "that's my first idea, let me try to break it."*

## Notes on Python and JavaScript

**Sorting numbers in JavaScript.** Without a comparison function, `sort` turns the items into text first, so `[10, 9, 1].sort()` gives `[1, 10, 9]`. Greedy code sorts numbers all the time, and small tests with single digits hide this.

**A comparison is not a yes or no.** In JavaScript the function must return a negative number, zero or a positive number. `(a, b) => a < b` returns `true` or `false`, which count as 1 and 0 and never as "before". In Node 22, sorting `[1, 2, 3, 4, 5]` with it leaves the list as it was, when the author wanted it reversed. Subtract, or, for a rule that is not a subtraction, return 1, -1 or 0 yourself, as `largestFromStrips` does in Exercise 10.

**Division in a key.** `value / grams` with zero grams raises an error in Python, which is at least loud. In JavaScript it gives `Infinity`, or `NaN` when both are zero. A comparison that returns `NaN` counts as "equal", and an item that is equal to everything is the fault that `order_fault` looks for. Filter such items out before the sort.

**Exactness.** Python's whole numbers never overflow, so comparing `a[0] * b[1]` with `b[0] * a[1]` is always exact. JavaScript's numbers are exact for whole values up to $2^{53}$, about nine thousand million million. Minutes times people will not reach that. Amounts in pence times large quantities might, and `BigInt` is the way out.

**Ties.** Both languages promise a stable sort: items that compare as equal stay in the order they had. JavaScript has required it since the 2019 edition of its standard. Python keeps the promise with `reverse=True` as well, so equal items are not reversed. This lets you sort by the second key first and the main key afterwards. It also means that a rule can be right only because of the order in which your test data happened to be typed. Shuffle the input in your tests.

**Changing the caller's list.** JavaScript's `sort` works in place, hence the copies `[...talks]` throughout this chapter. Newer engines have `toSorted`, which returns a copy. In Python, `sorted` copies and `list.sort` does not.

**Heaps.** Python's `heapq` gives the smallest item. For the largest, push negated numbers, or from Python 3.14 use the functions ending in `_max`, such as `heappush_max`. JavaScript has no heap at all. Two of the ways round that appear in this chapter: a second queue when the new items come out in order (Problem 7), and a sorted array with binary search when there are not too many of them (Problem 17).

**Repeatable tests.** `random.Random(seed)` in Python gives the same cases on every run. JavaScript's `Math.random` cannot be given a seed, so when a random test finds a counterexample, write it down before you do anything else.

## Try it

The first five are short. Exercises 6 to 12 are of middling length, and four of them come with code. The last five are the hardest.

**1. Charging stops.** Cars drive along a road with charging points. Given the range of a full battery, find the fewest stops.

*Hint:* do not stop until you have to, and when you do, stop at the furthest point you can reach.

*Solution:* keep the position of the last stop, starting at 0 with a full battery. Go through the charging points in order of position, with the destination added at the end. When a point is out of range of the last stop, stop at the point before it, the furthest one reachable, and count a stop; if the point is still out of range from there, the trip is impossible. Staying ahead proves it: after `k` stops the greedy car is at least as far along as any other plan. It is $O(n)$ once the points are sorted.

**2. Find the fewest talks to cancel so that the rest do not overlap.**

*Hint:* this is Problem 1 seen from the other side.

*Solution:* the most talks that can stay is Problem 1's answer, so cancel the rest: `len(talks) - most_talks(talks)`. With the six talks of Problem 1, cancel 3.

**3. Boats with two seats.** Each rescue boat carries at most two people and has a weight limit. Find the fewest boats.

*Hint:* the heaviest person must go in some boat; who, if anyone, should go with them?

*Solution:* sort by weight and pair the heaviest remaining person with the lightest if they fit together, otherwise send the heaviest alone. An exchange argument shows that pairing the heaviest with the lightest is never worse than any other partner. This is the two-index method of Chapter 1.

**4. Is largest first safe for these stamps?** A post office sells stamps worth 1, 5, 12 and 19 pence. Is largest first always optimal?

*Hint:* check every amount below the sum of the two largest values.

*Solution:* `largest_first_fails_at([1, 5, 12, 19], 31)` returns 15. Largest first pays 15 as 12 + 1 + 1 + 1, four stamps, while 5 + 5 + 5 needs three. So the post office should not let its machine choose stamps largest first. Small failures like this one hide easily: every amount below 15 is paid optimally.

**5. Heavy boxes on low shelves.** You have as many boxes as shelves, one box to a shelf. Lifting a box costs its weight times the height of its shelf. Which box goes where, for the least total effort? Try weights of 3, 9 and 5 kilograms and shelves at 40, 120 and 180 centimetres.

*Hint:* take two boxes and exchange them. Multiply out the difference.

*Solution:* heaviest on the lowest. If a box of weight `v` stands lower than a heavier one of weight `w`, exchanging them changes the total by `(v - w) × (height difference)`, which is negative. So sort the weights downwards and the heights upwards and multiply in pairs: 9 × 40 + 5 × 120 + 3 × 180 = 1,500. The opposite order gives 2,340. The same swap tells you that pairing large with *large* gives the greatest total, which is useful when the question is turned round.

**6. Ferns for the fete.** Each week you can either divide every fern in two, which doubles the number, or give one fern away. Starting with 3 ferns, what is the fewest weeks until you have exactly 20? What about 11?

*Hint:* going forwards you must decide each week. Go backwards from the number you want.

*Solution:* backwards, the two moves are "halve" and "add one". An odd number cannot be halved, so there you must add one. For an even number larger than the start, halve at once: adding ones first and halving later reaches the same place in more weeks, because two ones added before a halving do the work of a single one added after it. Once the number is no larger than the start, only giving away is left.

### Python
```python
def fewest_fern_weeks(have, wanted):
    if have < 1:
        return 0 if have == wanted else None
    weeks = 0
    while wanted > have:
        wanted = wanted + 1 if wanted % 2 else wanted // 2
        weeks += 1
    return weeks + have - wanted
```

### JavaScript
```javascript
function fewestFernWeeks(have, wanted) {
  if (have < 1) return have === wanted ? 0 : null;
  let weeks = 0;
  while (wanted > have) {
    wanted = wanted % 2 ? wanted + 1 : wanted / 2;
    weeks++;
  }
  return weeks + have - wanted;
}
```

From 3 to 20 takes 4 weeks: 3, 6, 5, 10, 20. From 3 to 11 takes 3: 3, 6, 12, 11. Doubling until you pass 20 and then giving away takes 7. Working from the end is worth trying whenever the last step is more restricted than the first.

**7. Resetting the stage.** After each talk in Problem 1 the stage needs an hour before the next can begin. How does the solution change? With the six talks of the example, how many fit? And if the time needed depends on *which* two talks follow each other?

*Hint:* which sentence of the proof mentions the gap?

*Solution:* change the test to `start >= free_from + 1`, or add an hour to the end of every talk and change nothing else. The end of the last talk is still the only fact the future depends on, so both proofs stand. Two of the six talks fit. If the gap depends on the pair, the talk that ends first might be the one that needs the longest reset, and ending first is no longer the best position. That is the case of the two halls in "What breaks each proof", and it needs a table over the last talk taken.

**8. Safe or not?** For which of these is best first exact, whatever the values? (a) Shifts, at most two on any one day. (b) Jobs that take one day each, where a set is allowed if some order finishes every one by its deadline. (c) Guests, where some pairs refuse to be in the same room.

*Hint:* look for a small set to which nothing from a larger one can be added.

*Solution:* (a) is safe: the days are groups that do not overlap. (b) is safe too. A set of jobs is allowed when, for every day `t`, no more than `t` of them are due by then. Compare a larger allowed set with a smaller one, and take the last day by which the larger has no more jobs due than the smaller. On the very next day it has more, so it contains a job due that day which the smaller set lacks. Add that job. From then on the smaller set's counts rise by one, and they are still no higher than the larger set's, which were allowed. (c) is not. Let one guest refuse two others who like each other. The set with only that guest cannot be extended by either of the two, so give the difficult guest a value of 3 and the others 2 each, and best first loses by 3 to 4.

**9. How bad is arrival order on two looms?** Find the smallest set of orders for which giving each to the first free loom takes one and a half times as long as necessary. Then suppose no order is longer than a tenth of the average work per loom. How far from the best can the rule be?

*Hint:* the bad example in the text spread small orders evenly and then brought a large one.

*Solution:* orders of 1, 1 and 2 days. Both looms are busy on day 1, the long order runs until day 3, and the best plan needs 2. This is exactly $2 - 1/m$ for two looms. For the second part, look again at the proof: the finish is at most the average work per loom plus nearly the length `p` of the last order. If `p` is at most a tenth of the average, the rule is less than 10% from the best. Many small orders make a simple rule nearly exact.

**10. The largest number from paper strips.** Each strip has some digits printed on it. Lay all of them side by side to make the largest number. Try 9, 34, 3, 30 and 5.

*Hint:* neither "largest number first" nor alphabetical order puts 3 between 34 and 30. Swap two neighbours.

*Solution:* for two neighbouring strips, everything before and after stays put, and both orders have the same length. So `a` goes before `b` when `a` followed by `b` reads larger than `b` followed by `a`.

### Python
```python
def largest_from_strips(strips):
    def compare(a, b):
        return (a + b < b + a) - (a + b > b + a)

    number = "".join(sorted(strips, key=functools.cmp_to_key(compare)))
    return number.lstrip("0") or number[:1]
```

### JavaScript
```javascript
function largestFromStrips(strips) {
  const compare = (a, b) => (a + b < b + a ? 1 : a + b > b + a ? -1 : 0);
  const number = [...strips].sort(compare).join("");
  return number.replace(/^0+/, "") || number.slice(0, 1);
}
```

The result is 9534330. Is the comparison consistent, after the warning of Problem 9? Yes, because it hides a key. A strip of `d` digits with value `a` beats another exactly when $a / (10^d - 1)$ is larger, and comparing numbers is always consistent. That fraction is what you get by writing the strip again and again after a decimal point: 0.343434… is more than 0.333…, which is more than 0.303030…. The last line of the function deals with a pile of zeros, which should give `0` and not `000`.

**11. Several stages.** The conference now has more than one stage, and one person can be sent to record each. What is the most talks that can be recorded in full?

*Hint:* earliest end is still right. If several stages are free when a talk starts, which should it use?

*Solution:* the one that has been free for the *shortest* time. A stage free since early morning can still take a talk that starts early, and a stage that has just become free cannot, so do not waste the first kind. Keep the times at which the stages become free in a sorted list and use binary search for the last one that is not later than the start.

### Python
```python
import bisect


def most_talks_on_stages(talks, stages):
    free_from = [float("-inf")] * stages
    count = 0
    for start, end in sorted(talks, key=lambda talk: (talk[1], talk[0])):
        place = bisect.bisect_right(free_from, start) - 1
        if place >= 0:
            free_from.pop(place)
            free_from.append(end)
            count += 1
    return count
```

### JavaScript
```javascript
function mostTalksOnStages(talks, stages) {
  const freeFrom = new Array(stages).fill(-Infinity);
  let count = 0;
  for (const [start, end] of [...talks].sort((a, b) => a[1] - b[1] || a[0] - b[0])) {
    let place = freeFrom.length - 1;
    while (place >= 0 && freeFrom[place] > start) place--;
    if (place < 0) continue;
    freeFrom.splice(place, 1);
    freeFrom.push(end);
    count++;
  }
  return count;
}
```

With two stages, five of the six talks of Problem 1 can be recorded. For a case where the choice of stage matters, take talks 0 to 1, 0 to 3, 3 to 4 and 1 to 5 on two stages: all four fit, but only if the talk at 3 uses the stage that became free at 3. With `s` stages this is $O(n \log n)$ for the sort and $O(\log s)$ for each search, plus the moving of list entries.

**12. Panes from a sheet of glass.** A sheet must be cut along every line of a grid. A cut goes right across one piece of glass, one piece at a time, and each line has its own price per cut. In what order should the lines be cut? Try upright lines at 4, 2 and 7 and level lines at 5 and 3.

*Hint:* the later an upright line is cut, the more level strips it has to be cut in.

*Solution:* dearest line first. Cutting an upright line costs its price times the number of level strips the sheet is in by then. Exchange two cuts that follow each other: two upright cuts do not affect each other, and for an upright `u` and a level `v` the order `u` then `v` costs an extra `v`, and `v` then `u` an extra `u`. So the dearer goes first and the cheaper is paid twice.

### Python
```python
def cheapest_panes(upright, level):
    cuts = [(cost, "upright") for cost in upright] + [(cost, "level") for cost in level]
    pieces = {"upright": 1, "level": 1}
    total = 0
    for cost, way in sorted(cuts, reverse=True):
        total += cost * pieces["level" if way == "upright" else "upright"]
        pieces[way] += 1
    return total
```

### JavaScript
```javascript
function cheapestPanes(upright, level) {
  const cuts = [
    ...upright.map((cost) => ({ cost, isUpright: true })),
    ...level.map((cost) => ({ cost, isUpright: false })),
  ];
  let columns = 1;
  let rows = 1;
  let total = 0;
  for (const { cost, isUpright } of cuts.sort((a, b) => b.cost - a.cost)) {
    total += cost * (isUpright ? rows : columns);
    if (isUpright) columns++;
    else rows++;
  }
  return total;
}
```

For the example: 7 once, 5 twice, 4 twice, 3 three times and 2 three times, which makes 40.

**13. Weights in both pans.** In the follow-up to Problem 13, weights may be placed on either side of the balance. How many weights do you need to weigh every whole number of grams up to 1,000? Where do 1, 3, 9 and 27 go to weigh 32?

*Hint:* each weight is left, right or absent. How many different balances can `k` weights express?

*Solution:* `k` weights have $3^k$ arrangements. One of them is empty, and the others come in mirrored pairs, so they give at most $(3^k - 1)/2$ different weighings. For six weights that is 364, not enough, and for seven it is 1,093. Powers of three reach the bound, so seven will do: 1, 3, 9, 27, 81, 243 and 729. For 32 grams: 27 + 9 = 36 opposite the powder, and 1 + 3 = 4 beside it.

**14. Sharing out the handbells.** Handbells are numbered by pitch, and there may be several of one number. Every ringer must get at least three bells with consecutive numbers, one of each, and every bell must be used. Can it be done? Try 1, 2, 3, 3, 4, 5 and then 1, 2, 3, 4, 4, 5.

*Hint:* take the lowest bell not yet given out. It has only two possible homes.

*Solution:* it can extend a run that ends just below it, or it must start a run of its own, which needs the next two numbers as well. If it *can* extend a run, it should. Exchange argument: if a plan starts a new run with this bell while some run ends just below it, cut the new run off and join it to the old one. All bells are still used, and no run became too short.

### Python
```python
from collections import Counter


def bells_shared_out(notes):
    left, ending = Counter(notes), Counter()
    for note in sorted(notes):
        if left[note] == 0:
            continue
        left[note] -= 1
        if ending[note - 1]:
            ending[note - 1] -= 1
            ending[note] += 1
        elif left[note + 1] and left[note + 2]:
            left[note + 1] -= 1
            left[note + 2] -= 1
            ending[note + 2] += 1
        else:
            return False
    return True
```

### JavaScript
```javascript
function bellsSharedOut(notes) {
  const left = new Map();
  const ending = new Map();
  const add = (map, note, by) => map.set(note, (map.get(note) ?? 0) + by);
  const has = (map, note) => (map.get(note) ?? 0) > 0;
  for (const note of notes) add(left, note, 1);
  for (const note of [...notes].sort((a, b) => a - b)) {
    if (!has(left, note)) continue;
    add(left, note, -1);
    if (has(ending, note - 1)) {
      add(ending, note - 1, -1);
      add(ending, note, 1);
    } else if (has(left, note + 1) && has(left, note + 2)) {
      add(left, note + 1, -1);
      add(left, note + 2, -1);
      add(ending, note + 2, 1);
    } else {
      return false;
    }
  }
  return true;
}
```

The first set works, as 1, 2, 3 and 3, 4, 5. The second does not: the lone 4 left over can be continued only as far as 5. The code needs one count of the bells left and one of the runs ending at each number, and it runs in $O(n \log n)$ for the sort.

**15. The cheapest reading.** For the cave warden's notebook, an expert has given each smudge two costs: how much it strains belief to read it as an entry, and as an exit. Find the least total cost of a sound reading. Try `+??-` with costs (3, 2) and (1, 5).

*Hint:* read every smudge as an exit, and change your mind when you must. Which one do you change?

*Solution:* go from left to right and call each smudge an exit, putting the price of changing it, entry cost minus exit cost, on a heap. If the number inside falls below zero, some smudge so far *must* have been an entry, so change the one with the smallest price. All those seen so far help equally, since changing any of them raises the count from there on by two. This joins three ideas of the chapter: the differences of the harps, the changes of mind of the fleece trader, and the rule that you act only when forced.

### Python
```python
def cheapest_reading(marks, costs):
    inside = total = i = 0
    changes = []
    for mark in marks:
        if mark == "?":
            entry_cost, exit_cost = costs[i]
            i += 1
            total += exit_cost
            heapq.heappush(changes, entry_cost - exit_cost)
        inside += 1 if mark == "+" else -1
        if inside < 0:
            if not changes:
                return None
            total += heapq.heappop(changes)
            inside += 2
    return total if inside == 0 else None
```

### JavaScript
```javascript
function cheapestReading(marks, costs) {
  let inside = 0;
  let total = 0;
  let i = 0;
  const changes = [];
  for (const mark of marks) {
    if (mark === "?") {
      const [entryCost, exitCost] = costs[i++];
      total += exitCost;
      slipInto(changes, entryCost - exitCost);
    }
    inside += mark === "+" ? 1 : -1;
    if (inside < 0) {
      if (changes.length === 0) return null;
      total += changes.pop();
      inside += 2;
    }
  }
  return inside === 0 ? total : null;
}
```

The example costs 3, read as `+-+-`. If nothing can be changed when the count falls below zero, or people are still inside at the end, there is no sound reading.

**16. A faster row of statues.** Problem 10 spends $O(n^2)$ time on inserting. Get it down to $O(n \log n)$ by placing the *shortest* statue first.

*Hint:* draw `n` empty places. The shortest statue has `k` at least as tall on its left. Everybody else is at least as tall.

*Solution:* the shortest goes into the empty place that has exactly `k` empty places before it, since all of those will be filled by statues that count. Then the next shortest does the same among the places still empty, and so on. For equal heights take the larger count first. This is the order of Problem 10 reversed. To find the place with `k` empty ones before it, keep the number of empty places in each half of the row, in each quarter, and so on down, and walk from the whole row to a single place, which takes $O(\log n)$ steps. The rule "place first those who do not notice the rest" has turned into "leave the right number of gaps for those who do".

**17. A toll on every sale.** The fleece trader now pays £1 to the market for each fleece she sells. How does the function change? What is the best week at the prices of Problem 17?

*Hint:* what does she really receive for a sale at price `p`? What does it cost to cancel one?

*Solution:* a sale brings in `p - 1`, and cancelling it costs `p - 1` too, because the toll comes back. Buying still costs `p`. So put `p` on the list, compare the cheapest entry with `p - 1`, and after a sale add `p - 1` and not a second `p`. The three trades of the text now bring £16, and that is the best. A higher toll does more than reduce the profit, it removes trades: at £6 only one is worth making, from 3 to 12, for £3.

## Summary

A greedy method makes one irreversible choice after another, usually after sorting by the right key. It is short and fast, and it needs a reason: an exchange argument, a proof that it stays ahead, or a bound that it meets exactly. Without one, a greedy rule is a guess. A brute force on thousands of small, crowded random inputs is the quickest way to find out, and finding nothing tells you only how rare the failures are.

The first problems gave the classic keys. Earliest end wins for the most talks, value per unit when items can be split, and going as far as possible for the fewest hops. A running balance finds the start on a loop. Earliest promise keeps the worst lateness down, two passes meet the bound for stickers, and joining the smallest keeps the cost of merging down, with empty stacks added when more than two are joined.

The later ones gave ways to find a rule. Swap two neighbours and read off who should go first, then check that the comparison is consistent. Place first the items that will not notice the rest. Work from the end that has no choice. If you cannot decide yet, keep the range of what is possible. To get the first answer in alphabetical order, fill the places from the left with an exact test of what remains. Give up what cannot be won, as cheaply as possible. Price each mile, or each pound, by itself to find a bound. And if a choice may turn out wrong, keep the cost of undoing it on the list.

When the question changes, look for the sentence of the proof that is no longer true. If two facts now matter to the future, if whole items share a budget, or if the rule fails a random test, move to Chapter 13. If the exact answer is out of reach, keep the rule and say how far off it can be.
