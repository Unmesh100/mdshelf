# 09. Splitting the Bill

Five friends go away for a weekend. One pays for the cabin, another for the food, and on Sunday someone has to work out who owes whom. The objects here are simple. The care goes into the money.

This is the second of three complete designs. It takes a shared-expenses app from the first conversation through eight versions: a sketch that keeps only balances, a ledger that keeps every receipt, a journal in which nothing is ever rubbed out, and then what real groups ask for next, from an envelope of cash to a dinner paid in yen and a flat that never ends. On the way you will decide who pays the extra cent, find the fewest payments that settle a group, let two phones correct the same mistake at once, and use the same idea for a village that trades hours and for six museums that share one ticket.

## How to read this chapter

| Part | Sections | What you get |
| --- | --- | --- |
| The interview answer | from the weekend to "Edge cases and failure modes" | versions one and two, complete and tested: about what fits in forty-five minutes |
| Growth | versions three to eight, and what each cost | corrections, odd cents, cash, currencies, monthly bills, better plans |
| Many hands | from "Two phones, one bill" to the conversation between phone and server | races, a database schema, merging, a protocol that outlives its version |
| Other ledgers | the time bank, the museums, the allotment | one idea under different pressure, and a refactoring from stored balances |
| Judgement | from "A clinic for wrong balances" to the end | faults, limits of the idea, tests, two mock interviews, questions, exercises |

On a first reading, take the interview answer and versions three to five. On a second, read "Two phones, one bill" beside a system of your own that stores a balance, and one of the other ledgers. The night before an interview, read the weekend, "Finding the objects", the first mock interview and the questions. Listings build on each other, but if you accept `split`, `Expense` and `Journal` as given, each section can be read alone.

All names, prices and exchange rates in this chapter are invented. Money is in whole cents of one currency unless a section says otherwise.

## The weekend away

**Interviewer:** Design an app that lets a group share expenses and settle up at the end.
**Candidate:** Who is in a group, and can that change?
**Interviewer:** Usually two to ten people. A friend may join on the Saturday.
**Candidate:** When someone pays, who shares the cost?
**Interviewer:** Usually everyone, equally. But someone who came by train should not pay for fuel, someone had the bigger room, and at a restaurant everyone ate something different.
**Candidate:** So an expense is split equally among some of the group, by shares, by percentages, or by exact amounts?
**Interviewer:** Yes, those four.
**Candidate:** What if someone enters an expense wrongly?
**Interviewer:** Anyone can remove it and enter it again. People also ask "why do I owe this much?", and the app should answer.
**Candidate:** Does the app move money?
**Interviewer:** No. It suggests who should pay whom, in as few payments as it can. People pay each other however they like, then record the payment.
**Candidate:** One currency per group?
**Interviewer:** For now.

Three answers shape the design. "Remove it" and "why do I owe this much?" mean the app must remember every expense, not only running totals. "It suggests" means a plan can be worked out again at any time. And four ways to split point to a separate part that can be swapped. Amounts are whole cents of the group's currency: the cabin is 61,200 cents, not 612.00.

### The promises to keep

1. The shares of an expense add up to exactly what was paid, to the cent.
2. All balances together add up to zero.
3. Settling up takes few payments.
4. Every balance can be explained, line by line.
5. The past stays put: an expense shows the same shares next year, even if the code has changed.

The first one is easy to break. Split 100.00 three ways and you get 33.33 three times, which is 99.99. A cent has vanished.

The second follows from the first. Each expense adds its total to the payer and takes the same total, in shares, from the people who share it, so the sum of all balances never moves from zero. A ledger whose balances do not add up to zero has a bug, and it should refuse to suggest payments.

### Use cases

| Use case | Normal path | What can go wrong |
| --- | --- | --- |
| Add an expense | Payer, amount and split are recorded | Amount zero or not whole cents; a name not in the group; exact amounts or percentages that do not add up |
| Correct a mistake | The wrong expense is removed and the right one added | Someone else already removed it |
| See and explain balances | Each balance, positive if owed money, with the entries behind it | None |
| Suggest settling up | A short list of "X pays Y this much" | Balances that do not add up to zero |
| Record a payment | Both balances move towards zero | Paying yourself; paying more than owed, which is allowed and flips the balance |

## Money is whole cents

Binary floating point cannot store most decimal fractions exactly: `0.1 + 0.2` is `0.30000000000000004` in Python and JavaScript alike. Such errors add up, a balance of 0.0000000001 never reaches zero, and a settling loop that waits for zero never ends.

| Representation | 100.00 split three ways | Verdict |
| --- | --- | --- |
| A float of whole units | 33.333333333333336 each | Inexact; sums drift; equality tests fail |
| A decimal type, such as Python's `Decimal` | 33.33 each, 99.99 in all | Exact, but still loses the cent; JavaScript has no built-in decimal |
| Integer cents | 3,333 each, with 1 left to hand out | Exact and the same in every language; you must remember the unit |

This design uses integer cents. A decimal type would not save the vanished cent anyway: the trouble is not precision but division, which leaves a remainder that somebody must pay. JavaScript numbers are floats, but whole numbers are exact up to $2^{53}$, far beyond any group's spending.

A second trap hides inside the third row. `Math.round(1.005 * 100)` is 100, since the product is 100.49999999999999. So do not read "1.005" or "61.20" as a float and multiply. Cut the typed text at the decimal point, and build the whole number from the two pieces.

## Sharing without losing a cent

Work in whole cents. Give everyone the rounded-down share, then hand out the leftover cents one at a time. The same function covers equal splits, percentages and "you had the bigger room", because each of those is only a set of weights.

### Python
```python
def split(total, weights):
    """Divide whole cents by weight. The parts always add up to the total."""
    whole = sum(weights.values())
    if whole <= 0 or min(weights.values()) < 0:
        raise ValueError("weights must be positive")
    shares = {name: total * w // whole for name, w in weights.items()}
    left_over = total - sum(shares.values())
    by_remainder = sorted(weights, key=lambda name: (-(total * weights[name] % whole), name))
    for name in by_remainder[:left_over]:
        shares[name] += 1
    return shares
```

### TypeScript
```typescript
/** Divide whole cents by weight. The parts always add up to the total. */
function split(total: number, weights: Record<string, number>): Record<string, number> {
  const names = Object.keys(weights);
  const whole = names.reduce((sum, name) => sum + weights[name], 0);
  if (whole <= 0 || names.some((name) => weights[name] < 0)) throw new Error("weights must be positive");
  const shares: Record<string, number> = {};
  for (const name of names) shares[name] = Math.floor((total * weights[name]) / whole);
  const leftOver = total - names.reduce((sum, name) => sum + shares[name], 0);
  const remainder = (name: string) => (total * weights[name]) % whole;
  names.sort((a, b) => remainder(b) - remainder(a) || (a < b ? -1 : 1));
  for (const name of names.slice(0, leftOver)) shares[name]++;
  return shares;
}
```

`total * w // whole` is each exact share rounded down. Multiply first: `total // whole * w` would round per unit of weight, and someone with a weight of 3 could lose nearly three cents. Each rounded-down share is short by less than a cent, so with $n$ people fewer than $n$ cents are left over, and nobody needs more than one. They go to the people whose shares were cut the most, because `total * w % whole` is exactly the part the division threw away. Ties are broken by name, so the same input always gives the same output.

This is the *largest remainder method*, or Hamilton's method, first proposed for sharing a parliament's seats among regions by population: the same problem with seats instead of cents. Every share is within a cent of exact, and the shares always add up.

Here is a trace. A pizza costs 10.00; Ana ate three slices, Ben and Cass two each, so the weights are 3, 2 and 2, and `whole` is 7.

| | Ana | Ben | Cass | Sum |
| --- | --- | --- | --- | --- |
| exact share, 1000 × w / 7 | 428.57 | 285.71 | 285.71 | 1000 |
| rounded down, 1000 × w // 7 | 428 | 285 | 285 | 998 |
| remainder, 1000 × w % 7 | 4 | 5 | 5 | |
| final share | 428 | 286 | 286 | 1000 |

Ana comes first by name but gets no extra cent: her exact share, 428.57, was closer to its rounded-down value than the others' 285.71.

![Three bars of exact shares, cut down to whole cents, with the two leftover cents going to the largest remainders](09-leftover-cents.svg)
<p align="center">Figure 1: round everyone down, then give the leftover cents to the largest remainders</p>

### Who gets the extra cent?

Split the food shop's 18,747 cents equally among five. Every remainder is 2, so the tie-break decides: Ana and Ben pay 3,750, the others 3,749. In an equal split the remainders always tie, so Ana always pays the extra cent. Over three hundred shared bills a year in a flat, that is up to 3.00: small, but always the same person, and people notice patterns more than amounts.

| Who gets tied leftover cents | Same answer every time | Fair over time |
| --- | --- | --- |
| First by name, as `split` does | Yes | No |
| The payer, if they share the expense | Yes | Roughly, but the rule must know who paid |
| Rotate by the expense's number | Yes, if the number is stored | Yes |
| Random | Only with a stored seed | On average |

This is a policy, not arithmetic, so it belongs with the split rules rather than inside `split`, and because each expense stores its shares (promise 5), changing it later moves no old cent.

### The cent that goes the wrong way

The largest remainder method has one habit that you should know before a user finds it. Ana, Ben and Cass hire a projector and share the cost by the evenings that they used it: five, three and one. The bill is 22.36, and Cass pays 2.49. Then the shop finds that it has undercharged by a cent. The bill is 22.37, and Cass pays 2.48.

The bill went up and her share went down. Nothing is broken. Her exact share rose from 248.44 to 248.56 cents. But at 22.36 one cent is left over, and her remainder is the largest. At 22.37 two are left over, and now both of the others have larger remainders than she does.

