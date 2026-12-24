# 09. Splitting the Bill

Five friends go away for a weekend. One pays for the cabin, another for the food, and on Sunday someone has to work out who owes whom. The objects here are simple. The care goes into the money.

This chapter designs a shared-expenses app in two steps: a sketch that keeps only balances, then a ledger that keeps every receipt, so that any balance can be explained and any mistake corrected. On the way you will decide who pays the extra cent, and find the fewest payments that settle a group.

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
<p align="center">Figure 2: the ledger owns the entries and the checks; rules and planning are parts it uses</p>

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

### Correcting a mistake

Cass went on the boat too. Someone removes `e4` and adds the boat hire again among four people, 21.25 each. The new entry is `e6`: ids are never reused, so a screen still showing `e4` cannot remove the new one by accident. The balances become Ana +423.97, Ben −28.51, Cass −219.56, Dev −135.86 and Ema −40.04.

### Recording a payment

Cass rounds up and sends Ana 220.00, recorded as `e7`. Ana falls to +203.97 and Cass rises to +0.44, because she overpaid. The new plan is Dev pays Ana 135.86, Ema pays Ana 40.04, Ben pays Ana 28.07, and Ben pays Cass 0.44. An overpayment needs no special code; it is just a balance that crossed zero.

The plan changed shape, though. If Ben pays Ana 28.51 from an old screen, the next plan simply sorts out the 44 cents, because a plan is worked out afresh each time it is shown.

## Fewer payments

The simple plan sometimes uses more payments than it needs. Take Ana +60, Ben +40, Cass −40, Dev −30 and Ema −30, in whole units. `plan_payments` has Cass pay Ana 40 and Dev pay Ben 30, and then Ema must pay Ana 20 and Ben 10: four payments. But Cass could pay Ben 40 while Dev and Ema each pay Ana 30: three.

![Two settlement plans for the same five balances: four payments from the simple method, three when the group splits into two smaller groups](09-fewer-payments.svg)
<p align="center">Figure 3: the same balances settled two ways; Ben and Cass cancel out on their own</p>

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

Use the exact method for up to a dozen people and the simple one above that.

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

One failure turns up in use. Two people fix the same mistake: both remove `e4`, and the second removal is refused, but if both then add the corrected expense it counts twice. You notice two identical expenses minutes apart. The fix is to make correcting one operation, "replace e4 with this", refused if `e4` is already gone.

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

**"Refunds."** A shop refunds Ben 20.00 for something everyone shared. His balance should fall by 20.00 and each sharer's rise by their share, the exact opposite of an expense. Add a `Refund` entry whose effects are an expense's with the signs reversed, and an `add_refund` method with the same checks. `balances`, `explain` and planning do not change.

**"Show what was removed, and by whom."** Make the ledger append-only: instead of deleting, add a "removed e4" entry that `balances` takes into account. Accountants have corrected ledgers with new lines, never by rubbing out old ones, for exactly this reason.

**"Millions of groups, used from phones."** Each group stays small, so the ledger does not change; storage and syncing do. Let each phone create an entry's id, so that sending the same expense twice after a dropped connection stores it once. Chapter 11 of the Systems at Scale volume, A Shared Shopping List, works through this kind of syncing.

## How to test the design

The promises are the test plan, and most are properties that random inputs can check. For `split`, check that random shares add up and each is within a cent of the exact fraction, and keep fixed cases such as the pizza. For the ledger, build random weekends with removals and payments mixed in, and after every step check that the balances add up to zero and each `explain` adds up to its balance. Check that the plan settles everyone in at most $n - 1$ payments, and that a refused expense leaves the balances exactly as they were. Compare `fewest_payments` with an independent search over every way of dividing up to seven people into groups. Keep this chapter's weekend as a test, and add each reported bug beside it.

## Interview questions

**Where does the leftover cent go, and why does it matter?**
To the largest remainders, with a fixed tie-break, so the shares always add up and each is within a cent of exact. A vanished cent breaks the zero-sum check, and a tie-break that always picks the same person is a small but visible unfairness.

**Why is a payment its own class, when its effect equals an expense's?**
Because people read the history, and "Cass paid Ana" must not look like shared spending. The shared `effects` method means the ledger never cares about the difference.

**Is the settling method optimal?**
It makes at most $n - 1$ payments. The true minimum is $n - g$, where $g$ is the most zero-sum groups; finding it is NP-hard in general, but an exact search is fine for a dozen people.

## Try it

1. Someone paid in another currency. When do you convert, and which rate do you store?
2. Change `settle` so that two people who do not know each other never have to pay one another.

### Worked answers

**1. Another currency.** Convert when the expense is added, and store the original amount and currency, the rate with its source and date, and the converted amount. Shares come from the converted amount, so every balance stays in one currency and promise 5 holds: the rate is fixed for that expense forever. Converting at settling time would make balances drift with the exchange rate, so the same weekend would cost different amounts on Sunday and Monday.

**2. Only between people who know each other.** Treat who knows whom as a graph. If it is connected, take a spanning tree, a set of acquaintance links that reaches everyone with no loops. Settle from the leaves inwards: each leaf pays its balance to the person it knows on the way to the root, or is paid by them, and that person's balance absorbs the amount. Every payment is between acquaintances, and there are at most $n - 1$, though money may pass through a middle person. If the graph is not connected, each part must add up to zero on its own; if it does not, the app should say so rather than invent a payment between strangers.

## Summary

A shared-expenses app is a small design whose difficulty is all in the money. Hold amounts as whole cents, split them with the largest remainder method so that shares always add up, and decide on purpose who gets the leftover cents.

Keep the receipts. A ledger that stores every expense and payment can work out balances, explain each one line by line, and correct a mistake by removing one entry. Let each entry describe its own effect, store the shares each expense was given, and let the ledger be the only door. Splitting and settling are parts it uses: rules with one method, and a function of balances. The simple plan makes at most $n - 1$ payments; the exact minimum, $n - g$, is affordable for about a dozen people.
