# 09. Splitting the Bill

Five friends go away for a weekend. One pays for the cabin, another for the food, and on Sunday someone has to work out who owes whom. The objects here are simple. The care goes into the money.

## The promises to keep

1. The shares of an expense add up to exactly what was paid, to the cent.
2. All balances together add up to zero.
3. Settling up takes few payments.

The first one is easy to break. Split 100.00 three ways and you get 33.33 three times, which is 99.99. A cent has vanished.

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

## Does settling always finish?

Each payment brings at least one person to zero, and nobody who is at zero is touched again. With $n$ people there are at most $n - 1$ payments, because the last one settles two people at once.

That is not always the *smallest* number possible. Finding the true minimum is a hard problem, similar to looking for groups that add up to zero. For a group of friends, the simple method is close enough, and it can be explained at the table.

## Keep the receipts

`Tab` stores balances, and a real one should store the expenses too, working out the balances from them. Then a mistake can be corrected by removing one expense, and anyone can ask "why do I owe 40?" and get an answer.

## Try it

1. Someone paid in another currency. When do you convert, and which rate do you store?
2. Change `settle` so that two people who do not know each other never have to pay one another.
