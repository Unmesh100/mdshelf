# 02. Drawing the Lines

A design is mostly a set of decisions about what goes together. Things that change for the same reason belong in one place. Things that change for different reasons should be kept apart.

This chapter is about where to put those lines and which way the arrows between the parts should point. You will take one small class that does three jobs, split it by asking who would request each change, make the business rules independent of the database, and decide where the pieces are joined together. Along the way you will meet the standard names for these ideas, *cohesion*, *coupling*, *single responsibility*, *dependency inversion* and *interface segregation*, but the names matter less than the questions behind them.

## The workshop and its invoices

**Interviewer:** A small workshop restores old furniture. It issues about forty invoices a month. Today one script works out the totals, prints a page and records each invoice in a database file. They want it tidied up before they grow.
**Candidate:** What is on an invoice?
**Interviewer:** A number, one line per job, such as French polishing a table or re-caning a chair, and tax.
**Candidate:** One tax rate for everything?
**Interviewer:** One percentage today. Their accountant says that may change.
**Candidate:** How is the tax rounded?
**Interviewer:** It is worked out on the subtotal and rounded to the nearest cent, with halves rounded up.
**Candidate:** Who reads the page?
**Interviewer:** Customers, on paper or as a PDF. The owner's daughter designs it, and she changes it often.
**Candidate:** And the database?
**Interviewer:** A file on the office computer. Next year they move to a hosted accounting service, which accepts invoices through a web API.
**Candidate:** So three things change on different timetables: the tax rules, the page, and the place invoices are kept.
**Interviewer:** That is the brief.

The last line of the dialogue is the most useful thing the candidate said. Before drawing a single box, they named the *reasons to change*. Everything else in this chapter follows from that list.

The use cases are short. *Issue an invoice*: work out the total, keep a record, and produce a page. *Reprint an invoice*: find a saved invoice and lay it out again. *Remind a customer*: look up an unpaid invoice and send a message. *Move to the hosted service*: keep issuing invoices while the storage underneath changes.

## One class, three masters

Here is a version of the script that many small businesses really have. It works, and for a while it is fine.

```python
import sqlite3

class InvoiceJob:
    """Works out an invoice, lays it out as a page and saves it: three jobs in one class."""

    def __init__(self, path):
        self._db = sqlite3.connect(path)
        self._db.execute("create table if not exists invoices (number text primary key, total integer, page text)")

    def run(self, number, lines, tax_percent):
        subtotal = sum(cents for _, cents in lines)
        tax = (subtotal * tax_percent + 50) // 100
        total = subtotal + tax
        rows = [f"INVOICE {number}"]
        rows += [f"{text:<28}{cents / 100:>10.2f}" for text, cents in lines]
        rows += [f"{'Tax ' + str(tax_percent) + '%':<28}{tax / 100:>10.2f}"]
        rows += [f"{'Total':<28}{total / 100:>10.2f}"]
        page = "\n".join(rows)
        self._db.execute("insert into invoices values (?, ?, ?)", (number, total, page))
        self._db.commit()
        return page
```

Suppose one class works out an invoice, formats it as a page and saves it to a database. Three different people can ask for changes: the accountant, the designer and whoever runs the database. Each change puts the other two parts at risk.

Look at what that means in practice. To test the tax rounding, you need a database file, because the constructor opens one. To change the page layout, you edit the method that also writes to the database, so a slip in a format string can stop invoices being saved. To move to the hosted service, you rewrite a method that also holds the tax rule. And the stored `page` column means a layout change does not affect old invoices, which may be right or wrong, but nobody decided it: it happened because storage and layout were mixed.

![One class with three people asking for changes, then three parts with one each](02-three-askers.svg)
<p align="center">Figure 1: three people with different reasons to change one class, and the same work split so that each has one part to answer to</p>

## Ask who would request the change

Splitting it gives three small classes, and each has one kind of person to answer to.

| Part | Changes when |
| --- | --- |
| Invoice | Tax rules change |
| Invoice page | The layout changes |
| Invoice store | The database changes |

This is the *single responsibility principle*, and the clearest way to state it is in terms of people: a module should be responsible to one group of people, so that one group's requests cannot break another group's work. "Does one thing" is a poor test, because almost anything can be described as one thing at some level ("it handles invoices"). "Answers to one person" is a test you can apply.

