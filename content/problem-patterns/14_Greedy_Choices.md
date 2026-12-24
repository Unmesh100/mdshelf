# 14. Greedy Choices

A greedy method takes the option that looks best now and never goes back. When it is right, it is short and fast. When it is wrong, it still gives an answer, which makes the mistake easy to miss.

Greedy methods usually sort the input once and then make one pass, so they run in $O(n \log n)$ time, often with $O(1)$ extra space. A dynamic programming table for the same problem, where one exists, might be $O(n^2)$ or worse. The price of that speed is a proof: a greedy rule is only as good as the argument that it can never paint itself into a corner. This chapter shows how to find such rules, three ways to justify them, how to catch the ones that are wrong, and seven problems where the right rule is not always the first one that comes to mind.

## When it fits

Greedy methods suit problems where choices are made one after another and an early choice never needs to be undone.

| What the statement says | What it suggests |
| --- | --- |
| "as many as possible", "the most events", "fit the most" | Sort by when each item *finishes*, take what fits |
| "the fewest stops", "the fewest jumps", "the minimum number of" | Go as far as possible before committing |
| "can be split", "any fraction of", "partial amounts allowed" | Take the best value per unit first |
| "deadlines", "due times", "the worst delay" | Sort by deadline |
| "join", "merge", "combine two at a time", "total cost" | Always combine the two smallest, using a heap |
| "a circular route", "fuel", "budget along the way" | Track a running balance and restart after it goes negative |

Two signals warn against it. If items must be taken whole and they compete for a shared budget, as in the workshops of Chapter 13, Dynamic Programming, a greedy rule usually fails. And if a small change to the input, such as one extra coin value, changes whether the obvious rule works, the problem probably needs a table.

## Three ways to know a rule is right

A greedy rule needs a reason. Three kinds of argument cover nearly every case in interviews.

| Argument | The idea | Used in |
| --- | --- | --- |
| Exchange | Take any best answer that disagrees with the greedy choice. Swap the greedy choice in; the answer gets no worse. | Talks, spices, deadlines, binding |
| Staying ahead | After each step, the greedy answer is at least as far along as any other answer after the same number of steps. | Relay hops, talks |
| Matching a bound | Show a lower bound that every valid answer must meet, then show the greedy answer meets it exactly. | Stickers |

If you cannot produce one of these, treat the rule as a guess and test it, as the section "Test before you trust" shows.

## A template and its invariant

Most greedy solutions share one shape:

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

## Prove it with a swap

Take any best schedule and look at its first talk. Replace that talk with the one that ends earliest overall. The replacement ends no later, so it cannot clash with anything that follows, and the schedule is just as long. So some best schedule starts with the greedy choice. The same argument then applies to the rest of the day.

This is called an exchange argument. If you cannot find one, treat the greedy rule as a guess.

The same proof can be phrased as *staying ahead*. Number the greedy talks $g_1, g_2, \ldots$ and the talks of any other valid schedule $o_1, o_2, \ldots$, both in time order. By induction, $g_k$ ends no later than $o_k$: true for $k = 1$ by the rule, and if $g_{k-1}$ ends no later than $o_{k-1}$, then $o_k$ was still available to the greedy method when it chose $g_k$, so $g_k$ ends no later than $o_k$. If the other schedule had more talks, its extra talk would also have been available to the greedy method, which would have taken it. So no schedule is longer.

## A choice that is not safe

Pay 6 using as few coins as possible, with coins worth 1, 3 and 4. Taking the largest coin first gives 4, 1, 1, which is three coins. The best answer is 3 and 3.

Taking the 4 left a remainder that was awkward to pay. When an early choice can spoil a later one like this, use dynamic programming. Chapter 13 solves this exact case with a table of the fewest tokens for every amount.

It is worth seeing why the exchange argument breaks here. Suppose a best payment does not include the largest coin that fits. Can we swap one in? Only if some group of the smaller coins in the payment adds up to exactly 4, and with coins of 3 and 3 there is no such group. For everyday coin systems, such as 1, 2, 5, 10, 20, 50, 100 and 200, the swap always works, and largest first is optimal. Such systems are called *canonical*. Whether a given system is canonical is exactly the kind of question the next section settles by testing.

## Test before you trust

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