![Cass's exact share as a rising line and her share in whole cents as dots, for bills from 22.32 to 22.50; the dots follow the line but drop by a cent at 22.37 and again at 22.46](09-wrong-way.svg)
<p align="center">Figure 2: Cass's ninth of the bill; the dots stay within a cent of the line, and one cent in every nine they step down as the bill steps up</p>

This has a name and a history. After the census of 1880, a clerk at the United States census office worked out how many seats each state would get in a House of Representatives of various sizes, by this same method. Alabama had eight seats in a house of 299 and seven in a house of 300. It is called the *Alabama paradox*.

Paradoxes of this kind are the main reason why several countries, the United States among them, gave the method up for seats. For cents it is a good bargain, because of what the alternative costs. The simplest methods that never step backwards look for one common number to divide everybody's weight by, and round. They can hand somebody a share that is more than a cent from the exact one, and "you pay 28.34 because your exact share is 28.333" is a sentence that people accept, while "28.35" is not. So the design keeps the promise that can be checked by hand, every share within a cent, and gives up one that nobody asked for.

It does have a consequence for code. Do not write a program, or a test, that assumes a larger bill gives everybody a share at least as large. A "round the tip up until Cass pays 2.50" button that searches upwards one cent at a time will pass its answer and come back to it. With equal shares the habit cannot appear, and exercise 2 asks you to show why.

## A first version: balances only

The smallest useful design keeps one number per person.

### Python
```python
class Tab:
    def __init__(self):
        self.balances = {}

    def add(self, payer, total, weights):
        self._change(payer, total)
        for name, share in split(total, weights).items():
            self._change(name, -share)

    def _change(self, name, cents):
        self.balances[name] = self.balances.get(name, 0) + cents

    def settle(self):
        """Pair the person who owes most with the person owed most."""
        left = dict(self.balances)
        payments = []
        while any(left.values()):
            debtor = min(left, key=lambda name: (left[name], name))
            creditor = max(left, key=lambda name: (left[name], name))
            amount = min(-left[debtor], left[creditor])
            payments.append((debtor, creditor, amount))
            left[debtor] += amount
            left[creditor] -= amount
        return payments
```

### TypeScript
```typescript
class Tab {
  readonly balances = new Map<string, number>();

  add(payer: string, total: number, weights: Record<string, number>): void {
    this.change(payer, total);
    for (const [name, share] of Object.entries(split(total, weights))) this.change(name, -share);
  }

  private change(name: string, cents: number): void {
    this.balances.set(name, (this.balances.get(name) ?? 0) + cents);
  }

  /** Pair the person who owes most with the person owed most. */
  settle(): [string, string, number][] {
    const left = new Map(this.balances);
    const payments: [string, string, number][] = [];
    while ([...left.values()].some((cents) => cents !== 0)) {
      const order = [...left].sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1));
      const [debtor, owes] = order[0];
      const [creditor, owed] = order[order.length - 1];
      const amount = Math.min(-owes, owed);
      payments.push([debtor, creditor, amount]);
      left.set(debtor, owes + amount);
      left.set(creditor, owed - amount);
    }
    return payments;
  }
}
```

A positive balance means the group owes you; a negative one means you owe the group. When Ben buys the food for everyone, his balance rises by 18,747 and falls by his own share of 3,750, leaving him 14,997 up. `settle` takes the person who owes most and the person owed most, and has one pay the other the smaller of the two amounts.

### Does settling always finish?

Each payment brings at least one person to exactly zero. Nobody at zero is touched again: while anyone is non-zero the balances still add up to zero, so the smallest is negative and the largest positive. With $n$ people there are at most $n - 1$ payments, because the last one settles two people at once.

The argument leans on promise 2. If the balances did not add up to zero, the loop would reach a point where everyone left is on one side, pay zero, and repeat forever. `Tab` cannot get there, but balances loaded from storage could, so the full design checks first. Nor is the plan always the *smallest* possible; a later section shows where it falls short.

### What the sketch cannot do

`Tab` stores balances, and a real one should store the expenses too, working out the balances from them. Then a mistake can be corrected by removing one expense, and anyone can ask "why do I owe 35.60?" and get an answer. A balance is a summary, and a summary cannot be taken apart again.

## Finding the objects

For each verb, ask who has the information to do it: the *information expert* rule from Chapter 1, Start From Behaviour.

| Verb | Information needed | Owner |
| --- | --- | --- |
| split an amount | the total, and who shares it in what proportion | a split rule |
| record an expense or a payment | payer, amount, shares or payee | an `Expense` or `Payment`, made by the ledger |
| check names and amounts | who is in the group | the `Ledger` |
| say how an entry moves balances | the entry's own fields | each entry |
| work out and explain balances | every entry | the `Ledger` |
| suggest payments | the balances, nothing else | a planning function |

Four decisions here will be probed.

**Balances are worked out, not stored.** The entries are the facts, and a derived value cannot disagree with its source, so promises 2 and 4 hold by construction. Adding up even thousands of entries takes milliseconds; if it ever matters, cache the balances and keep the entries as the truth.

**An expense stores its shares, not only its rule.** If it stored only "equal among five", a later change to rounding would move old shares by a cent. The shares are what was agreed; the rule is only how they were worked out.

**Each entry knows its own effect.** The ledger asks every entry how it changes the balances, never "are you an expense or a payment?" This is "tell, do not ask" from Chapter 1, and it means a new kind of entry, such as a refund, changes nothing else.

**Planning is a function of balances.** It needs nothing else, so it can be tested with balances typed by hand and swapped without touching the ledger.

Only the ledger creates entries, and it checks each one first. An object that guards the rules for a cluster of objects, and is the only way to change them, is called an *aggregate*, a term from domain-driven design.

![Class diagram: Ledger holds Expenses and Payments, asks a SplitRule for shares, and hands balances to plan_payments](09-ledger-classes.svg)
<p align="center">Figure 3: the ledger owns the entries and the checks; rules and planning are parts it uses</p>

## The whole design

### Split rules

Each rule answers one question, "given a total, what is each share?", through an interface the TypeScript calls `SplitRule`.

### Python
```python
class Equal:
    """Everyone named pays the same, give or take a cent."""

    def __init__(self, *names):
        if not names:
            raise ValueError("name at least one person")
        self.names = names

    def shares(self, total):
        return split(total, dict.fromkeys(self.names, 1))


class Shares:
    """In proportion to weights: {"cass": 2, "ana": 1} means Cass pays twice what Ana pays."""

    def __init__(self, weights):
        self.weights = dict(weights)

    def shares(self, total):
        return split(total, self.weights)


class Exact:
    """Each person's amount is given, and the amounts must add up to the total."""

    def __init__(self, amounts):
        self.amounts = dict(amounts)

    def shares(self, total):
        given = sum(self.amounts.values())
        if given != total:
            raise ValueError(f"the amounts add up to {given}, not {total}")
        return dict(self.amounts)


def percent(parts):
    """Percentages are weights that must make 100."""
    if sum(parts.values()) != 100:
        raise ValueError("percentages must add up to 100")
    return Shares(parts)
```

### TypeScript
```typescript
interface SplitRule {
  shares(total: number): Record<string, number>;
}

/** Everyone named pays the same, give or take a cent. */
class Equal implements SplitRule {
  private readonly names: readonly string[];

  constructor(...names: string[]) {
    if (names.length === 0) throw new Error("name at least one person");
    this.names = names;
  }

  shares(total: number): Record<string, number> {
    return split(total, Object.fromEntries(this.names.map((name) => [name, 1])));
  }
}

/** In proportion to weights: { cass: 2, ana: 1 } means Cass pays twice what Ana pays. */
class Shares implements SplitRule {
  private readonly weights: Record<string, number>;

  constructor(weights: Record<string, number>) {
    this.weights = { ...weights };
  }

  shares(total: number): Record<string, number> {
    return split(total, this.weights);
  }
}

/** Each person's amount is given, and the amounts must add up to the total. */
class Exact implements SplitRule {
  private readonly amounts: Record<string, number>;

  constructor(amounts: Record<string, number>) {
    this.amounts = { ...amounts };
  }

  shares(total: number): Record<string, number> {
    const given = Object.values(this.amounts).reduce((sum, cents) => sum + cents, 0);
    if (given !== total) throw new Error(`the amounts add up to ${given}, not ${total}`);
    return { ...this.amounts };
  }
}

/** Percentages are weights that must make 100. */
function percent(parts: Record<string, number>): Shares {
  const sum = Object.values(parts).reduce((a, b) => a + b, 0);
  if (sum !== 100) throw new Error("percentages must add up to 100");
  return new Shares(parts);
}
```

These are the small, swappable rules of Chapter 4, Rules You Can Swap. `percent` is a function, not a class, because percentages are only shares that must make 100. Checking that and returning a `Shares` is a checked constructor of the kind Chapter 7, Making Things Properly, recommends. Percentages of 33, 33 and 33 are refused; for thirds, use shares of 1, 1 and 1. `Exact` can only check its amounts once it learns the total, and its message gives both numbers so that the person typing can find the missing cents.

### Entries and the ledger

Next come the two kinds of entry, the planning function, and the ledger that ties them together.

### Python
```python
from dataclasses import dataclass


def plan_payments(balances):
    """Pair the person who owes most with the person owed most, until everyone is at zero."""
    if sum(balances.values()) != 0:
        raise ValueError("balances must add up to zero")
    left = {name: cents for name, cents in balances.items() if cents}
    payments = []
    while left:
        debtor = min(left, key=lambda name: (left[name], name))
        creditor = max(left, key=lambda name: (left[name], name))
        amount = min(-left[debtor], left[creditor])
        payments.append((debtor, creditor, amount))
        for name, change in ((debtor, amount), (creditor, -amount)):
            left[name] += change
            if left[name] == 0:
                del left[name]
    return payments


@dataclass(frozen=True)
class Expense:
    id: str
    what: str
    payer: str
    total: int
    shares: dict  # name -> cents, fixed when the expense was added

    def effects(self):
        changes = {name: -cents for name, cents in self.shares.items()}
        changes[self.payer] = changes.get(self.payer, 0) + self.total
        return changes


@dataclass(frozen=True)
class Payment:
    id: str
    payer: str
    payee: str
    amount: int

    @property
    def what(self):
        return f"{self.payer} paid {self.payee}"

    def effects(self):
        return {self.payer: self.amount, self.payee: -self.amount}


def _check_cents(cents, zero_ok=False):
    if type(cents) is not int or cents < 0 or (cents == 0 and not zero_ok):
        raise ValueError(f"not a whole number of cents: {cents!r}")


class Ledger:
    """Every expense and payment of one group. Balances are worked out, never stored."""

    def __init__(self, members):
        self._members = set(members)
        self._entries = {}  # id -> Expense or Payment, oldest first
        self._last_id = 0

    def join(self, name):
        self._members.add(name)

    def add_expense(self, what, payer, total, rule):
        _check_cents(total)
        shares = rule.shares(total)
        self._check_members(payer, *shares)
        for cents in shares.values():
            _check_cents(cents, zero_ok=True)
        if sum(shares.values()) != total:
            raise ValueError("the shares do not add up to the total")
        return self._keep(Expense(self._new_id(), what, payer, total, dict(shares)))

    def record_payment(self, payer, payee, amount):
        _check_cents(amount)
        if payer == payee:
            raise ValueError("a payment goes from one person to another")
        self._check_members(payer, payee)
        return self._keep(Payment(self._new_id(), payer, payee, amount))

    def remove(self, entry_id):
        if entry_id not in self._entries:
            raise ValueError(f"no entry called {entry_id}")
        return self._entries.pop(entry_id)

    def balances(self):
        totals = dict.fromkeys(sorted(self._members), 0)
        for entry in self._entries.values():
            for name, cents in entry.effects().items():
                totals[name] += cents
        return totals

    def explain(self, name):
        lines = []
        for entry in self._entries.values():
            cents = entry.effects().get(name, 0)
            if cents:
                lines.append((entry.id, entry.what, cents))
        return lines

    def settle(self):
        return plan_payments(self.balances())

    def _check_members(self, *names):
        strangers = sorted(set(names) - self._members)
        if strangers:
            raise ValueError("not in this group: " + ", ".join(strangers))

    def _new_id(self):
        self._last_id += 1
        return f"e{self._last_id}"

    def _keep(self, entry):
        self._entries[entry.id] = entry
        return entry
```

### TypeScript
```typescript
type Payments = [string, string, number][];

/** Pair the person who owes most with the person owed most, until everyone is at zero. */
function planPayments(balances: ReadonlyMap<string, number>): Payments {
  if ([...balances.values()].reduce((a, b) => a + b, 0) !== 0) throw new Error("balances must add up to zero");
  const left = new Map([...balances].filter(([, cents]) => cents !== 0));
  const payments: Payments = [];
  while (left.size > 0) {
    const order = [...left].sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1));
    const [debtor, owes] = order[0];
    const [creditor, owed] = order[order.length - 1];
    const amount = Math.min(-owes, owed);
    payments.push([debtor, creditor, amount]);
    for (const [name, cents] of [[debtor, owes + amount], [creditor, owed - amount]] as const) {
      if (cents === 0) left.delete(name);
      else left.set(name, cents);
    }
  }
  return payments;
}

class Expense {
  readonly id: string;
  readonly what: string;
  readonly payer: string;
  readonly total: number;
  readonly shares: Readonly<Record<string, number>>; // fixed when the expense was added

  constructor(id: string, what: string, payer: string, total: number, shares: Record<string, number>) {
    this.id = id;
    this.what = what;
    this.payer = payer;
    this.total = total;
    this.shares = shares;
  }

  effects(): Map<string, number> {
    const changes = new Map(Object.entries(this.shares).map(([name, cents]): [string, number] => [name, -cents]));
    changes.set(this.payer, (changes.get(this.payer) ?? 0) + this.total);
    return changes;
  }
}

class Payment {
  readonly id: string;
  readonly payer: string;
  readonly payee: string;
  readonly amount: number;

  constructor(id: string, payer: string, payee: string, amount: number) {
    this.id = id;
    this.payer = payer;
    this.payee = payee;
    this.amount = amount;
  }

  get what(): string {
    return `${this.payer} paid ${this.payee}`;
  }

  effects(): Map<string, number> {
    return new Map([[this.payer, this.amount], [this.payee, -this.amount]]);
  }
}

type Entry = Expense | Payment;

function checkCents(cents: number, zeroOk = false): void {
  if (!Number.isSafeInteger(cents) || cents < 0 || (cents === 0 && !zeroOk)) {
    throw new Error(`not a whole number of cents: ${cents}`);
  }
}

/** Every expense and payment of one group. Balances are worked out, never stored. */
class Ledger {
  private readonly members: Set<string>;
  private readonly entries = new Map<string, Entry>(); // oldest first
  private lastId = 0;

  constructor(members: Iterable<string>) {
    this.members = new Set(members);
  }

  join(name: string): void {
    this.members.add(name);
  }

  addExpense(what: string, payer: string, total: number, rule: SplitRule): Expense {
    checkCents(total);
    const shares = rule.shares(total);
    this.checkMembers(payer, ...Object.keys(shares));
    for (const cents of Object.values(shares)) checkCents(cents, true);
    if (Object.values(shares).reduce((a, b) => a + b, 0) !== total) {
      throw new Error("the shares do not add up to the total");
    }
    return this.keep(new Expense(this.newId(), what, payer, total, { ...shares }));
  }

  recordPayment(payer: string, payee: string, amount: number): Payment {
    checkCents(amount);
    if (payer === payee) throw new Error("a payment goes from one person to another");
    this.checkMembers(payer, payee);
    return this.keep(new Payment(this.newId(), payer, payee, amount));
  }

  remove(id: string): Entry {
    const entry = this.entries.get(id);
    if (entry === undefined) throw new Error(`no entry called ${id}`);
    this.entries.delete(id);
    return entry;
  }

  balances(): Map<string, number> {
    const totals = new Map([...this.members].sort().map((name): [string, number] => [name, 0]));
    for (const entry of this.entries.values()) {
      for (const [name, cents] of entry.effects()) totals.set(name, (totals.get(name) ?? 0) + cents);
    }
    return totals;
  }

  explain(name: string): [string, string, number][] {
    const lines: [string, string, number][] = [];
    for (const entry of this.entries.values()) {
      const cents = entry.effects().get(name) ?? 0;
      if (cents !== 0) lines.push([entry.id, entry.what, cents]);
    }
    return lines;
  }

  settle(): Payments {
    return planPayments(this.balances());
  }

  private checkMembers(...names: string[]): void {
    const strangers = [...new Set(names)].filter((name) => !this.members.has(name)).sort();
    if (strangers.length > 0) throw new Error("not in this group: " + strangers.join(", "));
  }

  private newId(): string {
    this.lastId += 1;
    return `e${this.lastId}`;
  }

  private keep<T extends Entry>(entry: T): T {
    this.entries.set(entry.id, entry);
    return entry;
  }
}
```

`plan_payments` is the loop from `Tab.settle`, moved into a function so that anything with balances can use it. It refuses balances that do not add up to zero, and drops people as soon as they reach zero.

`Expense` and `Payment` are frozen values, safe to hand to a screen. Their `effects` are the heart of the design. An expense adds its total to the payer and subtracts each share; when the payer also shares it, both changes land on the same person. A payment from Cass to Ana raises Cass's balance and lowers Ana's, exactly like an expense Cass paid wholly on Ana's behalf, but the history shows it as what it was.

`add_expense` checks everything before it keeps anything, the order Chapter 1 used for returning a bike, so a refused expense leaves the ledger untouched. It even checks that the shares add up, though every rule here guarantees it: the ledger owns promise 1, and next year's rule may have a bug. `_check_cents` tests `type(cents) is not int` because in Python `True` is an `int`. `balances` and `explain` read the same entries, so an explanation always adds up to its balance.

## Walking through the weekend

Here is the weekend for Ana, Ben, Cass, Dev and Ema. Cass had the big room, Ema came by train and skips the fuel, only Ben, Dev and Ema took the boat, and at dinner everyone paid for what they ate.

| Id | Expense | Paid by | Total | Split | Ana | Ben | Cass | Dev | Ema |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| e1 | cabin | Ana | 612.00 | shares 1, 1, 2, 1, 1 | 102.00 | 102.00 | 204.00 | 102.00 | 102.00 |
| e2 | food shop | Ben | 187.47 | equal, all five | 37.50 | 37.50 | 37.49 | 37.49 | 37.49 |
| e3 | fuel | Cass | 96.10 | equal, four in the car | 24.03 | 24.03 | 24.02 | 24.02 | |
| e4 | boat hire | Dev | 85.00 | equal, three | | 28.34 | | 28.33 | 28.33 |
| e5 | dinner | Ema | 143.80 | exact | 24.50 | 31.20 | 28.90 | 36.10 | 23.10 |

Every row adds up to its total. The balances are Ana +423.97, Ben −35.60, Cass −198.31, Dev −142.94 and Ema −47.12, which add up to zero. The plan is four payments, all to Ana: 198.31 from Cass, 142.94 from Dev, 47.12 from Ema and 35.60 from Ben.

### Why do I owe 35.60?

Ben asks, and `explain("ben")` answers.

| Entry | What | Change to Ben |
| --- | --- | --- |
| e1 | cabin | −102.00 |
| e2 | food shop | +149.97 |
| e3 | fuel | −24.03 |
| e4 | boat hire | −28.34 |
| e5 | dinner | −31.20 |
| | balance | −35.60 |

The food shop line surprises people. Ben paid 187.47 and his share was 37.50, so that one expense moves him up by 149.97.

![Five small charts, one for each friend, showing the balance after each of the five expenses; Ana jumps to plus 510 with the cabin and slides to 423.97, the others go up when they pay and down when they share](09-weekend-steps.svg)
<p align="center">Figure 4: the five balances after each entry; at every step the five bars add up to zero</p>

### Correcting a mistake

Cass went on the boat too. Someone removes `e4` and adds the boat hire again among four people, 21.25 each. The new entry is `e6`: ids are never reused, so a screen still showing `e4` cannot remove the new one by accident. The balances become Ana +423.97, Ben −28.51, Cass −219.56, Dev −135.86 and Ema −40.04.

### Recording a payment

Cass rounds up and sends Ana 220.00, recorded as `e7`. Ana falls to +203.97 and Cass rises to +0.44, because she overpaid. The new plan is Dev pays Ana 135.86, Ema pays Ana 40.04, Ben pays Ana 28.07, and Ben pays Cass 0.44. An overpayment needs no special code; it is just a balance that crossed zero.

The plan changed shape, though. If Ben pays Ana 28.51 from an old screen, the next plan simply sorts out the 44 cents, because a plan is worked out afresh each time it is shown.

## Fewer payments

The simple plan sometimes uses more payments than it needs. Take Ana +60, Ben +40, Cass −40, Dev −30 and Ema −30, in whole units. `plan_payments` has Cass pay Ana 40 and Dev pay Ben 30, and then Ema must pay Ana 20 and Ben 10: four payments. But Cass could pay Ben 40 while Dev and Ema each pay Ana 30: three.

![Two settlement plans for the same five balances: four payments from the simple method, three when the group splits into two smaller groups](09-fewer-payments.svg)
<p align="center">Figure 5: the same balances settled two ways; Ben and Cass cancel out on their own</p>

Ben and Cass add up to zero on their own, and so do Ana, Dev and Ema. Think of each payment as a line between two people. In any plan that settles everyone, each cluster of connected people must add up to zero, and $k$ people need at least $k - 1$ lines to be connected. So if the people with non-zero balances can be divided into at most $g$ zero-sum groups, every plan needs at least $n - g$ payments, and running the simple method inside each group achieves exactly that. Finding $g$ is the hard part. Even deciding whether some numbers can be split into two groups with equal sums, the *partition problem*, is NP-complete. For a group of friends, though, trying every grouping is affordable.

### Python
```python
def fewest_payments(balances, limit=12):
    """The fewest payments that settle everyone. Slow: for small groups only."""
    if sum(balances.values()) != 0:
        raise ValueError("balances must add up to zero")
    people = sorted(name for name, cents in balances.items() if cents)
    if len(people) > limit:
        raise ValueError(f"more than {limit} people to search; use plan_payments")
    n, full = len(people), (1 << len(people)) - 1
    sums = [0] * (full + 1)  # sums[mask] = balance of the people in mask
    for mask in range(1, full + 1):
        lowest = (mask & -mask).bit_length() - 1
        sums[mask] = sums[mask & (mask - 1)] + balances[people[lowest]]
    groups = {0: []}  # zero-sum mask -> the most zero-sum groups it splits into
    for mask in range(1, full + 1):
        if sums[mask]:
            continue
        lowest, best, sub = mask & -mask, None, mask
        while sub:
            if sub & lowest and sums[sub] == 0:
                option = groups[mask ^ sub] + [sub]
                if best is None or len(option) > len(best):
                    best = option
            sub = (sub - 1) & mask
        groups[mask] = best
    payments = []
    for group in groups[full]:
        payments += plan_payments({people[i]: balances[people[i]] for i in range(n) if group >> i & 1})
    return payments
```

### TypeScript
```typescript
/** The fewest payments that settle everyone. Slow: for small groups only. */
function fewestPayments(balances: ReadonlyMap<string, number>, limit = 12): Payments {
  if ([...balances.values()].reduce((a, b) => a + b, 0) !== 0) throw new Error("balances must add up to zero");
  const people = [...balances.keys()].filter((name) => balances.get(name) !== 0).sort();
  if (people.length > limit) throw new Error(`more than ${limit} people to search; use planPayments`);
  const full = (1 << people.length) - 1;
  const sums = new Array<number>(full + 1).fill(0); // sums[mask] = balance of the people in mask
  for (let mask = 1; mask <= full; mask++) {
    const lowest = 31 - Math.clz32(mask & -mask);
    sums[mask] = sums[mask & (mask - 1)] + (balances.get(people[lowest]) ?? 0);
  }
  const groups = new Map<number, number[]>([[0, []]]); // zero-sum mask -> the most groups it splits into
  for (let mask = 1; mask <= full; mask++) {
    if (sums[mask] !== 0) continue;
    const lowest = mask & -mask;
    let best: number[] = [];
    for (let sub = mask; sub > 0; sub = (sub - 1) & mask) {
      if ((sub & lowest) === 0 || sums[sub] !== 0) continue;
      const option = [...(groups.get(mask ^ sub) ?? []), sub];
      if (option.length > best.length) best = option;
    }
    groups.set(mask, best);
  }
  return (groups.get(full) ?? []).flatMap((group) =>
    planPayments(new Map(people.filter((_, i) => (group >> i) & 1).map((name): [string, number] => [name, balances.get(name) ?? 0]))),
  );
}
```

A set of people is a *mask*, a number whose bit $i$ is set when person $i$ is in the set. `sums[mask]` is a set's total, built from the same set without its lowest member. `groups[mask]` is the most zero-sum groups a zero-sum set divides into: try each zero-sum subset that contains the lowest member as one group, and add the best answer for the rest, which has a smaller number and so is already known. Requiring the lowest member means each grouping is counted once. In the example, the best grouping is {Ben, Cass} and {Ana, Dev, Ema}, which gives the three payments above.

The cost is about $3^n$ steps: 531,441 for twelve people, but nearly 3.5 thousand million for twenty.

| | `plan_payments` | `fewest_payments` |
| --- | --- | --- |
| Payments | at most $n - 1$ | the minimum, $n - g$ |
| Time | about $n^2$ | about $3^n$ |
| Group size | any | up to about twelve |
| Explaining it | "the biggest debtor pays the biggest creditor" | "these two settle between themselves" |

For a dozen people the search is affordable. Whether it is worth running is another question, and version eight measures it.

One more fact is worth having at hand, because it says how much the simple method can lose. Everybody in a zero-sum group owes or is owed something, so a group has at least two people, and $g$ is at most $n/2$. The minimum $n - g$ is therefore at least $n/2$, while the simple plan needs at most $n - 1$. So the simple plan never needs twice as many payments as the best one, for any balances.

## Edge cases and failure modes

| Case | What the design does | Why |
| --- | --- | --- |
| An expense of zero, or negative | Refused | A negative expense is a refund, which deserves its own kind of entry |
| 61.2 typed instead of 6,120 | Refused | Catches the units mix-up at the door |
| Exact amounts adding to 143.70 on a 143.80 bill | Refused, with both numbers | The person typing can find the missing ten cents |
| A name not in the group | Refused, naming the stranger | A typo would otherwise create a friend who owes money forever |
| Balances that do not add up to zero | Planning refuses | A plan built on corrupt balances would move real money wrongly |

Cents must eventually be shown as 423.97, and the obvious code has a trap. In Python, `-5 // 100` is −1 and `-5 % 100` is 95, so a debt of five cents shows as "-1.95". In JavaScript, `-5 % 100` is −5, giving "0.-5" or "-1.-5". Format the size and put the sign in front.

### Python
```python
def amount_text(cents):
    """42397 -> '423.97', -5 -> '-0.05'."""
    whole, part = divmod(abs(cents), 100)
    return f"{'-' if cents < 0 else ''}{whole}.{part:02d}"
```

### TypeScript
```typescript
/** 42397 -> "423.97", -5 -> "-0.05". */
function amountText(cents: number): string {
  const size = Math.abs(cents);
  return `${cents < 0 ? "-" : ""}${Math.floor(size / 100)}.${String(size % 100).padStart(2, "0")}`;
}
```

### Two Bens, and a name that changes

A name is what people see. It is a poor key. Two Bens on one trip share a balance, and the arithmetic will not complain. When Cass changes her name in the app, every expense still says "cass" and she becomes a stranger to her own debts. And `"Zoë"` can be stored with one character for the last letter or with two, an e and two dots, which look the same on every screen and are different strings to both languages.

So give each member an id when they join, such as `m3`, use it in shares, payments and balances, and keep the name in one place, for display. This chapter uses names as ids so that you can read the output. Everything else stays the same, because the ledger never looks inside a name.

### Two clocks

An expense has two times. The boat was hired on Saturday; it was typed in on Sunday at 11:05. People ask about the first ("what did Saturday cost?") and the software needs the second ("what did the app say when Cass paid?"). If you store only one, you will need the other within a month. The design so far stores neither, which is honest in a sketch. From the next version on, every line carries the moment of writing. The day of the expense is one more field of the expense, used by nothing but the screen.

One failure turns up in use. Two people fix the same mistake: both remove `e4`, and the second removal is refused, but if both then add the corrected expense it counts twice. You notice two identical expenses minutes apart. The fix is to make correcting one operation, "replace e4 with this", refused if `e4` is already gone. That is where version three begins.

## Version three: nothing is rubbed out

The app has been used for a month, and the complaints have a pattern.

**Interviewer:** Dev opened the app on Monday and his debt had shrunk by 7.08. He asked in the group what had happened, and nobody knew.
**Candidate:** Somebody corrected an expense, and the ledger kept no trace of it.
**Interviewer:** Cass had. She had been on the boat after all. It was a perfectly good correction.
**Candidate:** So people don't mind that the past is corrected. They mind that it changes behind their backs. Do you want to see who changed what, and when?
**Interviewer:** Yes. And on Sunday two people corrected the same boat, and it was counted twice.
**Candidate:** Should anybody be stopped from changing somebody else's expense?
**Interviewer:** No. They are friends. They just want to see it.

`Ledger.remove` destroys information, and it is the only method in the design that does. Bookkeepers met the problem long before computers, and their rule is that a line in the book is never erased. A wrong line is answered by another line.

There are two ways to follow the rule. One is to write a *reversal*: a new entry with the opposite effect of the wrong one, and after it the right one. The history of the money then has three entries where one thing happened. The other is to number the *revisions* of an entry: `e4` stays `e4`, its second revision takes the place of the first, and both are kept. The first way suits books that are closed at the end of a month, and the museums further on will need it. Friends with a boat want the second. When Ben asks why he owes 28.51 he should read "boat hire, 21.25" and not a small drama in three acts.

So a line in the journal is an entry together with its revision number, who wrote it, and when. And taking something out is itself a revision: an entry that moves nothing.

### Python
```python
@dataclass(frozen=True)
class Removed:
    """Stands where an entry used to be. It moves no money."""
    id: str
    what = "taken out"

    def effects(self):
        return {}


@dataclass(frozen=True)
class Line:
    """One line of a journal: an entry, which revision of it this is, and who wrote it when."""
    entry: object
    revision: int  # 1 the first time an id is used, then 2, 3 ...
    by: str
    at: str        # "2026-09-06 11:05", the moment of writing


class Taken(ValueError):
    """Somebody else has already written this revision."""


def add_up(entries, names=()):
    """What each person is up or down after all these entries."""
    totals = dict.fromkeys(sorted(names), 0)
    for entry in entries:
        for name, cents in entry.effects().items():
            totals[name] = totals.get(name, 0) + cents
    return totals


class Journal:
    """Everything ever written about one group's money. Lines are added, never changed, never rubbed out."""

    def __init__(self, members):
        self._members = set(members)
        self._pages = {}  # id -> tuple of lines, revision 1 first

    @property
    def members(self):
        return frozenset(self._members)

    def join(self, name):
        self._members.add(name)

    def write(self, line):
        """True if the line is new, False if it was here already."""
        entry, page = line.entry, self.page(line.entry.id)
        if 1 <= line.revision <= len(page):
            there = page[line.revision - 1]
            if there == line:
                return False
            raise Taken(f"{there.by} wrote revision {line.revision} of {entry.id} first")
        if line.revision != len(page) + 1:
            raise ValueError(f"{entry.id} is at revision {len(page)}, so {line.revision} cannot be next")
        effects = entry.effects()
        strangers = sorted(set(effects) - self._members)
        if strangers:
            raise ValueError("not in this group: " + ", ".join(strangers))
        if any(type(cents) is not int for cents in effects.values()) or sum(effects.values()) != 0:
            raise ValueError(f"{entry.id} does not add up to zero in whole cents")
        self._pages[entry.id] = (*page, line)
        return True

    def page(self, entry_id):
        """Every revision of one entry, oldest first. Empty for an id that was never used."""
        return self._pages.get(entry_id, ())

    def ids(self):
        return list(self._pages)

    def entries(self):
        """The entries that count now: the last revision of each."""
        return [page[-1].entry for page in self._pages.values()]

    def balances(self):
        return add_up(self.entries(), self._members)

    def explain(self, name):
        lines = [(entry.id, entry.what, entry.effects().get(name, 0)) for entry in self.entries()]
        return [line for line in lines if line[2]]

    def as_of(self, moment):
        """The journal as it stood at a moment, for "but on Sunday it said something else"."""
        then = Journal(self._members)
        for page in self._pages.values():
            for line in page:
                if line.at > moment:
                    break
                then.write(line)
        return then
```

### TypeScript
```typescript
/** What every kind of entry offers. A journal needs to know nothing else about it. */
interface Entered {
  readonly id: string;
  readonly what: string;
  effects(): Map<string, number>;
}

/** Stands where an entry used to be. It moves no money. */
class Removed implements Entered {
  readonly id: string;
  constructor(id: string) {
    this.id = id;
  }
  get what(): string {
    return "taken out";
  }
  effects(): Map<string, number> {
    return new Map();
  }
}

/** One line of a journal: an entry, which revision of it this is, and who wrote it when. */
type Line = Readonly<{
  entry: Entered;
  revision: number; // 1 the first time an id is used, then 2, 3 ...
  by: string;
  at: string; // "2026-09-06 11:05", the moment of writing
}>;

/** Somebody else has already written this revision. */
class Taken extends Error {}

/** The same value always gives the same text, whatever order its fields were made in. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (typeof value !== "object" || value === null) return JSON.stringify(value);
  const fields = Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1));
  return `{${fields.map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(",")}}`;
}

const lineText = (line: Line): string =>
  canonical([{ kind: line.entry.constructor.name.toLowerCase(), ...line.entry }, line.revision, line.by, line.at]);

/** What each person is up or down after all these entries. */
function addUp(entries: Iterable<Entered>, names: Iterable<string> = []): Map<string, number> {
  const totals = new Map([...names].sort().map((name): [string, number] => [name, 0]));
  for (const entry of entries) {
    for (const [name, cents] of entry.effects()) totals.set(name, (totals.get(name) ?? 0) + cents);
  }
  return totals;
}

/** Everything ever written about one group's money. Lines are added, never changed, never rubbed out. */
class Journal {
  private readonly known: Set<string>;
  private readonly pages = new Map<string, readonly Line[]>(); // id -> lines, revision 1 first

  constructor(members: Iterable<string>) {
    this.known = new Set(members);
  }

  get members(): ReadonlySet<string> {
    return new Set(this.known);
  }

  join(name: string): void {
    this.known.add(name);
  }

  /** True if the line is new, false if it was here already. */
  write(line: Line): boolean {
    const { entry, revision } = line;
    const page = this.page(entry.id);
    if (revision >= 1 && revision <= page.length) {
      const there = page[revision - 1];
      if (lineText(there) === lineText(line)) return false;
      throw new Taken(`${there.by} wrote revision ${revision} of ${entry.id} first`);
    }
    if (revision !== page.length + 1) {
      throw new Error(`${entry.id} is at revision ${page.length}, so ${revision} cannot be next`);
    }
    const effects = entry.effects();
    const strangers = [...effects.keys()].filter((name) => !this.known.has(name)).sort();
    if (strangers.length > 0) throw new Error("not in this group: " + strangers.join(", "));
    const cents = [...effects.values()];
    if (!cents.every(Number.isSafeInteger) || cents.reduce((a, b) => a + b, 0) !== 0) {
      throw new Error(`${entry.id} does not add up to zero in whole cents`);
    }
    this.pages.set(entry.id, [...page, line]);
    return true;
  }

  /** Every revision of one entry, oldest first. Empty for an id that was never used. */
  page(id: string): readonly Line[] {
    return this.pages.get(id) ?? [];
  }

  ids(): string[] {
    return [...this.pages.keys()];
  }

  /** The entries that count now: the last revision of each. */
  entries(): Entered[] {
    return [...this.pages.values()].map((page) => page[page.length - 1].entry);
  }

  balances(): Map<string, number> {
    return addUp(this.entries(), this.known);
  }

  explain(name: string): [string, string, number][] {
    return this.entries()
      .map((entry): [string, string, number] => [entry.id, entry.what, entry.effects().get(name) ?? 0])
      .filter(([, , cents]) => cents !== 0);
  }

  /** The journal as it stood at a moment, for "but on Sunday it said something else". */
  asOf(moment: string): Journal {
    const then = new Journal(this.known);
    for (const page of this.pages.values()) {
      for (const line of page) {
        if (line.at > moment) break;
        then.write(line);
      }
    }
    return then;
  }
}
```

Follow the boat through it. Dev writes `e4`, revision 1, on Saturday at 16:30. On Sunday at 11:05 Cass's phone, which shows revision 1, sends revision 2 with four sharers. `write` finds one line on the page, sees that 2 comes next, checks the entry, and puts the new line *after* the old one. `entries` takes the last line of each page, so the balances change as before, to Ana +423.97, Ben −28.51, Cass −219.56, Dev −135.86 and Ema −40.04. Now suppose that Ben, a minute later, also sends a revision 2, because his phone still showed revision 1. That place is taken by a different line, and he gets `Taken`: "cass wrote revision 2 of e4 first". His phone shows him what she wrote, and he sees that there is nothing left to do.

![The page of entry e4 with three lines: revision 1 by Dev on Saturday among three people, revision 2 by Cass on Sunday among four, and Ben's rejected revision 2 beside it; only the last accepted line counts](09-revisions.svg)
<p align="center">Figure 6: one entry, its page and a late correction; the revision number says which version the writer had seen</p>

That is the compare-and-set of Chapter 5, Things That Change State, with a difference worth noticing. There, the version belonged to a whole order. Here it belongs to one entry, so two people can correct two different expenses at the same moment and never hear of each other.

### Five decisions

**`Removed` is an entry, not a flag.** It has an id, a description and effects like the others, and its effects are empty. Neither `balances` nor `explain` contains the word "removed". An object that does nothing, in the place where others do something, is called a *null object*. Bringing the expense back is one more revision, and needs no new code either.

**The same line twice is one line.** A phone that got no answer sends its line again. `write` compares, finds the line already there, and returns `False` instead of raising. Chapter 1 kept a book of answers for this purpose. Here the journal *is* that book, since the id and the revision come from the phone and the content is all that there is to remember.

**Ids come from outside.** `Ledger` handed out `e1`, `e2` and so on. That works as long as one object sees every entry. In the journal the caller brings the id, because a phone without a signal has to be able to write one. In practice it is a long random string; this chapter keeps the short ones.

**`write` is the only door, and it checks the promise and not the kind.** `make_expense` knows that amounts must be positive. The journal knows none of that. It asks for three things: known names, whole cents, and effects that add up to zero. Any class that can answer `effects()` may be written, which is why the next five versions leave `Journal` alone.

**Nobody is ever removed.** `join` exists and "leave" does not. Whoever has a line in the journal is part of its history, and a journal that forgot Cass could no longer explain the cabin.

The checks that used to live in `Ledger.add_expense` have moved to two functions that make entries, as Chapter 7, Making Things Properly, would have it.

### Python
```python
def make_expense(id, what, payer, total, rule):
    """A checked expense. Only a journal knows who is in the group, so names are checked there."""
    _check_cents(total)
    shares = rule.shares(total)
    for cents in shares.values():
        _check_cents(cents, zero_ok=True)
    if sum(shares.values()) != total:
        raise ValueError("the shares do not add up to the total")
    return Expense(id, what, payer, total, dict(shares))


def make_payment(id, payer, payee, amount):
    _check_cents(amount)
    if payer == payee:
        raise ValueError("a payment goes from one person to another")
    return Payment(id, payer, payee, amount)
```

### TypeScript
```typescript
/** A checked expense. Only a journal knows who is in the group, so names are checked there. */
function makeExpense(id: string, what: string, payer: string, total: number, rule: SplitRule): Expense {
  checkCents(total);
  const shares = rule.shares(total);
  for (const cents of Object.values(shares)) checkCents(cents, true);
  if (Object.values(shares).reduce((a, b) => a + b, 0) !== total) {
    throw new Error("the shares do not add up to the total");
  }
  return new Expense(id, what, payer, total, { ...shares });
}

function makePayment(id: string, payer: string, payee: string, amount: number): Payment {
  checkCents(amount);
  if (payer === payee) throw new Error("a payment goes from one person to another");
  return new Payment(id, payer, payee, amount);
}
```

### "But on Sunday it said something else"

`as_of` replays the lines that had been written by a given moment. At 10:00 on Sunday, Dev's debt was 142.94. After 11:05 it is 135.86. When he asks on Monday, the app can show both numbers, and the one line between them: *Cass, Sunday 11:05, boat hire, now among four*. The question that started this version is answered by data that was there all the time and used to be thrown away.

`as_of` trusts the writers' clocks, and phones have bad ones. It stops at the first line of a page that is too late, so that a page is never shown with a hole in it. That is enough for a question between friends. If the answer has to stand up in front of anybody else, let the server add its own time of receipt.

What does it cost? A correction adds a line instead of replacing one, so the journal grows with the number of *edits*. A busy weekend has twenty entries and perhaps five corrections. No group of friends will ever notice.

## Version four: odd cents and refunds

Cass also lives in a flat with Finn, Gita and Hugo, and they use the app all year round. After ten months she writes in: "Why do I always pay the extra cent?"

She is right. `split` breaks ties by name, and hers comes first. How much is it? Take 300 invented bills between 3.00 and 90.00, split equally among the four, and count the odd cents that each of them pays. A bill that divides by four has none, others have one, two or three. Cass pays 230 of them, Finn 155, Gita 71 and Hugo none. It is 2.30 in a year of thousands. Nobody would mind the money. What she minds is that it is a rule about *her*.

The first version put it off with "this is a policy, not arithmetic". Now the policy arrives, and the arithmetic should not have to change for it. Every policy for tied cents comes down to one thing, an order of names. So let the caller give the order.

### Python
```python
def split_in_order(total, weights, order):
    """Like split, but tied leftover cents go to whoever comes first in `order`."""
    if sorted(order) != sorted(weights):
        raise ValueError("the order must name everyone exactly once")
    places = {f"{place:04}": name for place, name in enumerate(order)}
    shares = split(total, {place: weights[name] for place, name in places.items()})
    return {name: shares[place] for place, name in places.items()}


class EqualInOrder:
    """Equal shares, with the odd cents going to the first names in the list."""

    def __init__(self, order):
        if not order:
            raise ValueError("name at least one person")
        self.order = list(order)

    def shares(self, total):
        return split_in_order(total, dict.fromkeys(self.order, 1), self.order)


def in_turn(names, turn):
    """The names in alphabetical order, but starting one further along each turn."""
    names = sorted(names)
    start = turn % len(names)
    return names[start:] + names[:start]


def fewest_first(names, odd_cents):
    """Whoever has paid the fewest odd cents so far comes first."""
    return sorted(names, key=lambda name: (odd_cents.get(name, 0), name))
```

### TypeScript
```typescript
/** Like split, but tied leftover cents go to whoever comes first in `order`. */
function splitInOrder(total: number, weights: Record<string, number>, order: readonly string[]): Record<string, number> {
  if ([...order].sort().join("\n") !== Object.keys(weights).sort().join("\n")) {
    throw new Error("the order must name everyone exactly once");
  }
  const place = (index: number): string => `p${String(index).padStart(4, "0")}`;
  const shares = split(total, Object.fromEntries(order.map((name, i) => [place(i), weights[name]])));
  return Object.fromEntries(order.map((name, i) => [name, shares[place(i)]]));
}

/** Equal shares, with the odd cents going to the first names in the list. */
class EqualInOrder implements SplitRule {
  private readonly order: readonly string[];
  constructor(order: readonly string[]) {
    if (order.length === 0) throw new Error("name at least one person");
    this.order = [...order];
  }
  shares(total: number): Record<string, number> {
    return splitInOrder(total, Object.fromEntries(this.order.map((name) => [name, 1])), this.order);
  }
}

/** The names in alphabetical order, but starting one further along each turn. */
function inTurn(names: readonly string[], turn: number): string[] {
  const sorted = [...names].sort();
  const start = turn % sorted.length;
  return [...sorted.slice(start), ...sorted.slice(0, start)];
}

/** Whoever has paid the fewest odd cents so far comes first. */
function fewestFirst(names: readonly string[], oddCents: Readonly<Record<string, number>>): string[] {
  return [...names].sort((a, b) => (oddCents[a] ?? 0) - (oddCents[b] ?? 0) || (a < b ? -1 : 1));
}
```

`split_in_order` does not repeat the largest remainder method. It gives each name a place in the queue, `0000`, `0001` and so on, asks the old `split` to share among the places, and translates back. `split` breaks its ties by name as it always has, and now the names are places. The leading zeros matter: as text, `"10"` sorts before `"2"`, and a group of eleven would show it.

Now a policy is any function that puts names in order. Four of them, over the same 300 bills:

```python
import random


def odd_cents_after(bills, policy, names=("cass", "finn", "gita", "hugo"), seed=9):
    """How many odd cents each flatmate has paid after so many invented bills, split equally."""
    rng, paid = random.Random(seed), dict.fromkeys(names, 0)
    for turn in range(bills):
        total = rng.randint(300, 9000)
        shares = split_in_order(total, dict.fromkeys(names, 1), policy(names, turn, paid, rng))
        least = min(shares.values())
        for name, cents in shares.items():
            paid[name] += cents - least
    return paid


POLICIES = {
    "by name": lambda names, turn, paid, rng: sorted(names),
    "at random": lambda names, turn, paid, rng: rng.sample(names, len(names)),
    "in turn": lambda names, turn, paid, rng: in_turn(names, turn),
    "fewest so far": lambda names, turn, paid, rng: fewest_first(names, paid),
}
```

| Who comes first | Cass | Finn | Gita | Hugo | Most minus least |
| --- | --- | --- | --- | --- | --- |
| by name | 230 | 155 | 71 | 0 | 230 |
| at random | 126 | 105 | 102 | 110 | 24 |
| in turn | 118 | 107 | 105 | 126 | 21 |
| fewest odd cents so far | 114 | 114 | 114 | 114 | 0 |

![Four rows of four dots on a scale from 0 to 240 odd cents: by name they are spread from 0 to 230, at random and in turn they lie between 102 and 126, and with fewest so far all four sit on 114](09-odd-cents.svg)
<p align="center">Figure 7: odd cents paid by each flatmate over 300 invented bills; taking turns is hardly steadier than chance</p>

The third row is the surprise. Taking turns sounds exact, and it is barely better than drawing lots. Each bill moves the start by one place, whatever the bill leaves over, so whoever happens to be first on the days with three odd cents pays more. Only the last policy looks at what it is trying to make equal. It can also promise something. If two people's counts differ by at most one before a bill, then giving the odd cents to those with the fewest leaves them differing by at most one afterwards. The counts start equal, so they never drift apart by more than a cent, however many bills there are.

It needs a memory, though, and the memory needs an owner. Not the rule: a rule that counts would count separately on every phone, and Chapter 4 showed what happens to a rule with a memory. The counts can be worked out from the journal, because every expense stores its shares. The app adds up the odd cents so far, puts the names in order, and passes the order in. If two phones do this at the same moment and use the same count, both expenses are still correct, and the next bill makes up for it.

### Money that comes back

The shop refunds Ben 20.00 for something that everybody shared. His pocket has 20.00 more, so his balance must fall, and everyone's share comes back.

Should each person get back a fifth? For the food, yes, because they paid a fifth each. For part of the *cabin* it would be wrong: Cass paid for two shares of six. The shares of the original expense already say who paid how much. They are the weights.

### Python
```python
@dataclass(frozen=True)
class Refund:
    """Money that came back to one person and belongs to several."""
    id: str
    what: str
    payee: str
    total: int
    shares: dict

    def effects(self):
        changes = dict(self.shares)
        changes[self.payee] = changes.get(self.payee, 0) - self.total
        return changes


def refund_of(expense, id, payee, amount):
    """Part or all of an expense comes back. Everyone gets back in proportion to what they paid."""
    _check_cents(amount)
    if amount > expense.total:
        raise ValueError(f"{expense.what} cost only {expense.total}")
    return Refund(id, f"refund, {expense.what}", payee, amount, split(amount, expense.shares))
```

### TypeScript
```typescript
/** Money that came back to one person and belongs to several. */
class Refund implements Entered {
  readonly id: string;
  readonly what: string;
  readonly payee: string;
  readonly total: number;
  readonly shares: Readonly<Record<string, number>>;

  constructor(id: string, what: string, payee: string, total: number, shares: Readonly<Record<string, number>>) {
    this.id = id;
    this.what = what;
    this.payee = payee;
    this.total = total;
    this.shares = shares;
  }

  effects(): Map<string, number> {
    const changes = new Map(Object.entries(this.shares));
    changes.set(this.payee, (changes.get(this.payee) ?? 0) - this.total);
    return changes;
  }
}

/** Part or all of an expense comes back. Everyone gets back in proportion to what they paid. */
function refundOf(expense: Expense, id: string, payee: string, amount: number): Refund {
  checkCents(amount);
  if (amount > expense.total) throw new Error(`${expense.what} cost only ${expense.total}`);
  return new Refund(id, `refund, ${expense.what}`, payee, amount, split(amount, expense.shares));
}
```

When 100.00 of the cabin comes back, Cass gets 33.33, Ana, Ben and Dev get 16.67 and Ema gets 16.66. And if the whole cabin is refunded, everybody gets back exactly what they paid, odd cents included. That follows from the arithmetic: when the total equals the sum of the weights, `total * w // whole` is `w`, and there is no remainder to fight over.

`Refund` could have been an expense with a negative total. Then `_check_cents` would have to let negative numbers in, and the slip of the finger that types -61 would become a refund. A kind of entry with its own name costs a dozen lines and keeps the check at the door.

## Version five: an envelope on the table

The next trip is in February, from Friday 5 to Sunday 7, in a hut in the mountains with no card terminal for miles. On Friday evening everyone puts 40.00 into an envelope, and small things are paid from it.

**Interviewer:** How do they record that?
**Candidate:** May I ask what happens to the envelope at the end?
**Interviewer:** Whatever is left is given back.
**Candidate:** And does anybody check the cash against the app?
**Interviewer:** They would like to. Last time there was less in it than there should have been, and everyone was too polite to say so.

A first thought is a class: `Kitty`, with a list of contributions, a list of withdrawals, and a rule for the end. Before writing it, look at what each event does to the balances. Ana puts 40.00 into the envelope. She has given something away and is owed for it, and the envelope has received it and owes her. That is `Payment` from Ana to the envelope. Groceries are bought from the envelope and shared by five: an `Expense` whose payer is the envelope. The envelope behaves like a member of the group who happens not to be a person.

| Entry | Paid by | Amount | Shared by | Envelope afterwards |
| --- | --- | --- | --- | --- |
| five payments | each of them | 5 × 40.00 | | −200.00 |
| groceries | the envelope | 63.40 | all five | −136.60 |
| sledges | the envelope | 48.00 | Ben, Cass, Dev | −88.60 |
| soup at the hut | the envelope | 37.50 | all five | −51.10 |
| taxi | Ema | 22.00 | all five | −51.10 |

The last column is worth a second look. The envelope's balance is what it owes the others, and what it owes them is what is in it. So there should be 51.10 in the envelope, and nobody had to write any code for that.

On Sunday they count, and find 47.60. The journal and the cash disagree, and the cash wins, because it is there and the journal is only a story about it. So the difference becomes an entry.

### Python
```python
def count_purse(journal, purse, found, id, rule):
    """The entry that makes the journal agree with the cash that was counted, or None if it already does."""
    _check_cents(found, zero_ok=True)
    expected = -journal.balances()[purse]
    if found < expected:
        return make_expense(id, f"missing from the {purse}", purse, expected - found, rule)
    if found > expected:
        extra = found - expected
        return Refund(id, f"too much in the {purse}", purse, extra, rule.shares(extra))
    return None
```

### TypeScript
```typescript
/** The entry that makes the journal agree with the cash that was counted, or null if it already does. */
function countPurse(journal: Journal, purse: string, found: number, id: string, rule: SplitRule): Entered | null {
  checkCents(found, true);
  const expected = -(journal.balances().get(purse) ?? 0);
  if (found < expected) return makeExpense(id, `missing from the ${purse}`, purse, expected - found, rule);
  if (found > expected) {
    const extra = found - expected;
    return new Refund(id, `too much in the ${purse}`, purse, extra, rule.shares(extra));
  }
  return null;
}
```

3.50 is missing. `count_purse` returns an expense of 3.50, paid by the envelope and shared by all, so everybody bears 70 cents, and the envelope's balance goes to −47.60, which is the truth. If there had been *more* than expected, somebody has probably paid in without writing it down, and the surplus belongs to all, which is what a `Refund` says. The function does not decide that the loss is shared equally: the rule is passed in, in case it was Dev who had the envelope in his jacket.

![The envelope as a tank: five payments of 40.00 flow in, three expenses of 63.40, 48.00 and 37.50 flow out, 51.10 should be left, 47.60 is counted, and the missing 3.50 is an expense of its own](09-envelope.svg)
<p align="center">Figure 8: the envelope's balance is its contents with the sign turned round</p>

And the plan at the end empties it without being told. `plan_payments` sees somebody who owes 47.60 and treats them like anybody else: the envelope pays Ema 36.72 and Ana 10.88, and then Ben, Cass and Dev pay Ana 1.28 each. "The envelope pays Ema" means: take 36.72 out and give it to her.

One new promise comes with the envelope. A person's balance may be anything. An envelope cannot hold less than nothing, so its balance must never rise above zero. Should `write` refuse an entry that breaks this? No. People enter things late and out of order: the groceries are typed in before the money that paid for them. The impossible balance is a sign that something has not been written down yet, and refusing the groceries would make it harder to find. Show a warning instead. Checks that depend on a *sequence* of entries make poor locks and good alarms.

### What you have just reinvented

An account for each person, an account for the envelope, every entry touching at least two accounts, and everything adding up to zero: this is *double-entry bookkeeping*. It was in use in Venice well before Luca Pacioli described it in print in 1494. Its power is not in the arithmetic. It is in the rule that money is never made or lost, only moved, so that anything that vanishes from one place has to show up in another. The 3.50 could not disappear quietly. It had to become a line with a name.

Once you see that, other requests turn out to be accounts as well. The landlord's deposit is an account that owes you money. "The museum fund" is one. A shop's voucher that belongs to the whole group is one too. Before you add a class for a new idea about money, try adding a name.

## Version six: dinner in yen

In April Ana, Cass and Dev go to Japan for ten days. The group's currency is the euro, and nothing there costs euros.

**Interviewer:** They want to type in what is on the receipt, in yen.
**Candidate:** And the balances?
**Interviewer:** In euros. They pay each other from accounts at home.
**Candidate:** Which rate? The rate of the day, or what the bank really charged?
**Interviewer:** What's the difference?
**Candidate:** Ana's card is charged some days later, at the bank's own rate, with a fee. If the app uses a published rate, Ana loses the fee every time she pays for the others.
**Interviewer:** Then what she was really charged.

The requirement hides three questions: which amount is converted, when, and in how many steps. The dinner makes them concrete. The receipt says 18,400 yen. Ana's dishes came to 3,150, Cass's to 7,500 and Dev's to 7,750. Two days later Ana's bank takes 118.36 from her account.

Converting each person's part seems natural. At 118.36 for 18,400 yen, the parts are 20.26, 48.24 and 49.85, each rounded to the nearest cent. They add up to 118.35. A cent has vanished again, by a new route. It happens often: in 10,000 invented meals for four, the separately rounded parts missed the rounded total 4,024 times.

The repair is the rule from the start of the chapter. Divide once. The yen on the receipt say in what *proportion* the dinner is shared, and proportions are weights. So let the split rule work on the yen, whatever kind of rule it is, and use its answer as weights for the euros.

### Python
```python
@dataclass(frozen=True)
class Abroad(Expense):
    """An expense in another currency. `total` and `shares` are in the group's own."""
    amount: int     # what the receipt says, in the currency's smallest unit
    currency: str


def at_rate(amount, paid, got):
    """Convert at the rate "paid home cents, got foreign units", to the nearest cent, a half going up."""
    return (2 * amount * paid + got) // (2 * got)


def make_abroad(id, what, payer, amount, currency, home_cents, rule):
    """`home_cents` is what it cost the payer in the end. The rule works on the amounts on the receipt."""
    _check_cents(amount)
    home = make_expense(id, what, payer, home_cents, Shares(rule.shares(amount)))
    return Abroad(id, what, payer, home_cents, home.shares, amount, currency)
```

### TypeScript
```typescript
/** An expense in another currency. `total` and `shares` are in the group's own. */
class Abroad extends Expense {
  readonly amount: number; // what the receipt says, in the currency's smallest unit
  readonly currency: string;

  constructor(home: Expense, amount: number, currency: string) {
    super(home.id, home.what, home.payer, home.total, home.shares);
    this.amount = amount;
    this.currency = currency;
  }
}

/** Convert at the rate "paid home cents, got foreign units", to the nearest cent, a half going up. */
const atRate = (amount: number, paid: number, got: number): number =>
  Math.floor((2 * amount * paid + got) / (2 * got));

/** `homeCents` is what it cost the payer in the end. The rule works on the amounts on the receipt. */
function makeAbroad(
  id: string, what: string, payer: string, amount: number, currency: string, homeCents: number, rule: SplitRule,
): Abroad {
  checkCents(amount);
  return new Abroad(makeExpense(id, what, payer, homeCents, new Shares(rule.shares(amount))), amount, currency);
}
```

Two lines in `make_abroad` do it: `rule.shares(amount)` in yen, and `Shares(...)` of that in cents. For the dinner it gives 20.26, 48.25 and 49.85, which add up. Every existing rule works abroad without knowing it: equal shares, exact dishes, even an itemised receipt with a service charge. Before, an `Exact` rule checked its amounts against the total in cents. Now it checks them against the total in yen, which is where the person typing can see a mistake.

![Two routes from a receipt of 18,400 yen to three shares in cents: converting each part and rounding gives 118.35; using the yen as weights to split 118.36 gives the full amount](09-yen.svg)
<p align="center">Figure 9: convert the total and split it once, with the yen as weights</p>

`Abroad` extends `Expense`. Chapter 3, Parts Instead of Parents, is suspicious of that word, and asks one question: may the child stand in for the parent everywhere? Here it may. It adds two facts, the amount and the currency, and changes nothing that an expense does. `balances`, `explain` and `refund_of` treat it as what it is, an expense of 118.36 paid by Ana.

### A rate is two numbers

Now a bus, 1,480 yen, paid by Cass in cash. No bank will ever tell her what that bus cost. But she got her cash somewhere: on the first day a machine gave her 50,000 yen, and her bank took 321.80, fee included. That is her rate, and `at_rate(1480, 32180, 50000)` makes the bus 9.53.

The rate is kept as two whole numbers, "paid 321.80, got 50,000", and never as 0.6436 cents a yen. A rate written as a decimal has been rounded before the first use, and nobody can say afterwards where it came from. Two whole numbers are exact, and they are a fact from a bank statement that somebody can check.

The unit is a trap of its own. The yen has no smaller unit, while most currencies have a hundredth and a few, such as the Kuwaiti dinar, have a thousandth. So "18400" means 18,400 yen, and the same digits would be 184.00 euros. The number of decimal places is part of what a currency *is*, and the table for it stands next to the `Money` class of Chapter 7. The clinic near the end of this chapter tells what happens when one screen forgets.

### Alternatives that sound better

**Convert when settling.** Keep the yen in the journal and convert everything on the last day. Then the dinner has no price until somebody settles, a debt that is 48.25 on Sunday may be 48.31 on Monday, and Dev, who waits a month to pay, is speculating on the yen without having been asked. Promise 5 says that the past stays put. Converting at entry, once, keeps it.

**A balance for each currency.** Everyone has a yen balance and a euro balance, and the journal checks that each currency adds up to zero by itself. This is right for a group that really does settle in both, a couple living across a border, say, or a band that is paid in one and spends in the other. It needs no conversion at all until somebody swaps yen for euros, and that swap is an entry with four effects. It is also twice as much to look at. Three friends who will pay each other from accounts at home do not want it.

What if Ana's bank has not charged her yet? Then nobody knows the true cost. Write the expense with an estimate and correct it when the statement comes: revision 2, by Ana, *boat hire* style. The machinery from version three was made for a mistake, and it serves just as well for news.

## Version seven: a flat, month after month

A weekend ends. A flat does not. Cass, Finn, Gita and Hugo want three things: rent that enters itself, an electricity bill that is fair when somebody was not there, and to let Gita move out on 12 October while Ines moves in on the 16th.

### Counting days

The October electricity bill is 96.40, to be shared by days lived there. Is a day the 12th or not? Gita handed over her key on the 12th. Did she live there that day?

Any answer will do as long as it is the same one everywhere, and the usual one in programs is the *half-open interval*: the first day counts and the last does not. Somebody who came on the 16th and left on the 16th was there for no days. Two people who swap a room on the same day are never both counted, and there is no gap between them. The period itself works the same way: October runs from `2026-10-01` until `2026-11-01`, so nobody has to know how many days it has.

### Python
```python
from datetime import date


def days_here(first, until, came, left):
    """Days of a period on which someone lived here. `until` and `left` are the first day that does not count."""
    ends = min(until, left) if left else until
    return max(0, (date.fromisoformat(ends) - date.fromisoformat(max(first, came))).days)


class ByDays:
    """In proportion to the days that each person lived here."""

    def __init__(self, first, until, homes):  # homes: name -> (day they came, day they left or None)
        days = {name: days_here(first, until, came, left) for name, (came, left) in homes.items()}
        self.days = {name: count for name, count in days.items() if count > 0}
        if not self.days:
            raise ValueError("nobody lived here in that period")

    def shares(self, total):
        return split(total, self.days)
```

### TypeScript
```typescript
const DAY = 86_400_000; // milliseconds; safe here because both dates are read as midnight UTC

/** Days of a period on which someone lived here. `until` and `left` are the first day that does not count. */
function daysHere(first: string, until: string, came: string, left: string | null): number {
  const starts = came > first ? came : first;
  const ends = left !== null && left < until ? left : until;
  return Math.max(0, (Date.parse(ends) - Date.parse(starts)) / DAY);
}

/** In proportion to the days that each person lived here. */
class ByDays implements SplitRule {
  private readonly days: Record<string, number>;

  /** homes: name -> [day they came, day they left or null] */
  constructor(first: string, until: string, homes: Readonly<Record<string, readonly [string, string | null]>>) {
    const days = Object.entries(homes).map(([name, [came, left]]): [string, number] => [name, daysHere(first, until, came, left)]);
    this.days = Object.fromEntries(days.filter(([, count]) => count > 0));
    if (Object.keys(this.days).length === 0) throw new Error("nobody lived here in that period");
  }

  shares(total: number): Record<string, number> {
    return split(total, this.days);
  }
}
```

The days are 31 for Cass, Finn and Hugo, 11 for Gita and 16 for Ines, together 120. The shares are 24.91, 24.90, 24.90, 8.84 and 12.85.

![A calendar strip of October with one bar for each of five people: Cass, Finn and Hugo are there for all 31 days, Gita until the 12th, Ines from the 16th, and four days when only three people were there](09-october.svg)
<p align="center">Figure 10: 120 person-days share the bill; the four empty days in the fourth room cost everybody a little</p>

The four days between Gita and Ines are not a mistake. During them three people shared the electricity, so each of the three paid more for those days, and that is fair for electricity. It would not be fair for *rent*. An empty room costs as much as a full one, and somebody has to decide whether Gita pays until the new person comes, or the others carry the gap. `ByDays` will compute whichever they tell it. The mistake would be to use the same rule for both bills because both are "by days".

The TypeScript version divides milliseconds by 86,400,000. That is usually a bug, since a local day can have 23 or 25 hours, as Chapter 4 showed for a night at a car park. It is correct here for one reason only: a date without a time is read as midnight in UTC, and UTC days all have the same length.

### Rent that enters itself

Finn pays the landlord 1,480.00 on the first of each month, and the others owe him their part. From November the rooms count 40, 35, 33 and 40 for Cass, Finn, Ines and Hugo, which happens to give 400.00, 350.00, 330.00 and 400.00.

A program that runs once a month and adds an entry sounds easy. Then it runs twice, since somebody restarted it. Or it does not run at all, because the machine was off on the first. Both will happen, and no amount of care in *starting* the program will prevent it. Make it harmless instead.

### Python
```python
@dataclass(frozen=True)
class Standing:
    """An expense that comes back every month until it is stopped."""
    key: str
    what: str
    payer: str
    total: int
    rule: object
    first: str        # "2026-10"
    last: str = ""    # empty while it runs

    def entry(self, month):
        return make_expense(f"{self.key}-{month}", f"{self.what}, {month}", self.payer, self.total, self.rule)


def months(first, last):
    """Every month from first to last, both included."""
    year, month = map(int, first.split("-"))
    while (name := f"{year:04}-{month:02}") <= last:
        yield name
        year, month = (year, month + 1) if month < 12 else (year + 1, 1)


def catch_up(journal, standing, this_month, at):
    """Write every month that is due and not in the journal yet. Returns the ids that were written."""
    last = min(this_month, standing.last or this_month)
    due = [standing.entry(month) for month in months(standing.first, last)]
    missing = [entry for entry in due if not journal.page(entry.id)]
    for entry in missing:
        journal.write(Line(entry, 1, "the app", at))
    return [entry.id for entry in missing]
```

### TypeScript
```typescript
/** An expense that comes back every month until it is stopped. */
type Standing = Readonly<{
  key: string;
  what: string;
  payer: string;
  total: number;
  rule: SplitRule;
  first: string; // "2026-10"
  last?: string; // missing while it runs
}>;

/** Every month from first to last, both included. */
function months(first: string, last: string): string[] {
  const found: string[] = [];
  let [year, month] = first.split("-").map(Number);
  for (;;) {
    const name = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;
    if (name > last) return found;
    found.push(name);
    [year, month] = month < 12 ? [year, month + 1] : [year + 1, 1];
  }
}

/** Write every month that is due and not in the journal yet. Returns the ids that were written. */
function catchUp(journal: Journal, standing: Standing, thisMonth: string, at: string): string[] {
  const { key, what, payer, total, rule, first, last = thisMonth } = standing;
  const due = months(first, last < thisMonth ? last : thisMonth);
  const missing = due.filter((month) => journal.page(`${key}-${month}`).length === 0);
  const entries = missing.map((month) => makeExpense(`${key}-${month}`, `${what}, ${month}`, payer, total, rule));
  for (const entry of entries) journal.write({ entry, revision: 1, by: "the app", at });
  return entries.map((entry) => entry.id);
}
```

The month is part of the id: `rent-2026-11`. So "has November been entered?" is not a question about when the program last ran. It is a question to the journal, and the journal has the answer. Run `catch_up` in February after it has slept since October, and it writes four entries, November to February. Run it again a minute later, and it writes none. Chapter 1 called such an operation idempotent, and got there by remembering requests. Here nothing needs to be remembered, since the id can be *worked out* from what the entry is about. Whenever something happens once per month, per order or per person, build the id from the month, the order or the person.

One detail protects a human decision. Suppose that Finn changes December by hand, because the landlord took off 50.00 for a broken boiler. That is revision 2 of `rent-2026-12`. `catch_up` asks only whether the page exists, so it will never put the old amount back.

A rent increase is not an edit. The present standing entry gets a `last` month, and a new one, with a new key and the new amount, begins the month after. Changing the total in place would do no harm to the past, as the entries have their own numbers, but the next `catch_up` after a gap would write old months at the new price.

### Moving out

Gita asks for her final figure. It is her balance, once the electricity for October is in. She pays it, and her balance is zero. There is a button "leave the flat", and it should refuse while her balance is anything else.

She stays in the journal. In March the electricity company corrects its October reading, and the bill becomes 88.20. The entry gets a new revision with the same rule, so Gita's share falls by 76 cents. She has a balance again, five months after leaving. That is right: she is owed 76 cents. What the app needs is a way to tell her, and what it must never do is spread her share among those who still live there because she is "no longer a member". Whether 76 cents are worth a message is for people to say.

## Version eight: who pays whom

`plan_payments` has worked since the first version, and users have begun to argue with it. Three of their complaints sound alike and need different answers.

**"Dev and Ema share an account. Why does the app make them pay separately?"** Because it does not know. Nothing in the journal should change, since they ate different dishes. Only the plan should see them as one. So add their balances together *before* planning.

**"Why do I have to pay Ana? I never bought anything from Ana."** Ben's debt in the plan goes to Ana, while his receipts say that he owes part of it to Ana and has something to come from the other three. The plan is right, and he cannot see why.

**"Why are the climbers paying the sailors?"** We shall come to that.

### Python
```python
def together(balances, households):
    """Balances with some people counted as one. `households` maps a name to the name they share."""
    doors = {}
    for name, cents in balances.items():
        door = households.get(name, name)
        doors[door] = doors.get(door, 0) + cents
    return doors


def pair_debts(entries):
    """Who owes whom when nothing is passed on: every share is owed to the person who paid."""
    owed = {}  # (a, b), a before b in the alphabet -> what a owes b, below zero if b owes a
    for entry in entries:
        for debtor, creditor, cents in plan_payments(entry.effects()):
            pair, sign = ((debtor, creditor), 1) if debtor < creditor else ((creditor, debtor), -1)
            owed[pair] = owed.get(pair, 0) + sign * cents
    return sorted((a, b, cents) if cents > 0 else (b, a, -cents) for (a, b), cents in owed.items() if cents)
```

### TypeScript
```typescript
/** Balances with some people counted as one. `households` maps a name to the name they share. */
function together(balances: ReadonlyMap<string, number>, households: Readonly<Record<string, string>>): Map<string, number> {
  const doors = new Map<string, number>();
  for (const [name, cents] of balances) {
    const door = households[name] ?? name;
    doors.set(door, (doors.get(door) ?? 0) + cents);
  }
  return doors;
}

/** Who owes whom when nothing is passed on: every share is owed to the person who paid. */
function pairDebts(entries: Iterable<Entered>): Payments {
  const owed = new Map<string, Map<string, number>>(); // a, then b, a before b -> what a owes b
  for (const entry of entries) {
    for (const [debtor, creditor, cents] of planPayments(entry.effects())) {
      const [a, b, sign] = debtor < creditor ? [debtor, creditor, 1] : [creditor, debtor, -1];
      const row = owed.get(a) ?? new Map<string, number>();
      owed.set(a, row.set(b, (row.get(b) ?? 0) + sign * cents));
    }
  }
  const all = [...owed].flatMap(([a, row]) => [...row].map(([b, cents]): [string, string, number] => [a, b, cents]));
  return all
    .filter(([, , cents]) => cents !== 0)
    .map(([a, b, cents]): [string, string, number] => (cents > 0 ? [a, b, cents] : [b, a, -cents]))
    .sort((x, y) => (x[0] + "\n" + x[1] < y[0] + "\n" + y[1] ? -1 : 1));
}
```

After the boat is corrected, the balance of "dev and ema" is −175.90, and the plan has three payments instead of four. `together` works on balances, so the plan, the search for the fewest payments and everything else that takes balances accept its result.

`pair_debts` answers Ben. It passes nothing on: every share is owed to whoever paid, and two people's debts to each other cancel. Inside it is a small economy. For one entry with one payer, "who owes whom" is the plan that settles that entry alone, so it calls `plan_payments` on the effects.

![Left, ten arrows between five friends, one for every pair that owes, moving 506.48 in all; right, the plan's four arrows, all to Ana, moving 423.97](09-who-pays.svg)
<p align="center">Figure 11: the weekend settled pair by pair, and by the plan; every balance ends at zero in both</p>

For the weekend it gives ten payments with a total of 506.48. The plan needs four, with a total of 423.97. Which is better? The plan has fewer payments, and it moves as little money as any plan can, since every cent goes straight from somebody who is down to somebody who is up. Pair by pair, some of it goes round: Dev pays Cass 2.77, and Cass pays it on to Ana. But every one of the ten can be explained by pointing at a receipt, and that is what Ben asked for. So the app shows the plan, and "why?" shows Ben's pairs. For him they are 64.50 to Ana, less 13.46 from Cass, 16.24 from Dev and 6.29 from Ema, which leaves 28.51, the amount in the plan. When you replace many small debts by one, keep the means to take it apart again.

There is another reason to know the pairs. The plan assumes that a debt to one friend is as good as a debt to another. Between friends it is. If Dev does not pay, however, the plan has moved the loss to Ana, who may never have lent him anything. In a group whose members do not know each other well, settling in pairs keeps every risk where it was taken.

### A plan is advice

One request sounded harmless: "store the plan, so that people can tick off the payments". Think of what a stored plan is. It was worked out from the balances of one moment. Dev pays, and his line is ticked. Then somebody corrects the boat, and the remaining lines are wrong, each by a few euros, with one tick among them that cannot be taken back.

So nothing about a plan is stored. The screen shows the plan of this minute. "I have paid this" writes an ordinary `Payment` with the amount that was really sent, and the next plan starts from there. If two people pay from two different plans, somebody ends up a little over zero, and the plan after that says so. Settling is not a procedure with steps that must be completed in order. A payment made from any plan moves the balances towards zero, and if it takes one of them a little too far, the next plan brings it back.

### The climbers and the sailors

Twelve colleagues spent a long weekend together. Six went climbing and six went sailing, and each half shared its own expenses. On Monday the app asked a climber to pay a sailor. Nobody could explain it, because there was nothing to explain. Each half adds up to zero by itself, and the simple plan, pairing the largest debt with the largest credit, had tied the two together.

`fewest_payments` would have found the two halves. It would also have searched thousands of subsets to discover something that the entries say outright: no entry touches a climber and a sailor. Two people belong to the same *circle* if some entry connects them, directly or through others. Every entry lies inside one circle and adds up to zero, so every circle adds up to zero.

### Python
```python
def circles(entries):
    """Groups of people whose money never touched. Each group adds up to zero by itself."""
    group = {}  # name -> the set of people they are connected to, one shared set per group
    for entry in entries:
        merged = set(entry.effects())
        for name in list(merged):
            merged |= group.get(name, set())
        for name in merged:
            group[name] = merged
    return sorted(sorted(circle) for circle in {frozenset(circle) for circle in group.values()})


def plan_by_circle(entries):
    balances = add_up(entries)
    return [payment for circle in circles(entries)
            for payment in plan_payments({name: balances[name] for name in circle})]
```

### TypeScript
```typescript
/** Groups of people whose money never touched. Each group adds up to zero by itself. */
function circles(entries: Iterable<Entered>): string[][] {
  const group = new Map<string, Set<string>>(); // name -> everyone they are connected to, one shared set per group
  for (const entry of entries) {
    const names = [...entry.effects().keys()];
    const merged = new Set(names.flatMap((name) => [name, ...(group.get(name) ?? [])]));
    for (const name of merged) group.set(name, merged);
  }
  return [...new Set(group.values())].map((circle) => [...circle].sort()).sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

function planByCircle(entries: readonly Entered[]): Payments {
  const balances = addUp(entries);
  return circles(entries).flatMap((circle) =>
    planPayments(new Map(circle.map((name): [string, number] => [name, balances.get(name) ?? 0]))),
  );
}
```

`circles` reads each entry once. No trying of subsets, no limit of twelve people, and the result can be explained: "these six and those six have nothing to settle with each other".

Is the full search ever worth it, then? Now it can be measured. The function below invents trips with two expenses for each person, and counts payments.

```python
def invented_trip(rng, people, circles, round_to):
    """Balances of one invented trip. Each expense is shared inside one circle, or by everybody."""
    names = [f"p{n:02}" for n in range(people)]
    entries = []
    for number in range(2 * people):
        circle = names[number % circles::circles] if circles > 1 else names
        payer = rng.choice(circle)
        sharers = rng.sample(circle, rng.randint(2, len(circle)))
        total = rng.randrange(500, 20001, round_to)
        entries.append(make_expense(f"e{number}", "something", payer, total, Equal(*sharers)))
    return add_up(entries, names)


def worth_it(people, circles=1, round_to=1, trips=300, seed=3):
    """Mean payments of the simple plan and of the fewest, and how often the search saved any."""
    rng, simple, fewest, saved = random.Random(seed), 0, 0, 0
    for _ in range(trips):
        balances = invented_trip(rng, people, circles, round_to)
        a, b = len(plan_payments(balances)), len(fewest_payments(balances))
        simple, fewest, saved = simple + a, fewest + b, saved + (b < a)
    return round(simple / trips, 2), round(fewest / trips, 2), round(100 * saved / trips)
```

| People | Circles | Simple plan | Fewest | Trips where the search saved a payment |
| --- | --- | --- | --- | --- |
| 6 | 1 | 5.00 | 5.00 | 0% |
| 6 | 2 | 4.34 | 4.00 | 34% |
| 8 | 1 | 7.00 | 7.00 | 0% |
| 8 | 2 | 6.63 | 6.00 | 63% |
| 10 | 1 | 9.00 | 9.00 | 0% |
| 10 | 2 | 8.85 | 8.00 | 85% |

![Two sets of bars for trips of 6, 8 and 10 people: with one circle the search saves a payment in none of the trips, with two circles in 34, 63 and 85 percent](09-worth-it.svg)
<p align="center">Figure 12: how often the exact search beats the simple plan, in 300 invented trips each; all of the gain is in groups that were two groups from the start</p>

Within one circle the search found nothing in 900 trips. It is easy to see why. Balances are sums of odd amounts, and for a few of ten people to add up to exactly zero, to the cent, takes a coincidence. It is not impossible. In a longer run, with 7,500 trips of one circle, the search did save a payment in 12. And in 3,000 trips with two circles, planning circle by circle was as good as the search in all but one.

So version eight uses `plan_by_circle`, keeps `fewest_payments` for the interview, and tells a small story about algorithms. The search solves the problem as it was stated: "given these balances, find the fewest payments". The better answer came from data that the statement had left out.

## What each version cost

Here are the versions counted from the Python listings, without blank lines, and without the listings that only measure something.

| Version | New lines | Existing code edited |
| --- | --- | --- |
| one: balances only | 32 | |
| two: a ledger, four split rules, the plan | 122 | `Tab` was replaced; only `split` survived |
| the search for the fewest payments | 28 | none |
| three: a journal with revisions | 87 | `Ledger` was replaced; `Expense` and `Payment` were kept as they were |
| four: odd cents in order, refunds | 41 | none |
| five: an envelope | 10 | none; the envelope itself needed nothing |
| six: other currencies | 13 | none |
| seven: days, standing entries | 40 | none |
| eight: households, pairs, circles | 29 | none |

Two rewrites, both early, and both for the same reason: something was being thrown away. `Tab` threw away the expenses. `Ledger` threw away the corrections. From version three on, each request arrived as a new kind of entry, a new split rule, or a new function of the balances, and there has been no fourth place to put anything.

That did not come from foresight. It comes from the narrowness of what the parts ask of each other. A split rule is asked for shares of a total. An entry is asked for effects that add up to zero. A plan is given balances. None of the three knows the others exist. When a design keeps taking new requirements without complaint, look at the sentences between the parts, and guard those more carefully than the parts themselves.

The table also shows what a growing system costs in the currency that is never written down. Nobody asked for version three. It took more lines than any other after the ledger, and the user sees no new button. Without it, versions four to eight would each have needed their own answer to "what if this was entered wrongly?".

## Two phones, one bill

So far there was one journal in one memory. In reality the journal lives on a server, and five phones write to it. What can go wrong when two of them write at the same moment?

Take the design that many teams would build first: a table `balances` with one row per person. Ana adds a museum visit of 30.00 for three people, and Ben, in the same second, adds coffee for 9.00. Both programs read Cass's balance, change it, and write it back.

```text
Ana's request                         Ben's request                      Cass's row
read Cass: -219.56                                                       -219.56
                                      read Cass: -219.56                 -219.56
write -219.56 - 10.00 = -229.56                                          -229.56
                                      write -219.56 - 3.00 = -222.56     -222.56
```

Cass now owes ten euros less than she should, and the balances add up to +10.00. Nobody will find out why, since the table keeps no record of what was added. This is a *lost update*, and it can be repaired with a lock or by letting the database do the adding. But look at what the journal does instead. Ana's program adds a row. Ben's program adds a row. Two rows, two ids, and nothing to lose. **Adding is safe where changing is not.** Most of the trouble of concurrent programs comes from writing over something, and a journal never does.

One race is left, and it was left on purpose: two different second revisions of the same entry. In memory, `write` looks at the page and then puts the line on it, and between the look and the write another thread may do the same. A lock around `write` would be enough for one process. On a server with several, the database has to be the referee, and it already owns a tool for the job. A *primary key* refuses a second row with the same values, whoever comes and however close together they are. Make the key the group, the entry's id and the revision.

```python
import json
import sqlite3
from dataclasses import asdict

KINDS = {"expense": Expense, "payment": Payment, "refund": Refund, "abroad": Abroad, "removed": Removed}


def entry_to_text(entry):
    kind = next((kind for kind, cls in KINDS.items() if type(entry) is cls), None)
    if kind is None:
        raise ValueError(f"{type(entry).__name__} has no entry in KINDS")
    return json.dumps({"kind": kind, **asdict(entry)}, sort_keys=True, ensure_ascii=False, separators=(",", ":"))


def entry_from_text(text):
    data = json.loads(text)
    kind = data.pop("kind")
    if kind not in KINDS:
        raise ValueError(f"this version of the app does not know entries of kind {kind!r}")
    return KINDS[kind](**data)


class JournalStore:
    """Journals of many groups in one database file."""

    def __init__(self, path=":memory:"):
        self._db = sqlite3.connect(path)
        self._db.executescript("""
            CREATE TABLE IF NOT EXISTS members (
                club TEXT NOT NULL, name TEXT NOT NULL, PRIMARY KEY (club, name));
            CREATE TABLE IF NOT EXISTS lines (
                club TEXT NOT NULL, id TEXT NOT NULL, revision INTEGER NOT NULL,
                body TEXT NOT NULL, author TEXT NOT NULL, at TEXT NOT NULL,
                PRIMARY KEY (club, id, revision));
            CREATE TABLE IF NOT EXISTS effects (
                club TEXT NOT NULL, id TEXT NOT NULL, revision INTEGER NOT NULL,
                name TEXT NOT NULL, cents INTEGER NOT NULL,
                PRIMARY KEY (club, id, revision, name));
        """)

    def join(self, club, name):
        with self._db:
            self._db.execute("INSERT OR IGNORE INTO members VALUES (?, ?)", (club, name))

    def load(self, club):
        """Rebuild the journal by writing every stored line again, so a damaged row is refused here."""
        journal = Journal(name for (name,) in self._db.execute("SELECT name FROM members WHERE club = ?", (club,)))
        rows = self._db.execute("SELECT body, revision, author, at FROM lines WHERE club = ? ORDER BY rowid", (club,))
        for body, revision, author, at in rows:
            journal.write(Line(entry_from_text(body), revision, author, at))
        return journal

    def write(self, club, line):
        """Same promise as Journal.write, also when two programs write at the same moment."""
        if not self.load(club).write(line):
            return False
        entry = line.entry
        try:
            with self._db:
                self._db.execute("INSERT INTO lines VALUES (?, ?, ?, ?, ?, ?)",
                                 (club, entry.id, line.revision, entry_to_text(entry), line.by, line.at))
                self._db.executemany("INSERT INTO effects VALUES (?, ?, ?, ?, ?)",
                                     [(club, entry.id, line.revision, *effect) for effect in entry.effects().items()])
        except sqlite3.IntegrityError:
            if self.load(club).write(line):  # still free, so it was not a race
                raise
            return False
        return True

    def balances(self, club):
        """Added up by the database, without loading a journal."""
        return dict(self._db.execute("""
            SELECT m.name, COALESCE(SUM(e.cents), 0) FROM members m
            LEFT JOIN effects e ON e.club = m.club AND e.name = m.name AND e.revision =
                (SELECT MAX(revision) FROM lines l WHERE l.club = e.club AND l.id = e.id)
            WHERE m.club = ? GROUP BY m.name ORDER BY m.name""", (club,)))

    def trial_balance(self):
        """Every stored line that does not add up to zero, in all groups. It should find nothing."""
        return self._db.execute("""
            SELECT club, id, revision, SUM(cents) FROM effects
            GROUP BY club, id, revision HAVING SUM(cents) <> 0""").fetchall()
```

`write` does its work twice, for two different reasons. It loads the journal and writes the line there first, so that every rule about members and sums is checked by the code that already knows the rules. Then it inserts the row. If two programs both passed the first test, the key lets one of them in, and the other gets an `IntegrityError`. That one loads again and asks the journal a second time. By now the journal knows the other line, and it gives one of its two ordinary answers: "already here", if both sent the same line, or `Taken`.

![Two programs write revision 2 of e4 within the same second: both load the journal and find the place free; Cass's insert succeeds, Ben's hits the primary key, he loads again and is told that Cass was first](09-two-phones.svg)
<p align="center">Figure 13: both checks pass, and the key decides; the loser asks again and gets an ordinary answer</p>

The race can be tested without threads and without luck. Give the second store a `load` that, once, lets the first store finish its write before it returns. That is the worst moment there is, and the test hits it every time. The checks for this chapter do so, and the balances afterwards contain Cass's correction exactly once.

### What the tables are for

`lines` holds the facts. Each body is one entry as JSON, with its kind. Nothing ever updates a row and nothing deletes one, so the rights of the program's database user can be cut down to reading and inserting. A mistake in the program cannot then rewrite the past.

`effects` holds the same facts taken apart, one row per person. It can be rebuilt from `lines` at any time, and it exists for questions that the database should answer without loading a journal. There are two such questions in the code. `balances` adds up the last revision of each entry. `trial_balance` asks all groups at once whether any line fails to add up to zero, and the right answer is an empty list. Accountants have done the same by hand for centuries under the same name. Run it every night. It takes one statement, it needs no knowledge of what the entries mean, and it notices a whole class of accidents, whoever caused them.

`load` does not trust the rows. It writes each line into a fresh journal by the ordinary way in, so a row that somebody has damaged is refused when it is read, with the id in the message, and not three screens later. Chapter 1 brought a bike ride back by letting it happen again, and this is the same idea for a hundred entries.

And the balances themselves are still not stored anywhere. Should they be? Count first. A flat with 40 lines a month has 480 after a year, with four effects each: about 2,000 small rows, all under one key, for one person who has just opened an app. `write` loads the journal too, so it costs the same again. If a group of thousands ever makes that slow, store the balances *with* the number of the last line that they include, and add only what came after. Then a wrong stored balance can be thrown away and worked out again, because it is a copy and not the truth.

### What it does not protect

The key protects one entry at a time. If two entries belong together, such as the rent and the discount for the broken boiler, write them in one transaction, or make them one entry. A promise that spans many entries, such as "nobody may owe more than 100.00", is not protected at all: two programs can each see 90.00, each add 10.00, and both be right on their own. This app makes no such promise. The time bank further on does, and has to work for it.

## Phones without signal

In the mountain hut there is no signal, and the groceries are bought anyway. Each phone keeps a copy of the journal and writes to its own. On Sunday evening, on the train, they find each other again.

Merging two sets of balances is hopeless. Ana's phone says that Cass is at −20.00 and Ben's says −35.00, and there is no telling which expenses are in both. Merging two journals is nearly trivial, because a line is a fact with a name. Take all the lines that either of them has. A line that is in both is counted once, since it has the same id and the same revision.

What is left is the old race in slow motion. On Saturday, without a signal, Cass corrects the boat to four people, and Dev corrects it to say that he paid 80.00 and not 85.00. Both wrote revision 2. No server was there to refuse one of them.

### Python
```python
def line_text(line):
    return json.dumps([json.loads(entry_to_text(line.entry)), line.revision, line.by, line.at],
                      sort_keys=True, ensure_ascii=False, separators=(",", ":"))


def merge(mine, theirs):
    """Both journals in one, and the lines that lost. The order of the two does not matter."""
    merged, set_aside = Journal(mine.members | theirs.members), []
    for entry_id in sorted({*mine.ids(), *theirs.ids()}):
        loser, winner = sorted((mine.page(entry_id), theirs.page(entry_id)),
                               key=lambda page: (len(page), [line_text(line) for line in page]))
        for line in winner:
            merged.write(line)
        set_aside += [line for line in loser if line not in winner]
    return merged, set_aside
```

### TypeScript
```typescript
/** Below zero, zero or above: which of two pages gives way when both cannot be kept. */
function comparePages(a: readonly Line[], b: readonly Line[]): number {
  if (a.length !== b.length) return a.length - b.length;
  const [first, second] = [a, b].map((page) => page.map(lineText));
  const at = first.findIndex((text, i) => text !== second[i]);
  return at < 0 ? 0 : first[at] < second[at] ? -1 : 1;
}

/** Both journals in one, and the lines that lost. The order of the two does not matter. */
function merge(mine: Journal, theirs: Journal): { merged: Journal; setAside: Line[] } {
  const merged = new Journal([...mine.members, ...theirs.members]);
  const setAside: Line[] = [];
  for (const id of [...new Set([...mine.ids(), ...theirs.ids()])].sort()) {
    const [loser, winner] = [mine.page(id), theirs.page(id)].sort(comparePages);
    for (const line of winner) merged.write(line);
    const kept = new Set(winner.map(lineText));
    setAside.push(...loser.filter((line) => !kept.has(lineText(line))));
  }
  return { merged, setAside };
}
```

For each entry, `merge` keeps one of the two pages whole. A longer page beats a shorter one, so a phone that has simply missed the latest revision takes it over. If the pages have the same length and different content, the text of the lines decides, which is arbitrary, and that is all right. What matters is that every phone makes the *same* arbitrary choice. The losing line is handed back in the second result, and the app shows it. Here it is the one from Cass: "Cass also changed the boat hire, to four people. Keep that too?" If they say yes, somebody writes revision 3, which contains both.

![Three phones with different copies of the journal merge in two different orders and end with the same pages; for the entry with two second revisions the same one is kept both times and the other is set aside](09-merge.svg)
<p align="center">Figure 14: three phones, two orders of meeting, one result</p>

Why do all phones end up with the same journal, in whatever order they meet? Because for each entry `merge` takes the larger of two pages in one fixed order, and a maximum has the properties that are needed. The larger of A and B is the larger of B and A. With three pages, it does not matter which two are compared first. And comparing a page with itself changes nothing, so meeting the same phone twice does no harm. In the tests, four phones write at random, merge in random pairs until every phone has heard from every other, and agree to the last line.

Two things would break this. Choosing the winner by *who is asking*, "mine wins", gives two phones two different answers, and they never agree. And choosing by the time of writing works only until two lines have the same minute, unless something else breaks the tie. A rule that everybody can apply alone, on the same data, with the same result: that is the whole art. Chapter 11 of Systems at Scale, A Shared Shopping List, takes it much further, to texts and lists that many people edit at once.

What the group must know is that the balances on a phone without a signal are *provisional*. The app can say so in the simplest way, by showing the time of the last merge beside the plan. Paying from a stale plan does no damage, as the weekend showed. The next plan makes up for it.

## What the phone and the server say to each other

Between the journal on the phone and the journal on the server there is a conversation, and its form decides how many of the good properties survive the trip. Here is the one request that writes.

```text
PUT /groups/cabin/entries/e4/revisions/2

{"kind": "expense", "what": "boat hire", "payer": "dev", "total": 8500,
 "shares": {"ben": 2125, "cass": 2125, "dev": 2125, "ema": 2125},
 "at": "2026-09-06 11:05"}

201   the line is new
200   exactly this line was here already
409   somebody else wrote revision 2 first, and here is their line
422   the entry cannot be accepted: "not in this group: hana"
```

The address names the place where the line will lie, and the phone chose that place itself. So it may send the request again whenever it is in doubt, which is what the verb `PUT` promises. The four answers are the four ways in which `Journal.write` can end: true, false, `Taken`, and any other refusal. An interface is in good shape when its answers need no translation.

Three details took longer than the rest.

**Who wrote it is not in the body.** The server knows who is logged in. A field "by" in the request would let Ben sign with Cass's name.

**The time is in the body, though the server has a better clock.** Suppose that the server put its own time into the line. The phone sends the boat, the answer is lost, and the phone sends it again a minute later. Now the two lines differ, in the time, and the second attempt is refused as somebody else's. The phone's time belongs to the line and is the same in every attempt. The server's time goes into a column of its own, which no comparison looks at.

**The phone sends the shares and not the rule.** The user pressed "save" under a list that said 21.25 each. If the server worked the shares out again from "equal among four", it might come to a different odd cent, with a different version of the code or a different idea of alphabetical order. What people saw is what is stored. The server checks that the shares add up, and it does not need to know which rules exist. New rules can appear on phones without a new server.

Reading is one request as well: "all lines after number 812". That number is the order of arrival at the server, and it has nothing to do with ids or times. The phone remembers the last one it has seen, and gets the rest.

### An old phone meets a new entry

Refunds arrived with version four. Ana's phone has them. Dev has not updated his since the summer, and now it receives a line whose kind is "refund". What should it do?

It must not skip the line. Then his balances would no longer agree with anybody else's, and no two phones would show the same plan. Refusing to open the group until he updates is honest, and unpleasant on a mountain. There is a better answer, because the old app does not need to understand a refund. It needs its effects.

So the server sends the effects beside each entry, one number per person. Kinds will come and go. "Who moves by how many cents" will look the same in ten years.

### Python
```python
@dataclass(frozen=True)
class Unfamiliar:
    """An entry that this version of the app does not understand. It can still be added up."""
    id: str
    moves: dict
    what = "something newer than this app"

    def effects(self):
        return dict(self.moves)


def read_entry(text, effects):
    """An entry as the server sends it: its text and, beside it, its effects."""
    try:
        entry = entry_from_text(text)
    except (ValueError, TypeError):  # an unknown kind, or a known one with fields that we have never seen
        entry = None
    if entry is None or entry.effects() != effects:
        return Unfamiliar(json.loads(text)["id"], effects)
    return entry
```

### TypeScript
```typescript
type Moves = Readonly<Record<string, number>>;

/** An entry that this version of the app does not understand. It can still be added up. */
class Unfamiliar implements Entered {
  readonly id: string;
  readonly moves: Moves;
  constructor(id: string, moves: Moves) {
    this.id = id;
    this.moves = moves;
  }
  get what(): string {
    return "something newer than this app";
  }
  effects(): Map<string, number> {
    return new Map(Object.entries(this.moves));
  }
}

type Sent = Readonly<{
  kind: string; id: string; what: string; payer: string; payee: string;
  total: number; amount: number; currency: string; shares: Record<string, number>;
}>;

const READERS = new Map<string, (sent: Sent) => Entered>([
  ["expense", (s) => new Expense(s.id, s.what, s.payer, s.total, s.shares)],
  ["payment", (s) => new Payment(s.id, s.payer, s.payee, s.amount)],
  ["refund", (s) => new Refund(s.id, s.what, s.payee, s.total, s.shares)],
  ["abroad", (s) => new Abroad(new Expense(s.id, s.what, s.payer, s.total, s.shares), s.amount, s.currency)],
  ["removed", (s) => new Removed(s.id)],
]);

/** An entry as the server sends it: its text and, beside it, its effects. */
function readEntry(text: string, effects: Moves): Entered {
  const sent: Sent = JSON.parse(text);
  const entry = READERS.get(sent.kind)?.(sent);
  if (entry === undefined || canonical(Object.fromEntries(entry.effects())) !== canonical(effects)) {
    return new Unfamiliar(sent.id, effects);
  }
  return entry;
}
```

Dev sees the line "something newer than this app, −16.00 for Ben, +4.00 for you", his balances are right, and his plan is everybody's plan. `read_entry` also takes the effects as a test of its own understanding. If the entry that it has built does not do what the server says it does, it has misunderstood something, perhaps a new field that changes the meaning of an old kind, and it falls back to what it knows for certain. The Python version is the more cautious of the two: a field that it has never seen is reason enough.

That is a general way to let old and new programs live together. Send the detail for those who understand it, and beside it the little that everybody needs. Here it was found by looking for the narrowest thing in the design. Apart from an id and a description, all that the journal ever asked of an entry was `effects()`.

## The village time bank

The next two designs keep the ledger and change the pressure on it. In the first, somebody may be refused because of their balance, so the balance stops being a summary and becomes a rule.

**Interviewer:** In a village, people help each other. Somebody mends a gate, somebody else sits with a grandfather for an afternoon. An hour is an hour, whatever the work. They want to keep track.
**Candidate:** Is it like money? Can I receive before I have given?
**Interviewer:** You have to. Everybody starts at zero, so the first person helped must be below it.
**Candidate:** How far below?
**Interviewer:** Eight hours. Two years ago somebody was thirty hours down and moved away.
**Candidate:** What happened to those thirty hours?
**Interviewer:** The people who had given them felt cheated.
**Candidate:** When is help agreed, and when does it happen?
**Interviewer:** People ring on Tuesday about Saturday. And jobs take longer than planned. A gate is two hours on Tuesday and three and a half on Saturday.
**Candidate:** What if that takes somebody below eight hours?
**Interviewer:** The work has been done. You can't not write it down.

The last two lines contain the design. There are two moments, and the limit belongs to only one of them. On Tuesday, both sides can still say no. On Saturday evening, the hours are a fact. A program that refuses to record a fact does not prevent it. It only makes sure that the fact is not in the book.

So a *promise* is checked and moves nothing. *Help* moves hours and is never refused for being too much. The unit is a quarter of an hour, held as a whole number, for the reason that money is held in cents.

### Python
```python
@dataclass(frozen=True)
class Help:
    """Time given by one member to another, in quarters of an hour."""
    id: str
    what: str
    giver: str
    receiver: str
    quarters: int

    def effects(self):
        return {self.giver: self.quarters, self.receiver: -self.quarters}


@dataclass(frozen=True)
class Promise:
    """Help that is agreed and has not happened yet. It moves nothing, but it takes up room."""
    help: Help
    until: str  # after this day the promise no longer holds anything back


class TimeBank:
    """Hours given and received. Nobody can ask for more than their room allows."""

    POT = "the pot"  # belongs to everybody; it takes over what leavers owe or are owed

    def __init__(self, members, room=32):
        self.room = room  # quarters that anyone may be below zero: eight hours
        self.journal = Journal([*members, self.POT])
        self._promises = {}
        self._gone = set()

    def free(self, name, today):
        """How many quarters this member can still ask for today."""
        if name not in self.journal.members:
            raise ValueError(f"{name} is not a member")
        held = sum(p.help.quarters for p in self._promises.values()
                   if p.help.receiver == name and today <= p.until)
        return self.journal.balances()[name] + self.room - held

    def promise(self, help, until, today):
        """The limit is checked here, when both sides can still say no."""
        _check_cents(help.quarters)
        if help.id in self._promises or self.journal.page(help.id):
            raise ValueError(f"{help.id} is already in the book")
        for name in (help.giver, help.receiver):
            if name in self._gone or name not in self.journal.members:
                raise ValueError(f"{name} is not a member")
        if help.giver == help.receiver:
            raise ValueError("help goes from one member to another")
        free = self.free(help.receiver, today)
        if help.quarters > free:
            raise ValueError(f"{help.receiver} has room for {max(0, free)} more quarters")
        self._promises[help.id] = Promise(help, until)

    def call_off(self, id):
        if self._promises.pop(id, None) is None:
            raise ValueError(f"no promise called {id}")

    def done(self, id, quarters, by, at):
        """What really happened is written down, even if it took longer than anyone had room for."""
        _check_cents(quarters)
        if id not in self._promises:
            raise ValueError(f"no promise called {id}")
        agreed = self._promises[id].help
        self.journal.write(Line(Help(id, agreed.what, agreed.giver, agreed.receiver, quarters), 1, by, at))
        del self._promises[id]

    def leave(self, name, by, at):
        """The pot takes over the balance, so the member goes with zero."""
        if any(name in (p.help.giver, p.help.receiver) for p in self._promises.values()):
            raise ValueError(f"{name} still has promises open")
        balance = self.journal.balances()[name]
        if balance:
            giver, receiver = (name, self.POT) if balance < 0 else (self.POT, name)
            self.journal.write(Line(Help(f"leaving-{name}", f"{name} leaves", giver, receiver, abs(balance)), 1, by, at))
        self._gone.add(name)
```

### TypeScript
```typescript
/** Time given by one member to another, in quarters of an hour. */
class Help implements Entered {
  readonly id: string;
  readonly what: string;
  readonly giver: string;
  readonly receiver: string;
  readonly quarters: number;

  constructor(id: string, what: string, giver: string, receiver: string, quarters: number) {
    this.id = id;
    this.what = what;
    this.giver = giver;
    this.receiver = receiver;
    this.quarters = quarters;
  }

  effects(): Map<string, number> {
    return new Map([[this.giver, this.quarters], [this.receiver, -this.quarters]]);
  }
}

/** Help that is agreed and has not happened yet. It moves nothing, but it takes up room. */
type HelpPromise = Readonly<{ help: Help; until: string }>; // after this day it holds nothing back

/** Hours given and received. Nobody can ask for more than their room allows. */
class TimeBank {
  static readonly POT = "the pot"; // belongs to everybody; takes over what leavers owe or are owed
  readonly journal: Journal;
  private readonly room: number; // quarters that anyone may be below zero: eight hours
  private readonly promises = new Map<string, HelpPromise>();
  private readonly gone = new Set<string>();

  constructor(members: Iterable<string>, room = 32) {
    this.room = room;
    this.journal = new Journal([...members, TimeBank.POT]);
  }

  /** How many quarters this member can still ask for today. */
  free(name: string, today: string): number {
    const balance = this.journal.balances().get(name);
    if (balance === undefined) throw new Error(`${name} is not a member`);
    const held = [...this.promises.values()]
      .filter(({ help, until }) => help.receiver === name && today <= until)
      .reduce((sum, { help }) => sum + help.quarters, 0);
    return balance + this.room - held;
  }

  /** The limit is checked here, when both sides can still say no. */
  promise(help: Help, until: string, today: string): void {
    checkCents(help.quarters);
    if (this.promises.has(help.id) || this.journal.page(help.id).length > 0) {
      throw new Error(`${help.id} is already in the book`);
    }
    for (const name of [help.giver, help.receiver]) {
      if (this.gone.has(name) || !this.journal.members.has(name)) throw new Error(`${name} is not a member`);
    }
    if (help.giver === help.receiver) throw new Error("help goes from one member to another");
    const free = this.free(help.receiver, today);
    if (help.quarters > free) throw new Error(`${help.receiver} has room for ${Math.max(0, free)} more quarters`);
    this.promises.set(help.id, { help, until });
  }

  callOff(id: string): void {
    if (!this.promises.delete(id)) throw new Error(`no promise called ${id}`);
  }

  /** What really happened is written down, even if it took longer than anyone had room for. */
  done(id: string, quarters: number, by: string, at: string): void {
    checkCents(quarters);
    const agreed = this.promises.get(id)?.help;
    if (agreed === undefined) throw new Error(`no promise called ${id}`);
    const entry = new Help(id, agreed.what, agreed.giver, agreed.receiver, quarters);
    this.journal.write({ entry, revision: 1, by, at });
    this.promises.delete(id);
  }

  /** The pot takes over the balance, so the member goes with zero. */
  leave(name: string, by: string, at: string): void {
    if ([...this.promises.values()].some(({ help }) => help.giver === name || help.receiver === name)) {
      throw new Error(`${name} still has promises open`);
    }
    const balance = this.journal.balances().get(name) ?? 0;
    if (balance !== 0) {
      const [giver, receiver] = balance < 0 ? [name, TimeBank.POT] : [TimeBank.POT, name];
      const entry = new Help(`leaving-${name}`, `${name} leaves`, giver, receiver, Math.abs(balance));
      this.journal.write({ entry, revision: 1, by, at });
    }
    this.gone.add(name);
  }
}
```

`Help` is one more kind of entry, with an `effects` that adds up to zero, and `Journal` accepts it without a change. A promise is *not* an entry. If it moved hours, the giver would have been paid on Tuesday for Saturday's work, and a cancelled job would need a correction. It is kept beside the journal, and it does one thing: it takes up room.

Here is a week. Everybody has room for 32 quarters, eight hours, below zero.

| Day | What happens | Rosa's balance | Held | Free |
| --- | --- | --- | --- | --- |
| Mon | Rosa has received 5 hours so far | −20 | 0 | 12 |
| Tue | Tom promises to mend her gate on Saturday, 2 hours | −20 | 8 | 4 |
| Wed | Rosa asks Uma for an hour and a half with the hedge | −20 | 8 | refused: room for 4 more quarters |
| Thu | Rosa and Uma agree on one hour for Friday | −20 | 12 | 0 |
| Fri | Uma cannot come, and the promise is called off | −20 | 8 | 4 |
| Sat | the gate takes 3½ hours | −34 | 0 | −2 |
| Sun | Rosa sits with Vic's father for 4 hours | −18 | 0 | 14 |

On Saturday she is at −34, two quarters beyond the limit, and no error was raised. She cannot ask for anything more until she has given something, which is what the limit was for.

A promise has a last day. If Tom never comes and nobody tells the bank, the hours stop being held the day after. Nothing needs to run at midnight for this, because `free` looks at the date when it is asked. The promise itself stays in the list, so that somebody can still say on Monday that the gate was mended after all.

### Two calls at once

Rosa has four quarters free. On Thursday her daughter rings Uma, and Rosa at the same moment writes to Vic, one hour each. Two programs look, both see 4, both promise, and Rosa is at eight quarters held with four free. This is the race that the primary key cannot catch: the two promises have different ids, and each is fine alone.

What they have in common is Rosa. The check reads *her* row of facts, so her row must be what they compete for. Give each member a version number, read it together with the balance, and let the promise be saved by a statement that raises the version *only if* it is still the one that was read. The second program changes no row, looks again, and finds no room. In a database with row locks, locking Rosa's row for the length of the transaction does the same.

```text
read     version 7 of rosa, balance -20, held 8           4 quarters free, so one hour fits
update   members set version = 8 where name = 'rosa' and version = 7
         1 row changed: insert the promise, commit
         0 rows changed: somebody else has just promised her something; read again
```

Either way the thing to find is the *smallest object that contains the whole promise*. Here it is one member. Lock the whole bank and forty people wait for each other. Lock the entry and nobody is protected.

Notice what does not need a lock. `done` and the balances themselves cannot conflict, for they only add lines. The care goes to the one decision that depends on a sum.

### Leaving

Somebody moves away at −18. The hours cannot vanish, because the sum of all balances is zero and has to stay so. Whoever gave them will not get them back from the person who left. So who bears it? In this design it is *the pot*, an account that belongs to everybody. `leave` moves the balance there, the member goes with zero, and the pot is at −18.

The loss is now visible as one number that the village can discuss, instead of a silent injustice to whoever had helped the wrong person. They decided that everybody gives up a quarter of an hour in January. That is an entry like the others: forty members go down by one, and the pot goes up by forty.

### What a limit does to a village

The limit was meant to protect the givers. Does it do anything else? Think about the sum. All balances together are zero, so every hour that somebody is up, somebody else is down. Suppose that a few members enjoy giving and never ask for anything. Their balances rise and rise. Everyone else has to go down by the same amount, together, and each of them has a floor.

It can be tried before it happens. In this invented village there are 40 members and 40 requests a month, for one to three hours each, answered by a member picked at random.

```python
def refusals(room, only_give=0, passed_on=0, members=40, years=4, seed=5):
    """Percent of requests refused in each year of an invented time bank.

    Every month there are as many requests as members, for one to three hours each.
    `only_give` members never ask. At the end of a month everybody above `room` passes on
    `passed_on` percent of what they have beyond it, and all members share that equally.
    """
    rng, names = random.Random(seed), [f"m{n:02}" for n in range(members)]
    balance, result = dict.fromkeys(names, 0), []
    for _ in range(years):
        refused = 0
        for request in range(12 * members):
            receiver, quarters = rng.choice(names[only_give:]), rng.choice((4, 6, 8, 12))
            giver = rng.choice([name for name in names if name != receiver])
            if balance[receiver] - quarters < -room:
                refused += 1
            else:
                balance[receiver] -= quarters
                balance[giver] += quarters
            if request % members == members - 1:
                beyond = {name: max(0, balance[name] - room) * passed_on // 100 for name in names}
                back = split(sum(beyond.values()), dict.fromkeys(names, 1))
                balance = {name: balance[name] - beyond[name] + back[name] for name in names}
        result.append(round(100 * refused / (12 * members)))
    return result
```

| Room below zero | Members who never ask | Passed on each month | Refused in year 1 | Year 2 | Year 3 | Year 4 |
| --- | --- | --- | --- | --- | --- | --- |
| 8 hours | none | nothing | 10% | 18% | 18% | 18% |
| 8 hours | 8 of 40 | nothing | 22% | 55% | 84% | 96% |
| 16 hours | 8 of 40 | nothing | 5% | 21% | 41% | 63% |
| 8 hours | 8 of 40 | 20% | 21% | 32% | 35% | 34% |
| 8 hours | 8 of 40 | 50% | 19% | 24% | 26% | 25% |

![Share of refused requests over four years as lines: with eight people who never ask, refusals climb to 96 percent with room for eight hours and to 63 percent with room for sixteen; when hoarded hours are passed on they level off at 34 and 25 percent](09-time-bank.svg)
<p align="center">Figure 15: averages over 20 invented villages; more room buys time, passing on buys a steady state</p>

In the fourth year of the second row, 96 of 100 requests are refused. Nobody has done anything wrong. Eight kind people have soaked up all the hours that the other thirty-two are allowed to owe, and the village has come to a halt with plenty of people willing to help. A co-operative of parents in Washington, who paid each other for babysitting with slips of paper, got into a similar standstill when too many families saved their slips, and two former members wrote it up for a journal of economics in 1977.

The obvious repair is a lower floor. The third row shows what that does. It delays. The reason is in the sum again: a larger room fills up just as surely, only later. What helps is to let hours flow back. In the last two rows, everybody who is more than eight hours *up* passes on a part of the excess at the end of each month, and it is shared among all. Refusals settle at a level and stay there.

Whether a village wants to take hours away from its kindest members is not for a program to decide. They might prefer to ask them to *accept* some help. The point for a designer is that a limit on one balance looked like a small local rule, and it determined whether the whole thing still works after three years. When the sum of everything is fixed, a rule for one is a rule for all.

### Why not reuse the group app as it is?

It would nearly do: a `Payment` from the giver to the receiver has exactly the effects of `Help`. Three things made it a design of its own. The unit is time, and the word "paid" in the history would be an insult. Somebody can be refused, which brought promises, holding, and a race. And there is no settling up. In the weekend app, balances are meant to go to zero and stay there. In a time bank, a village where everybody is at zero is a village in which nobody helps.

## One pass, six museums

**Interviewer:** Six small museums in one town sell a common pass. 35.00 for a calendar month, all six, as often as you like. At the end of the month they divide the money.
**Candidate:** How?
**Interviewer:** By visits. That's what the agreement says.
**Candidate:** If I visit the harbour museum three times, is that three visits?
**Interviewer:** One. We count each pass once per museum per month.
**Candidate:** What about a pass that nobody uses?
**Interviewer:** Its money is divided like the rest.
**Candidate:** How do the visits reach you?
**Interviewer:** Each museum scans the pass. The readers send the scans at night, except the one in the clock tower, which has no reception. Somebody carries a memory stick down now and then.
**Candidate:** So scans for May can arrive in June. Has May been paid out by then?
**Interviewer:** On the first of June, yes. And the museums' accountants don't want to see that statement change.

There are no friends here to say "never mind". The sums are larger, the parties have interests, and the past is not only remembered but *closed*.

### "By visits" has two meanings

Take two passes, 70.00 together. One belongs to a visitor who rushed through all six museums in a day. The other belongs to a local who went to the clocks and nowhere else.

Put all the money in one pot, and there are seven visits at 10.00 each. The clocks get 20.00 and the other five 10.00 each. Or let each pass divide its own 35.00. Then the visitor's pass gives each museum 5.83 and a fraction, and the local's gives everything to the clocks, which end up with 40.84, one of the two odd cents included. Both are "by visits", and the clocks get twice as much in one as in the other.

### Python
```python
PARTS = 60  # sixtieths of a cent: a price can then be cut into 1, 2, 3, 4, 5 or 6 equal pieces exactly


def pooled(price, passes):
    """All the money in one pot, shared by visits. `passes` maps a pass to the set of museums it visited."""
    visits = {}
    for museums in passes.values():
        for museum in museums:
            visits[museum] = visits.get(museum, 0) + 1
    return split(price * len(passes), visits)


def pass_by_pass(price, passes):
    """Each pass shares its own price among the museums it visited. Rounded once, at the very end."""
    parts = {}
    for museums in passes.values():
        for museum in museums:
            parts[museum] = parts.get(museum, 0) + price * PARTS // len(museums)
    return split(price * len(passes), parts)
```

### TypeScript
```typescript
const PARTS = 60; // sixtieths of a cent: a price can then be cut into 1, 2, 3, 4, 5 or 6 equal pieces exactly

type Passes = ReadonlyMap<number, ReadonlySet<string>>; // pass number -> the museums it visited
type Sharing = (price: number, passes: Passes) => Record<string, number>;

/** split, done in BigInt because total times weight no longer fits a number. */
function splitLarge(total: number, weights: Readonly<Record<string, number>>): Record<string, number> {
  const names = Object.keys(weights);
  const whole = names.reduce((sum, name) => sum + BigInt(weights[name]), 0n);
  if (whole <= 0n || names.some((name) => weights[name] < 0)) throw new Error("weights must be positive");
  const parts = names.map((name) => {
    const exact = BigInt(total) * BigInt(weights[name]);
    return { name, cents: Number(exact / whole), rest: exact % whole };
  });
  parts.sort((a, b) => (a.rest === b.rest ? (a.name < b.name ? -1 : 1) : a.rest > b.rest ? -1 : 1));
  const leftOver = total - parts.reduce((sum, part) => sum + part.cents, 0);
  return Object.fromEntries(parts.map(({ name, cents }, i) => [name, i < leftOver ? cents + 1 : cents]));
}

/** All the money in one pot, shared by visits. */
const pooled: Sharing = (price, passes) => {
  const visits: Record<string, number> = {};
  for (const museums of passes.values()) {
    for (const museum of museums) visits[museum] = (visits[museum] ?? 0) + 1;
  }
  return splitLarge(price * passes.size, visits);
};

/** Each pass shares its own price among the museums it visited. Rounded once, at the very end. */
const passByPass: Sharing = (price, passes) => {
  const parts: Record<string, number> = {};
  for (const museums of passes.values()) {
    for (const museum of museums) parts[museum] = (parts[museum] ?? 0) + Math.floor((price * PARTS) / museums.size);
  }
  return splitLarge(price * passes.size, parts);
};
```

Now a whole invented month. 1,200 visitors each go to three to six museums, usually including the two famous ones, the harbour and the trams. 800 locals go to one or two of the small ones, or to none.

```python
MUSEUMS = ("clocks", "costume", "fossils", "glass", "harbour", "trams")


def invented_month(visitors, locals_, seed=1):
    """Visitors rush through three to six museums, the big ones first. Locals go to one or two small ones."""
    rng, passes = random.Random(seed), {}
    for number in range(visitors + locals_):
        if number < visitors:
            going = sorted(MUSEUMS, key=lambda museum: rng.random() * (0.4 if museum in ("harbour", "trams") else 1))
            passes[number] = set(going[:rng.randint(3, 6)])
        else:
            passes[number] = set(rng.sample(("clocks", "fossils", "glass"), rng.choice((0, 1, 1, 1, 2))))
    return passes
```

| Museum | Passes seen | One pot | Pass by pass | Difference |
| --- | --- | --- | --- | --- |
| clocks | 1,027 | 11,634.57 | 14,151.76 | +2,517.19 |
| costume | 760 | 8,609.81 | 6,197.68 | −2,412.13 |
| fossils | 1,062 | 12,031.07 | 15,039.88 | +3,008.81 |
| glass | 1,034 | 11,713.87 | 14,064.03 | +2,350.16 |
| harbour | 1,154 | 13,073.31 | 10,346.96 | −2,726.35 |
| trams | 1,142 | 12,937.37 | 10,199.69 | −2,737.68 |

![Paired bars for six museums: with one pot the harbour and the trams lead, pass by pass the clocks, fossils and glass lead, because the locals who visit only them give them their whole pass](09-museums.svg)
<p align="center">Figure 16: one month, 70,000.00, two readings of the same sentence in the agreement</p>

More than ten per cent of the money changes hands, and the ranking turns round. Neither is fairer in general. One pot rewards a museum for every visit, so it pays to be on the way. Pass by pass rewards a museum for being the reason why somebody bought a pass. The six directors signed "by visits" and meant different things.

The code cannot settle this, and it should not hide it. The two readings are two functions of one shape, a rule to swap in the sense of Chapter 4. A designer's contribution is the table above, put in front of the directors before the first statement and not after it.

### Round once, late

`pass_by_pass` hides a decision about cents. It could call `split` for each pass: 35.00 among three museums is 11.67, 11.67 and 11.66, and it adds up. Do this 1,822 times, for every pass that was used, and in this month the clocks end up with 2.40 more than their exact share and the trams with 2.66 less. Ties go by name, and *clocks* comes first and *trams* last, every single time. It is the odd cent of the flat again, at a scale where an auditor will ask.

So the function does not round for each pass. It counts in sixtieths of a cent. Sixty can be divided by 1, 2, 3, 4, 5 and 6, so whatever number of museums a pass has visited, `price * 60 // k` is exact and nothing is lost. All the passes are added up in these small units, and only the six totals are rounded, by one call of `split`. If you know in advance what you will divide by, choose a unit that makes the division exact.

The TypeScript version calls `splitLarge`, which does the same in `BigInt`, because the products are too large for an ordinary number. The section on the two languages shows what would happen without it.

### Closing a month

The accountants want statements that never change, and the memory stick brings scans for months that are already paid. Both can be had, if a statement is not "the shares for May" but "what we pay on the first of June".

### Python
```python
class PassScheme:
    """One pass, several museums. A closed month is never changed: late news is corrected in a later one."""

    def __init__(self, price, share):  # share: pooled or pass_by_pass
        self.price = price
        self.statements = {}  # month -> rows of (museum, the month it is for, cents)
        self._share = share
        self._passes = {}     # month -> {pass number: set of museums}
        self._given = {}      # month -> what all statements so far gave out for it

    def sell(self, month, number):
        if any(month <= closed for closed in self.statements):
            raise ValueError(f"{month} is closed, so no more passes can be sold for it")
        self._passes.setdefault(month, {}).setdefault(number, set())

    def scan(self, month, number, museum):
        if number not in self._passes.get(month, {}):
            raise ValueError(f"pass {number} is not valid in {month}")
        self._passes[month][number].add(museum)

    def close(self, month):
        """This month's shares, and corrections for every earlier month whose shares have changed."""
        if any(month <= closed for closed in self.statements):
            raise ValueError(f"{month} cannot be closed after {max(self.statements)}")
        rows = []
        for each in sorted(m for m in self._passes if m <= month):
            passes = self._passes[each]
            due = self._share(self.price, passes) if any(passes.values()) else {}
            given = self._given.get(each, {})
            changes = [(museum, each, due.get(museum, 0) - given.get(museum, 0)) for museum in sorted({*due, *given})]
            rows += [row for row in changes if row[2]]
            self._given[each] = due
        self.statements[month] = tuple(rows)
        return self.statements[month]
```

### TypeScript
```typescript
type Row = readonly [museum: string, month: string, cents: number];

/** One pass, several museums. A closed month is never changed: late news is corrected in a later one. */
class PassScheme {
  readonly statements = new Map<string, readonly Row[]>(); // month -> its rows
  private readonly price: number;
  private readonly share: Sharing;
  private readonly passes = new Map<string, Map<number, Set<string>>>(); // month -> pass number -> museums
  private readonly given = new Map<string, Record<string, number>>(); // month -> what all statements gave out for it

  constructor(price: number, share: Sharing) {
    this.price = price;
    this.share = share;
  }

  sell(month: string, pass: number): void {
    if ([...this.statements.keys()].some((closed) => month <= closed)) {
      throw new Error(`${month} is closed, so no more passes can be sold for it`);
    }
    const sold = this.passes.get(month) ?? new Map<number, Set<string>>();
    if (!sold.has(pass)) sold.set(pass, new Set());
    this.passes.set(month, sold);
  }

  scan(month: string, pass: number, museum: string): void {
    const visited = this.passes.get(month)?.get(pass);
    if (visited === undefined) throw new Error(`pass ${pass} is not valid in ${month}`);
    visited.add(museum);
  }

  /** This month's shares, and corrections for every earlier month whose shares have changed. */
  close(month: string): readonly Row[] {
    const latest = [...this.statements.keys()].sort().at(-1);
    if (latest !== undefined && month <= latest) throw new Error(`${month} cannot be closed after ${latest}`);
    const rows: Row[] = [];
    for (const each of [...this.passes.keys()].filter((m) => m <= month).sort()) {
      const passes: Passes = this.passes.get(each) ?? new Map();
      const due = [...passes.values()].some((museums) => museums.size > 0) ? this.share(this.price, passes) : {};
      const given = this.given.get(each) ?? {};
      for (const museum of [...new Set([...Object.keys(due), ...Object.keys(given)])].sort()) {
        const change = (due[museum] ?? 0) - (given[museum] ?? 0);
        if (change !== 0) rows.push([museum, each, change]);
      }
      this.given.set(each, due);
    }
    this.statements.set(month, rows);
    return rows;
  }
}
```

`close` works out again, for *every* month so far, what each museum should have had. Then it compares that with what earlier statements gave out for that month, and pays the difference. For the month being closed, nothing has been given yet, so the difference is the whole share. For a month in which nothing has changed, the difference is zero and no row appears. If nobody used a pass all month, there are no visits to divide by. That month gives out nothing, and its money waits for the first late scan.

Scans may arrive late, and sales may not. `sell` refuses a month that is closed, so the money to be divided for May is settled on the day when May is.

Follow three passes. In May, pass 1 visits the harbour, the trams and the clocks, pass 2 the glass museum, and pass 3 the harbour. On 1 June, May is closed: clocks 11.67, glass 35.00, harbour 46.67, trams 11.66. In June, pass 4 visits the trams. And the memory stick arrives: pass 2 was in the clock tower in May.

| Statement for June | For the month | Amount |
| --- | --- | --- |
| clocks | May | +17.50 |
| glass | May | −17.50 |
| trams | June | +35.00 |

![Two months on a time line: scans arrive at the clock tower in May but reach the office after May is closed; the May statement stays as it is and the June statement has two extra rows, plus 17.50 for the clocks and minus 17.50 for the glass museum](09-late-scans.svg)
<p align="center">Figure 17: late news changes the next statement and not the last one</p>

The May statement is untouched, and the correction can be read by somebody who was not there. The rows for an old month always add up to zero, because the money for May was all given out in May. So the June statement as a whole adds up to June's sales, and that is the first thing an accountant checks.

This is the *reversal* that version three decided against, and here it is right. The weekend had no closing date, so a revision could take the place of the old entry. A statement that has been sent out, signed and paid has left the building. You can add to what you said. You cannot say something else instead.

Three questions remain for the directors. Until when may scans arrive? Without a limit, a stick found behind a cupboard after two years produces rows for a month that everyone has forgotten. What if the corrections make a museum's total negative? Then it owes money, and it is simpler to carry the amount over to the next month than to send a bill for 17.50. And who may add a scan by hand? Each scan is worth up to 35.00 to the museum that reports it, and the readers are operated by the museums. A nightly list of the passes that were seen in only one place, and by hand, would be a modest beginning.

## Refactoring the allotment's water book

Most ledgers are not designed. They grow out of a list of balances, in a script that somebody wrote one evening. An allotment society has eight plots and one water meter. The last treasurer left a program that shares out each water bill, and a file with one number for every plot. The amounts are pounds.

### Python
```python
def water_bill(book, pounds, plots):
    """Taken over from the last treasurer. `book` says in pounds what each plot has paid ahead."""
    area = 0
    for p in plots:
        area = area + plots[p]["m2"]
    for p in plots:
        if plots[p]["rented"]:
            share = 18 / len(plots) + (pounds - 18) * plots[p]["m2"] / area
            if p not in book:
                book[p] = 0
            book[p] = round(book[p] - share, 2)
    book["society"] = round(book["society"] + pounds, 2)
    return book
```

### TypeScript
```typescript
type Plots = Readonly<Record<string, Readonly<{ m2: number; rented: boolean }>>>;
type Book = Record<string, number>; // pounds paid ahead, below zero when owed

const toPennies = (pounds: number): number => Math.round(pounds * 100) / 100;

/** Taken over from the last treasurer. */
function waterBill(book: Book, pounds: number, plots: Plots): Book {
  let area = 0;
  for (const p in plots) area = area + plots[p].m2;
  for (const p in plots) {
    if (plots[p].rented) {
      const share = 18 / Object.keys(plots).length + ((pounds - 18) * plots[p].m2) / area;
      if (!(p in book)) book[p] = 0;
      book[p] = toPennies(book[p] - share);
    }
  }
  book["society"] = toPennies(book["society"] + pounds);
  return book;
}
```

The agreement is in there if you look for it. 18.00 of each bill is a standing charge, shared equally by all plots. The rest is shared by area. Plots that are not rented pay nothing.

The new treasurer has two worries. The balances should add up to zero, since every pound that the society pays is charged to somebody, and after nine bills they add up to 19.49. "That's rounding," she was told. And when plot 3 asks why she owes 118.84, nobody can say.

### Step 1: pull the calculation out

Before touching anything, run the old program over the nine bills and keep the book after each one. Those nine books are the test for the next step.

The function calculates and changes its argument in the same line. Separate the two, and leave every number as it is, floats and rounding included.

### Python
```python
def water_shares(pounds, plots):
    """What each rented plot pays, in pounds, not rounded."""
    area = sum(plot["m2"] for plot in plots.values())
    return {name: 18 / len(plots) + (pounds - 18) * plot["m2"] / area
            for name, plot in plots.items() if plot["rented"]}


def water_bill_1(book, pounds, plots):
    after = dict(book)
    for name, share in water_shares(pounds, plots).items():
        after[name] = round(after.get(name, 0) - share, 2)
    after["society"] = round(after["society"] + pounds, 2)
    return after
```

### TypeScript
```typescript
/** What each rented plot pays, in pounds, not rounded. */
function waterShares(pounds: number, plots: Plots): Record<string, number> {
  const all = Object.values(plots);
  const area = all.reduce((sum, plot) => sum + plot.m2, 0);
  const rented = Object.entries(plots).filter(([, plot]) => plot.rented);
  return Object.fromEntries(rented.map(([name, plot]) => [name, 18 / all.length + ((pounds - 18) * plot.m2) / area]));
}

function waterBill1(book: Readonly<Book>, pounds: number, plots: Plots): Book {
  const after = { ...book };
  for (const [name, share] of Object.entries(waterShares(pounds, plots))) {
    after[name] = toPennies((after[name] ?? 0) - share);
  }
  after["society"] = toPennies(after["society"] + pounds);
  return after;
}
```

The nine books come out the same, to the penny. Nothing has improved for the society yet, but now there is something to ask. `water_shares` gives the shares *before* rounding.

### Step 2: take the 19.49 apart

If the difference were rounding, the unrounded shares would add up to the bill. For six of the nine bills they do. For the fourth, fifth and sixth they fall short by 5.03, 6.39 and 8.10, together 19.52. Those are the three months in which plot 5 stood empty.

The function counts plot 5 when it divides, in `len(plots)` and in `area`, and skips it when it charges. Its share is charged to nobody. The rounding is there as well. It comes to three pence, in the other direction, and 19.52 less 0.03 is the 19.49 in the book.

![The sum of the book after each of nine bills: flat near zero for three bills, climbing to 19.51 during the three months when plot 5 was empty, and flat again after that](09-water.svg)
<p align="center">Figure 18: a rounding error wanders about near zero; this one climbs, and only while a plot is empty</p>

The shape could have told them. Rounding errors go up and down and stay small. A difference that grows in one direction has a cause. A book that should add up to zero, and is only *nearly* asked to, will hide a real fault behind an excuse that is always available.

Who should pay for an empty plot? It is a question for the society, and the answer is easy once it has been asked: the society does.

### Step 3: whole pence, and nobody missing

Up to here, no answer has changed. This step changes answers, so it gets a different test: no share may differ by more than a penny, and every bill must add up exactly.

The agreement turns out to be a restaurant receipt with two lines: 1,800 pence by number of plots, and the rest by area. There is a rule for that already.

### Python
```python
STANDING_CHARGE = 1800  # pence on every bill, shared equally by all plots


def water_rule(pence, plots):
    """The same agreement as a split rule. The society pays for plots that nobody rents."""
    if pence < STANDING_CHARGE:
        raise ValueError("a water bill is never less than the standing charge")
    count, area = {}, {}
    for name, plot in plots.items():
        who = name if plot["rented"] else "society"
        count[who] = count.get(who, 0) + 1
        area[who] = area.get(who, 0) + plot["m2"]
    return Itemised([(STANDING_CHARGE, Shares(count)), (pence - STANDING_CHARGE, Shares(area))])
```

### TypeScript
```typescript
const STANDING_CHARGE = 1800; // pence on every bill, shared equally by all plots

/** The same agreement as a split rule. The society pays for plots that nobody rents. */
function waterRule(pence: number, plots: Plots): SplitRule {
  if (pence < STANDING_CHARGE) throw new Error("a water bill is never less than the standing charge");
  const count: Record<string, number> = {};
  const area: Record<string, number> = {};
  for (const [name, plot] of Object.entries(plots)) {
    const who = plot.rented ? name : "society";
    count[who] = (count[who] ?? 0) + 1;
    area[who] = (area[who] ?? 0) + plot.m2;
  }
  return new Itemised([[STANDING_CHARGE, new Shares(count)], [pence - STANDING_CHARGE, new Shares(area)]]);
}
```

`Itemised` comes from the extensions at the end of this chapter, and was written for mains and wine. The function above only prepares the weights, and gives the society one plot and its area for each plot that is empty. Over the nine bills no share differs from the old one by more than a penny, and all nine add up.

### Step 4: carry the balances over

What about the past? The old file has balances and no receipts. The entries cannot be recovered, so the journal has to begin with an entry that says where everybody stood.

The first attempt is to turn each balance into pence and write them down as one entry. The journal refuses: "opening does not add up to zero in whole cents". It is the same 19.49, and the journal will not let it in without a name.

### Python
```python
@dataclass(frozen=True)
class CarriedOver:
    """Balances from an older book, with whatever that book could not explain on a line of its own."""
    id: str
    balances: dict
    what = "carried over from the old book"

    def effects(self):
        return dict(self.balances)


def carry_over(book, id="opening"):
    """An old book in pounds becomes one entry in pence. What does not add up gets a name."""
    pence = {name: round(pounds * 100) for name, pounds in book.items()}
    pence["unexplained"] = -sum(pence.values())
    return CarriedOver(id, pence)
```

### TypeScript
```typescript
/** Balances from an older book, with whatever that book could not explain on a line of its own. */
class CarriedOver implements Entered {
  readonly id: string;
  readonly balances: Readonly<Record<string, number>>;

  constructor(id: string, balances: Readonly<Record<string, number>>) {
    this.id = id;
    this.balances = balances;
  }

  get what(): string {
    return "carried over from the old book";
  }

  effects(): Map<string, number> {
    return new Map(Object.entries(this.balances));
  }
}

/** An old book in pounds becomes one entry in pence. What does not add up gets a name. */
function carryOver(book: Readonly<Book>, id = "opening"): CarriedOver {
  const pence = Object.fromEntries(Object.entries(book).map(([name, pounds]) => [name, Math.round(pounds * 100)]));
  const sum = Object.values(pence).reduce((a, b) => a + b, 0);
  return new CarriedOver(id, { ...pence, unexplained: 0 - sum });
}
```

`carry_over` puts the difference on an account of its own, *unexplained*, at −19.49. That is not a trick to get past the check. It is the honest statement of what the old book knew. Since step 2 the society can explain nearly all of it, so the second entry in the new journal moves 19.52 from the society to that account, "water for plot 5 while it was empty", and a third one writes off the three pence. Then the account is at zero, and the three lines stay there for anybody who wonders.

Compare this with the tempting shortcut: change plot 8's balance by 19.49 so that the sum is right, and say nothing. The sum would be right.

### Step 5: both books for a while

For the next few bills, the old script and the new journal both run. After each one, a comparison: no plot may differ by more than a penny for each bill since the start, and the society's balance has to differ by exactly the cost of the empty plots. When three bills have passed without a surprise, the old script is retired and its last book is kept beside the journal.

Now plot 3 can have her answer. "Carried over from the old book" is the first line, and it is as far back as anybody can see. Every line after it has a date, a bill and a share. In a year the first line will hardly matter. That is usual when a system that stored results is replaced by one that stores facts: you cannot give the past its receipts back, but you can start keeping them today.

## A clinic for wrong balances

The balance is wrong, somebody has rung, and you have the journal in front of you. Here are four cases. The incidents are invented, and none of the causes is rare.

### Written down by both

Cass pays Ana 220.00 and records it. Ana sees the money arrive and records it as well. Cass, who had just paid off her debt, is now up by 220.44, and Ana, who was owed 423.97, seems to owe 16.03. Both entries are correct in form, they were written by different people, and their ids differ, so nothing refuses them.

The program cannot know whether there were two payments. It can notice that there may not have been.

### Python
```python
def look_alikes(entries):
    """Pairs of entries that move the same money. Often right, sometimes one thing written down twice."""
    seen, pairs = {}, []
    for entry in entries:
        effect = frozenset(entry.effects().items())
        pairs += [(earlier, entry.id) for earlier in seen.get(effect, [])] if effect else []
        seen.setdefault(effect, []).append(entry.id)
    return pairs
```

### TypeScript
```typescript
/** Pairs of entries that move the same money. Often right, sometimes one thing written down twice. */
function lookAlikes(entries: Iterable<Entered>): [string, string][] {
  const seen = new Map<string, string[]>();
  const pairs: [string, string][] = [];
  for (const entry of entries) {
    const effect = canonical(Object.fromEntries(entry.effects()));
    const earlier = seen.get(effect) ?? [];
    if (entry.effects().size > 0) pairs.push(...earlier.map((id): [string, string] => [id, entry.id]));
    seen.set(effect, [...earlier, entry.id]);
  }
  return pairs;
}
```

Two entries with the same effects on the same people are worth one question: "Cass paid Ana 220.00 twice?" Some such pairs are right. Two equal rents in two months have the same effects, so leave out entries from a series, and pairs that are more than a week apart. The question belongs at the moment of writing, when somebody who knows the answer is holding the phone. Do not refuse, and never remove one of the two by yourself.

### The friend who was deleted

A group of six had finished with each other, more or less. This is how its last week went.

| When | What happened |
| --- | --- |
| Mon 09:10 | Hana asks the service to delete her account. |
| Mon 09:11 | A job deletes her row in `members`. The database has been told to clean up behind it, and deletes everything that refers to her: her payments, and her rows in the table of shares. |
| Mon 09:12 | The deletion is confirmed to Hana. No error is logged. |
| Tue 19:40 | Igor opens the group and taps "settle up". He sees "something went wrong". |
| Wed 10:00 | Support finds the message "balances must add up to zero" and hands the case to the team that owns the settling code, since that is where the error comes from. |
| Thu 16:00 | The team has found nothing. The same code works for every other group. |
| Fri 11:30 | Somebody runs a trial balance over all groups. Four groups fail. All of them once had a member who left the service this month. |

What was *seen* was an error in planning. What was *believed* was a bug in planning. What was *true* was a hole in the data, and the planning code was the only part of the system that had checked. It got the blame for being honest.

The deleted rows came back from a backup. After that, deleting an account replaced the *name* with "former member" and kept the id and the amounts, because the amounts are also Igor's: they say what he owes and why. A lawyer had to confirm that this was in order, which took longer than the code. The cascade was taken out of the schema. And the trial balance runs every night, so that the next hole will be found on the day it is made and with its cause still warm.

### A hundred times too much

```text
amount = round(float(text) * 100)        # "18400" in the field for the amount, currency JPY
```

A dinner for three costs the group 11,836.00 instead of 118.36. The code was written when there were only euros and copied to the screen for other currencies. The yen has no hundredths, so nothing should have been multiplied.

This one is noticed within the hour, as nobody has a dinner for eleven thousand euros. The dangerous version is the opposite, a dinar with a thousandth part, where the amount is ten times too *small* and looks quite reasonable. The repair is one function that turns typed text into the smallest unit, and that cannot be called without a currency. The wrong entries are corrected by revision 2, written by "the app" with a reason, and not by an update on the table. The people who had already looked at their balance will look again, and they should find out why it changed.

### Right on every line and wrong in the sum

```text
for entry in journal.entries():
    show(entry.what, amount_text(entry.effects().get(name, 0)))
show("you owe", amount_text(-stored_balance[name]))
```

The screen says that the lines come to −28.51, and the total says −35.60. Each comes from its own place: the lines from the journal, the total from a stored copy that missed a correction. A user who can add up will find it, and after that will believe neither number.

Show the sum of the lines that are on the screen, always. If a stored balance is needed for speed, compare the two whenever both are at hand, and report the difference to yourselves. This is the chapter's rule about sources once more: a number that can be worked out should not be able to disagree.

## When a ledger is too much

Four people had dinner. One paid. They want to know what each owes, now, and never want to hear of it again. That is `split`, one line of output, and no app. Even the weekend, if it is entered once by one careful person and settled on Sunday night, is well served by `Tab` with its 21 lines. What makes a ledger worth its price is a later question: *why*, *who changed it*, *what did it say on Sunday*. Ask whether anybody will ever ask. If not, stop at the balances.

### Accounts that nobody opens

The opposite temptation is stronger, since bookkeeping has five centuries of vocabulary to offer. This sketch is made up, and it is what a first design often looks like after a long evening with an accounting textbook.

```text
abstract class Account
class AssetAccount, LiabilityAccount, EquityAccount, IncomeAccount, ExpenseAccount
class PersonalAccount extends LiabilityAccount
class ChartOfAccounts
class JournalEntry            has many  Posting(account, side: DEBIT | CREDIT, amount)
class Period                  open / closing / closed
class PostingRuleEngine
class SettlementStrategyFactory
```

Nearly every word in it is correct accounting. Now put a request to it: Ana paid 61.20 for five. It takes a chart, a period, a rule, an entry and six postings. And who in the group is an asset? The five kinds of account exist so that a *business* can say what it owns, what it owes and whether it made a profit. Five friends make no profit. They have one kind of account. Take away what never varies, and what remains is a name, a number with a sign, and "every entry adds up to zero". That is `effects()`.

The parts of the textbook that did arrive in this chapter came when somebody needed them. An account that is not a person came with the envelope. Closed periods came with the museums. *Unexplained* came with the allotment. None of them needed the class hierarchy.

### Everything is an event

The second excess has a modern sound. If a journal is good for money, why not for everything? Members, names, pictures, settings, the colour of the group: each change an event, the present state always worked out from all of them.

It is a real way to build systems, and Chapter 5 mentioned its name, event sourcing. Its costs are easy to forget while drawing. Every question about the present needs a calculation or a stored copy. A mistake in an old event stays, and every later version of the program has to understand it. And a person's right to have their data deleted is hard to serve in a store whose whole idea is that nothing is ever deleted. For money, people *want* the history, and the history is short. For the colour of the group nobody does. Keep a journal for what must be explained, and ordinary rows for the rest. In this design a member's display name is a plain field that is simply overwritten.

A useful test is to ask what the past is for. If nobody can name a person who will read it, it is not history. It is waste that happens to be sorted by date.

## Alternatives rejected

| Alternative | Why it is tempting | Why it was rejected |
| --- | --- | --- |
| Store balances, update them with each expense | One small row per person; instant to read | Nothing can be explained or corrected; two writers lose an update |
| Store a table of who owes whom | It is what people ask about | Ten numbers for five people, where five are enough; each correction touches many of them, and no plan can be better than pair by pair unless you add them up first |
| Keep the split rule, work out the shares when needed | No shares to store | A new rounding rule or a renamed member changes the past |
| Let the last person take what is left after rounding | Two lines of code | The same person every time; with ten people it can be up to nine cents |
| Store amounts with six decimals | "Then the cents don't matter" | They matter when somebody pays: a debt of 33.333333 cannot be paid, and the balances never reach zero |
| Run a payment through the app | Settling with one tap | Another business, with licences, refunds, disputes and fraud; the group only wanted to know the amount |

## How to test the design

The promises are the test plan, and most are properties that random inputs can check. For `split`, check that random shares add up and each is within a cent of the exact fraction, and keep fixed cases such as the pizza. For the ledger, build random weekends with removals and payments mixed in, and after every step check that the balances add up to zero and each `explain` adds up to its balance. Check that the plan settles everyone in at most $n - 1$ payments, and that a refused expense leaves the balances exactly as they were. Compare `fewest_payments` with an independent search over every way of dividing up to seven people into groups. Keep this chapter's weekend as a test, and add each reported bug beside it.

Four kinds of test go beyond that list, and each catches mistakes that the others miss.

**Turn the input round.** Often you cannot say what the right answer is, yet you know how it must *change*. Write the entries of the weekend in another order, and the balances must be the same. Rename everybody by a rule that keeps their alphabetical order, and only the names may change. Rename them by one that does not, and odd cents may move, by one cent for each expense and never more. Post the payments of a plan as entries, and the next plan must be empty. Such tests need no table of expected results, and they would survive a complete rewrite.

**Hit the worst moment on purpose.** For the race in the database, the test does not start two threads and hope. It puts one writer's whole `write` between the other's reading and inserting. The two phones are tested in the same spirit: write on both, merge in every order, and compare.

**Compare with something slow and simple.** `fewest_payments` has the search over all groupings. `merge` has a plain dictionary. For the journal, the slow version is a recount: take the last accepted entry for each id, and add up from nothing.

**Stand on both sides of every edge.** A rule with a limit has a last value that passes and a first one that does not, and a test in the middle says nothing about either.

| Edge | Still inside | Just outside |
| --- | --- | --- |
| room in the time bank | asking for exactly what is free | one quarter more |
| a promise's last day | that day: the hours are held | the next day: they are free |
| moving out on the 12th | the 11th counts | the 12th does not |
| `as_of` | a line written in that very minute | a line written a minute later |
| `fewest_payments` | twelve people who are not at zero | thirteen |
| the water bill | exactly 18.00 | 17.99 |

### An error that adds up to zero

The first draft of `TimeBank.leave` had the giver and the receiver the wrong way round. A member who left at −34 went to −68, and the pot went *up* by 34. It read well, and no check in the journal objected, because every entry still added up to zero. A sum of zero proves that nothing has vanished. It does not prove that it went in the right direction.

What found it was the dullest test in the set: Rosa leaves, and Rosa must be at zero. So for each kind of entry, write down one example with the sign that a person would expect. "Ana paid, so Ana goes up" takes one line, and no property of the whole can stand in for it.

### Making a failure small

Random tests have one drawback. When they fail, they hand you sixty steps, of which fifty-eight are noise. Let the machine clean up. Drop half of the steps and see whether the rest still fails. If it does, keep the shorter list. If not, try the other half, then quarters, down to single steps.

### Python
```python
def shrink(steps, fails):
    """Drop every step that is not needed for `fails` to stay true. `fails` takes a list of steps."""
    if not fails(steps):
        raise ValueError("start from a list that fails")
    size = len(steps) // 2
    while size:
        at = 0
        while at < len(steps):
            shorter = steps[:at] + steps[at + size:]
            if fails(shorter):
                steps = shorter
            else:
                at += size
        size //= 2
    return steps
```

### TypeScript
```typescript
/** Drop every step that is not needed for `fails` to stay true. */
function shrink<T>(steps: readonly T[], fails: (steps: readonly T[]) => boolean): readonly T[] {
  if (!fails(steps)) throw new Error("start from a list that fails");
  for (let size = Math.floor(steps.length / 2); size > 0; size = Math.floor(size / 2)) {
    let at = 0;
    while (at < steps.length) {
      const shorter = [...steps.slice(0, at), ...steps.slice(at + size)];
      if (fails(shorter)) steps = shorter;
      else at += size;
    }
  }
  return steps;
}
```

To see it work, here is a journal with a fault. Somebody was worried about speed and stored running balances after all.

```python
class HastyJournal(Journal):
    """Broken on purpose: it keeps running balances, and forgets something."""

    def __init__(self, members):
        super().__init__(members)
        self._running = dict.fromkeys(sorted(members), 0)

    def write(self, line):
        new = super().write(line)
        if new:
            for name, cents in line.entry.effects().items():
                self._running[name] += cents
        return new

    def balances(self):
        return dict(self._running)


def invented_lines(rng, names, count):
    """Lines as a group might write them: expenses, payments, corrections and removals."""
    lines, revision = [], {}
    for _ in range(count):
        id = rng.choice(list(revision)) if revision and rng.random() < 0.3 else f"e{len(revision) + 1}"
        revision[id] = revision.get(id, 0) + 1
        kind = rng.random()
        if revision[id] > 1 and kind < 0.4:
            entry = Removed(id)
        elif kind < 0.6:
            entry = make_payment(id, *rng.sample(names, 2), rng.randint(1, 9999))
        else:
            sharers = rng.sample(names, rng.randint(1, len(names)))
            entry = make_expense(id, "something", rng.choice(names), rng.randint(1, 20000), Equal(*sharers))
        lines.append(Line(entry, revision[id], rng.choice(names), "2026-09-05 12:00"))
    return lines


def recount_differs(make_journal, names):
    """A question for shrink: does this kind of journal disagree with a plain recount of these lines?"""
    def fails(lines):
        journal, counts = make_journal(names), {}
        for line in lines:
            try:
                journal.write(line)
            except ValueError:
                continue  # its earlier revision was dropped, so it could not be written
            counts[line.entry.id] = line.entry.effects()
        recount = {name: sum(effects.get(name, 0) for effects in counts.values()) for name in names}
        return journal.balances() != recount
    return fails
```

`invented_lines` with the seed 0 makes sixty lines for five people. `HastyJournal` disagrees with the recount. It would take a patient person to find out where. `shrink` hands back two lines:

```text
e32, revision 1    dev paid ema, 55.23
e32, revision 2    taken out
```

There it is. An entry is written, it is removed, and the running balance still contains it. `write` adds the effects of the new revision and never takes away those of the old one. With other seeds the two lines are other entries, always one page with two revisions. Whoever reads that does not need a debugger.

`fails` is allowed to be lenient. Dropping a line can leave its later revision without a predecessor, and the journal refuses to write such a line. `recount_differs` skips it and goes on, in both the journal and the recount. A shrinker needs a test that can live with lists full of holes.

## Python and TypeScript, where they differ

**Sorting names.** `split` breaks ties by name, so two programs that sort names differently give the odd cent to different people. Python compares strings by code point, JavaScript by 16-bit unit. For nearly all names that is the same order. Now take a group with Bea, who has put a picture of a bear in front of her name, Bo, who has a panda, and "Ｋen", typed with a full-width K on a Japanese keyboard. Split 1.00 among the three. The phone, in JavaScript, gives the extra cent to Bea. The server, in Python, gives it to Ｋen. Both are right by their own rule, and the group sees two truths. Neither language is to blame. The key was: sort by ids made of plain letters and digits, and the question does not arise. `localeCompare` is worse still, as its order depends on the language of the phone.

**Records and maps.** A JavaScript object used as a dictionary already has something in it. Call a member `__proto__` and `split(100, …)` for that member and Ana returns `{ ana: 50 }`. Half of the money has gone, without an error, because assigning to that name on an ordinary object does not store anything. The ledger refuses the expense: "the shares do not add up to the total". It checks a promise that its own rules seemed to guarantee, and this is what such a check is for. `Map` does not have the problem, and neither do ids of the form `m3`.

**Order of keys.** An object lists keys that look like whole numbers first, in numerical order, and then the others in the order in which they were added. Members with ids `10` and `9` come out as `9`, `10`. `split` sorts for itself and does not care. A screen that relies on "the order in which people joined" would.

**Numbers that are too large.** JavaScript's numbers are exact for whole numbers up to $2^{53}$, about nine thousand million million. No debt comes near that. A *product* does. For the museums, `split` would multiply a total of 31 million cents by a weight of about two thousand million, and the product is six or seven times too large. What happens? Almost nothing, and that is the unpleasant part. The shares still add up, since the last line hands out whatever is missing. Now and then a cent goes to the wrong museum. In 2,000 invented months the two versions never differed. It took a search to find a case where they do: a total of 31,510,500 with the weights 63,006, 58,507 and 1,890,088,487 gives the second museum 975 cents instead of 976. `splitLarge` does the same steps in `BigInt` and agrees with Python every time. An error that shows up once in many millions of statements will be found by an auditor and not by a test.

**Equality.** A Python dataclass compares by content, so "is this the same line?" is `==`. In TypeScript two lines read from two places are never `===`. `canonical` turns a value into text with its fields in alphabetical order, and the texts are compared. The same text decides in `merge`, and it has to be the same on every phone, so it must not depend on the order in which somebody filled in an object.

**Names of classes.** `lineText` takes the kind of an entry from `constructor.name`. That is short, and it holds only as long as nobody shortens names: many build tools do, and `Expense` becomes `e` in the finished program. Two builds would then disagree about every line. Either switch the shortening off for class names, or give each class its kind as a field, as the store does in Python with its table `KINDS`.

**Remainders below zero.** `-5 % 100` is 95 in Python and -5 in JavaScript, as the display code found out. `split` never meets a negative total because every way into the journal checks first. If you let one in, the two languages will disagree. `split(-2, {a: 2, b: 1, c: 1})` is −1, 0 and −1 in Python. In JavaScript it is 0, −1 and −1, since a remainder of zero is now the largest one there is, and the person whose share needed no rounding gets the leftover cent.

## Extensions an interviewer might ask for

**"A restaurant receipt: each person's own dish, some shared dishes, and a service charge."** This is a rule made of rules, the *composite* pattern mentioned in Chapter 3. Each line of the receipt has its own rule. Service is whatever the total adds on top of the lines, shared in proportion to each person's food.

### Python
```python
class Itemised:
    """A receipt line by line, each with its own rule. Service is shared like the food."""

    def __init__(self, lines):
        if not lines:
            raise ValueError("a receipt needs at least one line")
        self.lines = list(lines)  # (cents, rule) pairs

    def shares(self, total):
        food = {}
        for cents, rule in self.lines:
            for name, share in rule.shares(cents).items():
                food[name] = food.get(name, 0) + share
        service = total - sum(food.values())
        if service < 0:
            raise ValueError("the lines add up to more than the total")
        extra = split(service, food)
        return {name: food[name] + extra[name] for name in food}
```

### TypeScript
```typescript
/** A receipt line by line, each with its own rule. Service is shared like the food. */
class Itemised implements SplitRule {
  private readonly lines: readonly (readonly [number, SplitRule])[];

  constructor(lines: readonly (readonly [number, SplitRule])[]) {
    if (lines.length === 0) throw new Error("a receipt needs at least one line");
    this.lines = lines;
  }

  shares(total: number): Record<string, number> {
    const food: Record<string, number> = {};
    for (const [cents, rule] of this.lines) {
      for (const [name, share] of Object.entries(rule.shares(cents))) food[name] = (food[name] ?? 0) + share;
    }
    const service = total - Object.values(food).reduce((a, b) => a + b, 0);
    if (service < 0) throw new Error("the lines add up to more than the total");
    const extra = split(service, food);
    return Object.fromEntries(Object.keys(food).map((name) => [name, food[name] + extra[name]]));
  }
}
```

Try it on Sunday lunch. Five mains of 16.50, 18.00, 14.25, 21.00 and 15.75, one per person; wine at 26.00 for Ana, Ben and Cass; bread at 4.80 for everyone. The food is 116.30, service at 12.5% is rounded by the restaurant to 14.54, and the total is 130.84. Ana's food is 16.50 + 8.67 + 0.96 = 26.13, her part of the service is 3.27, and her share is 29.40. The five shares, 29.40, 31.08, 26.85, 24.71 and 18.80, add up to 130.84, and the ledger needed no change: `Itemised` is just another rule.

**"Somebody can only afford so much."** Ema can pay at most 20.00 for the dinner, and the others will share the rest. It is a split rule, and exercise 3 builds it. The interesting part is that the others' shares go up, which may push somebody else over *their* limit.

**"Remind people who have not paid."** The balance does not say how old a debt is. Ben has owed 28.51 since the last entry, or since the first, depending on how you look. Go back with `as_of` to the last moment at which his balance was zero or above. That is a reminder that he will accept: "you have been behind since 5 September". Leave out debts smaller than a coffee.

**"Millions of groups, used from phones."** Each group stays small, so the journal does not change. Groups never touch each other, so they can be spread over as many databases as you like, with the group's id as the key. The work is in the numbers around it: which groups are open on somebody's phone right now, and who has to be told about a new line. Those are questions for the Systems at Scale volume.

**"We are buying Dev a present, and he must not see it."** Four people share the cost, so his balance does not move. But he can read the journal, and even if that one line were hidden from him, the others' balances would no longer match the lines that he sees, and he would ask why. A secret inside a ledger that explains everything is a contradiction. Make a second group of four. It costs nothing, since a group is only a journal with a name, and `add_up` can take the entries of both when the four of them settle.

**"Export it for my tax return."** One row per *effect* and not per entry: date, entry, name, amount with its sign. It opens in any spreadsheet, and the column of amounts adds up to zero, so whoever receives it can check it without asking you.

## Mock interview: the lottery syndicate

This one goes well. The pauses are left out, and the remarks in italics say what the interviewer is weighing.

**Interviewer:** Fourteen colleagues play the lottery together. One of them, Karl, buys the ticket every Friday and keeps a list on paper. I'd like you to replace the paper.
**Candidate:** What is on the paper today?
**Interviewer:** Names, and ticks for who has paid. A share is 2.00 a week. Some people pay for ten weeks at once.
**Candidate:** And if somebody forgets?
**Interviewer:** Karl usually puts in the 2.00 for them.
**Candidate:** Usually. So there are Fridays when he did not. If the ticket wins on such a Friday, is that person in?
**Interviewer:** That's rather the point of the system.

*Two minutes, and he has found the question that the whole design turns on. The interviewer had prepared a hint for it and puts it away.*

**Candidate:** Then the most important thing we store isn't money. It's who was in on which draw, and it has to be fixed before the result is known. After the draw, nobody can be trusted to remember. Me included.
**Interviewer:** How do you fix it?
**Candidate:** Each member has a balance: what they paid in, less what was used. On Friday at a set time, say 17:00, the syndicate *closes* the draw. Everyone whose balance covers a share is in. That writes one entry: draw 41, these thirteen names, 2.00 each. After that, the list for draw 41 doesn't change.
**Interviewer:** You said balance. A column?
**Candidate:** No, a sum over entries. Payments in, draws, winnings, payments out. Every entry says how it moves balances, and it adds up to zero, with an account for the pot. I want to be able to show anybody why they have 6.00 left.

```text
Paid(id, member, cents)            member +cents, pot -cents
Draw(id "draw-41", members, 200)   each member -200, pot +200 for each
Won(id "won-41", draw, cents)      pot -cents, shared among the members of that draw
```

**Interviewer:** The signs confuse me. Somebody pays in and the pot goes *down*?
**Candidate:** The balance is what the syndicate owes you. When I pay in, it owes me 2.00 more, so I go up. The pot's balance is what the pot is owed, and it now holds my money, so it goes down. If you turn the pot's sign round, you have the cash that Karl should have in the drawer.

*A question about signs is where many candidates begin to guess. He gave the meaning first and the sign followed from it.*

**Interviewer:** Somebody pays at 16:59 and the bank tells us at 17:20.
**Candidate:** We need a rule that the members agree to beforehand, and I can offer two. Either what counts is when *we* see the money, which is simple and sometimes harsh. Or everybody may be one week behind, so a late payment never decides anything. I'd suggest the second. It makes the edge soft: nobody is thrown out of a draw over twenty minutes, and nobody can owe more than 2.00.
**Interviewer:** With the second, can't I wait for the result and pay only if we win?
**Candidate:** You're in either way, so you owe the 2.00 either way. What you can do is stop paying after one lost week and leave with a debt of 2.00. I can live with that. What nobody can do is choose *afterwards* whether they were in.

*He tests his own proposal against somebody who wants to cheat it. That is worth more than a second pattern name.*

**Interviewer:** They win 7.30.
**Candidate:** Among thirteen, that's 56 cents each, and 2 cents are left. I could give the two cents to somebody, but here I'd leave them in the pot. It's a standing group, and the next win takes them along. If the group breaks up, the last win shares out everything with the largest remainder method, so the drawer is empty.
**Interviewer:** They win 340,000.00.
**Candidate:** Then I'm glad that the list was fixed on Friday. I'd want more than our own word for it. So when a draw is closed, everybody gets a message with the list, the numbers on the ticket and a picture of it. If there's ever a dispute, thirteen telephones say the same thing.
**Interviewer:** Karl's program crashes on Friday at 17:00.
**Candidate:** Closing has the id `draw-41`, so running it again after the restart either writes it or finds it there. The danger is that it runs at 18:30 and picks up people who paid at 18:10. So `close` takes the cut-off time as an argument and looks at the balances as they were at 17:00, and not at the time when it happens to run.
**Interviewer:** And if it's down until Saturday?
**Candidate:** Then the result is known, and we're closing a draw after the fact. The arithmetic would be right, since the entries carry the time when they arrived. Would people believe it? I'd raise an alarm at 17:15 if there's no `draw-41`, so that Karl can send the list by hand. Some things need to be right *and* early.

*Strong. He knows the difference between a correct answer and an answer that people can rely on.*

**Interviewer:** How would you test it?
**Candidate:** The usual properties first: every entry adds up to zero, and the pot's balance is the cash. Then the cut-off, from both sides: a payment one second before and one second after. Closing twice changes nothing. And one story: a member with exactly 2.00 is in, wins, leaves the week after, and is paid everything that's hers. The drawer agrees at each step.
**Interviewer:** What did you leave out?
**Candidate:** Whether it's legal where they live, whether winnings are taxed, and what happens if Karl loses the ticket. The first two I'd ask somebody about. For the third, I'd have a photograph.

*Result: hire. The note says: "Asked who is in before asking about data. Knew what must be fixed and when. Calm about signs." One wish: he might have said that fourteen people need no concurrency at all.*

## Mock interview: the school canteen

This one goes wrong early, and is recovered.

**Interviewer:** A school with six hundred children has a canteen. Parents pay money into an account, the children eat, and there's no cash at the till. Design the accounts.
**Candidate:** OK. An `Account` with an id and a balance. `deposit` adds, `withdraw` subtracts, and `withdraw` raises an error if there isn't enough. I'd make the balance private so that nobody can change it from outside.

*It is the example from every introduction, and she writes it down fluently. The interviewer lets her finish.*

**Interviewer:** There are three tills. All six hundred children eat between 12:10 and 12:50.
**Candidate:** So about five children a minute at each till. That's fine for a database. Each till calls the server.
**Interviewer:** The canteen is in the cellar. The network is there most days.
**Candidate:** Then the till needs a copy. It loads all the balances in the morning, subtracts at the till, and in the evening it... writes the balances back.
**Interviewer:** Two sisters share an account with 9.00 on it. A lunch is 3.50. They go to different tills.
**Candidate:** Till one: 9.00 less 3.50 is 5.50. Till two also starts from 9.00, so 5.50. In the evening, both write 5.50. It should be 2.00. We've lost a lunch.

*She traced it without help. What matters now is whether she patches or thinks again.*

**Candidate:** I could put a lock... no, there's no network to lock over. Hmm. The trouble is that each till sends its *opinion about the balance*. What it really knows is that this child had a lunch at 12:20. If the tills send that instead, the server can add up both. So the tills record meals, and the balance is worked out: paid in, less meals.
**Interviewer:** Go on.
**Candidate:** Then a meal needs an id that the till makes up, because the evening upload can break off in the middle and be repeated. Till number, day and a counter. The same meal twice is one meal.

```text
Meal(id "till2-2026-11-16-0147", child, cents, at)      family -cents, canteen +cents
TopUp(id from the bank, family, cents)                  family +cents, canteen -cents
```

**Interviewer:** Good. The balance is 1.50 and a seven-year-old is standing at the till with a tray.
**Candidate:** The till shows "not enough", and `withdraw` raises...

*A pause.*

**Candidate:** No. What happens to the tray? You can't put soup back. And it's a child. She gets her lunch.
**Interviewer:** Then what is your check for?
**Candidate:** Nothing, at the till. I had copied it from a bank. The meal happens, so it's recorded, whatever the balance is. The one to talk to is the parent, and earlier: a message when the balance falls below a week of lunches, another at zero. The till shows nothing about money at all, because the next child in the queue can read.

*This is the turn of the interview. She dropped a rule that she had put there herself, for a reason that has nothing to do with software. The remark about the queue nobody had asked for.*

**Interviewer:** The school will say that some families never pay.
**Candidate:** They'll have a debt, and the office will see it with its age. Whether they write, ring or let it go is the school's decision, and it should be made in an office and not at a till. I'd give them a list: families below zero for more than four weeks. An allowance that the school or the town pays is one more kind of top-up.
**Interviewer:** A father writes: "My son does not eat fish. You have charged me for fish on four Fridays."
**Candidate:** I show him the four meals with time and till. If the cards were mixed up, somebody corrects the meal: the entry moves to the other child, and we keep who changed it and when. I'd want the correction to be a new revision and not an edit, because he'll look at the page again next week.
**Interviewer:** Could you find the other child?
**Candidate:** Perhaps. If two cards were swapped, there's a child who, according to the system, ate twice on some days, or a child who was at school and never ate. I could list the odd ones. But I'd ask first whether that list is a good idea. "Who did not eat" is a sensitive thing to know about children. I'd make it for one complaint and not keep it.
**Interviewer:** A child scans twice, two seconds apart.
**Candidate:** Two ids, so it's two meals. The till should ask "a second portion?" if the same card comes within a minute. That's the only check I'd put there, because the only person who knows is standing in front of it.
**Interviewer:** If you started again, what would you do differently?
**Candidate:** I'd ask what happens when somebody has no money, before drawing an account. I started from the word "account" instead of from the lunch.

*Result: hire. "First five minutes from a textbook. Found her own lost update, and replaced balances with facts without being told. Best answer of the week on the empty account." She will remember the last sentence longer than the design, and she should.*

## Interview questions

**Where does the leftover cent go, and why does it matter?**
To the largest remainders, with a fixed tie-break, so the shares always add up and each is within a cent of exact. A vanished cent breaks the zero-sum check, and a tie-break that always picks the same person is a small but visible unfairness.

**Why is a payment its own class, when its effect equals an expense's?**
Because people read the history, and "Cass paid Ana" must not look like shared spending. The shared `effects` method means the ledger never cares about the difference.

**Is the settling method optimal?**
It makes at most $n - 1$ payments. The true minimum is $n - g$, where $g$ is the most zero-sum groups; finding it is NP-hard in general, but an exact search is fine for a dozen people.

**What is the difference between this and double-entry bookkeeping?**
Very little. Every entry touches at least two accounts and adds up to zero. What is missing are the *kinds* of account, which a business needs in order to say what it owns and whether it made a profit. Friends have one kind.

**Why keep the shares, when the rule is stored and the calculation is repeatable?**
It is repeatable only for as long as the code, the members and their names stay the same. Store the answer that people were given. The rule can be kept beside it, for the screen on which somebody edits the expense.

**Reversal or revision: how do you choose?**
Ask whether anybody outside has already acted on the old number. While it is only on your own screens, a new revision in the old one's place is easier to read. Once a statement has gone out or an account has been closed, add an entry to the present period and leave the old one as it was.

**Two users correct the same expense at the same time. What happens?**
Each correction names the revision that its writer had seen. The first is stored. The second finds its place taken, and its writer is shown what the other one did. The primary key makes that true with any number of servers.

**Does anything here need a transaction?**
Writing a line together with its effects, so that the second table never lags behind the first. And entries that belong together, such as a rent and its discount. Adding unrelated expenses does not.

**The balances are wrong by one cent. Where do you look?**
Not at the cent. First run the trial balance: does every single entry add up to zero? If one does not, you have the entry and its date. If all do, the balances are right, and what differs is a copy, a screen that rounded for itself, or two programs that broke a tie in a different order.

**How would you add a member's nickname, picture and phone number?**
Beside the journal, in an ordinary row that is overwritten. The journal refers to people by id. History is for what must be explained later, and nobody will ask which nickname Dev had in September.

**When would you store balances after all?**
When adding up is measured to be too slow for a screen that is opened often. Then store each balance with the number of the last line it contains, change it in the same transaction as the line, and compare it with a full recount at night. It is a cache, and Chapter 4 of Systems at Scale is about living with those.

**Somebody proposes a table with "who owes whom" for each pair. What do you say?**
For five people it holds ten numbers where five are enough. One dinner changes several of them, and simplifying debts becomes a feature instead of a sum. It is a good *view*, and `pair_debts` makes it when somebody asks why.

**Can the plan ask me to pay more than I owe?**
Never more than your balance. It can ask you to pay somebody who never paid for you. In total, the plan moves exactly what is owed, and paying pair by pair moves more.

**What makes a good id here?**
One that the writer can make alone, that nobody else will make, and that comes out the same when the same thing is said twice. A random id does the first two. For things that happen once per month or per order, an id built from the month or the order does the third as well.

**Which part of this design would you give to a junior colleague, and which would you review twice?**
A new split rule is a good first task: one method, a clear promise, and the ledger checks the result. I would look twice at anything that writes lines without going through `Journal.write`, and at any code that divides.

## Try it

1. Cass comes home from Japan with 3,200 yen in her pocket. What, if anything, belongs in the journal?
2. Show that with *equal* shares nobody's share ever falls when the bill rises by a cent.
3. Ema can pay at most 20.00 for the dinner of 143.80, which is shared equally this time. Dev can pay at most 30.00. Write a rule in which the others share what is left.
4. Change settling so that two people who do not know each other never have to pay one another.
5. The group settles in cash, and nobody has coins below 50 cents. Change the plan, and say what happens to the rest.
6. Write "what is new since I last looked": for each changed entry, who wrote it, what it is now, and how it moved the balances.
7. Cass's phone runs a day fast. What breaks, and what does not?
8. A club settles through its treasurer: everyone who owes pays her, and she pays everyone who is owed. Compare this with the plan.
9. In the time bank, a newcomer has eight hours of room on the first day. Make a better rule, and say what it costs.
10. The museums agree on a minimum: nobody gets less than 8,000.00 a month. Write it so that every existing rule can be used with it.
11. You want to cheat your friends with this app. How do you do it, and what would they notice?
12. The four flatmates paid the landlord a deposit of 1,500.00. Gita leaves and Ines takes over her part. At the end the landlord returns 1,300.00 to Finn's account and keeps 200.00 for a window that Hugo broke. Write the entries.

### Worked answers

**1. The yen in her pocket.** Nothing. The 50,000 yen were her purchase, and each bus and each snack paid from them was recorded at her rate. The rest is worth 20.60 at the same rate, and it is hers, like any other money in her pocket. If the bank at home buys it back for 17.00, she loses 3.60, and the group may decide that this was a cost of the trip. Then it is an expense of 3.60, paid by Cass, among three. The journal records what people owe each other, and not what they own.

**2. Equal shares never fall.** Write the bill as $qn + r$ with $0 \le r < n$. All remainders tie, so the first $r$ people in the order pay $q + 1$ and the others $q$. One cent more, and there are two cases. If $r + 1 < n$, the first $r + 1$ pay $q + 1$: one person's share goes up and no one's changes otherwise. If $r + 1 = n$, everybody pays $q + 1$: the last person goes up, and the others already paid that. The order must stay the same, however. If it changes with every bill, somebody can fall by a cent for that reason.

**3. A limit for some.** Share by weight. Whoever is over their limit pays exactly the limit, and the rest is shared again among the others.

#### Python
```python
class AtMost:
    """By weight, but nobody pays more than their limit. The others share what is left, by the same weights."""

    def __init__(self, weights, limits):
        self.weights, self.limits = dict(weights), dict(limits)

    def shares(self, total):
        fixed, free = {}, dict(self.weights)
        while free:
            shares = split(total - sum(fixed.values()), free)
            over = [name for name, cents in shares.items() if cents > self.limits.get(name, cents)]
            if not over:
                return {**shares, **fixed}
            for name in over:
                fixed[name] = self.limits[name]
                del free[name]
        raise ValueError("everyone has reached their limit and the bill is not covered")
```

#### TypeScript
```typescript
/** By weight, but nobody pays more than their limit. The others share what is left, by the same weights. */
class AtMost implements SplitRule {
  private readonly weights: Readonly<Record<string, number>>;
  private readonly limits: Readonly<Record<string, number>>;

  constructor(weights: Readonly<Record<string, number>>, limits: Readonly<Record<string, number>>) {
    this.weights = { ...weights };
    this.limits = { ...limits };
  }

  shares(total: number): Record<string, number> {
    const fixed: Record<string, number> = {};
    const free = { ...this.weights };
    while (Object.keys(free).length > 0) {
      const shares = split(total - Object.values(fixed).reduce((a, b) => a + b, 0), free);
      const over = Object.keys(shares).filter((name) => shares[name] > (this.limits[name] ?? Infinity));
      if (over.length === 0) return { ...shares, ...fixed };
      for (const name of over) {
        fixed[name] = this.limits[name];
        delete free[name];
      }
    }
    throw new Error("everyone has reached their limit and the bill is not covered");
  }
}
```

Equal shares would be 28.76. Ema is over 20.00 and gets fixed there. The remaining 123.80 among four is 30.95, which now puts *Dev* over his limit, although he was under it before. He is fixed at 30.00, and the other three pay 31.27, 31.27 and 31.26. The loop ends because every round fixes at least one person. Nobody who was fixed needs to be released later: fixing somebody below their share leaves more for the others, so shares only ever go up. If everybody has reached a limit and the bill is still not covered, there is no answer, and the rule says so.

**4. Only between people who know each other.** Treat who knows whom as a graph. If it is connected, take a spanning tree, a set of acquaintance links that reaches everyone with no loops. Settle from the leaves inwards: each leaf pays its balance to the person it knows on the way to the root, or is paid by them, and that person's balance absorbs the amount.

#### Python
```python
def plan_among(balances, friends):
    """Payments only between people who know each other. `friends` is a list of pairs of names."""
    knows = {name: set() for name in balances}
    for a, b in friends:
        knows[a].add(b)
        knows[b].add(a)
    left, payments, seen = dict(balances), [], set()
    for root in sorted(balances):
        if root in seen:
            continue
        order, above = [root], {root: None}
        for name in order:  # grows while we walk: friends, then friends of friends
            for other in sorted(knows[name] - set(above)):
                above[other] = name
                order.append(other)
        seen.update(order)
        for name in reversed(order[1:]):
            cents, up = left[name], above[name]
            if cents:
                payments.append((name, up, -cents) if cents < 0 else (up, name, cents))
            left[up] += cents
        if left[root]:
            raise ValueError(f"{root} and everyone they know do not add up to zero")
    return payments
```

#### TypeScript
```typescript
/** Payments only between people who know each other. `friends` is a list of pairs of names. */
function planAmong(balances: ReadonlyMap<string, number>, friends: readonly (readonly [string, string])[]): Payments {
  const knows = (name: string): string[] =>
    friends.flatMap(([a, b]) => (a === name ? [b] : b === name ? [a] : [])).sort();
  const left = new Map(balances);
  const payments: Payments = [];
  const seen = new Set<string>();
  for (const root of [...balances.keys()].sort()) {
    if (seen.has(root)) continue;
    const above = new Map<string, string>([[root, ""]]); // name -> the friend on the way to the root
    for (const name of above.keys()) { // grows while we walk: friends, then friends of friends
      for (const other of knows(name)) if (!above.has(other)) above.set(other, name);
    }
    for (const name of above.keys()) seen.add(name);
    for (const [name, up] of [...above].slice(1).reverse()) {
      const cents = left.get(name) ?? 0;
      if (cents !== 0) payments.push(cents < 0 ? [name, up, -cents] : [up, name, cents]);
      left.set(up, (left.get(up) ?? 0) + cents);
    }
    if (left.get(root) !== 0) throw new Error(`${root} and everyone they know do not add up to zero`);
  }
  return payments;
}
```

Suppose Ana knows Ben, Ben also knows Cass and Dev, and Dev knows Ema. After the correction of the boat, Ema pays Dev 40.04, Dev pays Ben 175.90, Cass pays Ben 219.56, and Ben pays Ana 423.97. There are still at most $n - 1$ payments, but Ben now handles a lot of money that is not his. The order matters too: if a person in the middle has to pay before being paid, somebody must wait or lend. If the graph is not connected, each part must add up to zero on its own. If it does not, the function says so and does not invent a payment between strangers.

**5. No small coins.**

#### Python
```python
def in_coins(payments, coin):
    """The same plan in cash. What is rounded away stays in the journal for next time."""
    rounded = [(debtor, creditor, (cents + coin // 2) // coin * coin) for debtor, creditor, cents in payments]
    return [payment for payment in rounded if payment[2]]
```

#### TypeScript
```typescript
/** The same plan in cash. What is rounded away stays in the journal for next time. */
const inCoins = (payments: Payments, coin: number): Payments =>
  payments
    .map(([debtor, creditor, cents]): [string, string, number] => [debtor, creditor, Math.floor((cents + Math.floor(coin / 2)) / coin) * coin])
    .filter(([, , cents]) => cents !== 0);
```

The plan becomes 219.50, 136.00, 40.00 and 28.50. Record the payments as they were really made. Then nothing is lost, for what was rounded away is still in the balances: Cass owes 6 cents, Dev has 14 to come, and so on. It is settled on the next trip or never. The mistake would be to round the *balances* to zero, since four small lies do not add up to nothing.

**6. What is new.** The journal can already be shown as it was at a moment. Compare it with now, page by page.

#### Python
```python
def news(journal, since):
    """What has changed after a moment: who wrote it, the entry as it is now, and how it moved the balances."""
    before, changes = journal.as_of(since), []
    for id in journal.ids():
        old, new = before.page(id), journal.page(id)
        if len(old) < len(new):
            now = new[-1].entry.effects()
            then = old[-1].entry.effects() if old else {}
            moved = {name: now.get(name, 0) - then.get(name, 0) for name in sorted({*now, *then})}
            changes.append((new[-1].by, id, new[-1].entry.what, {name: cents for name, cents in moved.items() if cents}))
    return changes
```

#### TypeScript
```typescript
type News = readonly [by: string, id: string, what: string, moved: Record<string, number>];

/** What has changed after a moment: who wrote it, the entry as it is now, and how it moved the balances. */
function news(journal: Journal, since: string): News[] {
  const before = journal.asOf(since);
  return journal.ids().filter((id) => before.page(id).length < journal.page(id).length).map((id): News => {
    const last = journal.page(id)[journal.page(id).length - 1];
    const now = last.entry.effects();
    const then = before.page(id).at(-1)?.entry.effects() ?? new Map<string, number>();
    const names = [...new Set([...now.keys(), ...then.keys()])].sort();
    const moved = names.map((name): [string, number] => [name, (now.get(name) ?? 0) - (then.get(name) ?? 0)]);
    return [last.by, id, last.entry.what, Object.fromEntries(moved.filter(([, cents]) => cents !== 0))];
  });
}
```

For the weekend, asked with Sunday 10:00, it returns two items. Cass changed the boat hire: Cass −21.25, Ben +7.09, Dev +7.08, Ema +7.08. And Cass paid Ana. An entry that was changed twice appears once, with the total effect, because the reader wants to know what is different and not how it came about.

**7. A fast clock.** The balances do not break, because nothing in `balances`, `write` or `merge` asks which of two times is earlier. `merge` compares the text of lines, and the time is part of the text, but only for a choice that is arbitrary anyway. What breaks is `as_of`, and with it "what is new": Cass's Sunday lines count as Monday's, so a reader who saw them on Sunday evening is told on Monday that they are new. A clock that runs *slow* is worse. Its lines slip into the past, and nobody is told about them at all. When the server receives a line, it can add its own time and use that for questions about the past. The time from the phone is still worth keeping. Between two lines from the same phone, it is right about the order.

**8. Through the treasurer.** Both need at most $n - 1$ payments. The treasurer's way moves more money: the debts go in, and all of it goes out again, so nearly every cent moves twice. In return, everybody has only one person to deal with, one account number to copy and one place to ask. A payment that does not arrive is her problem and not a stranger's. If somebody fails to pay, though, she is short. That is why clubs give this work to one person and ask that person to keep the club's money apart from her own, which is the envelope of version five.

**9. Room that grows.** For instance: two hours at first, and one more for every two hours given, up to eight. Work it out from the journal each time, as a function of the hours given, and do not store it. The cost can be read from the simulation of the village. With room for two hours instead of eight, and with everybody asking and giving alike, about half of all requests are refused instead of 18 in 100. A village of newcomers would hardly get started. So a cautious rule belongs in a bank that is already running, where a newcomer meets members with room of their own. The founders should begin with more.

**10. A floor.** Apply it to the result, and any rule can stay as it is.

#### Python
```python
def guarantee(shares, floor):
    """Lift everyone to at least `floor`. Those above it pay, in proportion to how far above it they are."""
    need = sum(max(0, floor - cents) for cents in shares.values())
    above = {name: max(0, cents - floor) for name, cents in shares.items()}
    if need > sum(above.values()):
        raise ValueError("there is not enough money for that floor")
    taken = split(need, above) if need else dict.fromkeys(shares, 0)
    return {name: max(floor, cents) - taken[name] for name, cents in shares.items()}
```

#### TypeScript
```typescript
/** Lift everyone to at least `floor`. Those above it pay, in proportion to how far above it they are. */
function guarantee(shares: Readonly<Record<string, number>>, floor: number): Record<string, number> {
  const all = Object.entries(shares);
  const need = all.reduce((sum, [, cents]) => sum + Math.max(0, floor - cents), 0);
  const above = Object.fromEntries(all.map(([name, cents]) => [name, Math.max(0, cents - floor)]));
  if (need > Object.values(above).reduce((a, b) => a + b, 0)) throw new Error("there is not enough money for that floor");
  const taken = need > 0 ? splitLarge(need, above) : {};
  return Object.fromEntries(all.map(([name, cents]) => [name, Math.max(floor, cents) - (taken[name] ?? 0)]));
}
```

Pass by pass, only the costume museum was below 8,000.00. It is lifted by 1,802.32, and the others give that up in proportion to how far above the floor they were: the fossils 533.06, the trams 166.56. In proportion to the *whole* share would be wrong, because it could push a museum that is just above the floor below it. And `split` hands out the reductions, so the statement still adds up.

**11. A dishonest friend.** You could add an expense that never happened. It appears on everybody's phone with your name on it, and in a group of five somebody was there. You could change an old one, from 61.20 to 81.20, weeks later, when nobody looks. The page of the entry shows both revisions and who wrote the second, but only to somebody who opens it. So "what is new" has to show changes to old entries first, and above all those that move money towards the person who wrote them. You could claim a payment that you never made. That is the best attack, since only one person can contradict you, so tell the payee at once and mark the payment as unconfirmed until they agree. The app cannot prevent any of it. It can see to it that every trick leaves a line with a name.

**12. The deposit.** The landlord is an account. In the beginning, four payments of 375.00 to *landlord*, whose balance is then −1,500.00. When Ines takes over, she pays Gita 375.00: Ines is up by 375.00, and Gita is at zero and out of it. The 1,300.00 is a payment from *landlord* to Finn. 200.00 are still with the landlord and will not come back, so the last entry is an expense of 200.00, paid by *landlord* and shared by Hugo alone. Now the landlord is at zero, and the plan follows: Finn pays Cass 375.00, Ines 375.00 and Hugo 175.00. Four kinds of event, and not one new class.

## Summary

A shared-expenses app is a small design whose difficulty is all in the money. Hold amounts as whole cents, divide once with the largest remainder method so that shares always add up, and decide on purpose who gets the leftover cents. When something has to be divided in several steps, turn the first result into weights for the second.

Keep the receipts, and work out the balances. Let every entry say how it moves them, demand that each adds up to zero, and let one method be the only way in. An expense, a payment, a refund, a counted envelope, an hour in the garden and a balance carried over from an old book are then all the same thing to the journal. Store the shares that people were given, so that the past does not change with the code. Correct by adding: a new revision while the entry is your own business, an entry in the present month once a statement has gone out.

Adding is also what makes many hands safe. Lines with ids of their own can be written by several programs, sent twice, and merged in any order. A primary key settles the one race that is left. Only a rule about a sum, such as a limit, needs more, and it should be checked when something is promised and never when it has already happened.

The plan is a function of balances. The simple one needs at most $n - 1$ payments, and never twice as many as the best. The exact minimum is $n - g$, and in practice the groups that make it smaller are circles of people who never shared anything, which the entries show without a search.