A good way to check a split is to replay a year of change requests against it. Here are eight that the workshop could realistically make, and what each one touches.

| Change request | Who asks | With `InvoiceJob` | With three parts |
| --- | --- | --- | --- |
| Labour taxed at 5%, materials at 20% | accountant | the one class; retest all three jobs | Invoice |
| Logo and address at the top | designer | the one class; retest all three jobs | page |
| Move to the hosted accounting service | whoever runs the systems | the one class; retest all three jobs | a new store, plus one line where parts are joined |
| Thousands separators in amounts | designer | the one class; retest all three jobs | page |
| Refuse a repeated invoice number | whoever runs the systems | the one class; retest all three jobs | store |
| Round tax per line, not per invoice | accountant | the one class; retest all three jobs | Invoice |
| Retry when the service is slow | whoever runs the systems | the one class; retest all three jobs | store |
| A version of the page in Welsh | designer | the one class; retest all three jobs | page |

With the single class, eight changes mean eight edits to the same file and twenty-four job-retests. With three parts, eight changes mean eight edits spread over three files and eight retests, and each change is reviewed by someone who understands that part. The saving grows with the size of the team: two people working on the page and the store at the same time no longer edit the same lines.

### Do not go too far

Do not go too far. If two classes always change together, separating them only gives you more files to open.

Imagine splitting the accountant's part again, into `TaxRate`, `TaxRounding` and `SubtotalCalculator`. Run the change log again. "Labour at 5%, materials at 20%" touches all three. "Round per line" touches two. Every accountant request now needs several files open, and the classes pass numbers back and forth that only make sense together. That is the opposite problem, sometimes called *shotgun surgery*: one change, scattered edits.

Three signs tell you a split has gone too far. Most changes touch two of the parts together. One of the parts only forwards calls to another. Or you cannot name a person who would ask for a change to one part without also asking for a change to the other. When you see these, merge the parts back.

## Cohesion and coupling

Two old words describe what you are aiming for. *Cohesion* is how closely the contents of one part belong together: high cohesion means everything in it changes for the same reason. *Coupling* is how much one part depends on the details of another: low coupling means you can change the inside of one without touching the other.

Coupling is not all one kind. Some kinds are cheap and some are expensive, and naming them helps you choose.

| Kind of coupling | Example in this chapter | Cost when things change |
| --- | --- | --- |
| Through a small interface | `Billing` calls `store.save(number, total)` | Low: anything with `save` will do |
| Through a shared data shape | the page reads an invoice's lines and totals | Medium: renaming a field ripples to readers |
| Through hidden knowledge | the page works out tax for itself | High: two copies of a rule, which drift apart |
| Through construction | a class opens its own database connection | High: cannot be tested or replaced without editing it |
| Through order of calls | a store that must be `open()`ed before `save()` | Medium: easy to get wrong, hard to see |

Hidden knowledge is the most dangerous kind, because nothing in the code shows the link. If the page computes tax itself and the accountant changes the rounding, the total on the page and the total in the books disagree by a cent on some invoices, and nobody finds out until a customer asks why.

## The three parts

Here are the accountant's part and the designer's part, with no storage in sight.

### Python
```python
from dataclasses import dataclass


def tax_on(subtotal, tax_percent):
    """Tax in whole cents on a subtotal of zero or more, rounded half up."""
    return (subtotal * tax_percent + 50) // 100


@dataclass(frozen=True)
class Line:
    description: str
    cents: int


@dataclass(frozen=True)
class Invoice:
    number: str
    lines: tuple
    tax_percent: int

    def __post_init__(self):
        if not self.lines:
            raise ValueError("an invoice needs at least one line")
        if any(line.cents < 0 for line in self.lines):
            raise ValueError("an invoice line cannot be negative; issue a credit note instead")
        if not 0 <= self.tax_percent <= 100:
            raise ValueError("tax must be between 0 and 100 per cent")

    def subtotal(self):
        return sum(line.cents for line in self.lines)

    def tax(self):
        return tax_on(self.subtotal(), self.tax_percent)

    def total(self):
        return self.subtotal() + self.tax()


def format_cents(cents):
    """Money for people to read: 123456 becomes '1,234.56'."""
    sign = "-" if cents < 0 else ""
    whole, part = divmod(abs(cents), 100)
    return f"{sign}{whole:,}.{part:02d}"


def render_invoice(invoice, width=40):
    def row(label, cents):
        amount = format_cents(cents)
        return label[: width - len(amount) - 1].ljust(width - len(amount)) + amount

    return "\n".join(
        [f"INVOICE {invoice.number}", ""]
        + [row(line.description, line.cents) for line in invoice.lines]
        + ["", row("Subtotal", invoice.subtotal()),
           row(f"Tax {invoice.tax_percent}%", invoice.tax()),
           row("Total", invoice.total())]
    )
```