Coin systems can be checked exhaustively instead of randomly, because there is only one input per amount. The next function returns the smallest amount where largest first uses more coins than the best, or nothing if there is none up to a limit. It assumes a coin worth 1, so every amount can be paid.

### Python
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

### JavaScript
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

How far must you check? A known result about coin systems says that if largest first ever fails, it fails on some amount smaller than the sum of the two largest coins. So a limit of that sum settles the question for good.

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

**The insight.** A gram is a gram. If the bag holds a gram of a cheaper spice while a dearer one is still on the shelf, swapping that gram raises the value. So fill the bag in order of value per gram, and take part of a spice only when the bag is about to overflow. That swap is the exchange argument, and it works because spices can be split; Problem 6 of Chapter 13 showed that with whole workshops, the same rule loses 7 places.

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
<p align="center">Figure 2: Each block is the set of towers reachable in that many hops; the next block ends at the furthest point any tower in the current block can reach</p>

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
<p align="center">Figure 3: The running balance dips to its lowest point before station 3; starting there, the tank never falls below empty</p>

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

**Edge cases.** No jobs, or all on time, give 0, because `worst` starts at 0 and lateness is never negative. Jobs promised at the same time can go in either order. Note what this rule does *not* do: it minimises the *worst* lateness, not the number of late jobs or the total lateness. Minimising the number of late jobs needs a different greedy rule, which works through the jobs in promised order and, whenever the schedule overruns, drops the longest job taken so far, using a heap from Chapter 8. Minimising total lateness is hard in general.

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

**The insight.** Always glue the two smallest stacks. Each page is pressed once for every gluing it takes part in, so the total cost is the sum, over all stacks, of their size times the number of gluings they go through. Small stacks should therefore take part in the most gluings and large stacks in the fewest. In the tree of gluings in Figure 4, the two smallest stacks sit deepest. The exchange argument says that in some best tree, the two smallest stacks are glued together first: if a larger stack sits deeper than a smaller one, swapping them cannot raise the cost. This is the same method that builds Huffman codes for compressing text, where letters play the part of stacks and frequencies the part of pages.

| Step | Two smallest | Glued stack | Cost so far |
| --- | --- | --- | --- |
| 1 | 20, 40 | 60 | 60 |
| 2 | 60, 60 | 120 | 180 |
| 3 | 80, 120 | 200 | 380 |
| 4 | 120, 200 | 320 | 700 |

![The tree of gluings for stacks of 20, 40, 60, 80 and 120 pages](14-binding-tree.svg)
<p align="center">Figure 4: Each joint is one gluing and costs the pages beneath it; small stacks sit deep, large ones near the top</p>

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

## Variations

**The fewest photographs.** Hot-air balloons drift over a field, each covering a stretch along it. A photographer wants the fewest shots, each at one position, such that every balloon appears in at least one. Sort the stretches by their end and shoot at the end of the first; skip every stretch that contains that point; repeat. It is Problem 1 in disguise, and the number of shots equals the most stretches with no shared point.

**The fewest cancellations.** The number of talks to cancel so the rest do not clash is the total minus the answer to Problem 1. The fewest rooms for all the talks is a different question, answered by sorting starts and ends separately, as Chapter 5, Intervals, shows.

**Greedy inside other methods.** Several well-known graph algorithms are greedy: Dijkstra's shortest paths always settles the nearest unsettled place, and Prim's and Kruskal's methods for the cheapest network always add the cheapest safe link. Their proofs are exchange arguments of the same kind as here.

## Common slips

- Sorting by the wrong key: start time instead of end time, or total value instead of value per unit.
- Trusting a rule because it works on the example in the question. Examples are often chosen so that several rules agree.
- Using a greedy rule on whole items with a shared budget, where only a table is safe.
- Forgetting the strict or non-strict comparison the problem needs, such as whether touching talks clash.
- Sorting the caller's array in place in JavaScript without meaning to.
- Overwriting instead of taking the larger value in a second pass, as in the sticker problem.
- In the ring problem, checking that each prefix is non-negative but forgetting the total, or the other way round.

## Explaining it in an interview

Say the rule first, then the reason: "I sort the talks by end time and take each one that fits. The earliest-ending talk is always safe, because swapping it into any best schedule cannot cause a clash." If you can, name the kind of argument: exchange, staying ahead, or a matching bound.

