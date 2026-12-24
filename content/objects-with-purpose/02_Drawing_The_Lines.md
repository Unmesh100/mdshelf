# 02. Drawing the Lines

A design is mostly a set of decisions about what goes together. Things that change for the same reason belong in one place. Things that change for different reasons should be kept apart.

## Ask who would request the change

Suppose one class works out an invoice, formats it as a page and saves it to a database. Three different people can ask for changes: the accountant, the designer and whoever runs the database. Each change puts the other two parts at risk.

Splitting it gives three small classes, and each has one kind of person to answer to.

| Part | Changes when |
| --- | --- |
| Invoice | Tax rules change |
| Invoice page | The layout changes |
| Invoice store | The database changes |

Do not go too far. If two classes always change together, separating them only gives you more files to open.

## Point the arrows at what is stable

The rules of the business tend to outlive the technology around them. So let the technology depend on the rules, and not the other way round. The invoice code should not know that a database exists. It describes what it needs, and something else supplies it.

### Python
```python
from typing import Protocol

class InvoiceStore(Protocol):
    def save(self, number: str, total: int) -> None: ...

class Billing:
    def __init__(self, store: InvoiceStore):
        self._store = store

    def issue(self, number, amounts, tax_percent):
        subtotal = sum(amounts)
        total = subtotal + (subtotal * tax_percent + 50) // 100
        self._store.save(number, total)
        return total

class MemoryStore:
    def __init__(self):
        self.saved = {}

    def save(self, number, total):
        self.saved[number] = total
```

### TypeScript
```typescript
interface InvoiceStore {
  save(number: string, total: number): void;
}

class Billing {
  private store: InvoiceStore;

  constructor(store: InvoiceStore) {
    this.store = store;
  }

  issue(number: string, amounts: number[], taxPercent: number): number {
    const subtotal = amounts.reduce((a, b) => a + b, 0);
    const total = subtotal + Math.floor((subtotal * taxPercent + 50) / 100);
    this.store.save(number, total);
    return total;
  }
}

class MemoryStore implements InvoiceStore {
  saved = new Map<string, number>();
  save(number: string, total: number): void {
    this.saved.set(number, total);
  }
}
```

`Billing` can now be tested in a millisecond with a store that lives in memory. Easy testing is a good sign that the lines are in the right place.

The amounts are whole cents. Fractions of a cent stored as decimals drift, and accountants notice.

## Small promises

`Billing` asks for one method, `save`. The real store probably has a dozen more, for searching and deleting. By asking only for what it uses, `Billing` stays easy to supply, and nobody has to wonder whether it deletes invoices.

## Where should the pieces meet?

Something has to create the real store and hand it to `Billing`. Do that once, close to where the program starts. If classes build their own dependencies deep inside, the lines you drew are there on paper only.

## Try it

1. A class sends reminders by email. Next month it must also send text messages. Which line would you draw first?
2. List the reasons why a `UserAccount` class in a project you know has changed over the past year.