### TypeScript
```typescript
function taxOn(subtotal: number, taxPercent: number): number {
  // Tax in whole cents on a subtotal of zero or more, rounded half up.
  return Math.floor((subtotal * taxPercent + 50) / 100);
}

type Line = Readonly<{ description: string; cents: number }>;

class Invoice {
  readonly number: string;
  readonly lines: readonly Line[];
  readonly taxPercent: number;

  constructor(number: string, lines: readonly Line[], taxPercent: number) {
    if (lines.length === 0) throw new Error("an invoice needs at least one line");
    if (lines.some((line) => line.cents < 0)) {
      throw new Error("an invoice line cannot be negative; issue a credit note instead");
    }
    if (taxPercent < 0 || taxPercent > 100) throw new Error("tax must be between 0 and 100 per cent");
    this.number = number;
    this.lines = [...lines];
    this.taxPercent = taxPercent;
  }

  subtotal(): number {
    return this.lines.reduce((sum, line) => sum + line.cents, 0);
  }

  tax(): number {
    return taxOn(this.subtotal(), this.taxPercent);
  }

  total(): number {
    return this.subtotal() + this.tax();
  }
}

function formatCents(cents: number): string {
  // Money for people to read: 123456 becomes "1,234.56".
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${sign}${whole}.${String(abs % 100).padStart(2, "0")}`;
}

function renderInvoice(invoice: Invoice, width = 40): string {
  const row = (label: string, cents: number): string => {
    const amount = formatCents(cents);
    return label.slice(0, width - amount.length - 1).padEnd(width - amount.length) + amount;
  };
  return [
    `INVOICE ${invoice.number}`,
    "",
    ...invoice.lines.map((line) => row(line.description, line.cents)),
    "",
    row("Subtotal", invoice.subtotal()),
    row(`Tax ${invoice.taxPercent}%`, invoice.tax()),
    row("Total", invoice.total()),
  ].join("\n");
}
```

The amounts are whole cents. Fractions of a cent stored as decimals drift, and accountants notice.

Trace invoice W-0412 through it. It has three lines: French polishing an oak table, 18,500 cents; re-caning a chair seat, 6,450 cents; and fitting brass hinges, 2,180 cents. The tax rate is 5%.

| Step | Working | Result |
| --- | --- | --- |
| subtotal | 18,500 + 6,450 + 2,180 | 27,130 |
| exact tax | 27,130 × 5 / 100 | 1,356.5 |
| `tax_on` | (27,130 × 5 + 50) // 100 = 135,700 // 100 | 1,357 |
| total | 27,130 + 1,357 | 28,487 |

Adding 50 before dividing by 100 is how integer arithmetic rounds half up: 1,356.5 becomes 1,357, while 1,356.4 would become 1,356. No floating-point number is involved anywhere. The page comes out like this:

```text
INVOICE W-0412

French polish, oak table          185.00
Re-cane chair seat                 64.50
Brass hinges, fitted               21.80