Then say why the obvious alternatives fail, with a tiny counterexample for each. Interviewers often ask about a rule that does not work, and having "a talk from 9 to 18 would block everything" ready shows that the choice of key was deliberate.

Finally, give the cost, usually the sort, and the edge cases: empty input, ties, touching intervals and impossible inputs.

### Follow-up questions

**How do you know your greedy rule is correct and not just lucky?** Give the exchange argument, or the bound. If time allows, say you would also compare it with a brute force on thousands of small random inputs.

**What if the talks have different values and you want the most valuable set?** Earliest end no longer works, because a single valuable talk can beat three cheap ones. Sort by end time and use a table: the best value up to talk `i` is the better of skipping it, or its value plus the best value up to the last talk that ends before it starts, found by binary search. That is $O(n \log n)$, and it combines Chapters 6 and 13.

**What if the spices could only be taken whole?** Then it is the 0/1 knapsack from Chapter 13. The greedy rule gives a bag worth at least half the best if you also compare it with the single most valuable spice that fits, which is sometimes good enough when the budget is too large for a table.

**In the relay problem, what if hops have different costs?** The layers no longer line up with cost, and you need a shortest-path method that handles weights, such as Dijkstra's, from Chapter 11.

**Why does the ring railway only need one pass?** Because a failure on the way out of station `i` rules out every start from the current one up to `i`. Each station is therefore either a start candidate once or ruled out once.

## Try it

1. **Charging stops.** Cars drive along a road with charging points. Given the range of a full battery, find the fewest stops.

   *Hint:* do not stop until you have to, and when you do, stop at the furthest point you can reach.

   *Solution:* keep the position of the last stop, starting at 0 with a full battery. Go through the charging points in order of position, with the destination added at the end. When a point is out of range of the last stop, stop at the point before it, the furthest one reachable, and count a stop; if the point is still out of range from there, the trip is impossible. Staying ahead proves it: after `k` stops the greedy car is at least as far along as any other plan. It is $O(n)$ once the points are sorted.

2. **Find the fewest talks to cancel so that the rest do not overlap.**

   *Hint:* this is Problem 1 seen from the other side.

   *Solution:* the most talks that can stay is Problem 1's answer, so cancel the rest: `len(talks) - most_talks(talks)`. With the six talks of Problem 1, cancel 3.

3. **Platforms for trains.** Trains arrive and leave a station at given times. What is the fewest platforms so that no train waits?

   *Hint:* this is not about choosing trains but about counting overlaps.

   *Solution:* sort arrivals and departures separately and walk through both in time order, adding one at each arrival and subtracting one at each departure; the highest count is the answer. If a train leaves at the minute another arrives, process the departure first if they can share the platform. It is $O(n \log n)$.

4. **Boats with two seats.** Each rescue boat carries at most two people and has a weight limit. Find the fewest boats.

   *Hint:* the heaviest person must go in some boat; who, if anyone, should go with them?

   *Solution:* sort by weight and pair the heaviest remaining person with the lightest if they fit together, otherwise send the heaviest alone. An exchange argument shows that pairing the heaviest with the lightest is never worse than any other partner. This is the two-index method of Chapter 1.

5. **Is largest first safe for these stamps?** A post office sells stamps worth 1, 5, 12 and 19 pence. Is largest first always optimal?

   *Hint:* check every amount below the sum of the two largest values.

   *Solution:* `largest_first_fails_at([1, 5, 12, 19], 31)` returns 15. Largest first pays 15 as 12 + 1 + 1 + 1, four stamps, while 5 + 5 + 5 needs three. So the post office should not let its machine choose stamps largest first. Small failures like this one hide easily: every amount below 15 is paid optimally.

## Summary

A greedy method makes one irreversible choice after another, usually after sorting by the right key. It is short and fast, and it needs a reason: an exchange argument, a proof that it stays ahead, or a lower bound it meets exactly. Without one, a greedy rule is a guess, and a brute force run on thousands of small random inputs is the quickest way to find out.

Earliest end wins for the most talks. Value per unit wins when items can be split. Going as far as possible wins for fewest hops. A running balance with restarts finds the start on a loop. Earliest deadline minimises the worst lateness, two passes meet the lower bound for stickers, and combining the two smallest minimises the cost of merging. When items are whole, choices interact, or the rule fails a random test, move to dynamic programming.