Subtotal                          271.30
Tax 5%                             13.57
Total                             284.87
```

Notice what the page does not do. It does not add up the lines or work out the tax. It asks the invoice. If the accountant moves to tax per line, `Invoice.tax` changes and the page prints the new figure without being edited. The designer can change widths, labels and separators freely, and cannot break the arithmetic, because there is none in her part.

Two edge cases are handled on purpose. `Invoice` refuses an invoice with no lines and refuses negative lines, because a refund is a different document, a credit note, with its own rules. And `row` cuts a description that is too long, so a forty-character width always leaves at least one space before the amount, instead of pushing the column out of line.

### The same code, different reasons

Look closely at `format_cents`. It turns 123,456 into "1,234.56". Later in this chapter, the store for the hosted service needs to turn the same number into "1234.56", with no separator, because that is what the service's API expects. The two functions look almost the same, and the urge to merge them is strong.

Resist it. The page format changes when the designer wants it to: separators, a currency sign, a Welsh decimal style. The API format changes when the service changes its API, which is rarely and never because of the designer. If the two shared one function, the first time the designer added a currency sign, every invoice sent to the service would be rejected. Code that looks the same but changes for different reasons is *accidental duplication*, and it should stay duplicated. The test is the same as before: who would ask for the change?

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
        total = subtotal + tax_on(subtotal, tax_percent)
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
    const total = subtotal + taxOn(subtotal, taxPercent);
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

`Billing` is the use case "issue an invoice": it applies the accountant's rule through `tax_on` and hands the result to a store. It takes plain amounts to keep the example short; a fuller version would take an `Invoice`. What matters is the direction of the arrow. `Billing` depends on `InvoiceStore`, a description of what it needs, written in its own terms: an invoice number and a total. It does not depend on SQLite, on tables, or on a web API.

This is the *dependency inversion principle*. Without it, the arrows follow the flow of control: billing calls the database, so billing depends on the database. With it, the high-level part owns the interface, and the low-level parts depend on that interface by implementing it. The flow of control is unchanged, since `issue` still calls `save`, but the source-code dependency now points the other way, towards the rules.

![Before and after: Billing depending on a database, then Billing owning an interface that three stores implement](02-dependency-arrows.svg)
<p align="center">Figure 2: on the left, billing depends on the database; on the right, the stores depend on an interface that billing owns</p>

There are standard words for the pieces in Figure 2. The interface that the rules own is called a *port*. Each class that plugs a real technology into a port is called an *adapter*. This shape, rules in the middle, ports on their edge, adapters outside, is often called *ports and adapters*, or *hexagonal architecture*. The hexagon is only a drawing convention; the idea is that the rules have no idea what is plugged into them.

### Adapters translate

An adapter's job is translation, in both directions: from the rules' language into the technology's, and from the technology's errors back into terms the rules understand. Here is the adapter for the hosted accounting service. It receives a function that sends a request, so that the adapter itself contains no networking code and can be tested by passing in a function that records what it was given.

### Python
```python
def to_decimal_string(cents):
    """Money for the ledger's API: 123456 becomes '1234.56', with no separators."""
    sign = "-" if cents < 0 else ""
    whole, part = divmod(abs(cents), 100)
    return f"{sign}{whole}.{part:02d}"


class LedgerServiceStore:
    """Saves invoices to a hosted accounting service, through a function that sends requests."""

    def __init__(self, send):
        self._send = send

    def save(self, number, total):
        self._send("/invoices", {"reference": number, "amount": to_decimal_string(total)})
```

### TypeScript
```typescript
type Send = (path: string, body: Record<string, string>) => void;

function toDecimalString(cents: number): string {
  // Money for the ledger's API: 123456 becomes "1234.56", with no separators.
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

class LedgerServiceStore implements InvoiceStore {
  private readonly send: Send;

  constructor(send: Send) {
    this.send = send;
  }

  save(number: string, total: number): void {
    this.send("/invoices", { reference: number, amount: toDecimalString(total) });
  }
}
```

In a real program, sending is asynchronous, so `save` and `issue` would return promises in TypeScript or be `async` in Python. The shape of the design does not change: the port gains `async`, and every adapter follows.

Today's database file gets an adapter too. It is shown in Python only, because it uses Python's built-in `sqlite3` module; a TypeScript program would do the same with whichever database driver it uses.

```python
import sqlite3

class SqliteInvoiceStore:
    def __init__(self, connection):
        self._db = connection
        self._db.execute("create table if not exists invoices (number text primary key, total integer not null)")

    def save(self, number, total):
        try:
            with self._db:  # commits on success, rolls back on error
                self._db.execute("insert into invoices (number, total) values (?, ?)", (number, total))
        except sqlite3.IntegrityError:
            raise ValueError(f"invoice {number} has already been saved") from None

    def find(self, number):
        row = self._db.execute("select total from invoices where number = ?", (number,)).fetchone()
        return None if row is None else row[0]
```

Look at the `except` clause. SQLite reports a repeated number as `sqlite3.IntegrityError`, an error that only makes sense if you know about databases. The adapter turns it into a `ValueError` with a message about invoices. The code that calls `Billing` never has to import anything from `sqlite3`, and when the workshop moves to the hosted service, that code does not change.

The adapter also takes its connection as an argument instead of opening a file itself, so a test can pass `sqlite3.connect(":memory:")` and run against a real SQLite database that lives only in memory.

## Small promises

`Billing` asks for one method, `save`. The real store probably has a dozen more, for searching and deleting. By asking only for what it uses, `Billing` stays easy to supply, and nobody has to wonder whether it deletes invoices.

This is the *interface segregation principle*: no part should be forced to depend on methods it does not use. Each client gets an interface cut to its needs. The reminder feature from the use cases needs to look invoices up, and nothing else, so it gets its own small port.

### Python
```python
from typing import Optional

class InvoiceArchive(Protocol):
    def find(self, number: str) -> Optional[int]: ...


class Reminders:
    """Writes payment reminders. It looks invoices up; it never saves or deletes them."""

    def __init__(self, archive: InvoiceArchive, notify):
        self._archive = archive
        self._notify = notify

    def remind(self, number, customer):
        total = self._archive.find(number)
        if total is None:
            raise ValueError(f"no invoice {number}")
        self._notify(customer, f"Invoice {number} for {format_cents(total)} is still unpaid.")
```

### TypeScript
```typescript
interface InvoiceArchive {
  find(number: string): number | null;
}

type Notify = (customer: string, message: string) => void;

class Reminders {
  private readonly archive: InvoiceArchive;
  private readonly notify: Notify;

  constructor(archive: InvoiceArchive, notify: Notify) {
    this.archive = archive;
    this.notify = notify;
  }

  remind(number: string, customer: string): void {
    const total = this.archive.find(number);
    if (total === null) throw new Error(`no invoice ${number}`);
    this.notify(customer, `Invoice ${number} for ${formatCents(total)} is still unpaid.`);
  }
}
```

`SqliteInvoiceStore` satisfies both `InvoiceStore` and `InvoiceArchive`, without saying so anywhere. Both languages here use *structural typing*: a Python `Protocol` and a TypeScript `interface` are satisfied by anything with the right methods, whether or not it names the interface. That makes small interfaces cheap. A test can pass `{ find: () => 28487 }` in TypeScript, or a tiny class in Python, without building a whole store.

Small ports also make the code easier to read. When you see `Reminders(archive, notify)`, the types tell you that reminders can read invoices and send messages, and nothing more. If `Reminders` took the whole store, a reviewer would have to read every line to be sure it never deletes anything.

## Where should the pieces meet?

Something has to create the real store and hand it to `Billing`. Do that once, close to where the program starts. If classes build their own dependencies deep inside, the lines you drew are there on paper only.

The place where the parts are joined is called the *composition root*. It is usually a small function near the program's entry point that reads the settings and builds the objects.

### Python
```python
def build_billing(settings, send=None):
    """The one place that decides which store Billing uses."""
    kind = settings.get("store", "memory")
    if kind == "memory":
        return Billing(MemoryStore())
    if kind == "sqlite":
        return Billing(SqliteInvoiceStore(sqlite3.connect(settings["path"])))
    if kind == "ledger":
        if send is None:
            raise ValueError("the ledger store needs a function that sends requests")
        return Billing(LedgerServiceStore(send))
    raise ValueError(f"unknown store: {kind}")
```

### TypeScript
```typescript
function buildBilling(settings: { store?: string }, send?: Send): Billing {
  // The one place that decides which store Billing uses.
  const kind = settings.store ?? "memory";
  if (kind === "memory") return new Billing(new MemoryStore());
  if (kind === "ledger") {
    if (send === undefined) throw new Error("the ledger store needs a function that sends requests");
    return new Billing(new LedgerServiceStore(send));
  }
  throw new Error(`unknown store: ${kind}`);
}
```

The move to the hosted service is now a change of one setting, from `"sqlite"` to `"ledger"`, plus a new adapter that was written and tested beforehand. No line of `Billing` or `Invoice` changes.

Handing a class its collaborators from outside is called *dependency injection*. It is a mechanism, and it is not the same thing as dependency inversion, which is about which way the arrows point. You can inject a concrete `SqliteInvoiceStore` type and still have billing depend on SQLite. You need both: the rules own the interface, and the composition root supplies the implementation.

There are several ways to supply a collaborator, and they are not equally good.

| Way to supply it | What it looks like | Good for | Drawback |
| --- | --- | --- | --- |
| Constructor argument | `Billing(store)` | collaborators the object always needs | a long list of arguments, which is a sign the class does too much |
| Method argument | `issue(number, amounts, tax, store)` | a collaborator that differs on each call | every caller has to carry it |
| Set after construction | `billing.store = store` | optional extras | the object exists half-built, and it is easy to forget |
| Module-level single instance | `STORE = ...`, imported everywhere | tiny scripts | hidden; tests interfere with each other |
| Look it up by name | `registry.get("store")` | large plug-in frameworks | the dependency is invisible from outside, and a missing one fails only at run time |
| Build it inside | `self._store = SqliteInvoiceStore(...)` | values with no outside effects | cannot be tested or replaced without editing the class |

For anything that touches the outside world, such as files, networks, clocks or random numbers, the constructor argument is the default choice. It makes the needs of a class visible in one line, and the class cannot exist without them.

![Rules in the centre, adapters around them, and the composition root outside joining them](02-layers.svg)
<p align="center">Figure 3: the rules in the middle know nothing of the adapters around them; only the composition root knows everything</p>

## From one file to many teams

The same three questions draw lines at every size: what changes together, which way the arrows point, and who joins the pieces.

| Size | Where the lines are | What keeps them in place |
| --- | --- | --- |
| One script | functions | the author's own discipline |
| One program | classes and modules | code review and fast tests |
| Several teams | packages with small public interfaces | build rules and automatic import checks |
| Several services | network APIs | versioned contracts and contract tests |

At the larger sizes, lines tend to erode quietly. Someone in a hurry imports the database module from inside the invoice rules, the tests still pass, and six months later the rules cannot be tested without a database again. Tools can check import rules automatically on every build, for example import-linter for Python or dependency-cruiser for JavaScript and TypeScript, and these are worth setting up as soon as more than one team shares a code base.

One rule holds at every size: no cycles. If module A imports B and B imports A, neither can change or be tested without the other, so they are really one module pretending to be two. Break a cycle by merging the two, by moving the shared piece into a third module both can depend on, or by inverting one arrow with an interface, exactly as `InvoiceStore` did.

## When the lines fail

Even well-drawn lines have failure modes. Here are the common ones, how you notice them, and what to do.

**The save fails after the total is worked out.** `issue` calls `save`, and `save` raises because the service did not answer. `issue` then raises too and returns nothing, which is correct: the caller must not print the page as if the invoice were issued. The harder case is a save that *succeeded* but whose reply was lost. A retry then sends the same invoice twice. The fix belongs in the adapter: the invoice number is a natural key, so the adapter can treat "this number already exists with the same total" as success. The Systems at Scale book covers retries and repeated requests in more depth.

**The fake and the real store disagree.** `MemoryStore` quietly replaces an invoice saved twice under the same number; `SqliteInvoiceStore` refuses. A test that passes against the fake can therefore fail in production. You notice it when a bug appears that "cannot happen" in tests. The fix is a *contract test*: one set of checks, run against every implementation of a port, that pins down the promises all of them must keep. Decide whether a repeated number is an error, write that into the contract, and make every store follow it.

**Hidden knowledge creeps back.** Someone adds a quick tax calculation to the page "just for the summary box". Two months later the totals disagree by a cent. You notice it in a customer complaint, or earlier, if a test compares the page's figures with the invoice's. The fix is to delete the copy and read the figure from `Invoice`.

**The composition root grows into a second program.** It starts as ten lines and grows to five hundred, with business decisions hidden among the wiring, such as "use the ledger only for invoices over 1,000 cents". You notice it when tests for business rules need to call the composition root. The fix is to move each decision back into the rules and keep the root to building and joining.

## Testing across the lines

Each line you draw is also a place where a test can stand. The rules are tested with fakes, the adapters are tested against the real technology or a stand-in for it, and one or two end-to-end tests check that the composition root joins everything correctly.

### Python
```python
class FailingStore:
    def save(self, number, total):
        raise ConnectionError("the ledger did not answer")


def test_tax_is_rounded_half_up():
    store = MemoryStore()
    assert Billing(store).issue("W-0412", [18500, 6450, 2180], 5) == 28487  # 1,356.5 -> 1,357
    assert store.saved["W-0412"] == 28487


def test_a_failed_save_is_not_hidden():
    try:
        Billing(FailingStore()).issue("W-0413", [1000], 20)
    except ConnectionError:
        return
    raise AssertionError("a failed save went unnoticed")


def test_the_ledger_gets_plain_decimals():
    sent = []
    LedgerServiceStore(lambda path, body: sent.append((path, body))).save("W-0412", 123456)
    assert sent == [("/invoices", {"reference": "W-0412", "amount": "1234.56"})]
```

### TypeScript
```typescript
function expect(condition: boolean, what: string): void {
  if (!condition) throw new Error(`check failed: ${what}`);
}

class FailingStore implements InvoiceStore {
  save(_number: string, _total: number): void {
    throw new Error("the ledger did not answer");
  }
}

function testTaxIsRoundedHalfUp(): void {
  const store = new MemoryStore();
  expect(new Billing(store).issue("W-0412", [18500, 6450, 2180], 5) === 28487, "1,356.5 -> 1,357");
  expect(store.saved.get("W-0412") === 28487, "saved");
}

function testAFailedSaveIsNotHidden(): void {
  let failed = false;
  try {
    new Billing(new FailingStore()).issue("W-0413", [1000], 20);
  } catch {
    failed = true;
  }
  expect(failed, "a failed save is reported");
}

function testTheLedgerGetsPlainDecimals(): void {
  const sent: Array<[string, Record<string, string>]> = [];
  new LedgerServiceStore((path, body) => sent.push([path, body])).save("W-0412", 123456);
  expect(JSON.stringify(sent) === JSON.stringify([["/invoices", { reference: "W-0412", amount: "1234.56" }]]), "plain decimals");
}
```

None of these tests touches a disk or a network, and all of them together run in well under a millisecond. The SQLite adapter gets its own tests against an in-memory SQLite database, which is real SQLite and catches real SQL mistakes. Only a handful of tests, run less often, need the hosted service itself.

## Alternatives rejected

| Alternative | Why it is tempting | Why it was rejected |
| --- | --- | --- |
| Keep `InvoiceJob` and add comments between the three sections | No new files | Comments do not stop one change breaking another, and the class still cannot be tested without a database |
| Split by technical layer only: a "model", a "view" and a "data" folder for the whole program | Familiar; many frameworks do it | It separates by kind of code, not by reason to change; a tax change can still ripple through all three folders |
| Give `Billing` the full store interface | One interface to maintain | `Billing` would appear to depend on deletion and search; every fake would need a dozen methods |
| Merge `format_cents` and `to_decimal_string` | Removes duplication | They change for different reasons; a page tweak would break the API |
| Let each class read the settings and build its own store | No wiring function | Settings and construction spread everywhere; tests must fake settings files |

## Interview questions

**How do you know you have split too far?**
Replay recent changes. If most of them touched two parts together, those parts belong together. Other signs are a class that only forwards calls, and names that describe a fragment of an idea, such as `InvoiceTaxRoundingHelper`. Merge until each part has a person who would ask for changes to it alone.

**Isn't an interface with one implementation over-engineering?**
Often it is. But a port at a boundary with the outside world always has a second implementation from the first day: the fake used in tests. If a class talks only to other plain classes in the same program, you usually do not need an interface for it.

**What is the difference between dependency inversion and dependency injection?**
Inversion is about direction: the rules own the interface, and the technology depends on it. Injection is about delivery: a collaborator is handed in from outside. You can inject without inverting, by passing in a concrete database class, and the rules then still depend on the database.

**Should the port be `save(number, total)` or `save(invoice)`?**
The port should be shaped by what the rules need to say, in the rules' own words. If reprints need the lines, the port must carry the lines, and `save(invoice)` is better. What the port must never carry is the technology's vocabulary: table names, SQL or HTTP status codes.

**Where does validation go?**
Business promises, such as "an invoice has at least one line", go in the rules. Checks on outside formats, such as "the service's reply is valid JSON", go in the adapter that talks to that outside world. The page validates nothing; it trusts the invoice it is given.

**The interviewer asks you to support a second tax rate tomorrow. What changes?**
The accountant's part does the real work: `Line` gains a tax rate, and `Invoice.tax` adds up the tax on each group of lines. The page gains a tax row per rate, a small change in the designer's part that reads figures the invoice now offers. The stores do not change, because they record only the total.

## Try it

1. A class sends reminders by email. Next month it must also send text messages. Which line would you draw first?
2. List the reasons why a `UserAccount` class in a project you know has changed over the past year.
3. The workshop starts issuing credit notes, which have negative amounts. What goes wrong if they use `tax_on` as it is?
4. A colleague adds `if settings["store"] == "ledger":` inside `Billing.issue`. What would you say in the review?

### Worked answers

**1. Email and text messages.** Draw the line at *how a reminder is delivered*. Deciding when to remind and what to say belongs with the reminder rules; putting bytes on a mail server or a text-message gateway belongs with adapters. `Reminders` above already does this: it takes a `notify(customer, message)` function and does not know how messages travel. Email and text messages become two adapters. Choosing between them per customer is a rule about customers, so it lives in a small object that the composition root hands to `Reminders` as its `notify`.

**2. A `UserAccount` that changes a lot.** Typical answers group into three: login and password rules, changed at the request of whoever owns security; profile fields such as a display name or a photo, changed by the product team; and how accounts are stored or exported, changed by whoever runs the systems. Three groups of people, three parts. If one group accounts for nearly all changes, the class may be fine as it is.

**3. Credit notes.** `tax_on` adds 50 and floors, which rounds halves *up*, towards plus infinity. For a 5-cent invoice at 10%, the tax is 0.5, which rounds to 1. For a 5-cent credit note, the tax is −0.5, which rounds up to 0, not −1. The invoice and its credit note no longer cancel, and the books are one cent out. Credit notes need rounding that treats both signs alike: round the absolute value, then put the sign back.

### Python
```python
def tax_on_signed(subtotal, tax_percent):
    """Rounds halves away from zero, so a credit note mirrors its invoice exactly."""
    sign = -1 if subtotal < 0 else 1
    return sign * tax_on(abs(subtotal), tax_percent)
```

### TypeScript
```typescript
function taxOnSigned(subtotal: number, taxPercent: number): number {
  // Rounds halves away from zero, so a credit note mirrors its invoice exactly.
  const sign = subtotal < 0 ? -1 : 1;
  return sign * taxOn(Math.abs(subtotal), taxPercent);
}
```

With this, 5 cents gives 1 cent of tax and −5 cents gives −1. This is a rule change, so it belongs to the accountant, and only the accountant's part changes.

**4. A store choice inside `Billing`.** It pulls the composition root's job into the rules. `Billing` would now know that a ledger exists, would need the settings to work, and could not be tested without them. It also hides a choice of technology inside a business method, where nobody will look for it. Move the decision to `build_billing`, and pass the chosen store in.

## Summary

Draw lines by reasons to change, and name the person behind each reason: the accountant, the designer, whoever runs the systems. Check a split by replaying a year of change requests, and merge parts that always change together. Prefer coupling through small interfaces, and treat hidden knowledge, such as a second copy of a rule, as the most expensive coupling there is. Code that looks the same but changes for different reasons should stay separate.

Point the arrows at the business rules. The rules own small interfaces, called ports, in their own words; adapters translate between those ports and real technology, including its errors. Give each client only the methods it uses. Join everything in one composition root near the start of the program, and hand collaborators in through constructors. Test the rules with fakes, test adapters against the real thing, and keep fakes honest with contract tests.
