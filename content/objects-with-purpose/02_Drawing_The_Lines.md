# 02. Drawing the Lines

A design is mostly a set of decisions about what goes together. Things that change for the same reason belong in one place. Things that change for different reasons should be kept apart.

This chapter is about where to put those lines and which way the arrows between the parts should point. You will take one small class that does three jobs, split it by asking who would request each change, make the business rules independent of the database, and decide where the pieces are joined together. Then the lines are put to work: the same program lives through a new tax rule, a second clerk, and a move to somebody else's computer. Along the way you will meet the standard names for these ideas, *cohesion*, *coupling*, *single responsibility*, *dependency inversion* and *interface segregation*, but the names matter less than the questions behind them.

## How to read this chapter

One program runs through the first half: the invoices of a furniture workshop. Three other programs follow, each with a line that is hard to place for a different reason.

| Part | Sections | What you can do afterwards |
| --- | --- | --- |
| The idea | from the workshop to "Where should the pieces meet?" | split a class by who asks for changes, and keep technology out of the rules |
| Growth | versions two to five, and what each cost | tell which requirements a good split absorbs and which ones move the line itself |
| Other pressures | a siren, a theatre's costumes, a coach station | separate deciding from doing, one noun from its three meanings, and your words from other people's |
| Repair | the swimming club's Sunday letters | take apart a function that sends mail and writes to a database, without a day of downtime |
| Upkeep | from "What leaks through a line" to "Python and TypeScript, where they differ" | find leaks, change an interface that others use, let a machine guard the lines, and remove lines that earn nothing |
| Judgement | alternatives, two mock interviews, questions, exercises | defend the design, and notice when you are defending the wrong one |

On a first reading, take the idea and versions two and three, then the first four exercises. On a second, read versions four and five slowly, since they contain most of what goes wrong in real systems, and then the story closest to your own work. The night before an interview, read "Ask who would request the change", "Point the arrows at what is stable", the second mock interview and the questions.

Each listing uses names from the ones before it, so the code can be run from top to bottom. All businesses, incidents and prices here are invented.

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

## Finding the cracks in a class you did not write

Asking who requests each change works when you know the people. In a class of nine hundred lines that you inherited last week, you may not. There is a mechanical hint you can start from: *which methods use which fields*. Methods that work on the same data tend to belong together, and a class that is really three classes often falls into three groups that share nothing.

Here is another of the workshop's classes, shortened. It keeps track of the hours spent on each job.

```python
import ast


def cracks(source, without=()):
    """Groups the methods of the first class in `source` that share fields or call each other."""
    found = next(node for node in ast.parse(source).body if isinstance(node, ast.ClassDef))
    groups = []
    for method in found.body:
        if not isinstance(method, ast.FunctionDef) or method.name in ("__init__", *without):
            continue
        names, methods = {method.name}, {method.name}
        for node in ast.walk(method):
            if isinstance(node, ast.Attribute) and isinstance(node.value, ast.Name) and node.value.id == "self":
                names.add(node.attr)
        for group in [g for g in groups if g[0] & names]:  # this method joins these groups together
            groups.remove(group)
            names |= group[0]
            methods |= group[1]
        groups.append((names, methods))
    return sorted(sorted(methods) for _, methods in groups)


JOB_BOOK = '''
class JobBook:
    def __init__(self, db, mailer, rates, templates):
        self._db, self._mailer, self._rates, self._templates = db, mailer, rates, templates
        self._hours = {}

    def add_hours(self, job, hours):
        self._hours[job] = self._hours.get(job, 0) + hours

    def cost(self, job):
        return self._hours.get(job, 0) * self._rates["bench"]

    def quote(self, job):
        return self.cost(job) + self._rates["collection"]

    def remind(self, customer, job):
        self._mailer.send(customer, self._templates["remind"].format(job=job))

    def thank(self, customer):
        self._mailer.send(customer, self._templates["thank"])

    def backup(self, path):
        self._db.backup_to(path)

    def close(self, customer, job):
        self._db.write(job, self.quote(job))
        self.thank(customer)
'''
```

`cracks` reads the source, collects the names that each method takes from `self`, fields and other methods alike, and merges any two methods that have a name in common. What is left is a list of groups with nothing between them. (It reads Python because Python can parse itself. The idea carries over to any language with a parser.)

```text
cracks(JOB_BOOK)                       add_hours backup close cost quote remind thank      one group
cracks(JOB_BOOK, without=("close",))   add_hours cost quote  |  backup  |  remind thank    three groups
```

The first answer looks like bad news: one group, so no cracks. The second leaves out `close`, and the class falls apart. That is the usual shape of a class that grew. One or two methods touch everything, and they are the glue.

![The methods of JobBook drawn as boxes joined to the fields they use; three separate clusters appear, and only the method close has lines into all of them](02-cracks.svg)
<p align="center">Figure 2: three clusters of methods and fields, held together by one method</p>

Look at what the glue does. `close` works out a price, writes it to the database and thanks the customer. It is a *use case*: a short story in which the other parts appear. So the picture suggests the new shape directly. The clusters become the parts, and the glue becomes a small function above them which is handed all three.

Treat the answer as a hint and not as a verdict. The tool sees fields, and it cannot see reasons. Two methods may share a field and still answer to different people: `quote` and a future `print_job_sheet` would both read the hours. A logger that every method uses will glue the whole class together, so leave such names out. And a class can hang together perfectly and still be wrong, if its one cluster is a mixture that somebody built by passing the same large object to everything. Run the tool, look at the groups, and then ask of each one who would telephone about it.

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

### How often do two copies of a rule disagree?

"By a cent on some invoices" is easy to wave away, so here is the experiment. Suppose the designer adds a tax column to the page: each line shows its own tax, rounded to the cent, and the page adds the column up. The invoice still works out the tax once, on the subtotal. Both are sensible. How often do they differ?

```python
import random


def tax_line_by_line(amounts, tax_percent):
    """What the page's new tax column adds up to: each line rounded, then summed."""
    return sum(tax_on(cents, tax_percent) for cents in amounts)


def share_that_disagree(lines, tax_percent, trials=20_000, seed=1):
    """How often the column on the page and the tax on the invoice differ, for made-up invoices."""
    rng, apart = random.Random(seed), 0
    for _ in range(trials):
        amounts = [rng.randint(500, 30_000) for _ in range(lines)]
        apart += tax_line_by_line(amounts, tax_percent) != tax_on(sum(amounts), tax_percent)
    return apart / trials
```

| Lines on the invoice | 1 | 2 | 3 | 5 | 8 | 12 |
| --- | --- | --- | --- | --- | --- | --- |
| Invoices that disagree at 5% | 0% | 25% | 34% | 45% | 56% | 64% |
| Invoices that disagree at 20% | 0% | 24% | 32% | 43% | 54% | 61% |

![Two rising curves of the share of invoices on which the page and the books disagree, for one to twelve lines; both start at zero for one line and pass a half between six and seven lines](02-cent-drift.svg)
<p align="center">Figure 3: 20,000 made-up invoices for each point; a single-line invoice never shows the fault</p>

The workshop's invoices have about three lines, so a third of them would be wrong. At forty a month that is around 160 customers a year who can add up a column and find that the total beneath it is a cent out.

Now look at the first column of the table. With one line, both methods round the same number once and always agree. A developer who adds the column and tries it on an invoice with one job sees two equal figures, and so does an automatic test written the same way. Hidden knowledge has this habit: the two copies agree on the simple cases, which are the ones that people try.

The repair is not to choose the better formula. Both are in use by real businesses. It is to have one place that knows which formula this workshop uses, and to let the page ask. If the accountant wants tax shown for each line, then `Invoice` should offer a tax for each line, and make sure that they add up to its own total.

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

Resist it. The page format changes when the designer wants it to: separators, a currency sign, a decimal comma for customers abroad. The API format changes when the service changes its API, which is rarely and never because of the designer. If the two shared one function, the first time the designer added a currency sign, every invoice sent to the service would be rejected. Code that looks the same but changes for different reasons is *accidental duplication*, and it should stay duplicated. The test is the same as before: who would ask for the change?

## Requests that sit on the line

The eight requests in the table above were chosen to be easy. Real ones often seem to belong to two parts at once. Two questions settle most of them. *Who would be upset if this were wrong?* And the paper test: *if the workshop did everything by hand, with a pen and a ledger, would the request still make sense?* What makes sense on paper is a rule. What does not is about the machinery.

**"Round the total down to the nearest 5 cents when somebody pays cash."** It arrives as a remark about the page, because that is where the total is seen. Yet it changes what the customer owes, and the books must agree with it. It makes sense on paper, and the accountant would be upset if it were wrong. It is a rule. If the page did the rounding, the workshop would collect 284.85 and record 284.87.

**"Print the total in words as well."** This changes no amount. Nobody's books are wrong if it says "eighty-four" where the designer wanted "eighty four". It belongs to the page, even though the function that turns 28,487 into words is far longer than anything in `Invoice`. The size of a piece of code says nothing about which side it is on.

**"No invoice may carry a Sunday date."** The owner has her reasons. The rule is a rule, but the current date comes from the computer's clock, which is as much a piece of machinery as the database. So the line runs through the middle of the request: the rules are *given* a date and refuse a Sunday, and whoever calls them looks at the clock. A rule that reads the clock itself cannot be tested on a Tuesday.

**"Put a square on the page that customers can scan to pay."** Also split. What the square *says*, a reference and an amount, is a rule about payments and must match the books. How the text becomes black and white cells is a job for a library, called from the page.

**"After seven years, forget the customer's name and address."** The accountant sets the period. Whoever runs the systems knows where copies are lying about. So the rules answer the question *which invoices are due to be forgotten today?*, given a list and a date, and the store does the forgetting. Whoever writes the deletion as one SQL statement with `7` in the middle of it has hidden an accountant's rule in a place where no accountant will find it.

**"The list of this year's invoices takes ten seconds to open."** Nobody asked for a rule, and on paper the request makes no sense. It belongs to the store. This one has a sting, though: sometimes the store cannot be fast because of *the questions it is asked*, and then the interface between the parts has to change. A later section, "What leaks through a line", follows such a case.

When the two questions give different answers, as with the Sunday and the scanned square, that is information too. The request is two requests, and the line you are looking for runs between them.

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
<p align="center">Figure 4: on the left, billing depends on the database; on the right, the stores depend on an interface that billing owns</p>

There are standard words for the pieces in the figure. The interface that the rules own is called a *port*. Each class that plugs a real technology into a port is called an *adapter*. This shape, rules in the middle, ports on their edge, adapters outside, is often called *ports and adapters*, or *hexagonal architecture*. The hexagon is only a drawing convention; the idea is that the rules have no idea what is plugged into them.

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

Where do the methods of a small port come from? From the caller, and in that order. Write `remind` first, as if the port already existed, and use the calls you *wish* you could make: `self._archive.find(number)`. Then copy those calls into the interface and stop. People who begin with the interface look at the store instead, list what it can do, and end up with a dozen methods again. The names tell you which way round it was done. `find(number)` was wished for by somebody writing reminders. `execute_query(sql, params)` was found lying in a database.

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

The root is also the right place for bad news. A missing path, a misspelt store name or a wrong password should stop the program *when it starts*, at eight in the morning, while whoever changed the settings is still sitting in front of them. If each class looked up its own settings when it first needed them, the workshop would learn about the missing password from the first customer who wanted a reminder. So let the root read every setting at once, build everything, and ask each adapter one harmless question before the first clerk is let in.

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
<p align="center">Figure 5: the rules in the middle know nothing of the adapters around them; only the composition root knows everything</p>

## Version two: a rate for every job

In April 2026 the accountant's warning comes true. Labour is still taxed at 5%, but materials now carry 20%, and most invoices contain both. The replay table earlier in the chapter predicted that this request would touch one part, `Invoice`. It touches two, and the reason is worth knowing.

First the accountant's part. (The new version gets new names so that both can stand in this chapter. In your repository you would edit the old classes.)

### Python
```python
@dataclass(frozen=True)
class Job:
    description: str
    cents: int
    percent: int   # the tax rate that applied on the day, copied from the rate card


@dataclass(frozen=True)
class TaxRow:
    percent: int
    base: int      # what the tax was worked out on
    tax: int


def tax_rows(jobs):
    """One row for each rate, lowest rate first. Each row is rounded once."""
    bases = {}
    for job in jobs:
        bases[job.percent] = bases.get(job.percent, 0) + job.cents
    return tuple(TaxRow(percent, base, tax_on(base, percent)) for percent, base in sorted(bases.items()))
```

### TypeScript
```typescript
type Job = Readonly<{
  description: string;
  cents: number;
  percent: number; // the tax rate that applied on the day, copied from the rate card
}>;

type TaxRow = Readonly<{
  percent: number;
  base: number; // what the tax was worked out on
  tax: number;
}>;

function taxRows(jobs: readonly Job[]): TaxRow[] {
  // One row for each rate, lowest rate first. Each row is rounded once.
  const bases = new Map<number, number>();
  for (const job of jobs) bases.set(job.percent, (bases.get(job.percent) ?? 0) + job.cents);
  return [...bases]
    .sort(([a], [b]) => a - b)
    .map(([percent, base]) => ({ percent, base, tax: taxOn(base, percent) }));
}
```

Tax is now a list of rows. Each row collects the jobs at one rate and is rounded once, which is what this accountant asked for. Here is invoice 461, for an armchair.

```text
INVOICE W-0461  2026-04-14
Mrs Pryce, Mill Lane

Re-upholster wing chair               240.00
Horsehair and webbing                  73.52
Beeswax polish                         13.87

Subtotal                              327.39
Tax 5% on 240.00                       12.00
Tax 20% on 87.39                       17.48
Total                                 356.87
```

The page had to change because it asked `invoice.tax()` and printed the one number that came back. The line between the two parts was in the right place. What was wrong was the *shape of what crossed it*: a single number, which quietly promised that an invoice has a single tax. The page's author never wrote that assumption down. It was in the interface, so everybody who used the interface shared it.

You can hunt for such promises before they break. Take each thing that crosses a line and ask, *what does this assume there is exactly one of?* Here are the answers for this design.

| What crosses | It assumes one | What would break it |
| --- | --- | --- |
| `tax()` as one number | rate for each invoice | April 2026 |
| `save(number, total)` | currency | the first customer in Dublin |
| `percent: int` | per cent as the smallest step | a rate of 5.5% |
| `notify(customer, message)` | language, and one channel | the first customer who reads only Welsh |

You will not generalise all four. The accountant had said that rates might change, so the first was a poor bet, and nobody has mentioned Dublin. Writing the list costs ten minutes. It turns "we never thought of that" into "we knew, and chose to wait".

One more decision hides in the comment on `percent`. The rate is *copied* onto the job from the rate card on the day. If a job held a name such as "materials" and the page looked up today's rate for it, then changing the card would change every invoice ever printed. That is the subject of the next version, in its mildest form.

## Version three: a reprint is not a recalculation

*Reprint an invoice* was on the list of use cases from the first day, and nothing so far can do it. The stores keep a number and a total. In May a customer's dog eats an invoice, and somebody has to decide what a store should keep. There are three candidates.

*Keep the page*, as `InvoiceJob` did. The copy is exact, for ever. But it cannot be laid out again in larger type, and nobody can ask it how much was charged for labour last year.

*Keep the jobs, and work the invoice out again.* This looks cleanest. It stores no figure twice, and people who have learned to avoid duplicated data like it at once. Follow it to July, when the accountant changes a rule: from now on tax is rounded for each line. The April armchair, recalculated:

```text
as issued, one rounding for each rate        12.00 + 17.48            total 356.87
recalculated, one rounding for each line     12.00 + 14.70 + 2.77     total 356.86
```

Mrs Pryce paid 356.87. Her reprint now says 356.86, under the same number and the same date, and the workshop has two different documents that both claim to be W-0461. No code is broken. Every function does what its author intended.

*Keep the jobs and the figures.* The tax on W-0461 stopped being a calculation on 14 April. Since then it has been a fact about the past, like the date and the customer's name. Facts are recorded, and only rules are run.

So there is a line here that none of the others showed you, and it runs through *time*. Before the moment of issue there are jobs and rules. After it there is a document. Giving the two different types keeps anyone from stepping across by accident.

### Python
```python
@dataclass(frozen=True)
class IssuedInvoice:
    """What the customer was sent. The figures are facts by now, so nothing here works out a tax."""
    number: int
    issued_on: str
    customer: str
    jobs: tuple
    taxes: tuple

    def subtotal(self):
        return sum(job.cents for job in self.jobs)

    def total(self):
        return self.subtotal() + sum(row.tax for row in self.taxes)


def draw_up(number, issued_on, customer, jobs):
    """The accountant's rules, applied once, on the day of issue."""
    if not jobs:
        raise ValueError("an invoice needs at least one job")
    if any(job.cents < 0 for job in jobs):
        raise ValueError("a job cannot be negative; issue a credit note instead")
    return IssuedInvoice(number, issued_on, customer, tuple(jobs), tax_rows(jobs))


def render_issued(invoice, width=44):
    def row(label, cents):
        amount = format_cents(cents)
        return label[: width - len(amount) - 1].ljust(width - len(amount)) + amount

    return "\n".join(
        [f"INVOICE W-{invoice.number:04d}  {invoice.issued_on}", invoice.customer, ""]
        + [row(job.description, job.cents) for job in invoice.jobs]
        + ["", row("Subtotal", invoice.subtotal())]
        + [row(f"Tax {tax.percent}% on {format_cents(tax.base)}", tax.tax) for tax in invoice.taxes]
        + [row("Total", invoice.total())]
    )
```

### TypeScript
```typescript
class IssuedInvoice {
  // What the customer was sent. The figures are facts by now, so nothing here works out a tax.
  readonly number: number;
  readonly issuedOn: string;
  readonly customer: string;
  readonly jobs: readonly Job[];
  readonly taxes: readonly TaxRow[];

  constructor(number: number, issuedOn: string, customer: string, jobs: readonly Job[], taxes: readonly TaxRow[]) {
    this.number = number;
    this.issuedOn = issuedOn;
    this.customer = customer;
    this.jobs = [...jobs];
    this.taxes = [...taxes];
  }

  subtotal(): number {
    return this.jobs.reduce((sum, job) => sum + job.cents, 0);
  }

  total(): number {
    return this.subtotal() + this.taxes.reduce((sum, row) => sum + row.tax, 0);
  }
}

function drawUp(number: number, issuedOn: string, customer: string, jobs: readonly Job[]): IssuedInvoice {
  // The accountant's rules, applied once, on the day of issue.
  if (jobs.length === 0) throw new Error("an invoice needs at least one job");
  if (jobs.some((job) => job.cents < 0)) {
    throw new Error("a job cannot be negative; issue a credit note instead");
  }
  return new IssuedInvoice(number, issuedOn, customer, jobs, taxRows(jobs));
}

function renderIssued(invoice: IssuedInvoice, width = 44): string {
  const row = (label: string, cents: number): string => {
    const amount = formatCents(cents);
    return label.slice(0, width - amount.length - 1).padEnd(width - amount.length) + amount;
  };
  return [
    `INVOICE W-${String(invoice.number).padStart(4, "0")}  ${invoice.issuedOn}`,
    invoice.customer,
    "",
    ...invoice.jobs.map((job) => row(job.description, job.cents)),
    "",
    row("Subtotal", invoice.subtotal()),
    ...invoice.taxes.map((tax) => row(`Tax ${tax.percent}% on ${formatCents(tax.base)}`, tax.tax)),
    row("Total", invoice.total()),
  ].join("\n");
}
```

`draw_up` is the only function that knows the tax rules, and it runs once in the life of an invoice. `IssuedInvoice` can add, since adding up its own rows can never give a new answer, but it has no idea what a tax rate means. A reprint takes the saved document and lays it out. There is no path from a reprint to `tax_rows`, so there is nothing to remember.

The `W-` is gone from the number, by the way, and reappears on the page. The prefix was decoration. It had crept into the data because the first version of the program had nowhere else to put it.

### Three shapes for one invoice

The book of invoices needs a new port. The old `save(number, total)` cannot carry what a reprint needs.

#### Python
```python
from contextlib import contextmanager


class AlreadyIssued(ValueError):
    """The number belongs to a different invoice."""


class InvoiceBook(Protocol):
    def add(self, invoice: IssuedInvoice) -> None: ...            # AlreadyIssued if a different one has the number
    def get(self, number: int) -> Optional[IssuedInvoice]: ...    # None if there is no such invoice


class MemoryBook:
    def __init__(self):
        self._invoices = {}

    def add(self, invoice):
        if self._invoices.setdefault(invoice.number, invoice) != invoice:
            raise AlreadyIssued(f"number {invoice.number} belongs to another invoice")

    def get(self, number):
        return self._invoices.get(number)


class SqliteBook:
    """Three tables: the invoice, its jobs, and the tax as it was worked out on the day."""

    TABLES = """
        create table if not exists book  (number integer primary key, issued_on text not null, customer text not null);
        create table if not exists jobs  (number integer not null, place integer not null, description text not null,
                                          cents integer not null, percent integer not null, primary key (number, place));
        create table if not exists taxes (number integer not null, percent integer not null, base integer not null,
                                          tax integer not null, primary key (number, percent));
    """

    def __init__(self, connection):
        self._db = connection
        self._db.isolation_level = None  # this class says where each transaction begins and ends
        self._db.executescript(self.TABLES)

    def add(self, invoice):
        with _writing(self._db):
            kept = self.get(invoice.number)
            if kept is None:
                self._insert(invoice)
            elif kept != invoice:
                raise AlreadyIssued(f"number {invoice.number} belongs to another invoice")

    def get(self, number):
        head = self._db.execute("select issued_on, customer from book where number = ?", (number,)).fetchone()
        if head is None:
            return None
        jobs = self._db.execute(
            "select description, cents, percent from jobs where number = ? order by place", (number,))
        taxes = self._db.execute(
            "select percent, base, tax from taxes where number = ? order by percent", (number,))
        return IssuedInvoice(number, *head, tuple(Job(*row) for row in jobs), tuple(TaxRow(*row) for row in taxes))

    def _insert(self, invoice):
        number = invoice.number
        self._db.execute("insert into book values (?, ?, ?)", (number, invoice.issued_on, invoice.customer))
        self._db.executemany("insert into jobs values (?, ?, ?, ?, ?)",
                             [(number, place, job.description, job.cents, job.percent)
                              for place, job in enumerate(invoice.jobs)])
        self._db.executemany("insert into taxes values (?, ?, ?, ?)",
                             [(number, row.percent, row.base, row.tax) for row in invoice.taxes])


@contextmanager
def _writing(db):
    """One transaction that takes the write lock at once, and keeps everything or nothing."""
    db.execute("begin immediate")
    try:
        yield
    except BaseException:
        db.execute("rollback")
        raise
    db.execute("commit")
```

#### TypeScript
```typescript
class AlreadyIssued extends Error {} // the number belongs to a different invoice

interface InvoiceBook {
  add(invoice: IssuedInvoice): Promise<void>; // AlreadyIssued if a different one has the number
  get(number: number): Promise<IssuedInvoice | null>; // null if there is no such invoice
}

function toDocument(invoice: IssuedInvoice): string {
  // The invoice as text, with the tax as it was worked out on the day.
  const { number, issuedOn, customer, jobs, taxes } = invoice;
  return JSON.stringify({ number, issuedOn, customer, jobs, taxes });
}

function fromDocument(text: string): IssuedInvoice {
  const saved = JSON.parse(text);
  return new IssuedInvoice(saved.number, saved.issuedOn, saved.customer, saved.jobs, saved.taxes);
}

class DocumentBook implements InvoiceBook {
  // Keeps each invoice as one JSON document, in memory here and in files or a table elsewhere.
  private readonly documents = new Map<number, string>();

  async add(invoice: IssuedInvoice): Promise<void> {
    const kept = this.documents.get(invoice.number) ?? toDocument(invoice);
    if (kept !== toDocument(invoice)) throw new AlreadyIssued(`number ${invoice.number} belongs to another invoice`);
    this.documents.set(invoice.number, kept);
  }

  async get(number: number): Promise<IssuedInvoice | null> {
    const text = this.documents.get(number);
    return text === undefined ? null : fromDocument(text);
  }

  async last(): Promise<number> {
    return Math.max(0, ...this.documents.keys());
  }
}
```

There are now three shapes for the same facts: an object made for the rules, rows made for a database, and, next year, a JSON document made for the hosted service.

![Invoice W-0461 in three shapes side by side: an object with nested jobs and taxes, rows in the three tables book, jobs and taxes, and a JSON document with decimal strings; arrows between them pass through the adapters](02-three-shapes.svg)
<p align="center">Figure 6: the same facts in three shapes; each adapter knows two of them, and the rules know one</p>

People meeting this for the first time ask why the object is not simply saved as it is. In small programs it often is, and rightly: if your program is a form on top of a table, one shape will do. The shapes part company when they have different reasons to change. The database wants a row for each job, so that it can answer "how much horsehair did we sell?". The service wants amounts as text, because somebody else designed it. The rules want a thing with a `total`. With one shape for all three, a new column in the table appears on the page, and the service's spelling of a field name turns up in the tax calculation.

The price is the translation, and it is a dull kind of code in which a forgotten field causes no error. The section on testing builds a test that every book must pass, and it begins with the check that what comes out is exactly what went in.

Look also at where the transaction is. An invoice with three jobs needs six inserts, and a crash after the third would leave an invoice that has quietly lost a job. `_writing` makes them all happen or none. Nothing in the port mentions this. It says `add`, and an invoice that is half added is not an idea the rules should have to entertain. The port does make one promise that may seem fussy today: adding the *same* invoice a second time is not an error. Version five depends on it.

## Version four: numbers without gaps

By autumn the workshop has two clerks, each at her own computer, and the database file is on a shared machine. The accountant has one more wish: invoice numbers must run on without a gap, because at the end of the year she checks that none is missing.

Until now a person typed the number. The obvious code asks the book for the last number, adds one, and records the invoice.

```text
def issue_in_two_steps(book, make):
    invoice = make(book.last() + 1)
    book.add(invoice)
```

Both steps go through a tidy interface, the rules contain no SQL, and each half can be tested by itself. Now let both clerks press the button in the same second.

![A timeline with two clerks: both read 691 as the last number, both make invoice 692, the first add succeeds and the second is refused; below, the same two clerks with issue_next, where the second waits and gets 693](02-two-clerks.svg)
<p align="center">Figure 7: above, a gap between reading and writing; below, the book closes the gap by doing both itself</p>

What happens next depends on the book. `SqliteBook` refuses the second 692, since the number is the key of the table, and a clerk sees an error for an invoice that is perfectly good. The old `MemoryStore` would have replaced the first invoice with the second and said nothing.

How likely is it? Two threads, each issuing fifty invoices as fast as they can into the same file, produced one or two refusals in every hundred attempts, in each of five runs. That is a miserable rate for a fault: too rare to show up in a trial, and certain to show up in December. With real clerks it would be far rarer still, and just as certain in the end.

The fault is not in either part. It is in the space between them. The rules need *two things to happen together*, and the port has no word for it. So add the word.

### Python
```python
class NumberingBook(SqliteBook):
    """The same book, which also hands out the numbers: one after another, none missing."""

    def last(self):
        return self._db.execute("select coalesce(max(number), 0) from book").fetchone()[0]

    def issue_next(self, make):
        """Records make(next number). Either the number is used and the invoice kept, or neither."""
        with _writing(self._db):
            invoice = make(self.last() + 1)
            self._insert(invoice)
        return invoice


def issue_in_two_steps(book, make):
    """Broken on purpose: between the two calls, somebody else can be given the same number."""
    invoice = make(book.last() + 1)
    book.add(invoice)
    return invoice
```

### TypeScript
```typescript
type Make = (number: number) => IssuedInvoice;

class NumberingBook implements InvoiceBook {
  // Hands out the numbers, one after another. Each issue waits for the one before it to finish.
  private readonly inner: DocumentBook;
  private tail: Promise<unknown> = Promise.resolve();

  constructor(inner: DocumentBook) {
    this.inner = inner;
  }

  add(invoice: IssuedInvoice): Promise<void> {
    return this.inner.add(invoice);
  }

  get(number: number): Promise<IssuedInvoice | null> {
    return this.inner.get(number);
  }

  issueNext(make: Make): Promise<IssuedInvoice> {
    const turn = this.tail.then(() => issueInTwoSteps(this.inner, make));
    this.tail = turn.catch(() => undefined); // a failed issue must not block the next one
    return turn;
  }
}

async function issueInTwoSteps(book: DocumentBook, make: Make): Promise<IssuedInvoice> {
  // Broken when two run at once: at each await, the other can be given the same number.
  const invoice = make((await book.last()) + 1);
  await book.add(invoice);
  return invoice;
}
```

Read `issue_next` from the outside. The rules hand over a function, "given a number, here is the invoice", and the book promises to use up a number and keep the invoice, or to do neither. How it keeps the promise is its own affair. The SQLite book takes the write lock before it reads, with `begin immediate`, so the second clerk waits for a moment and then reads 692. Two hundred attempts from two and then from four threads gave the numbers 1 to 100 twice, with no refusal and no gap.

The TypeScript version shows that no threads are needed for this fault. JavaScript runs one piece of code at a time, but at every `await` another piece may run. Call `issueInTwoSteps` twice without waiting, and both read the same last number. `NumberingBook` lets each issue wait for the one before. That works inside a single process. If two copies of the program run against one database, the database has to do the waiting, as it does in Python.

The first draft of a port is usually a list of nouns with verbs: add an invoice, get an invoice, last number. Those are the operations a *database* offers. The promises a *business* needs are often larger than one operation, and a transaction that has to be opened in the rules and closed in the rules is a piece of database standing in the wrong room. When you find yourself wanting to write "begin" in the rules, look for the sentence it belongs to, and make the sentence a method.

There were other ways to keep the numbers in order.

| Approach | Gaps? | What it costs |
| --- | --- | --- |
| Try, and on `AlreadyIssued` read the number again | none | a loop in the rules; fine while collisions are rare |
| A separate counter: take a number, then save | yes, whenever the save fails | nothing waits; suits delivery notes, where a gap is harmless |
| One method that does both | none | everyone waits for the slowest `make` |

The last cell is a warning. `make` runs while the lock is held. It must only calculate. Somebody who later sends the customer an e-mail from inside it will stop the other clerk's work for as long as the mail server feels like taking, and will have sent an invoice that a rollback then removes.

## Version five: moving house

In January 2027 the workshop starts moving to the hosted accounting service. The dialogue at the beginning promised that the change would be a new adapter and one setting. The adapter is indeed small. The move takes three months, and what fills them is worth having seen once.

### Python
```python
class BookUnavailable(Exception):
    """The book did not answer. The invoice may or may not have been recorded."""


def to_cents(text):
    """Reads the ledger's amounts: '1234.56' becomes 123456."""
    sign, digits = (-1, text[1:]) if text.startswith("-") else (1, text)
    whole, part = digits.split(".")
    return sign * (int(whole) * 100 + int(part))


def to_ledger(invoice):
    """The invoice in the service's words."""
    return {
        "reference": str(invoice.number), "date": invoice.issued_on, "customer": invoice.customer,
        "lines": [{"text": job.description, "amount": to_decimal_string(job.cents), "rate": str(job.percent)}
                  for job in invoice.jobs],
        "taxes": [{"rate": str(row.percent), "net": to_decimal_string(row.base), "tax": to_decimal_string(row.tax)}
                  for row in invoice.taxes],
    }


def from_ledger(document):
    return IssuedInvoice(
        int(document["reference"]), document["date"], document["customer"],
        tuple(Job(line["text"], to_cents(line["amount"]), int(line["rate"])) for line in document["lines"]),
        tuple(TaxRow(int(row["rate"]), to_cents(row["net"]), to_cents(row["tax"])) for row in document["taxes"]))


class LedgerBook:
    """The hosted service as an invoice book. `request(method, path, body)` returns (status, body)."""

    def __init__(self, request):
        self._request = request

    def add(self, invoice):
        status, _ = self._ask("POST", "/invoices", to_ledger(invoice))
        if status == 409 and self.get(invoice.number) != invoice:  # taken, and not by an earlier try of ours
            raise AlreadyIssued(f"number {invoice.number} belongs to another invoice")
        if status not in (201, 409):
            raise RuntimeError(f"the ledger refused invoice {invoice.number} with status {status}")

    def get(self, number):
        status, body = self._ask("GET", f"/invoices/{number}")
        return from_ledger(body) if status == 200 else None

    def _ask(self, method, path, body=None):
        try:
            status, answer = self._request(method, path, body)
        except (TimeoutError, ConnectionError) as trouble:
            raise BookUnavailable(f"{method} {path}: no answer") from trouble
        if status >= 500:
            raise BookUnavailable(f"{method} {path}: status {status}")
        return status, answer
```

### TypeScript
```typescript
class BookUnavailable extends Error {} // no answer: the invoice may or may not have been recorded

type LedgerDocument = Readonly<{
  reference: string;
  date: string;
  customer: string;
  lines: ReadonlyArray<{ text: string; amount: string; rate: string }>;
  taxes: ReadonlyArray<{ rate: string; net: string; tax: string }>;
}>;

type Answer = Readonly<{ status: number; body?: LedgerDocument }>;
type Request = (method: "GET" | "POST", path: string, body?: LedgerDocument) => Promise<Answer>;

function toCents(text: string): number {
  // Reads the ledger's amounts: "1234.56" becomes 123456.
  const sign = text.startsWith("-") ? -1 : 1;
  const [whole = "0", part = "00"] = text.replace("-", "").split(".");
  return sign * (Number(whole) * 100 + Number(part));
}

const toLedger = (invoice: IssuedInvoice): LedgerDocument => ({
  // The invoice in the service's words.
  reference: String(invoice.number),
  date: invoice.issuedOn,
  customer: invoice.customer,
  lines: invoice.jobs.map((job) => ({
    text: job.description, amount: toDecimalString(job.cents), rate: String(job.percent),
  })),
  taxes: invoice.taxes.map((row) => ({
    rate: String(row.percent), net: toDecimalString(row.base), tax: toDecimalString(row.tax),
  })),
});

const fromLedger = (saved: LedgerDocument): IssuedInvoice =>
  new IssuedInvoice(
    Number(saved.reference), saved.date, saved.customer,
    saved.lines.map((line) => ({ description: line.text, cents: toCents(line.amount), percent: Number(line.rate) })),
    saved.taxes.map((row) => ({ percent: Number(row.rate), base: toCents(row.net), tax: toCents(row.tax) })),
  );

class LedgerBook implements InvoiceBook {
  // The hosted service as an invoice book.
  private readonly request: Request;

  constructor(request: Request) {
    this.request = request;
  }

  async add(invoice: IssuedInvoice): Promise<void> {
    const { status } = await this.ask("POST", "/invoices", toLedger(invoice));
    if (status === 409) {
      const kept = await this.get(invoice.number); // taken, perhaps by an earlier try of ours
      if (kept === null || toDocument(kept) !== toDocument(invoice)) {
        throw new AlreadyIssued(`number ${invoice.number} belongs to another invoice`);
      }
    } else if (status !== 201) {
      throw new Error(`the ledger refused invoice ${invoice.number} with status ${status}`);
    }
  }

  async get(number: number): Promise<IssuedInvoice | null> {
    const { status, body } = await this.ask("GET", `/invoices/${number}`);
    return status === 200 && body !== undefined ? fromLedger(body) : null;
  }

  private async ask(method: "GET" | "POST", path: string, body?: LedgerDocument): Promise<Answer> {
    let answer: Answer;
    try {
      answer = await this.request(method, path, body);
    } catch (trouble) {
      throw new BookUnavailable(`${method} ${path}: no answer`, { cause: trouble });
    }
    if (answer.status >= 500) throw new BookUnavailable(`${method} ${path}: status ${answer.status}`);
    return answer;
  }
}
```

Most of it is translation, as before. The part to study is what `add` does with status 409, which is how this service says that a reference is already in use. The natural translation is one line: 409 becomes `AlreadyIssued`. It is easy to defend, and it is wrong.

![A sequence between the workshop and the service: the first request arrives and is recorded, its reply is lost, the second request is answered with 409; one branch reads this as already issued and the clerk issues a second invoice, the other compares and reports success](02-lost-reply.svg)
<p align="center">Figure 8: a 409 after a lost reply means "you already did this", not "somebody else has this number"</p>

Requests travel over a network, so somewhere there is code that asks again when no answer comes. Suppose the service recorded the invoice and only the *reply* was lost. The second try gets a 409. The hasty adapter reports that number 847 is taken. The clerk shrugs, issues the invoice again as 848, and the customer receives two.

A made-up service that loses requests and replies shows how often.

```python
class PretendLedger:
    """Stands in for the service. Some requests get lost on the way in, some replies on the way out."""

    def __init__(self, lose_requests=0.0, lose_replies=0.0, seed=1):
        self.documents = {}
        self._rng, self._lose_requests, self._lose_replies = random.Random(seed), lose_requests, lose_replies

    def request(self, method, path, body=None):
        if self._rng.random() < self._lose_requests:
            raise TimeoutError("the request never arrived")
        answer = self._record(body) if method == "POST" else self._look_up(path.rsplit("/", 1)[1])
        if self._rng.random() < self._lose_replies:
            raise TimeoutError("the reply never arrived")
        return answer

    def _record(self, document):
        if document["reference"] in self.documents:
            return 409, None
        self.documents[document["reference"]] = document
        return 201, None

    def _look_up(self, reference):
        return (200, self.documents[reference]) if reference in self.documents else (404, None)
```

With one request in fifty lost on the way in and one reply in fifty on the way out, a year of 480 invoices contained about nine false alarms, on average over fifty simulated years. The adapter above had none. On a 409 it fetches what the service has under that number and compares. If it is the same invoice, an earlier try got through, and `add` has kept its promise.

`BookUnavailable` is the other half of the vocabulary, and its description says something that the technology's own errors never say clearly: *the invoice may or may not have been recorded*. The rules have three outcomes to deal with, kept, refused and unknown, and three is all they should ever hear about. Timeouts, dropped connections and status 503 are all the same news to somebody who wants to print an invoice. Anything else, such as a 400 because a field is misspelt, is a mistake in the adapter. It is reported as such, and asking again would be pointless.

Chapter 7 of Systems at Scale, When Things Fail, is about how long to wait between tries. Here the question is *where* the asking again belongs, and the answer is a book that contains a book.

### Python
```python
class PatientBook:
    """Any book, asked again when it does not answer. `pause(attempt)` waits between two tries."""

    def __init__(self, inner, attempts, pause):
        self._inner, self._attempts, self._pause = inner, attempts, pause

    def add(self, invoice):
        self._keep_asking(lambda: self._inner.add(invoice))

    def get(self, number):
        return self._keep_asking(lambda: self._inner.get(number))

    def _keep_asking(self, question):
        for attempt in range(1, self._attempts):
            try:
                return question()
            except BookUnavailable:
                self._pause(attempt)
        return question()  # the last try: if this one fails, the caller hears about it


class MovingBook:
    """Both books during the move. The old one decides; trouble in the new one is reported, not raised."""

    def __init__(self, old, new, report):
        self._old, self._new, self._report = old, new, report

    def issue_next(self, make):
        invoice = self._old.issue_next(make)
        try:
            self._new.add(invoice)
        except Exception as trouble:
            self._report(invoice.number, trouble)
        return invoice

    def get(self, number):
        return self._old.get(number)


def differences(old, new, numbers):
    """The numbers whose invoice is missing from one book, or is not the same in both."""
    return [number for number in numbers if old.get(number) != new.get(number)]
```

### TypeScript
```typescript
class PatientBook implements InvoiceBook {
  // Any book, asked again when it does not answer. pause(attempt) waits between two tries.
  private readonly inner: InvoiceBook;
  private readonly attempts: number;
  private readonly pause: (attempt: number) => Promise<void>;

  constructor(inner: InvoiceBook, attempts: number, pause: (attempt: number) => Promise<void>) {
    this.inner = inner;
    this.attempts = attempts;
    this.pause = pause;
  }

  add(invoice: IssuedInvoice): Promise<void> {
    return this.keepAsking(() => this.inner.add(invoice));
  }

  get(number: number): Promise<IssuedInvoice | null> {
    return this.keepAsking(() => this.inner.get(number));
  }

  private async keepAsking<T>(question: () => Promise<T>): Promise<T> {
    for (let attempt = 1; attempt < this.attempts; attempt++) {
      try {
        return await question();
      } catch (trouble) {
        if (!(trouble instanceof BookUnavailable)) throw trouble;
        await this.pause(attempt);
      }
    }
    return question(); // the last try: if this one fails, the caller hears about it
  }
}

class MovingBook {
  // Both books during the move. The old one decides; trouble in the new one is reported, not thrown.
  private readonly old: NumberingBook;
  private readonly fresh: InvoiceBook;
  private readonly report: (number: number, trouble: unknown) => void;

  constructor(old: NumberingBook, fresh: InvoiceBook, report: (number: number, trouble: unknown) => void) {
    this.old = old;
    this.fresh = fresh;
    this.report = report;
  }

  async issueNext(make: Make): Promise<IssuedInvoice> {
    const invoice = await this.old.issueNext(make);
    try {
      await this.fresh.add(invoice);
    } catch (trouble) {
      this.report(invoice.number, trouble);
    }
    return invoice;
  }

  get(number: number): Promise<IssuedInvoice | null> {
    return this.old.get(number);
  }
}

async function differences(old: InvoiceBook, fresh: InvoiceBook, numbers: readonly number[]): Promise<number[]> {
  // The numbers whose invoice is missing from one book, or is not the same in both.
  const show = (invoice: IssuedInvoice | null): string => (invoice === null ? "missing" : toDocument(invoice));
  const pairs = await Promise.all(numbers.map(async (n) => [n, await old.get(n), await fresh.get(n)] as const));
  return pairs.filter(([, a, b]) => show(a) !== show(b)).map(([n]) => n);
}
```

`PatientBook` wraps any invoice book and knows nothing of HTTP. The rules do not know that it exists. It may repeat an `add` only because every book promises that adding the same invoice twice is harmless. Wrap an adapter that does not keep this promise, and you have built a machine for sending two invoices.

### Three months with two books

Nobody should switch from one store to another over a weekend and hope. `MovingBook` runs both. The file on the office computer still decides: it hands out the number, and if it refuses, nothing else happens. Then the copy is sent, and a failure there is reported and does not stop the clerk.

| Weeks | Written to | Read from | Way back |
| --- | --- | --- | --- |
| 1 to 2 | the file; the service gets old invoices copied in | the file | throw the copies away |
| 3 to 8 | both, through `MovingBook` | the file | one setting |
| 9 to 12 | both | the service | one setting, since the file is still complete |
| from 13 | see below | the service | |

`differences` runs every night. It is a better witness than the reports. In a rehearsal with a dreadful connection, losing one message in five in each direction, and a `PatientBook` that tried twice, 60 invoices gave 8 reports of trouble. The comparison found two invoices that were really missing. The other six had arrived, and only the good news had been lost. Somebody who re-sent all eight by hand would have found out what 409 is for.

The night before reading moves to the service, the list of differences should have been empty for a fortnight. "Empty" is something you can look at. "It seems to be working" is not.

### The promise the new house cannot keep

In week nine somebody asks the question that should have come first: who hands out the numbers once the file is gone?

The service has no `issue_next`. It takes an invoice with a number on it. The gap-free number depends on using up a number and keeping the invoice in one transaction, and there is no transaction across the internet between the workshop's program and somebody else's. A `LedgerBook` with an `issue_next` made of two requests would have the right method name and would be the two clerks all over again.

So the file stays. It becomes much smaller, a list of numbers and the invoices waiting to be sent, but it remains the place where an invoice comes into being. The service becomes the place where invoices are looked up, reported on and sent to the tax office. "We are replacing the database" turned into "we are splitting what the database did", and the design found this out through one missing method on one class.

That is a use of a port that has little to do with swapping. Written down as a contract, it tells you *beforehand* which promises the new technology would have to keep. Had anyone held the service's documentation against the list of promises in the autumn, week nine would have been quieter.

### One invoice, from the click to the paper

Here is a single invoice during the weeks with two books, on an afternoon with a bad connection. The indentation shows who is waiting for whom.

```text
screen                 the clerk presses "issue"
  MovingBook           issue_next(make)
    NumberingBook      begin immediate; the last number is 846
      draw_up          number 847: checks the jobs, works out a tax row for each rate
    NumberingBook      writes the rows; commit
    PatientBook        add
      LedgerBook       POST /invoices             no answer: BookUnavailable
      LedgerBook       POST /invoices             409; GET /invoices/847: the same invoice, so all is well
  render_issued        lays out the page
screen                 prints it
```

Of the seven parts in this list, one knows about tax, one speaks SQL, one speaks HTTP, and one knows how wide the paper is.

A trace like this is also the quickest way to look for accidents. Pull the plug at each step and ask what is left behind.

| The power fails | What exists | Who notices |
| --- | --- | --- |
| before the commit | nothing; 847 is still free | the clerk, who starts again |
| after the commit, before the copy | the invoice, in the file only | `differences`, that night |
| after the copy, before the page | the invoice, in both books | nobody |

The last row is a hole. The clerk saw no page, so she presses the button again and issues 848 for the same work. No book can detect this, since 848 is a perfectly good invoice with a number of its own. The two presses are the same *intention*, and only the screen knows that. So the screen should give each opened form an identifier and send it along, and the rules should refuse to issue twice for one form. It is the lost reply again, one level further out, and it was found by reading a list of ten lines.

## What each version cost

![A grid with the four changes as rows and the parts rules, page, port, stores and composition root as columns; filled circles mark edited parts and rings mark new code; the later versions reach further to the right](02-change-map.svg)
<p align="center">Figure 9: what each requirement touched; a filled circle is an edit to existing code, a ring is new code beside it</p>

Counted from the Python listings without blank lines, version two needed 16 new lines, version three 91, version four 15, and version five 73. Two things in the grid are more useful than the totals.

The tax rules were edited once, because the accountant asked. The clerks and the hosted service, which between them caused by far the most work, did not touch a tax line or a line of the page. That is what the arrows were for.

The *port* changed in three of the four versions, and every time it was the shape of the port that had been wrong, not the place where the line ran. First it carried too little for a reprint. Then it lacked a sentence about numbers. Then its errors turned out to need a third outcome, "unknown". Beginners worry about choosing the right adapter, which is the part that is easy to replace. The interface is what everyone on both sides holds on to, so an hour spent on its words and its promises is better value than a day spent on any implementation.

And one requirement would have been cheaper without the design. If the workshop had closed in April, `InvoiceJob` with a second rate squeezed in would have been the better investment. Every line you draw is a bet that somebody will want to change what is behind it. The first replay, eight likely requests from three different people, was the reason for making this bet.

## A siren on the quay

In the workshop the outside world waited to be asked. In the next design it speaks first, it sometimes falls silent, and the program's actions cannot be tried out to see whether they work.

**Interviewer:** A fishing village has a quay that floods a few times each winter. There is a gauge in the water and a siren on a pole. Write the software in the box between them.
**Candidate:** What does the gauge send?
**Interviewer:** A level in centimetres, every five minutes, over a cable. The edge of the quay is at 440.
**Candidate:** And when should the siren sound?
**Interviewer:** At 420, so that people have time to move their cars. It should stop when the water is back below 400.
**Candidate:** Why two numbers?
**Interviewer:** The box they have now uses one. On a windy evening it goes on and off with the waves, and people have stopped taking it seriously.
**Candidate:** Any hour of the day?
**Interviewer:** Between ten at night and six in the morning only from 460. Below that, telephone the harbour warden, and she decides.
**Candidate:** What if the gauge breaks?
**Interviewer:** It did, two winters ago. Nobody noticed until the water was in the pub.
**Candidate:** So half an hour of silence is an event as well.

The likely first version is a function that the gauge's driver calls for every reading. It looks at the clock, compares the level, switches the relay that powers the siren, and keeps a couple of variables. It is fifteen lines long, and the only honest way to test it is to stand on the quay at high tide with your hands over your ears.

Draw the line between *deciding* and *doing*. Deciding needs a level, a time and a small memory, and it produces decisions. It touches nothing. Doing needs a relay and a telephone, and it involves no thought.

### Python
```python
from dataclasses import replace


@dataclass(frozen=True)
class QuayRules:
    """The harbour committee's numbers: centimetres on the gauge, and minutes."""
    warn: int = 420         # by day, sound the siren at this level
    clear: int = 400        # stop it below this one
    night_warn: int = 460   # between 22:00 and 06:00, sound it only at this level
    steady: int = 3         # readings in a row before anything is believed
    silent_after: int = 30  # minutes without a reading before the warden is told


@dataclass(frozen=True)
class Watch:
    """Everything the rules remember between two readings."""
    sounding: bool = False
    high: int = 0           # readings in a row at `warn` or above
    very_high: int = 0      # readings in a row at `night_warn` or above
    low: int = 0            # readings in a row below `clear`
    warden_told: bool = False
    heard_at: int = 0       # the minute of the latest reading
    gauge_lost: bool = False


@dataclass(frozen=True)
class Action:
    do: str                 # "sound", "silence" or "call the warden"
    why: str


def is_night(minute):
    return not 6 * 60 <= minute % (24 * 60) < 22 * 60


def on_reading(rules, watch, minute, level):
    """The gauge said something. Returns what to remember and what to do about it."""
    watch = replace(watch, heard_at=minute, gauge_lost=False,
                    high=watch.high + 1 if level >= rules.warn else 0,
                    very_high=watch.very_high + 1 if level >= rules.night_warn else 0,
                    low=watch.low + 1 if level < rules.clear else 0)
    if watch.low >= rules.steady and (watch.sounding or watch.warden_told):
        stop = [Action("silence", f"below {rules.clear} cm")] if watch.sounding else []
        return replace(watch, sounding=False, warden_told=False), stop
    if watch.sounding or watch.high < rules.steady:
        return watch, []
    if not is_night(minute) or watch.very_high >= rules.steady:
        return replace(watch, sounding=True), [Action("sound", f"{level} cm")]
    if watch.warden_told:
        return watch, []
    return replace(watch, warden_told=True), [Action("call the warden", f"{level} cm, and people are asleep")]


def on_tick(rules, watch, minute):
    """A minute has passed. This is the only way to notice that nothing was said."""
    if watch.gauge_lost or minute - watch.heard_at < rules.silent_after:
        return watch, []
    return replace(watch, gauge_lost=True), [Action("call the warden", f"no reading for {rules.silent_after} minutes")]
```

### TypeScript
```typescript
const QUAY_RULES = {
  // The harbour committee's numbers: centimetres on the gauge, and minutes.
  warn: 420, // by day, sound the siren at this level
  clear: 400, // stop it below this one
  nightWarn: 460, // between 22:00 and 06:00, sound it only at this level
  steady: 3, // readings in a row before anything is believed
  silentAfter: 30, // minutes without a reading before the warden is told
} as const;

type QuayRules = Readonly<Record<keyof typeof QUAY_RULES, number>>;

type Watch = Readonly<{
  // Everything the rules remember between two readings.
  sounding: boolean;
  high: number; // readings in a row at `warn` or above
  veryHigh: number; // readings in a row at `nightWarn` or above
  low: number; // readings in a row below `clear`
  wardenTold: boolean;
  heardAt: number; // the minute of the latest reading
  gaugeLost: boolean;
}>;

const NEW_WATCH: Watch = {
  sounding: false, high: 0, veryHigh: 0, low: 0, wardenTold: false, heardAt: 0, gaugeLost: false,
};

type Action = Readonly<{ do: "sound" | "silence" | "call the warden"; why: string }>;
type Decision = readonly [watch: Watch, actions: readonly Action[]];

function isNight(minute: number): boolean {
  const ofDay = minute % (24 * 60);
  return ofDay < 6 * 60 || ofDay >= 22 * 60;
}

function onReading(rules: QuayRules, before: Watch, minute: number, level: number): Decision {
  // The gauge said something. Returns what to remember and what to do about it.
  const watch: Watch = {
    ...before,
    heardAt: minute,
    gaugeLost: false,
    high: level >= rules.warn ? before.high + 1 : 0,
    veryHigh: level >= rules.nightWarn ? before.veryHigh + 1 : 0,
    low: level < rules.clear ? before.low + 1 : 0,
  };
  if (watch.low >= rules.steady && (watch.sounding || watch.wardenTold)) {
    const stop: Action[] = watch.sounding ? [{ do: "silence", why: `below ${rules.clear} cm` }] : [];
    return [{ ...watch, sounding: false, wardenTold: false }, stop];
  }
  if (watch.sounding || watch.high < rules.steady) return [watch, []];
  if (!isNight(minute) || watch.veryHigh >= rules.steady) {
    return [{ ...watch, sounding: true }, [{ do: "sound", why: `${level} cm` }]];
  }
  if (watch.wardenTold) return [watch, []];
  return [{ ...watch, wardenTold: true }, [{ do: "call the warden", why: `${level} cm, and people are asleep` }]];
}

function onTick(rules: QuayRules, watch: Watch, minute: number): Decision {
  // A minute has passed. This is the only way to notice that nothing was said.
  if (watch.gaugeLost || minute - watch.heardAt < rules.silentAfter) return [watch, []];
  return [{ ...watch, gaugeLost: true }, [{ do: "call the warden", why: `no reading for ${rules.silentAfter} minutes` }]];
}
```

Two things make this possible. The memory is a value, `Watch`, that goes in and comes out changed, so no variable is hidden anywhere. And an action is a piece of *data*. `Action("sound", "424 cm")` makes no noise. It is a note that says what ought to happen, and a test can read it.

The time is an argument as well. `on_reading` is told which minute it is, so a test can have a night in it without waiting for one. The silence of the gauge needs a second entrance, `on_tick`, called every minute by a timer. A program that only reacts to readings can never notice their absence.

### One windy evening

`quay_levels` makes up a tide with a storm behind it and some waves on top.

```python
from math import cos, pi


def quay_levels(hours=36, surge=0, seed=1, every=5):
    """A made-up tide in centimetres: high water every 745 minutes, a storm surge, and waves."""
    rng = random.Random(seed)
    for minute in range(0, hours * 60, every):
        tide = 215 + 180 * cos(2 * pi * (minute - 380) / 745)
        storm = surge * max(0.0, 1 - abs(minute - 1125) / 900)
        yield minute, round(tide + storm + rng.gauss(0, 6))


def replay(rules, readings):
    """Runs the rules over a list of readings and returns every action with its minute."""
    watch, log = Watch(), []
    for minute, level in readings:
        watch, actions = on_reading(rules, watch, minute, level)
        log += [(minute, action) for action in actions]
    return log


def switches_if_naive(readings, warn=420):
    """How often `if level >= warn: siren on, else: siren off` would switch the siren."""
    sounding = [level >= warn for _, level in readings]
    return sum(a != b for a, b in zip([False] + sounding, sounding))
```

```text
switches_if_naive(evening)      8 switches between 18:15 and 19:25
replay(QuayRules(), evening)    18:25  sound      424 cm
                                20:05  silence    below 400 cm
```

![The water level on the quay from five in the afternoon to nine at night, wavering around the 420 centimetre line; a strip below shows the naive siren switching on four times, and a second strip shows one long sounding from 18:25 to 20:05](02-siren-evening.svg)
<p align="center">Figure 10: the same evening through one threshold and through the rules; the readings are made up by the function above</p>

The rules sound once and stop once. Three readings in a row are needed before anything is believed, which costs ten minutes at the start, and the two levels keep the waves from switching the siren off.

### The hole in the first draft

The first draft of `on_reading` had this near the top:

```text
if watch.sounding or watch.warden_told:
    ... if the water has gone down, end the alarm
    return watch, []
```

It reads well: once somebody has been alerted, wait until it is over. A test written as a list of levels, starting at two in the morning, found what it does.

```text
level   425 for half an hour, then 465
draft   02:10 call the warden                        and nothing more, all night
now     02:10 call the warden      02:40 sound
```

The warden had been told, so the program sat back while the water rose past the level at which the whole village should wake. Nobody would have found this by trying the siren. It takes nine numbers in a list, provided that the decision can be reached without the hardware. A second list, 425 from four in the morning, shows a case that the dialogue did not settle: the warden is called at 04:10, and at six, when night ends and the water is still high, the siren sounds. That may be right. Now somebody can be asked.

### The other half

What remains is the shell, the part with the wires.

```python
class SirenBox:
    """The shell: listens to the gauge and the clock, asks the rules, and does what they say."""

    def __init__(self, rules, siren, phone, diary):
        self._rules, self._siren, self._phone, self._diary = rules, siren, phone, diary
        self._watch = Watch()

    def reading(self, minute, level):
        self._carry_out(minute, *on_reading(self._rules, self._watch, minute, level))

    def tick(self, minute):
        self._carry_out(minute, *on_tick(self._rules, self._watch, minute))

    def _carry_out(self, minute, watch, actions):
        self._watch = watch
        for action in actions:
            self._diary(minute, action)
            try:
                if action.do == "sound":
                    self._siren.on()
                elif action.do == "silence":
                    self._siren.off()
                else:
                    self._phone(action.why)
            except OSError as trouble:
                self._diary(minute, Action(f"failed: {action.do}", str(trouble)))
                if action.do != "call the warden":
                    self._phone(f"the siren did not obey ({action.do}): go and look")
```

In TypeScript the shell has the same shape, with a `switch` over `action.do`. It is thin, and it contains one decision of its own that deserves its place: a relay can fail. If the siren does not obey, the warden is telephoned, since a warning that nobody hears is worse than none. Errors of the *doing* belong here, because only this side knows that there is anything to do.

This division has a name, *functional core, imperative shell*. It is the same idea as ports and adapters, pushed one step further. `Billing` is handed a store and calls it. The siren's rules are handed nothing, and call nobody.

| | Rules call a port | Rules return actions |
| --- | --- | --- |
| Test with | a fake store | plain comparison of values |
| Rules can use an answer from outside half way through | yes | no: everything they need must come in first |
| Order of effects | hidden in the code | visible in the list |
| Suits | "issue an invoice", where the next step needs the number | controllers, games, anything with a clock |

You will also meet the words *driving* and *driven*. The gauge and the timer drive the program: they call it. The siren and the telephone are driven: it calls them. An invoice program has both sides too, with the clerk's screen on the first and the store on the second. Both sides need adapters, and people forget the first one, which is how rules about water levels end up inside the code that listens to a cable.

### Which level is the right one?

Rules that touch nothing can also be run a million times. The harbour committee wants to know whether 420 is a good number. Here are twenty invented winters of 120 days, each with spring tides, neap tides and fourteen storms, and each threshold tried on all of them. In every winter the water reaches the quay's edge five times on average.

```python
def a_winter(seed, days=120, storms=14, every=5):
    """Four invented months on the gauge: spring and neap tides, waves, and storms at random."""
    rng = random.Random(seed)
    surges = [(rng.uniform(0, days * 1440), rng.uniform(300, 900), rng.uniform(10, 90)) for _ in range(storms)]
    for minute in range(0, days * 1440, every):
        range_now = 165 + 35 * cos(2 * pi * minute / (14.77 * 1440))   # springs and neaps
        tide = 215 + range_now * cos(2 * pi * minute / 745)
        storm = sum(height * max(0.0, 1 - abs(minute - at) / spread) for at, spread, height in surges)
        yield minute, round(tide + storm + rng.gauss(0, 6))


def judge(warn, winters=20, edge=440):
    """Tries one warning level on many invented winters. The quay floods at `edge`."""
    alarms = needless = floods = in_time = 0
    for seed in range(winters):
        readings = list(a_winter(seed))
        rules = QuayRules(warn=warn, clear=warn - 20, night_warn=warn)  # day and night alike, to keep it simple
        sounded = [minute for minute, action in replay(rules, readings) if action.do == "sound"]
        wet = [minute for minute, level in readings if level >= edge]
        starts = [m for i, m in enumerate(wet) if i == 0 or m - wet[i - 1] > 360]  # one flood for each tide
        alarms += len(sounded)
        needless += sum(not any(s <= m <= s + 360 or m <= s <= m + 360 for m in starts) for s in sounded)
        floods += len(starts)
        in_time += sum(any(m - 360 <= s <= m - 20 for s in sounded) for m in starts)
    return alarms / winters, needless / winters, floods / winters, in_time / winters
```

| Warning level | Alarms each winter | of which needless | Floods with at least 20 minutes' warning, of 5 |
| --- | --- | --- | --- |
| 400 | 79 | 74 | 4.6 |
| 410 | 45 | 40 | 3.8 |
| 415 | 19 | 14 | 2.6 |
| 420 | 8 | 3 | 1.6 |
| 430 | 5 | 0.5 | 0.2 |

No line of this table is good. At 420, two floods in three arrive with less than twenty minutes to spare, and to have fair warning of three floods in four the village would have to put up with forty needless alarms a winter. The invented numbers say something that the committee would have argued about for years: a level alone is the wrong *kind* of rule. What matters is where the water is going to be, and exercise 7 tries that. Less than half a minute of computing time was enough to find out, on a rule that nobody had to install.

### What was left out

The box can lose power. After a restart, `Watch()` starts fresh, and if the siren was sounding, it now believes that it is not. Saving `Watch` after every reading is easy, since it is a value with seven plain fields. Whether a half-hour-old `Watch` should be trusted after a restart is a question for the committee and not for the file system. The simplest answer is usually to switch the siren off, start with an empty memory, and let three readings decide again.

## One coat, three cards

The next line is hard to place because everybody involved uses the same word.

**Interviewer:** A theatre hires out costumes from its store when it doesn't need them. Three people work there. Rosalind runs the hire desk. Kit looks after the clothes: washing, mending, altering. And once a year an insurer wants to know what everything is worth.
**Candidate:** What goes wrong today?
**Interviewer:** There's a spreadsheet with one row for each costume. Last month a coat with a torn sleeve went out to a school.
**Candidate:** Did nobody mark it as torn?
**Interviewer:** Kit did. It was with a customer at the time. When it came back, Rosalind set it to "available", as she always does.

One row, one column called `status`, and two people who write to it. Here is the week, step by step.

| Day | Who | Writes | The column now says | What is lost |
| --- | --- | --- | --- | --- |
| 60 | Rosalind | out | out | |
| 63 | Kit, after a telephone call from the customer | torn | torn | that it is out |
| 65 | Rosalind, on its return | available | available | that it is torn |
| 66 | Rosalind | out | out, torn, at a school | |

The two facts are independent. A coat can be out and torn. One column can hold one of them at a time, so whoever writes last wins. The usual repair is to add more statuses: `out_and_torn`, `back_but_torn`, `torn_and_reserved`. Chapter 5, Things That Change State, shows where the counting leads. This is not a state machine with too few states. It is two things sharing a name.

Listen to the three people and the noun comes apart.

| | What "costume" means | What they need to know |
| --- | --- | --- |
| Rosalind | the Captain: a coat, a hat and a sash that go out together | who has it, from when to when |
| Kit | one garment on a hanger: *this* coat | tears, stains, days at the cleaner's |
| the insurer | an object worth money | its value, a photograph, whether it is in the building |

They do not even count the same way. The Captain is one costume to Rosalind and three garments to Kit, and the sash also belongs to the Duke. A single `Costume` class would have to be all of these, with some thirty fields, and each of the three would see twenty that mean nothing to them.

So there are three small models and one thing they share: the *tag* sewn into each garment. C-101 is the Captain's coat, H-040 his hat, S-007 the sash, C-117 the Duke's coat.

![One coat with the tag C-101 in the middle and three cards around it: the hire desk's card with customer and days, the wardrobe's card with torn sleeve and cleaning, the insurer's card with a value; only the tag appears on all three](02-one-coat.svg)
<p align="center">Figure 11: three cards for one coat; the tag is the only thing they have in common</p>

### Python
```python
class CannotHire(Exception):
    pass


class GarmentCare(Protocol):
    """What the hire desk needs to know from whoever looks after the clothes. It owns this port."""
    def reason_to_refuse(self, tag: str, first: int, last: int) -> Optional[str]: ...


class HireDesk:
    """Who has what, and when. A costume is a list of garment tags. Days are numbered from 1 September."""

    def __init__(self, care: GarmentCare, returned):
        self._care, self._returned = care, returned
        self._costumes, self._hires = {}, []

    def offer(self, costume, tags):
        self._costumes[costume] = tuple(tags)

    def hire(self, costume, customer, first, last):
        if costume not in self._costumes:
            raise CannotHire(f"there is no costume called {costume}")
        for tag in self._costumes[costume]:
            for other, tags, start, end in self._hires:
                if tag in tags and start <= last and first <= end:
                    raise CannotHire(f"{tag} is with {other} from day {start} to {end}")
            reason = self._care.reason_to_refuse(tag, first, last)
            if reason is not None:
                raise CannotHire(f"{tag}: {reason}")
        self._hires.append((customer, self._costumes[costume], first, last))

    def take_back(self, customer, today):
        hire = next((h for h in self._hires if h[0] == customer), None)
        if hire is None:
            raise ValueError(f"{customer} has nothing out")
        self._hires.remove(hire)
        self._returned(hire[1], today)

    def out_on(self, day):
        return [tag for _, tags, first, last in self._hires if first <= day <= last for tag in tags]


class Wardrobe:
    """The state each garment is in. It knows nothing about customers or prices."""

    CLEANING_DAYS = 2

    def __init__(self):
        self._kept_back = []   # (tag, first day, last day, why); no last day means until further notice

    def keep_back(self, tag, first, last, why):
        self._kept_back.append((tag, first, last, why))

    def mended(self, tag, today):
        self._kept_back = [(t, a, today - 1 if t == tag and b is None else b, why) for t, a, b, why in self._kept_back]

    def came_back(self, tags, today):
        for tag in tags:
            self.keep_back(tag, today, today + self.CLEANING_DAYS - 1, "cleaning")

    def reason_to_refuse(self, tag, first, last):
        for kept, start, end, why in self._kept_back:
            if kept == tag and start <= last and (end is None or first <= end):
                return f"{why}, {'until further notice' if end is None else f'until day {end}'}"
        return None


def open_store():
    """The composition root, and the only place that knows both of them."""
    wardrobe = Wardrobe()
    return HireDesk(care=wardrobe, returned=wardrobe.came_back), wardrobe


def value_out_on(day, out_on, value_of):
    """For the insurer: what the garments out that day are worth together, in cents."""
    return sum(value_of(tag) for tag in out_on(day))
```

### TypeScript
```typescript
class CannotHire extends Error {}

interface GarmentCare {
  // What the hire desk needs to know from whoever looks after the clothes. It owns this port.
  reasonToRefuse(tag: string, first: number, last: number): string | null;
}

type Hire = Readonly<{ customer: string; tags: readonly string[]; first: number; last: number }>;

class HireDesk {
  // Who has what, and when. A costume is a list of garment tags. Days are numbered from 1 September.
  private readonly care: GarmentCare;
  private readonly returned: (tags: readonly string[], today: number) => void;
  private readonly costumes = new Map<string, readonly string[]>();
  private hires: Hire[] = [];

  constructor(care: GarmentCare, returned: (tags: readonly string[], today: number) => void) {
    this.care = care;
    this.returned = returned;
  }

  offer(costume: string, tags: readonly string[]): void {
    this.costumes.set(costume, [...tags]);
  }

  hire(costume: string, customer: string, first: number, last: number): void {
    const tags = this.costumes.get(costume);
    if (tags === undefined) throw new CannotHire(`there is no costume called ${costume}`);
    for (const tag of tags) {
      const other = this.hires.find((h) => h.tags.includes(tag) && h.first <= last && first <= h.last);
      if (other) throw new CannotHire(`${tag} is with ${other.customer} from day ${other.first} to ${other.last}`);
      const reason = this.care.reasonToRefuse(tag, first, last);
      if (reason !== null) throw new CannotHire(`${tag}: ${reason}`);
    }
    this.hires.push({ customer, tags, first, last });
  }

  takeBack(customer: string, today: number): void {
    const hire = this.hires.find((h) => h.customer === customer);
    if (hire === undefined) throw new Error(`${customer} has nothing out`);
    this.hires = this.hires.filter((h) => h !== hire);
    this.returned(hire.tags, today);
  }

  outOn(day: number): string[] {
    return this.hires.filter((h) => h.first <= day && day <= h.last).flatMap((h) => h.tags);
  }
}

type KeptBack = Readonly<{ tag: string; first: number; last: number; why: string }>;

class Wardrobe implements GarmentCare {
  // The state each garment is in. It knows nothing about customers or prices.
  static readonly CLEANING_DAYS = 2;
  private keptBack: KeptBack[] = []; // a last day of Infinity means until further notice

  keepBack(tag: string, first: number, last: number, why: string): void {
    this.keptBack.push({ tag, first, last, why });
  }

  mended(tag: string, today: number): void {
    this.keptBack = this.keptBack.map((k) => (k.tag === tag && k.last === Infinity ? { ...k, last: today - 1 } : k));
  }

  cameBack(tags: readonly string[], today: number): void {
    for (const tag of tags) this.keepBack(tag, today, today + Wardrobe.CLEANING_DAYS - 1, "cleaning");
  }

  reasonToRefuse(tag: string, first: number, last: number): string | null {
    const found = this.keptBack.find((k) => k.tag === tag && k.first <= last && first <= k.last);
    if (found === undefined) return null;
    return `${found.why}, ${found.last === Infinity ? "until further notice" : `until day ${found.last}`}`;
  }
}

function openStore(): { desk: HireDesk; wardrobe: Wardrobe } {
  // The composition root, and the only place that knows both of them.
  const wardrobe = new Wardrobe();
  return { desk: new HireDesk(wardrobe, (tags, today) => wardrobe.cameBack(tags, today)), wardrobe };
}

function valueOutOn(day: number, outOn: (day: number) => string[], valueOf: (tag: string) => number): number {
  // For the insurer: what the garments out that day are worth together, in cents.
  return outOn(day).reduce((sum, tag) => sum + valueOf(tag), 0);
}
```

### Who asks whom?

The hire desk must not send out a torn coat, so it needs an answer from the wardrobe. It gets the smallest one that will do: a reason to refuse, or nothing. It does not learn what cleaning is. When Kit invents a new reason, such as "being photographed for the insurer", Rosalind's code does not change, and her screen shows the new sentence.

The wardrobe also has to know when things come back, because everything is cleaned for two days. `HireDesk` announces it by calling `returned`, a function it was given. These two calls look alike and are different in kind. The first is a *question*: without the answer the hire cannot go ahead, so if the wardrobe's program is down, the desk is stuck. The second is *news*: the desk does not care what anyone does with it, and it could be delivered an hour later. When two parts have to be pulled further apart one day, into two programs perhaps, news travels easily and questions do not. Chapter 6, Letting Others Know, is about the news.

`HireDesk` never mentions `Wardrobe`, and `Wardrobe` never mentions `HireDesk`. Only `open_store` knows both. In TypeScript the wardrobe does say `implements GarmentCare`, which is a courtesy: the compiler would find a missing method anyway, but it now reports it at the class and not at the place where the two are joined.

Here is the same week again.

```text
day 60   hire Captain, Marle Players, days 60 to 64     fine
         hire Duke, a school, days 62 to 63             refused: S-007 is with Marle Players from day 60 to 64
day 63   Kit: C-101 torn sleeve, until further notice
day 65   the Captain comes back                         three garments go to be cleaned
day 66   hire Duke, a school, days 66 to 67             refused: S-007: cleaning, until day 66
         hire Duke, a school, days 67 to 68             fine
         hire Captain, an opera, days 80 to 82          refused: C-101: torn sleeve, until further notice
day 72   Kit: C-101 is mended
         hire Captain, an opera, days 80 to 82          fine
```

"Available" is not stored anywhere. It is the answer to a question about certain days, worked out from two records that each have one owner. That is the test for whether you have separated the facts: nobody can overwrite somebody else's.

### What it costs

Three models are more trouble than one, and the trouble has names.

*A question that needs all three.* The insurer asks what is out of the building today, and what it is worth. `value_out_on` takes two functions, one from the desk and one from the insurer's list, and joins their answers by tag. In a single table that would be one query. If there are many such questions, build a table for reading, filled from all three, which nobody edits.

*No one checks the tag.* A typing error creates a coat that only the hire desk believes in. With one database, a foreign key would refuse it. Here somebody has to be the register of tags. Give the job to the wardrobe, where garments arrive and are thrown away, and let the desk ask when a costume is put together.

*Goodbyes.* When a coat is beyond repair, three cards have to go. The wardrobe announces it, as the desk announces a return, and each of the others decides what it means: the desk cancels hires, and the insurer keeps the record for the claim.

These costs grow with every extra model, so the split needs a reason as good as this one: different people, different meanings, and a fault that came from sharing. If one person ran the whole store, with one idea of what a costume is, the spreadsheet's only mistake would have been the column.

The usual name for such a region, in which a word has exactly one meaning, is a *bounded context*. It comes from Eric Evans's work on domain-driven design. When two teams argue about what a "customer" or an "order" really is, they are often both right, and standing in two different ones.

## Three coach companies and one board

Sometimes the other side of the line is owned by people who have never heard of you.

A coach station shows the next departures on a board in the hall. Three companies run coaches from it, and each sends its times in a form of its own. The names and the formats are invented. If you have worked with other people's data, they will look familiar.

```text
North Coast     0935;Port Ellis;B4;L12
                0950;Upper Marle;B1;O
                1005;St Bride's Quay;B4;X

Vale            {"services": [
                  {"dep": "2026-03-14T09:40", "dest": "Harrow Vale", "stand": 2, "exp": "2026-03-14T09:39"},
                  {"dep": "2026-03-14T10:10", "dest": "Port Ellis",  "stand": 4, "exp": null}]}

Pilgrim         09:45ST BRIDE'S QUAY B2  5
                10:00UPPER  MARLE    B2  CNL
                10:15PORT ELIS       B2
```

`L12` means twelve minutes late. Vale does not say late, it says when the coach is expected, and `null` means that it is cancelled. Vale's stand 4 is the station's bay C4. Pilgrim writes in capitals and in fixed columns, and this morning somebody there has misspelt Port Ellis.

The tempting design is a `Departure` with room for everything: `status_code`, `exp`, `stand`, `bay`. Then the board asks `if company == "vale"` before it can print a line, and so does the loudspeaker, and so does the page on the website. A stranger's vocabulary has moved in.

So decide first what the *station* means by a departure, in the station's words, and let each company have a small reader that turns its form into ours.

### Python
```python
import json
import re


@dataclass(frozen=True)
class Departure:
    """One line of the board, in the coach station's own words."""
    due: int                 # minutes after midnight, as in the timetable
    to: str
    bay: str
    late: int = 0            # minutes
    cancelled: bool = False


@dataclass(frozen=True)
class Unreadable:
    raw: str
    why: str


PLACES = {name.lower(): name for name in ("Port Ellis", "St Bride's Quay", "Upper Marle", "Harrow Vale")}


def clock(text):
    """'0935' or '09:35' becomes 575."""
    found = re.fullmatch(r"([01][0-9]|2[0-3]):?([0-5][0-9])", text)
    if found is None:
        raise ValueError(f"not a time: {text!r}")
    return int(found[1]) * 60 + int(found[2])


def place(text):
    name = PLACES.get(" ".join(text.lower().split()))
    if name is None:
        raise ValueError(f"unknown place: {text.strip()!r}")
    return name


def bay_name(text):
    if not re.fullmatch(r"[A-Z][0-9]+", text):
        raise ValueError(f"not a bay: {text!r}")
    return text


def count(text):
    """int(' 12 ') and int('1_2') are both 12 to Python, so other people's text is checked first."""
    if not re.fullmatch(r"[0-9]+", text):
        raise ValueError(f"not a whole number: {text!r}")
    return int(text)


def read_each(items, read):
    """Reads what can be read. One bad item costs one line of the board and never the whole feed."""
    result = []
    for item in items:
        try:
            result.append(read(item))
        except (ValueError, KeyError, TypeError) as trouble:
            result.append(Unreadable(str(item), f"{type(trouble).__name__}: {trouble}"))
    return result


def read_north_coast(text):
    """Semicolons, and a status letter: O on time, L and minutes for late, X cancelled."""
    def read(line):
        due, to, bay, status = line.split(";")
        if not re.fullmatch(r"O|X|L[0-9]+", status):
            raise ValueError(f"unknown status: {status!r}")
        late = count(status[1:]) if status[0] == "L" else 0
        return Departure(clock(due), place(to), bay_name(bay), late, status == "X")
    return read_each(text.splitlines(), read)


def read_vale(text):
    """JSON with an expected time. No expected time means cancelled. They number their stands in row C."""
    def read(service):
        due, expected = clock(service["dep"][11:16]), service["exp"]
        ahead = 0 if expected is None else (clock(expected[11:16]) - due + 720) % 1440 - 720
        return Departure(due, place(service["dest"]), f"C{count(str(service['stand']))}", max(0, ahead), expected is None)
    try:
        services = json.loads(text)["services"]
        if not isinstance(services, list):
            raise ValueError("no list of services")
    except (ValueError, KeyError, TypeError) as trouble:
        return [Unreadable(text[:60], f"{type(trouble).__name__}: {trouble}")]
    return read_each(services, read)


def read_pilgrim(text):
    """Fixed columns: time, place in capitals, bay, then CNL or the minutes of delay."""
    def read(line):
        status = line[25:].strip()
        return Departure(clock(line[:5]), place(line[5:21]), bay_name(line[21:25].strip()),
                         0 if status in ("", "CNL") else count(status), status == "CNL")
    return read_each(text.splitlines(), read)
```

### TypeScript
```typescript
type Departure = Readonly<{
  // One line of the board, in the coach station's own words.
  due: number; // minutes after midnight, as in the timetable
  to: string;
  bay: string;
  late: number; // minutes
  cancelled: boolean;
}>;

type Unreadable = Readonly<{ raw: string; why: string }>;
type Heard = Departure | Unreadable;

const PLACES = new Map(
  ["Port Ellis", "St Bride's Quay", "Upper Marle", "Harrow Vale"].map((name) => [name.toLowerCase(), name]),
);

function clock(text: string): number {
  // "0935" or "09:35" becomes 575.
  const found = /^([01]\d|2[0-3]):?([0-5]\d)$/.exec(text);
  if (found === null) throw new Error(`not a time: ${text}`);
  return Number(found[1]) * 60 + Number(found[2]);
}

function place(text: string): string {
  const name = PLACES.get(text.toLowerCase().trim().replace(/\s+/g, " "));
  if (name === undefined) throw new Error(`unknown place: ${text.trim()}`);
  return name;
}

function bayName(text: string): string {
  if (!/^[A-Z]\d+$/.test(text)) throw new Error(`not a bay: ${text}`);
  return text;
}

function count(text: string): number {
  // Number("") is 0 and Number("12 min") is NaN, so neither can be trusted with other people's text.
  if (!/^\d+$/.test(text)) throw new Error(`not a whole number: ${text}`);
  return Number(text);
}

function readEach<T>(items: readonly T[], read: (item: T) => Departure): Heard[] {
  // Reads what can be read. One bad item costs one line of the board and never the whole feed.
  return items.map((item) => {
    try {
      return read(item);
    } catch (trouble) {
      return { raw: typeof item === "string" ? item : JSON.stringify(item), why: String(trouble) };
    }
  });
}

const linesOf = (text: string): string[] => text.split("\n").filter((line) => line !== "");

function readNorthCoast(text: string): Heard[] {
  // Semicolons, and a status letter: O on time, L and minutes for late, X cancelled.
  return readEach(linesOf(text), (line) => {
    const [due = "", to = "", bay = "", status = "", ...rest] = line.split(";");
    if (rest.length > 0 || !/^(O|X|L\d+)$/.test(status)) throw new Error(`cannot read: ${line}`);
    const late = status.startsWith("L") ? count(status.slice(1)) : 0;
    return { due: clock(due), to: place(to), bay: bayName(bay), late, cancelled: status === "X" };
  });
}

type ValeService = Readonly<{ dep: string; dest: string; stand: number; exp: string | null }>;

function readVale(text: string): Heard[] {
  // JSON with an expected time. No expected time means cancelled. They number their stands in row C.
  let services: ValeService[];
  try {
    services = JSON.parse(text).services;
    if (!Array.isArray(services)) throw new Error("no list of services");
  } catch (trouble) {
    return [{ raw: text.slice(0, 60), why: String(trouble) }];
  }
  return readEach(services, ({ dep, dest, stand, exp }) => {
    if (exp === undefined) throw new Error("no expected time");
    const due = clock(dep.slice(11, 16));
    const ahead = exp === null ? 0 : ((clock(exp.slice(11, 16)) - due + 720 + 1440) % 1440) - 720;
    return { due, to: place(dest), bay: `C${count(String(stand))}`, late: Math.max(0, ahead), cancelled: exp === null };
  });
}

function readPilgrim(text: string): Heard[] {
  // Fixed columns: time, place in capitals, bay, then CNL or the minutes of delay.
  return readEach(linesOf(text), (line) => {
    const status = line.slice(25).trim();
    const late = status === "" || status === "CNL" ? 0 : count(status);
    const [due, to, bay] = [clock(line.slice(0, 5)), place(line.slice(5, 21)), bayName(line.slice(21, 25).trim())];
    return { due, to, bay, late, cancelled: status === "CNL" };
  });
}

const hhmm = (minute: number): string =>
  [Math.floor(minute / 60) % 24, minute % 60].map((n) => String(n).padStart(2, "0")).join(":");

function board(items: readonly Heard[], now: number, size = 6): string[] {
  // The next departures, soonest first. Knows times, places and bays, and no coach company.
  return items
    .filter((item): item is Departure => "due" in item && item.due + item.late >= now)
    .sort((a, b) => a.due - b.due || a.to.localeCompare(b.to))
    .slice(0, size)
    .map((d) => {
      const note = d.cancelled ? "cancelled" : d.late > 0 ? `expected ${hhmm(d.due + d.late)}` : "";
      return `${hhmm(d.due)}  ${d.to.padEnd(18)}${d.bay.padEnd(4)}${note}`.trimEnd();
    });
}
```

### Details that belong to one company

Each of these is a fact about a single company, and each would otherwise have ended up on the board.

*A coach that is early.* Vale's 09:40 is expected at 09:39. "Expected minus due" is −1, and written carelessly as minutes of the day, that is 1,439. The board would have announced a coach 23 hours and 59 minutes late. The reader measures the difference to the nearest side of midnight, and then treats early as on time, because at this station no coach leaves before its hour.

*A status nobody has seen before.* North Coast's three letters are checked against a list, and an unknown one makes the line unreadable. The other choice, to treat everything unknown as "on time", turns the company's next invention into a lie on your board.

*Names.* `PLACES` holds the station's spelling. The first idea for Pilgrim's capitals was to let the language fix them. Python's `"ST BRIDE'S QUAY".title()` gives `St Bride'S Quay`, and no library will ever know that the harbour is spelt Quay and not Kay.

### One bad line

`PORT ELIS` is not a place. What should happen? If the reader raised an error, Pilgrim's three coaches would vanish from the board because of one of them. If it returned what it could read and kept quiet, a coach would vanish and nobody would know. `read_each` does neither. An unreadable line becomes a value of its own, with the reason, and travels next to the good ones.

```python
def board(items, now, size=6):
    """The next departures, soonest first. Knows times, places and bays, and no coach company."""
    coming = [d for d in items if isinstance(d, Departure) and d.due + d.late >= now]
    lines = []
    for d in sorted(coming, key=lambda d: (d.due, d.to))[:size]:
        note = "cancelled" if d.cancelled else f"expected {hhmm(d.due + d.late)}" if d.late else ""
        lines.append(f"{hhmm(d.due)}  {d.to:<18}{d.bay:<4}{note}".rstrip())
    return lines


def hhmm(minute):
    return f"{minute // 60 % 24:02d}:{minute % 60:02d}"
```

```text
09:35  Port Ellis        B4  expected 09:47
09:40  Harrow Vale       C2
09:45  St Bride's Quay   B2  expected 09:50
09:50  Upper Marle       B1
10:00  Upper Marle       B2  cancelled
10:05  St Bride's Quay   B4  cancelled

unreadable, for the office:  10:15PORT ELIS       B2      ValueError: unknown place: 'PORT ELIS'
```

![Three raw lines in three formats on the left, each passing through its own reader and coming out as the same five fields, due, to, bay, late, cancelled; a fourth line leaves by a side door marked unreadable](02-coach-feeds.svg)
<p align="center">Figure 12: the readers are the only place where a company's habits are known</p>

The board has no idea that companies exist. It would be the same if there were nine.

This kind of adapter is sometimes called an *anti-corruption layer*, again a term of Eric Evans's: a piece of code whose task is to keep somebody else's model from leaking into yours. It differs from the workshop's adapters in who sets the terms. The workshop's port was cut to the workshop's needs, and an adapter could be told to keep a promise. A coach company promises nothing. It will change its format on a Friday, and the best you can do is to notice on Friday.

Three habits help you to notice. Keep a saved file of real messages from each company and run the reader on it in every build. Count the unreadable lines by company and raise an alarm when the share jumps, because one misspelt harbour is an accident and forty bad lines are a new format. And show the age of what you have. If Vale has sent nothing since 09:12, the board should say so next to Vale's coaches; a time that was right an hour ago looks exactly like one that is right now.

### Does it hold?

A reader's one duty is never to throw, whatever arrives, and never to let nonsense through. A test can try: take good messages, damage them at random by changing, deleting or inserting one to three characters, and look at what comes out.

```text
20,000 damaged messages     errors raised: 0
                            departures with an impossible time, an unknown place or an odd bay: 0
```

The test paid for itself before this chapter was finished. When both versions were given the same damaged messages, they disagreed about one with a lost line break, `0935;Port Ellis;B4;L120950;Upper Marle;B1;O`. Python refuses to unpack seven fields into four names. JavaScript took the first four and ignored the others. It had read a coach that was 120,950 minutes late, and its board said "expected 09:25", ten minutes before the coach was due. That is why the TypeScript reader now asks for the `rest`.

A test like this covers the shape of a message and not its truth. A `0935` damaged into `0936` is still a perfectly good time. No reader can catch that, and it is worth telling the station so.

## Drawing the lines before there is any code

The workshop had a script to take apart. Often you have only a conversation. Here is one way to get from the first to a drawing with lines in it, on a page of notes from a small observatory that opens its dome to the public on Friday evenings.

1. An evening has 24 places. School groups may take at most 16 of them.
2. If the forecast at noon says more than 70% cloud, the evening is called off, and everyone who has booked is told.
3. The astronomer picks the objects to look at, from those that stand high enough at nine o'clock.
4. Each evening needs two volunteers, one of whom can open the dome.
5. Volunteers say which Fridays they can manage. Nobody does more than two in a month.
6. Children under eight come free.
7. The website shows free places. It is run by the university's web office.
8. Visitors get a reminder on Thursday with what they will see.

**Put a person beside every sentence.** Not the person who said it: the one who would *change* it. Sentences 1, 6 and 8 belong to Ines, who looks after visitors. Sentence 3 is the astronomer's. Sentences 4 and 5 are Tom's, who has the volunteers. Sentence 7 is the web office's.

Sentence 2 is the interesting one. Seventy per cent is the astronomer's number, telling people is Ines's job, and the forecast comes from a weather service that has never heard of either. One sentence, three owners. That is typical of the sentence with "if" in it, and a sign that it will become a use case that ties parts together, like `close` in the job book.

**Collect the sentences into parts.** Visits (places, prices, groups), Sky (which objects, is it clear enough), Rota (volunteers and the dome). Then the machinery, none of which was in the notes under that name: the weather service, the mail, the website, something to store it all in.

**Write down what crosses.** This step does most of the work, and people skip it.

| From | To | What is said |
| --- | --- | --- |
| "call off?" at noon | Sky | is this forecast good enough? |
| | Visits | whom do I tell? |
| | mail | tell them |
| Thursday's reminder | Visits | who is coming? |
| | Sky | what will they see? |
| website | Visits | how many places are free? |
| Visits | Rota | nothing |

The last row is a discovery. Can an evening take bookings when nobody can open the dome? The notes do not say. As drawn, Visits and Rota have nothing to do with each other, and 24 people will one day stand in front of a locked door. This is what the drawing is for: it cannot tell you the answer, but it shows you a question before there is any code to change.

(Ines's answer was that bookings open six weeks ahead and the rota is made four weeks ahead, so an evening without a key-holder must be *shown to Tom*, and must not stop bookings. So the arrow points the other way. Rota asks Visits which evenings have visitors, and nags.)

**Replay a year.** Invent ten requests, one or two for each person, and point at the part that would change. The astronomer wants the forecast at three o'clock: the timer, and nothing else. Ines wants a waiting list: Visits. Tom wants to swap two volunteers by telephone: Rota. The university replaces its website: an adapter. A second dome is built, with its own evenings: everything. The last answer looks alarming and is fine. A second dome is a rare event, it changes what the place *is*, and nobody designs for all of those. If the requests that touch everything are the rare ones, stop drawing and start writing.

Doing this takes about an hour with two people and a sheet of paper. Its product is less the drawing than the three or four questions that nobody had thought to ask.

## Refactoring the swimming club's Sunday letters

New programs are where you get to draw lines. Most lines have to be found in programs that already run. This one belongs to a swimming club, and every Sunday evening it writes to the members whose fee is overdue. The treasurer wants something small: a list of who would get a letter, *before* the letters go.

```python
import smtplib
from datetime import date


def sunday_letters(path):
    """Runs every Sunday evening. Written in an afternoon, four years ago."""
    db = sqlite3.connect(path)
    post = smtplib.SMTP("localhost")
    for who, name, email, paid_until, written_on in db.execute(
            "select id, name, email, paid_until, written_on from members order by id").fetchall():
        if paid_until >= date.today().isoformat():
            continue
        late = (date.today() - date.fromisoformat(paid_until)).days
        if late < 7:
            continue
        if written_on and (date.today() - date.fromisoformat(written_on)).days < 14:
            continue
        if late > 60:
            text = f"Subject: Your lane place\n\n{name}, your fee is {late} days late. We will give your place away on Friday."
        else:
            text = f"Subject: Your club fee\n\n{name}, your fee ran out on {paid_until}. Please pay at the desk."
        post.sendmail("office@lanes.example", email, text)
        db.execute("update members set written_on = ? where id = ?", (date.today().isoformat(), who))
        db.commit()
    post.quit()
```

There is no such list, because nothing in the program knows it. The function finds one member, writes to her, notes it, and goes on to the next. Deciding and doing are plaited together so tightly that you cannot have the first without the second.

You also cannot run it to see what it does. It opens a file by name, wants a mail server on this machine, and asks the computer for the date in four places. Every trial run would write to real people. So the usual advice, "first cover it with tests", has a step missing before it.

### Step 1: make a gap that a test can reach into

The first change is made without any tests, so it has to be one that can hardly go wrong. Everything the function takes from the world becomes a parameter.

```text
- def sunday_letters(path):
-     db = sqlite3.connect(path)
-     post = smtplib.SMTP("localhost")
-     post.quit()
+ def letters_with(db, post, today):

  and `date.today()` becomes `today` in its four places

+ def sunday_letters(path):
+     post = smtplib.SMTP("localhost")
+     letters_with(sqlite3.connect(path), post, date.today())
+     post.quit()
```

No line inside the loop moves. A place where you can alter what a program does without editing it there is called a *seam*, a word from Michael Feathers's book on working with legacy code, and all three new parameters are seams.

One behaviour did change, and it is better to say so than to be found out: the old version read the clock again for each member, so a run that crossed midnight used two dates. The new one uses the date on which it began.

### Step 2: write down everything it does

With a function that only calculates, the output is the return value. This one returns nothing. Its output is *what it does to the world*: letters, in an order, and rows in a table. So record that.

```python
from datetime import timedelta

SUNDAY = date(2026, 6, 14)


def club():
    """Forty-five invented members: every pairing of nine payment dates and five letter dates."""
    ago = lambda days: None if days is None else (SUNDAY - timedelta(days)).isoformat()
    dates = [(ago(paid), ago(written)) for paid in (-1, 0, 1, 6, 7, 8, 60, 61, 400) for written in (None, 1, 13, 14, 15)]
    return [(n, f"Member {n}", f"m{n}@lanes.example", *pair) for n, pair in enumerate(dates, 1)]


def what_happened(run, post_dies_at=None):
    """Runs one version on the club and writes down its effects: the letters, then the saved register."""
    db = sqlite3.connect(":memory:")
    db.execute("create table members (id integer primary key, name text, email text, paid_until text, written_on text)")
    db.executemany("insert into members values (?, ?, ?, ?, ?)", club())
    db.commit()
    letters = []

    class Post:
        def sendmail(self, sender, to, text):
            if len(letters) == post_dies_at:
                raise ConnectionError("the mail server went away")
            letters.append((to, text))

    try:
        run(db, Post(), SUNDAY)
    except ConnectionError:
        letters.append("the mail server went away")
    db.rollback()  # whatever was not committed is lost, as it would be in a crash
    return letters, db.execute("select id, written_on from members order by id").fetchall()


def differ_when_post_dies_at(old, new, letters=20):
    """None in the list stands for a run in which the post never dies."""
    return [n for n in (None, *range(letters)) if what_happened(old, n) != what_happened(new, n)]
```

The club has 45 invented members, one for each pairing of nine payment dates with five dates of a last letter. The dates sit on both sides of every number in the function: 6, 7 and 8 days, 13, 14 and 15, 60 and 61. For the old function the record shows fifteen letters and fifteen rows marked.

`post_dies_at` is the part that people leave out. A program with effects has a second specification, which is what it leaves behind when it stops half way. Mail servers do go away. The record therefore covers twenty more runs, in which the post dies at the first letter, at the second, and so on.

### Step 3: pull the decision out, and break something

Now the plait can be undone. Gather the members, decide on all the letters, then act.

```text
members = register.members()
letters = letters_due(members, today)
for letter in letters:
    send(letter)
for letter in letters:
    register.note_letter(letter.member, today)
```

It is tidy, three stages one after another, and in a plain run it gives the same fifteen letters and the same fifteen marks. Then the other runs:

```text
differ_when_post_dies_at(letters_with, three_stages)
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]

post dies at letter 5       old: 5 sent, 5 marked       new: 5 sent, 0 marked
```

If the mail server goes away after five letters and somebody starts the program again, the old version carries on with the sixth member. The new one writes to the first five again. The old function saved after every letter, and whoever wrote it four years ago may have known exactly why. Nothing in the code said so.

The rearrangement was right about the decision and wrong about the doing. *Send, then note* belongs together for each letter, like using a number and keeping the invoice.

![Three strips of small boxes over time. As found, deciding, sending and noting alternate; in step 3 all deciding, then all sending, then all noting; in step 4 all deciding comes first, followed by pairs of send and note. A cross in each marks a mail server that goes away after the second letter](02-sunday-letters.svg)
<p align="center">Figure 13: the decisions can all move to the front, but each letter keeps its note</p>

### Step 4: give the parts their names

```python
@dataclass(frozen=True)
class Member:
    id: int
    name: str
    email: str
    paid_until: date
    written_on: Optional[date]


@dataclass(frozen=True)
class Letter:
    member: int
    to: str
    subject: str
    body: str


def letters_due(members, today):
    """Who gets a letter today, and what it says. Decides; sends nothing and saves nothing."""
    letters = []
    for m in members:
        late = (today - m.paid_until).days
        recently = m.written_on is not None and (today - m.written_on).days < 14
        if late < 7 or recently:
            continue
        if late > 60:
            subject, body = "Your lane place", f"your fee is {late} days late. We will give your place away on Friday."
        else:
            subject, body = "Your club fee", f"your fee ran out on {m.paid_until}. Please pay at the desk."
        letters.append(Letter(m.id, m.email, subject, f"{m.name}, {body}"))
    return letters


class ClubRegister:
    """The members table, read and written in the club's words."""

    def __init__(self, connection):
        self._db = connection

    def members(self):
        rows = self._db.execute("select id, name, email, paid_until, written_on from members order by id").fetchall()
        return [Member(who, name, email, date.fromisoformat(paid), date.fromisoformat(written) if written else None)
                for who, name, email, paid, written in rows]

    def note_letter(self, member, day):
        self._db.execute("update members set written_on = ? where id = ?", (day.isoformat(), member))
        self._db.commit()


def send_letters(register, send, today):
    """Each letter is noted as soon as it has gone, so a failure half way repeats nobody's letter."""
    for letter in letters_due(register.members(), today):
        send(letter)
        register.note_letter(letter.member, today)


def by_post(post):
    """Turns a connection to a mail server into a function that sends one Letter."""
    return lambda letter: post.sendmail(
        "office@lanes.example", letter.to, f"Subject: {letter.subject}\n\n{letter.body}")
```

In TypeScript the two halves look like this. The register is an interface, since a database driver would supply the rest.

```typescript
type Member = Readonly<{ id: number; name: string; email: string; paidUntil: string; writtenOn: string | null }>;
type Letter = Readonly<{ member: number; to: string; subject: string; body: string }>;

const daysBetween = (from: string, to: string): number => (Date.parse(to) - Date.parse(from)) / 86_400_000;

function lettersDue(members: readonly Member[], today: string): Letter[] {
  // Who gets a letter today, and what it says. Decides; sends nothing and saves nothing.
  return members.flatMap((m) => {
    const late = daysBetween(m.paidUntil, today);
    const recently = m.writtenOn !== null && daysBetween(m.writtenOn, today) < 14;
    if (late < 7 || recently) return [];
    const [subject, body] =
      late > 60
        ? ["Your lane place", `your fee is ${late} days late. We will give your place away on Friday.`]
        : ["Your club fee", `your fee ran out on ${m.paidUntil}. Please pay at the desk.`];
    return [{ member: m.id, to: m.email, subject, body: `${m.name}, ${body}` }];
  });
}

interface ClubRegister {
  members(): Promise<Member[]>;
  noteLetter(member: number, day: string): Promise<void>;
}

async function sendLetters(register: ClubRegister, send: (letter: Letter) => Promise<void>, today: string): Promise<void> {
  // Each letter is noted as soon as it has gone, so a failure half way repeats nobody's letter.
  for (const letter of lettersDue(await register.members(), today)) {
    await send(letter);
    await register.noteLetter(letter.member, today);
  }
}
```

```text
differ_when_post_dies_at(letters_with, new version)      []
```

No difference in 21 runs. The rows of the table are turned into `Member` in one place, dates are dates, and SQL is spoken by `ClubRegister` alone. `letters_due` can be called with a list typed by hand.

### Step 5: now do what was asked

```text
for letter in letters_due(register.members(), date.today()):
    print(letter.to, letter.subject)
```

The treasurer has her list. It took two lines, and it is *certain* to be the same list that the letters will use, because it is the same function. Had somebody written the preview as a second query, with its own idea of "seven days", the club would have joined the workshop's page and its private copy of the tax.

A question has also become visible, which the old code answered without being asked. If the program dies after a letter is sent and before it is noted, that one member hears twice. Swap the two lines, and in the same accident she never hears at all. For a reminder, twice is better. For a letter that says "your place has been given away", you might think differently. There is no third order that avoids both, so somebody should choose, and the two lines in `send_letters` are now the place to look.

| Step | Moved | Checked by | Found |
| --- | --- | --- | --- |
| 1 | everything from outside became a parameter | reading; the change was mechanical | the clock was read more than once |
| 2 | nothing | | fifteen letters, and what a crash leaves behind |
| 3 | deciding came first, then sending, then noting | plain run, crash runs | fourteen crash runs differ |
| 4 | deciding first, then send and note in pairs | all 21 runs | no difference |
| 5 | the preview was added | | |

Each step was one commit, and after each the program could have gone live that Sunday. That is worth more than speed. If the treasurer had telephoned in the middle of step 3 about something urgent, there would have been a working version to put it into.

### Where to start in something large

The swimming club's program fitted on a page. With two hundred thousand lines and no tests, the same steps work, but you have to choose where to take the first one, and "clean it all up" is a plan that gets cancelled in its second month.

Let the changes choose. A messy part that nobody has touched for three years does no harm. Take the last year of commits, count how often each file was changed, and look at the ten at the top. Then ask of each whether changes to it went wrong or took long. Where both answers are yes, a line will repay you soon.

Then wait for a request. When the next change to one of those files comes, do two things in this order: take the smallest step that makes the change easy, and then make the easy change. The treasurer's preview was worked exactly like that. The line gets drawn because something needed it, and it is paid for by the task that needed it.

With a very old part, it can be better not to cut into it at all. Put a port in front of it, written in the words you wish it used, and an adapter that translates to what it really does. New code talks to the port. Bit by bit, new implementations take over what stands behind it, and some day the old part has no callers left. The coach station's readers were adapters to strangers. Your own program from ten years ago is a stranger too.

## What leaks through a line

A line between two parts can look perfect in a diagram while something seeps through it. Four leaks come up again and again. None of them shows in the names of the methods.

### A list that both sides hold

```text
class Register:
    def members(self):
        return self._members              # the very list it keeps

names = register.members()
names.sort(key=lambda m: m.name)          # the page sorts, to look nice
first_to_join = register.members()[0]     # elsewhere: now whoever comes first in the alphabet
```

The page changed something that belongs to the register, without calling a single method that changes anything. Whoever returns a list must decide whether it is a *view* or a *gift*. Give a copy, or something that cannot be changed: a tuple in Python, a `readonly` array type in TypeScript, bearing in mind that `readonly` is checked by the compiler only and that a cast gets round it. All the listings in this chapter hand out tuples and new lists for that reason. It costs a few microseconds and closes a door through which any part of a program can edit any other.

### Rows that have not arrived yet

This store returns a generator, so that a long list need not be held in memory.

```text
def rows(path):
    db = sqlite3.connect(path)
    result = (row[0] for row in db.execute("select number from book"))
    db.close()
    return result

list(rows("book.db"))      sqlite3.ProgrammingError: Cannot operate on a closed database.
```

The function has finished and nothing has been read. The work happens later, on the other side of the line, when the connection is gone. Leaving the connection open cures the error and is worse: the page now holds a database connection for as long as it takes to draw itself, and an error in the database surfaces in the middle of the page, far from anyone who knows what to do about it. Let the store finish its work before it returns, or hand over pages of a hundred rows. If you do want to pass a stream across a line, say so in the port, and say who closes it.

### Somebody else's exceptions

The workshop's first adapter turned `sqlite3.IntegrityError` into words about invoices. The ones that get through are those that nobody has seen yet. A good moment to look for them is when you write the contract for a port: list everything that may come out, results and errors, and let the adapter turn all the rest into one of those or into a plain "this is a bug". When you do translate, keep the original attached, with `from` in Python and `cause` in TypeScript. The rules should not have to read the technology's message. The person on call at three in the morning will want to.

### Round trips

The last leak is time. It has a story to it, which is invented like the others.

**Monday 1 March, 09:10.** The workshop has read its invoices from the hosted service since the weekend. A clerk opens the list of last year's invoices, and it takes seventeen seconds. Before the move nobody could have said how long it took.

**09:30.** The service is suspected. Its status page is green, and one invoice arrives in 35 milliseconds, which is what was promised.

**10:15.** Somebody counts requests instead of timing them. The list makes 480.

**What was true.** The page asks for each invoice by its number, one call of `get` after another. It has always done so. With a file on the same machine an invoice took a fraction of a tenth of a millisecond, and 480 of them were gone in the blink of an eye. At 35 milliseconds each, 480 take 16.8 seconds. Nothing about the page or the service was wrong. The port was cut for a neighbour, and the neighbour had moved to another town.

![Two rows of requests on a time axis: above, 480 thin bars one after another filling 16.8 seconds; below, five wider bars for pages of a hundred invoices ending after 0.4 seconds](02-round-trips.svg)
<p align="center">Figure 14: the same invoices, asked for one at a time and by the hundred; an invoice takes 35 ms and a page of a hundred 80 ms in this example</p>

**The fix.** Not a cache, and not 480 requests at once. The page wanted *the invoices of a year*, and the port had no way to say it. A method `issued_between(first, last)` says it, and each adapter answers in its own way: one query for the database, five pages of a hundred for the service, 0.4 seconds in all.

**What changed afterwards.** `CountingBook`, a wrapper which counts calls, went into the tests of every page, with a limit: no page may ask more than ten questions. Times differ from one machine to another. The number of questions does not, and a test can hold on to it.

An interface that hides *where* the data is cannot also hide *how far away* it is. When you draw a line that a network may one day run along, count how often it is crossed for one thing that a user does, and make the questions as large as the user's.

### Who may see what

So far a line has limited what one part can *do* to another. It also decides what each part gets to *know*, and with other people's names and addresses that is no longer only a matter of tidiness.

The workshop begins to have its invoices printed and posted by a company in the next town. The quick way is to send them the `IssuedInvoice`. It contains what every customer had done and what they paid for it. The printer needs four things: a number, a name with an address, and a page. So the port says that, `post(number, address, page)`, and nothing else can go through it by accident. This is interface segregation again, applied to data. The habit to break is passing the big object because it is at hand.

Three places deserve a second look, since they are lines that nobody drew.

*Messages about errors.* `Unreadable` in the coach station keeps the raw line, which is right for a timetable. The same class in a program that reads a hospital's appointments would write patients' names into the log every time a line is damaged. Keep the line's number and the reason, and leave the content where it was.

*Logs of requests.* An adapter that records every request "for debugging" has built a second copy of the customer list, without the locks of the first.

*Hidden buttons.* "Only the owner may cancel an invoice" is a rule. If the page enforces it by not showing the button, anybody who can send a request can cancel invoices. The page may hide the button out of politeness. The refusal belongs in the rules, which therefore have to be told who is asking: `cancel(number, by)`. The rules do not check a password, though. *Who is this?* is answered at the outer edge by the adapter that knows about sessions and tokens, and *may she?* is answered inside.

## Changing a port that others use

Within one program, a port can be changed in an afternoon: edit the interface, and the type checker or the tests lead you to everybody who uses it. That stops being true when the other side belongs to another team, or is already installed on somebody's telephone. Then the two sides cannot change at the same moment, and any plan that needs them to will fail for some minutes or some months.

The way through has three steps and is usually called *expand and contract*, or *parallel change*. Take the workshop's `notify(customer, message)`, which by now has four callers in three programs, and has to learn a language.

| Step | The port | The callers | What works meanwhile |
| --- | --- | --- | --- |
| Expand | `notify(customer, message)` stays; `notify_in(customer, message, language)` is added, and the old one calls it with English | untouched | everything |
| Move | both | one after another, each in its own release | everything |
| Contract | the old one is removed | nobody calls it any more | everything |

Each row can be released by itself and undone by itself. The danger is the third. "Nobody calls it any more" is a claim about programs you may not have in front of you, so let the old method count its calls, and remove it when the count has been zero for longer than the rarest job takes to come round. A yearly report has caught out many a tidy team.

What counts as a change that needs all this? Adding a method hurts callers never, and hurts everyone who *implements* the port at once. Adding an optional field to a result is safe if readers ignore what they do not know, and fatal if they are strict. Being pickier about what you accept hurts callers. Being vaguer about what you return, for instance by letting `total` be missing, hurts them too, and it is the change that slips through most easily, because no signature moves. A port is a promise in two directions: you may always ask for *less* and give *more*.

A test can protect the callers here as well. Each caller writes down the few things that it relies on, as a small test that runs against the provider's code: "`notify` accepts a message of 160 characters", "an unknown customer raises `LookupError`". The provider runs all of them before every release. These are called *consumer-driven contract tests*. They answer the question "who would be hurt if I changed this?" before anybody is, and they show the provider which parts of a generous interface nobody has ever used.

## Lines a machine can check

A line that only exists in people's heads will be crossed on a Thursday afternoon by somebody in a hurry. Two small tools help. One tells you when a line has been crossed. The other suggests that a line is in the wrong place.

### Who imports whom

In Python, using another module leaves a trace that no one can avoid: an `import`. Write down which imports are allowed, and compare.

```python
def imports_of(source):
    """The top-level names of the modules that a piece of Python source imports."""
    names = set()
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Import):
            names |= {alias.name.split(".")[0] for alias in node.names}
        elif isinstance(node, ast.ImportFrom) and node.module:
            names.add(node.module.split(".")[0])
    return names


def broken_rules(sources, allowed):
    """Every import of one of our own modules that the table does not allow."""
    return sorted(f"{module} imports {used}" for module, source in sources.items()
                  for used in imports_of(source) & sources.keys() if used not in allowed[module])


def find_cycle(sources):
    """A list of modules that import each other in a ring, or None."""
    done, path = set(), []

    def visit(module):
        if module in path:
            return path[path.index(module):] + [module]
        if module in done:
            return None
        path.append(module)
        for used in sorted(imports_of(sources[module]) & sources.keys()):
            ring = visit(used)
            if ring:
                return ring
        path.pop()
        done.add(module)
        return None

    return next((ring for ring in map(visit, sorted(sources)) if ring), None)


WORKSHOP = {
    "rules": "from dataclasses import dataclass\nfrom typing import Protocol",
    "page": "from rules import IssuedInvoice",
    "sqlite_book": "import sqlite3\nfrom rules import AlreadyIssued, IssuedInvoice",
    "ledger_book": "import json\nfrom rules import AlreadyIssued, IssuedInvoice",
    "reminders": "from rules import IssuedInvoice",
    "main": "import rules, page, reminders\nfrom sqlite_book import SqliteBook\nfrom ledger_book import LedgerBook",
}
ALLOWED = {"rules": set(), "page": {"rules"}, "sqlite_book": {"rules"}, "ledger_book": {"rules"},
           "reminders": {"rules"}, "main": set(WORKSHOP)}
```

```text
broken_rules(WORKSHOP, ALLOWED)      []
find_cycle(WORKSHOP)                 None
```

Now it is that Thursday. Somebody needs the last invoice number inside the rules, and writes an import *inside a function*, because the same import at the top of the file caused an error.

```text
broken_rules(...)      ['rules imports sqlite_book']
find_cycle(...)        ['rules', 'sqlite_book', 'rules']
```

![Six modules with arrows for their imports, all pointing towards rules at the top, and one new arrow in the accent colour from rules back to sqlite_book, which closes a ring](02-import-ring.svg)
<p align="center">Figure 15: one import in the wrong direction, and the two modules can no longer be tested, moved or understood apart</p>

The error at the top of the file was the ring announcing itself, and moving the import into a function only silenced it. `ast.walk` looks inside functions as well, so the tool is not fooled. It takes milliseconds, and it belongs in the same place as the tests, where a broken rule stops the build and prints a sentence that says which one. For anything beyond a small program use a finished tool, such as import-linter for Python or dependency-cruiser for JavaScript and TypeScript. They read layers and forbidden pairs from a settings file, and they find rings.

The table `ALLOWED` is short, and it is the most honest architecture document the workshop has. A diagram on a wall shows what somebody intended. This one is compared with the code several times a day.

### What changes together

The second tool reads the past. If two files are changed in the same commit again and again, something connects them, whatever the diagram says. A version control system has kept the evidence for years, and hardly anyone looks at it.

```python
from collections import Counter
from itertools import combinations


def changed_together(log, at_least=3, too_big=6):
    """Reads `git log --name-only --format=format:==`. For each pair of files that changed together
    at least three times: how often, and out of how many changes to the one that changed less."""
    commits = [set(chunk.split()) for chunk in log.split("==\n")]
    commits = [files for files in commits if 0 < len(files) <= too_big]  # a mass rename says nothing
    alone = Counter(name for files in commits for name in files)
    pairs = Counter(pair for files in commits for pair in combinations(sorted(files), 2))
    return sorted(((times / min(alone[a], alone[b]), times, a, b) for (a, b), times in pairs.items()
                   if times >= at_least), reverse=True)
```

I invented forty commits for the workshop's program. The last of the forty reformatted every file at once, so the function leaves it out: a commit that touches everything connects everything.

| Pair | Together | Out of | Share |
| --- | --- | --- | --- |
| `reminders`, `templates` | 5 | 5 | 100% |
| `main`, `settings` | 3 | 3 | 100% |
| `page`, `words_cy` | 9 | 10 | 90% |
| `ledger_book`, `sqlite_book` | 3 | 5 | 60% |

![A triangular grid of nine files against each other; darker cells were changed together more often, the darkest being page with words_cy at nine, while rates with page has only two](02-changed-together.svg)
<p align="center">Figure 16: how often two files were changed in the same commit, in the invented history</p>

A high share is a question and not a finding. Here are the four answers.

`reminders` and `templates` have never once been changed apart. The wording of a reminder and the code that fills it in are one idea in two files. Merge them.

`page` and `words_cy`, the Welsh wording, are changed together because every new line on the page needs a new word. That will stay true. Here the split can be kept and the pain removed: put the words of both languages in one table, so that a missing one shows. Exercise 6 does this.

`main` and `settings` are the composition root and what it reads. Of course they change together, and it does no harm.

`ledger_book` and `sqlite_book` implement one port. The three commits they share are the three times that the port changed. This is the price of a port, visible as a number, and it is worth comparing with the five and eight times that they changed at all.

What is *not* in the list matters most. `rates` and `page`, the accountant's file and the designer's, changed 7 and 14 times and met twice. The line that this chapter began with is holding.

### A review, word for word

Machines find forbidden imports. They do not find a line that is crossed politely, with a parameter. Here is a change that passed every automatic check, and the conversation about it. Dai has added a discount for the workshop's oldest customers.

```text
def render_issued(invoice, width=44, loyal=False):
    ...
    total = invoice.total() * 95 // 100 if loyal else invoice.total()
```

**Mair:** Where does `loyal` come from?
**Dai:** The screen has a tick box. It hands it to the page.
**Mair:** So who else knows that this customer paid five per cent less?
**Dai:** The page does. Oh. The book has the full total.
**Mair:** What does the reminder say, if she doesn't pay?
**Dai:** The full total. She'd get a letter for more than her invoice. I only wanted to avoid touching the tax code.
**Mair:** I can see why, it's the part everyone is careful with. But is the discount before the tax or after it?
**Dai:** I don't know. I took it off the end.
**Mair:** Then that's a question for the accountant, and the answer will tell you where it goes. My guess is that it comes off the jobs, so the tax gets smaller too. Then it's a line on the invoice, "loyalty, minus 5%", and the page doesn't need to know a thing. It prints one more row.
**Dai:** And if I'm the one who decides who is loyal?
**Mair:** Are you?
**Dai:** No. The owner is.

Look at what Mair did. She never said "separation of concerns". She followed the number to the next person who would see it, and asked what they would be told. The reviewer's version of the paper test is to pick one figure in the change and ask *who else has to agree with this?* If the answer is anybody at all, the figure is being worked out in the wrong place.

## From one file to many teams

The same three questions draw lines at every size: what changes together, which way the arrows point, and who joins the pieces.

| Size | Where the lines are | What keeps them in place |
| --- | --- | --- |
| One script | functions | the author's own discipline |
| One program | classes and modules | code review and fast tests |
| Several teams | packages with small public interfaces | build rules and automatic import checks |
| Several services | network APIs | versioned contracts and contract tests |

At the larger sizes, lines tend to erode quietly. Someone in a hurry imports the database module from inside the invoice rules, the tests still pass, and six months later the rules cannot be tested without a database again. A check of the imports on every build, as above, is worth setting up as soon as more than one team shares a code base.

One rule holds at every size: no cycles. If module A imports B and B imports A, neither can change or be tested without the other, so they are really one module pretending to be two. Break a cycle by merging the two, by moving the shared piece into a third module both can depend on, or by inverting one arrow with an interface, exactly as `InvoiceStore` did.

### Folders by kind or by subject

At the size of one program there is a choice that every team makes, often without noticing: what a folder stands for.

```text
by kind                              by subject
  models/     invoice  reminder        invoices/    rules  page  sqlite_book  ledger_book
  views/      invoice  reminder        reminders/   rules  wording  sms  mail
  stores/     invoice  reminder        shared/      money
  services/   invoice  reminder        main
```

Replay requests, as before. "Reminders should offer a payment plan" touches four folders on the left and one on the right. "Every store should retry when the connection drops" is the opposite: one folder on the left, two on the right. Which kind of request do you get more often? In most businesses it is the first, by far. A folder for each subject also gives you something to hand to a new colleague, and one day to a new team.

Inside a subject the arrows are the same as ever: `page` and `sqlite_book` import `rules`. Between subjects, let one use only what the other offers on purpose. `reminders` may ask `invoices` which are unpaid. It may not read their table.

In 1968 Melvin Conway observed that organisations produce designs which copy the way their people communicate. You can read that as a warning, and also as an instruction. If two teams have to agree on every change to a part, no diagram will keep that part whole. Give it to one of them.

## When the lines fail

Even well-drawn lines have failure modes. Here are the common ones, how you notice them, and what to do.

**The save fails after the total is worked out.** `issue` calls `save`, and `save` raises because the service did not answer. `issue` then raises too and returns nothing, which is correct: the caller must not print the page as if the invoice were issued. The harder case, a save that succeeded but whose reply was lost, was the subject of version five.

**The fake and the real store disagree.** `MemoryStore` quietly replaces an invoice saved twice under the same number; `SqliteInvoiceStore` refuses. A test that passes against the fake can therefore fail in production. You notice it when a bug appears that "cannot happen" in tests. The fix is a *contract test*: one set of checks, run against every implementation of a port, that pins down the promises all of them must keep. The next section but one has the workshop's.

**Hidden knowledge creeps back.** Someone adds a quick tax calculation to the page "just for the summary box". Two months later the totals disagree by a cent. You notice it in a customer complaint, or earlier, if a test compares the page's figures with the invoice's. The fix is to delete the copy and read the figure from `Invoice`.

**The composition root grows into a second program.** It starts as ten lines and grows to five hundred, with business decisions hidden among the wiring, such as "use the ledger only for invoices over 1,000 cents". You notice it when tests for business rules need to call the composition root. The fix is to move each decision back into the rules and keep the root to building and joining.

**There are two composition roots.** Also invented, and very common. The screen builds its parts in `main`. A year later somebody writes a nightly job that issues the month's storage charges, and gives it a few lines of its own that build a book. When the move to the hosted service begins, `main` learns about `MovingBook` and `PatientBook`. Nobody thinks of the job. For three weeks its invoices go into the file alone, and it is `differences` that finds them, 31 of them, on the first of the month. The repair takes ten minutes: one function, `build_books(settings)`, called by every program that starts. The way to prevent it is to search for the *names of adapters*. `SqliteBook(` should occur in one place outside the tests.

**An adapter decides.** A third invented case, from the quay. The gauge's cable is old, and now and then it delivers nonsense such as 9,999. The author of its adapter adds a sensible line: ignore every level above 500, since the water has never been that high. Two years later a storm brings it to 512. The adapter discards one reading after another. The rules, which could have woken the village, hear nothing for half an hour and then tell the warden, correctly by their lights, that the gauge has failed. She puts on a coat and goes to look at a cable.

"No level above 500 can be true" is a judgement about water, and it was made in the one place where nobody from the harbour would look for it. The adapter may drop what is not a number. Everything that is one goes to the rules, with a mark such as `doubtful=True` if there is a reason for doubt, and the rules can then do what the adapter could not: compare it with the reading before. A leap from 380 to 9,999 in five minutes is a cable. A climb from 470 to 512 in half an hour is the sea.

**A helper is shared by two parts that only look alike.** This one is told as a timeline, because the delay is the point. It is invented.

| When | What happened |
| --- | --- |
| Week 1 | The page prints no thousands separators yet. A tidy colleague notices that the page and the adapter each have a function turning cents into a decimal number, line for line the same, and merges them. All tests pass |
| Week 6 | The designer asks for thousands separators on the page, and gets them in the shared function |
| Week 6, two days later | The service refuses three invoices with status 400. A clerk enters them by hand |
| Week 8 | Somebody sees that every refused invoice was for a thousand or more |
| Week 8, an hour later | `format_cents` and `to_decimal_string` are separate again, and there is a new test, `test_the_ledger_gets_plain_decimals`, with an amount of 1,234.56 |

The change that broke the program and the change that caused the break were five weeks apart, and each was reasonable to the person who made it. What would have caught it is the question from "The same code, different reasons": who would ask for a change to this? A comment above each function, naming that person, takes one line.

## Too many lines

A village hall is hired out at 18.00 an hour. Somebody who had read a chapter like this one wrote the following.

```text
class HallHireRequest:
    def __init__(self, hours):
        self.hours = hours

class HourlyRateProvider(Protocol):
    def rate(self) -> int: ...

class SettingsHourlyRateProvider:
    def __init__(self, settings):
        self._settings = settings
    def rate(self):
        return self._settings["hall_rate"]

class HallPriceCalculator(Protocol):
    def calculate(self, request, rate) -> int: ...

class DefaultHallPriceCalculator:
    def calculate(self, request, rate):
        return request.hours * rate

class HallPriceService:
    def __init__(self, provider, calculator):
        self._provider, self._calculator = provider, calculator
    def price(self, request):
        return self._calculator.calculate(request, self._provider.rate())

class HallPriceServiceFactory:
    def create(self, settings):
        return HallPriceService(SettingsHourlyRateProvider(settings), DefaultHallPriceCalculator())

class HallPriceController:
    def __init__(self, factory, settings):
        self._service = factory.create(settings)
    def get_price(self, hours):
        return self._service.price(HallHireRequest(hours))
```

Eight classes, 28 lines, and one multiplication. Every principle has been followed to the letter: each class does one thing, interfaces are small, dependencies come in through constructors. What went wrong?

Ask who would telephone. There is one person, the hall's caretaker, and she has one kind of request. When she says "add 20.00 for heating in winter", the change goes through the request, the calculator's interface, the calculator, the service and the controller. That is the shotgun surgery from the beginning of the chapter. The lines run *across* the direction in which this program changes, and not along it.

The word `Default` in a class name is worth stopping at, and so are `Impl`, `Base` and `Manager`. They tend to appear when the author needed a second name for something that exists once.

### Three questions before a line

1. *Is there something on the other side that you do not control, or cannot use in a test?* A database, a network, a clock, a siren. If so, draw the line today.
2. *Do two different people ask for changes to the two sides?* If so, draw it when the second person has asked once.
3. *Could you say what the interface promises without describing the implementation?* If the only description of `HallPriceCalculator` is "it does what `DefaultHallPriceCalculator` does", there is no promise in it.

The hall answers no three times. So:

```text
def hall_price(hours, rate):
    return hours * rate
```

### Taking lines out

Removing a line safely is a refactoring like any other, and it is done from the outside in, with the tests running after each step. Replace an interface that has one implementation by the implementation. Move a method that only forwards into its caller. When a class has a single method left and no memory, let it be a function. In the hall, those three steps applied until nothing changes leave exactly the two lines above.

Expect resistance, some of it your own. A line costs nothing on the day it is drawn and a little on every day after: one more file to open when following a call, and one more name to learn. Those costs never appear in a review, because no single change is to blame for them. A useful habit is to look, once in a while, for ports with one implementation *and* no fake in the tests, and ask what each has done for you in the last year.

It is also cheaper to draw a missing line than to erase a wrong one. A function with three reasons to change can be cut in an afternoon, as the swimming club's was. Eight classes along the wrong lines have callers, tests and defenders.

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

### Sums and products

The arithmetic behind this is worth doing once. Say the accountant's part has 12 cases that matter, the page has 6, each of three books has the same 5 promises to keep, and the asking again has 8. Tested separately, that is

$$12 + 6 + 3 \times 5 + 8 = 41$$

tests. Now suppose there were no lines, and everything could only be tried from the outside. Then a case for the accountant is always also a case for a page, a book and a network, and to cover the combinations you would need

$$12 \times 6 \times 3 \times 8 = 1{,}728$$

without even counting the promises. Nobody writes 1,728 tests. People write forty that go through everything, cover about one combination in forty-three, and believe that the program is well tested because the number looks the same.

The sum is only honest if the parts really do not know about each other. If the page has its own idea of the tax, then the combination of page and tax must be tested as well, and the multiplication sign is back.

### What a port promises, written down

An interface in code shows names and types. Most of what the other side needs to know is not in them. Here is the invoice book's contract in full, as questions that you can ask of any port.

| Question | Every invoice book | Is it checked? |
| --- | --- | --- |
| What if there is nothing there? | `get` returns none; it does not raise | yes |
| Does it come out as it went in? | yes, including amounts of 0 and letters such as é | yes |
| Are figures ever worked out again? | never | yes |
| The same thing twice? | harmless | yes |
| A different thing under the same name? | `AlreadyIssued`, and the first one stays | yes |
| Which errors can come out? | those two, `AlreadyIssued` and `BookUnavailable` | only the first |
| After `add` returns, is it safe? | from a crash of the program, except in `MemoryBook` | no |
| Can two callers use it at once? | yes, each with its own connection | no |
| How long may it take? | `get` up to 200 ms | no |

The last column is the honest one. Five of the promises can be turned into a test that runs in a moment, and they have been.

### Python
```python
def check_book(make_book):
    """What every invoice book promises. Give it a function that makes an empty one."""
    jobs = [Job("French polish, café table", 18_500, 5), Job("Brass hinges", 1, 20), Job("Glue", 0, 20)]
    first, second = draw_up(1, "2026-04-14", "Mrs Pryce", jobs), draw_up(2, "2026-04-14", "Mrs Pryce", jobs[:1])
    odd = replace(first, number=3, taxes=(TaxRow(5, 18_500, 924),))  # a figure that today's rules never give

    book = make_book()
    assert book.get(1) is None, "an unknown number gives None"
    for invoice in (first, second, odd, first):  # the first one again: harmless, or nobody could retry
        book.add(invoice)
    assert (book.get(1), book.get(2)) == (first, second), "what comes out is what went in, to the cent"
    assert book.get(3) == odd, "figures are kept, not worked out again"

    other = draw_up(1, "2026-05-02", "Mr Aldous", jobs[1:])
    try:
        book.add(other)
    except AlreadyIssued:
        pass
    else:
        raise AssertionError("a taken number was accepted for a different invoice")
    assert book.get(1) == first, "a refused invoice leaves the first one alone"
```

### TypeScript
```typescript
async function checkBook(makeBook: () => InvoiceBook): Promise<void> {
  // What every invoice book promises. Give it a function that makes an empty one.
  const jobs: Job[] = [
    { description: "French polish, café table", cents: 18_500, percent: 5 },
    { description: "Brass hinges", cents: 1, percent: 20 },
    { description: "Glue", cents: 0, percent: 20 },
  ];
  const first = drawUp(1, "2026-04-14", "Mrs Pryce", jobs);
  const second = drawUp(2, "2026-04-14", "Mrs Pryce", jobs.slice(0, 1));
  const odd = new IssuedInvoice(3, "2026-04-14", "Mrs Pryce", jobs, [{ percent: 5, base: 18_500, tax: 924 }]);
  const shown = (invoice: IssuedInvoice | null): string => (invoice === null ? "none" : toDocument(invoice));

  const book = makeBook();
  expect((await book.get(1)) === null, "an unknown number gives null");
  for (const invoice of [first, second, odd, first]) await book.add(invoice); // first again: harmless, so one can retry
  expect(shown(await book.get(1)) === shown(first), "what comes out is what went in, to the cent");
  expect(shown(await book.get(2)) === shown(second), "and invoices do not get mixed up");
  expect(shown(await book.get(3)) === shown(odd), "figures are kept, not worked out again");

  let refused = false;
  try {
    await book.add(drawUp(1, "2026-05-02", "Mr Aldous", jobs.slice(1)));
  } catch (trouble) {
    refused = trouble instanceof AlreadyIssued;
  }
  expect(refused, "a taken number is refused with AlreadyIssued");
  expect(shown(await book.get(1)) === shown(first), "a refused invoice leaves the first one alone");
}
```

Give the same function a way to make each of the books, and the fake is held to the same promises as the real ones.

```text
check_book(MemoryBook)
check_book(lambda: SqliteBook(sqlite3.connect(":memory:")))
check_book(lambda: LedgerBook(PretendLedger().request))
```

A test can be tested too: build books that are wrong on purpose, and see which of them it catches.

| A book that | Caught by |
| --- | --- |
| replaces an invoice under the same number | "a taken number was accepted" |
| raises `KeyError` for a taken number | the wrong kind of error comes out |
| gives back jobs as a list and not a tuple | "what comes out is what went in" |
| drops jobs that cost nothing | "what comes out is what went in" |
| saves the jobs and works the tax out when asked | "figures are kept" |
| forgets everything but the last five invoices | nothing: it passes |

The fifth row was not caught at first. Every invoice in the first version of the test had been made by `draw_up`, so a book that quietly recalculated gave the right answers, today. That is why `odd` is there, with a tax of 924 that no rule would produce. The sixth row is still not caught, and now you know it. A contract test keeps out the mistakes that somebody thought of.

### Fakes and mocks

A *fake* is a small working implementation, such as `MemoryBook`. A *mock* is an object that records how it was called, so that the test can check the calls afterwards.

```text
store = Mock()
Billing(store).issue("W-0412", [18500, 6450, 2180], 5)
store.save.assert_called_once_with("W-0412", 28487)
```

Two things make mocks a second choice for a store. A plain `Mock` agrees to everything: misspell `save` as `sav` in the code and in the test, and it passes. (`create_autospec` ties the mock to a real class and refuses unknown names.) And the test repeats *how* the code does its work. Change `issue` to save through a different method with the same result, and the test fails although nothing is wrong. With a fake you ask what is in the store afterwards, and that is all the clerk cares about.

Mocks are at home where the call *is* the result. Whether the siren was switched on is a question about a call. And no fake will tell you that the harbour's real relay needs half a second between two commands: for that, somebody has to stand on the quay, once, with the real box.

## Python and TypeScript, where they differ

*Checking an interface.* A TypeScript `interface` is gone when the program runs, and a Python `Protocol` is not looked at unless you ask. If you do ask, with `@runtime_checkable` and `isinstance`, Python compares names only. A class whose `add` takes no arguments and returns the word "shelf" counts as an invoice book. Neither language will tell you at run time that the wrong thing was plugged in, so let a type checker look at the composition root, which is where the plugging happens.

*A hole in the compiler's net.* TypeScript compares parameters strictly for functions and loosely for *methods*. An adapter whose `add` demands an invoice with a `signature` is accepted for a port whose `add` promises any invoice, and fails when the first one arrives without. Write the member as a property, `add: (invoice: IssuedInvoice) => Promise<void>`, and with `strict` on the compiler refuses it.

*Waiting is part of the interface.* A Python method that returns an invoice and one that returns an awaitable invoice are different ports, and so are `IssuedInvoice` and `Promise<IssuedInvoice>` in TypeScript. If one adapter behind a port has to wait for a network, every caller of the port must wait too, and so must their callers, up to the top. Two consequences follow. Decide early whether a port may ever reach outside the machine, and if it may, make it asynchronous from the start, as the invoice book above is in TypeScript: an adapter that has its answer at once can easily pretend to wait, and the reverse is impossible. And look at what does *not* have to wait. `draw_up`, `on_reading`, `letters_due` and `board` are ordinary functions in both languages, with nothing to await. The more of the program stands on that side, the less the question matters.

*Private.* `private` in TypeScript is a request to the compiler. The field is an ordinary one at run time, so `JSON.stringify(billing)` prints it, and a password that a class kept to itself has ended up in more than one log that way. A `#name` is private when the program runs as well. Python's leading underscore is a convention, which any reader understands and nothing enforces.

*Rings of imports.* Both languages allow two modules to import each other, up to a point. Python stops with `ImportError: cannot import name …` when one needs a name that the other has not yet reached. JavaScript modules stop with `ReferenceError: Cannot access 'Invoice' before initialization`, and only if the name is used while the modules are still loading. So a ring can sleep for a year and wake up when somebody changes the order of two imports. If two modules need only each other's *types*, `import type` in TypeScript disappears before the program runs, and the ring with it. In Python the same effect takes an `if TYPE_CHECKING:` around the import.

*Keeping others out.* A JavaScript package can list its entrances in the `exports` field of `package.json`, and Node then refuses any import that goes round them, with the code `ERR_PACKAGE_PATH_NOT_EXPORTED`. Python has no such lock. Its packages rely on names with an underscore, on `__all__`, and on a tool like the one above.

*Other people's text.* `Number("")` is 0 in JavaScript, and `Number("12 min")` is `NaN`, which then travels through additions without complaint. `int("1_2")` is 12 in Python, and so is `int(" 12 ")`. This is why both versions of the coach readers have a `count` of their own that looks before it converts.

## Alternatives rejected

| Alternative | Why it is tempting | Why it was rejected |
| --- | --- | --- |
| Keep `InvoiceJob` and add comments between the three sections | No new files | Comments do not stop one change breaking another, and the class still cannot be tested without a database |
| Split by technical layer only: a "model", a "view" and a "data" folder for the whole program | Familiar; many frameworks do it | It separates by kind of code, not by reason to change; a tax change can still ripple through all three folders |
| Give `Billing` the full store interface | One interface to maintain | `Billing` would appear to depend on deletion and search; every fake would need a dozen methods |
| Merge `format_cents` and `to_decimal_string` | Removes duplication | They change for different reasons; a page tweak would break the API |
| Let each class read the settings and build its own store | No wiring function | Settings and construction spread everywhere; tests must fake settings files |
| Recalculate an invoice whenever it is shown | No figure is stored twice | The first change to a rule rewrites the past |
| Let the rules open and close a transaction | Any mixture of steps can be made safe | The rules then depend on having a database, and the hosted service has no such thing |
| One `Costume` class with every field | One place to look | Three people overwrite each other, and the class has three meanings |
| One general reader for all coach companies, with settings | A new company needs no code | The settings grow into a small programming language that nobody can test |

## Mock interview: what the radio played

This one goes well. Pauses are left out, and the remarks in italics say what the interviewer is weighing.

**Interviewer:** A small radio station has to keep a record of every piece of music it plays. Design the software.
**Candidate:** Who uses the record?
**Interviewer:** The society that collects royalties for composers wants a report each month. The presenters want to see what was played, so that they don't repeat themselves. And listeners ask on the website: what was that song at ten past eight?
**Candidate:** Three readers. Where does the information come from?
**Interviewer:** Mostly from the player software, which writes a line to a file when a track starts. But the presenters also play records by hand, and live sessions happen.
**Candidate:** And who decides what counts as "played"?
**Interviewer:** Why do you ask?
**Candidate:** If a presenter talks over the last minute, or fades a track after twenty seconds, the society may have a rule about it, and the website probably doesn't care.

*The interviewer had that rule in her notes and was waiting to see whether anyone would find it. The candidate got there by asking what each reader means by the same word.*

**Interviewer:** The society counts a piece from thirty seconds on. It publishes a new form every couple of years.
**Candidate:** Then I'd separate three things. What happened: this track started at 20:09:30 and stopped at 20:12:50. What it means to somebody: a line in the report, a line for the website. And where the news comes from: the player's file, a presenter typing. The first is a record of facts and I'd never change it afterwards. The other two will change all the time.

```text
Played(track, started, ended, source)          a fact, written once

report_for_society(plays, month)   ->  rows    knows the thirty seconds
recently(plays, now, minutes)      ->  lines   for the website
repeats(plays, track, days)        ->  dates   for presenters

readers:  player file -> Played        form -> Played
```

**Interviewer:** Why not drop the plays under thirty seconds when you read the file? You'd store less.
**Candidate:** Because it's the society's rule, and it would be applied before anyone else gets to see the data. If they change it to twenty, I can't get the others back. And a listener who asks about a jingle would be told that nothing was playing.

*A concrete harm for each of two readers, in two sentences. Weaker answers to this question use the word "flexible".*

**Interviewer:** The player's file. What's in it?
**Candidate:** I'd expect a file name or an identifier, and a time. No composer. So the track needs looking up in the station's catalogue. That's another thing I don't own.
**Interviewer:** Correct. And the catalogue is a mess.
**Candidate:** So the reader shouldn't fail because a composer is missing. It records the play with the identifier it saw. The report needs the composer, so the report is where a gap must be visible: "eleven plays, four tracks without a composer". Somebody corrects the catalogue and runs it again.
**Interviewer:** You copy nothing from the catalogue into the play?
**Candidate:** *(thinks)* Good question. If the catalogue is corrected later, I want the correction. If a track is replaced under the same identifier, I don't. I'd ask whether identifiers are ever reused. If they are, I'd copy the title and performer as they were at that moment, and treat the composer as something to look up.

*She does not have a rule for "copy or look up", she has a question that decides it. That is better.*

**Interviewer:** The report has gone out for March. In April somebody finds that a live session was never entered.
**Candidate:** Then March's report as sent is a fact, and I keep it. The play is added, with its true date in March and the date on which it was entered. Whether the society wants a corrected report or an extra line in April is their rule. So I need both dates, when it was played and when we learned of it.
**Interviewer:** How do you test all this without a radio?
**Candidate:** The three functions take a list of plays, so I write lists. Edges first: 29 seconds, 30 seconds, a play across midnight at the end of the month. The file reader gets a saved file from the real player, with a damaged line in it. And there's one test for the whole path: a short file in, a report out.
**Interviewer:** Which month does a play across midnight belong to?
**Candidate:** I don't know. It isn't mine to decide. I'd guess the start time, put it in one place, and ask the society.

*Three times now she has said whose decision something is. An interviewer who has worked with people outside software hears that at once.*

**Interviewer:** Last question. Your colleague proposes one service for each reader, three in all, with a database each.
**Candidate:** What would it solve? The three readers want the same facts and have very different shapes, but they're small functions. I'd keep them as three modules on one store, and make sure that none imports another. If the website gets a hundred thousand listeners on election night, I'd split off that one, because its load is different. It already only depends on `Played`.

*Overall: strong. She drew the main line, between what happened and what it means, within five minutes, and used it to answer nearly everything that came later. A small point against: the form for presenters was mentioned and never came back.*

## Mock interview: labels for the school kitchen

This one starts badly. Watch for the moment at which it turns.

**Interviewer:** A school kitchen cooks for six hundred. Each dish on the counter has a label with its name, its allergens and whether it's vegetarian. They print the labels every morning. Design that.
**Candidate:** Sure. I'll use a clean architecture. So there's a controller layer, a service layer, a repository layer and a domain layer. We'll have a `LabelController`, a `LabelService`, an `ILabelRepository`, a `LabelRepositoryImpl`, and then mappers between the entity, the domain model and the DTO.

*He has drawn seven boxes. None of them would look different if the question had been about train tickets.*

**Interviewer:** Fine. What does `LabelService` do?
**Candidate:** It... contains the business logic for labels.
**Interviewer:** Such as?
**Candidate:** Getting the label from the repository, and mapping it. And returning it to the controller.
**Interviewer:** The kitchen changes supplier on Tuesday, and the new stock cubes contain celery. Which box do I change?

*A concrete change, dropped into the drawing. The interviewer is no longer asking for architecture. She is offering a way out.*

**Candidate:** The label for... the soup. Well, for everything that uses stock cubes. So somebody would edit those labels. In the database.
**Interviewer:** Who would know which?
**Candidate:** The cook, I suppose. She'd have to remember. *(pause)* That's bad, isn't it? If she forgets the gravy, a child could get ill.

*Here it turns. He has stopped looking at his boxes and has started looking at the kitchen.*

**Candidate:** Can I start again? I drew the layers before I knew what was in them. The label isn't a thing that you store. It's worked out. A dish has a recipe, a recipe has ingredients, and an ingredient has allergens. So "contains celery" is an answer and not a field.
**Interviewer:** Go on.
**Candidate:** Who changes what? The cook changes recipes. The person who buys the food changes what an ingredient contains, because she has the packet in her hand. And which allergens must be shown at all, that's an outside rule?
**Interviewer:** There's an official list, and the school adds two of its own.
**Candidate:** So a third person, and that's data as well. Then the look of the label is a fourth thing.

```text
Ingredients:  what each contains, by packet          the buyer
Recipes:      which ingredients go into a dish       the cook
ShownList:    which allergens are printed            the school's nurse

allergens_of(dish) = union over its ingredients, in the order of ShownList
label(dish, allergens) -> text                       whoever designs the label
```

*He now has four parts, each with a person beside it. Compare that with the seven boxes. It is fewer, and each says something about kitchens.*

**Interviewer:** The cook makes the gravy with whatever stock cubes are open.
**Candidate:** So "stock cube" in the recipe isn't one product. There could be two open packets with different contents. Then the recipe says "stock cube", and the buyer says which products are in the kitchen under that name. The label has to show the allergens of *all* of them. If in doubt, warn.
**Interviewer:** What if an ingredient has no information yet?
**Candidate:** It must not come out as "no allergens". An empty list and an unknown one are different. I'd refuse to print the label and say which ingredient is missing. No label means the dish isn't served until someone looks at the packet. That's annoying at half past eleven, and it's the right way round.

*The best answer of the interview, and it rests on the line he drew: unknown is a fact about an ingredient, and it travels up to the label because the label is worked out.*

**Interviewer:** You had an `ILabelRepository`. What happened to it?
**Candidate:** I don't think labels are stored. But I'd keep the *printed* ones, with the date, in case somebody asks in June what a child ate in May. That's a record of what was shown, and it isn't recalculated. So there's a small port, `keep(label, day)`, and one for reading recipes and ingredients. I'd put interfaces at those two places, since I want to test the union without a database. I wouldn't have one for the calculation.
**Interviewer:** And a controller?
**Candidate:** There'll be a screen, so there will be something that takes a click and calls "labels for today". It'll be three lines. I don't mind what it's called.

*He could have defended the first drawing. Instead he can now say why two of the interfaces are there and why the others are not.*

**Interviewer:** How would you know that the lines are right?
**Candidate:** I'd replay changes. New supplier: ingredients only. New dish: recipes only. The official list gets longer: the shown list, plus the buyer has to check every packet for the new one, so all ingredients become "unknown" for it. I hadn't thought of that until now. So contents aren't just a set of allergens. For each allergen it's yes, no or not checked.
**Interviewer:** Nice.

*Result: hire at the junior level, one step below what he had applied for. The note says: "First ten minutes were vocabulary. When given a real change he dropped the drawing without being told to, and from there on found three hazards by himself. Would ask him next time to begin with the change."*

If you catch yourself in the first ten minutes of this interview, the words that turned it are worth having ready: *I drew the layers before I knew what was in them.* No interviewer will hold it against you. What costs marks is explaining what a service layer is to somebody who has asked about celery.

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
Version two is the long answer. In short: a job carries its rate, the accountant's part returns a row for each rate, and the page prints rows where it used to print one line. A store that records only the total does not change. If the interface had returned rows from the beginning, the page would not have changed either, and it is good to say so before the interviewer does.

**Should an invoice be able to save itself?**
`invoice.save()` is convenient, and frameworks that work this way are widely used. The object then holds two reasons to change, and every test of the tax needs something to save to. For a program that is mostly forms over tables, that is a fair trade, because there are few rules to test. Once the rules are the difficult part, keep the invoice ignorant and let a book do the saving.

**Do you need separate classes for the database, the rules and the API?**
Only where the shapes have different owners. Start with one. Split off the API's shape when outsiders begin to rely on it, since you can no longer rename a field at will. Split off the database's when the tables want a form that hurts the rules. Doing all three on the first day, for a class with four fields, is translation without a foreign language.

**What is the difference between layers and ports and adapters?**
Layers are usually drawn from top to bottom, page, rules, database, each using the one below, so the rules rest on the database. Ports and adapters turn that last arrow round: the database is outside, like the page. If a layered program puts the store's interface among the rules, the two are the same design with a different drawing.

**How large should a part be?**
Size is a poor guide. Ask how much somebody has to know before changing it safely. A part of 800 lines that hides one difficult decision behind three methods is a good part. John Ousterhout calls such modules *deep*, and warns against shallow ones, whose interface is nearly as complicated as what they hide. The hall's calculator is as shallow as they come.

**Is a module called `utils` a bad sign?**
It is a sign that something was not given a home. `tax_on` in `utils` is an accountant's rule with no accountant. Look at who uses each function. One user: move it there. Many users and a clear subject, such as money or dates: give it that name. What is left is usually small and harmless.

**Two parts need the same data. Who owns it?**
The one that is entitled to change it. The other asks, or keeps a copy that it knows to be a copy, with the time at which it was made. If both must be able to change it, you have found either two facts sharing a name, as with the costume's status, or a line that should not be there.

**Where does logging go?**
There are two kinds. "The invoice was cancelled by Ines at 14:02" is something the business wants to know, so it belongs to the rules, goes through a port, and has a test. "The ledger answered in 35 ms" is for whoever runs the systems and belongs in the adapter. If you find a logger passed into a function that calculates tax, ask which of the two it is.

**Doesn't an extra interface make the program slower?**
A call through an interface costs nanoseconds, and a query costs thousands of times more. Lines become expensive when they cause *more trips*, as in the story of the 480 requests. Count the crossings and leave the calls alone.

**One program or several services?**
Begin with one program whose modules have clean lines. A service is a line with a network on it, and it adds lost replies, versions and two things to deploy. It can be worth it for a different load, a different team, or a part that must keep working when the rest does not. A line that is wrong inside one program can be moved in a day. Between two services it can take a quarter.

**How would you bring this into a program that has none of it?**
At the next change, in the place where the change is. Make a seam, record what the code does now, including when it is interrupted, pull the decision out, then make the change. Repeat for a year, and the parts that matter will have lines. The parts that nobody touches will not, and they do not need them.

**Where do these ideas come from?**
They are older than most of the languages in use. Larry Constantine worked out coupling and cohesion in the 1960s, and a paper with Wayne Stevens and Glenford Myers made them widely known in 1974. David Parnas argued in 1972 that a program should be divided according to the decisions which each part hides, and not according to the steps of the process. Robert C. Martin gave the principles in this chapter their present names. Alistair Cockburn described the hexagon in 2005. It is worth knowing the order: the arrows and ports are techniques, and the question of what to hide came first.

**The interviewer says: "I'd just put it all in one class."**
Ask what they expect to change. If the answer is "nothing", agree. It is quicker to write and easier to read. If the answer is a list, walk through it aloud with one class and with your parts, and let the list decide. You are being asked whether you can tell when a line is worth drawing, and "always" is the wrong answer.

## Try it

1. A class sends reminders by email. Next month it must also send text messages. Which line would you draw first?
2. List the reasons why a `UserAccount` class in a project you know has changed over the past year.
3. The workshop starts issuing credit notes, which have negative amounts. What goes wrong if they use `tax_on` as it is?
4. A colleague adds `if settings["store"] == "ledger":` inside `Billing.issue`. What would you say in the review?
5. Write an invoice book that keeps one JSON document per line in a text file, and let `check_book` judge it. What does your book do if the program died in the middle of a line?
6. Give the workshop's page a Welsh version without writing the page twice.
7. On the quay, a level alone made a poor alarm. Write a rule that asks where the water will be in half an hour, and compare it with the table.
8. The Captain and the Duke share a sash. Write a function that lists all pairs of costumes that can never be out together. Which of the three models does it belong to?
9. A fourth company joins the coach station and sends sentences: `9.35pm Upper Marle (bay A1) delayed 10 mins`. Write its reader. What else in the program changes?
10. Tables of allowed imports grow stale. Write a function that finds permissions nobody uses. Why does it matter?
11. During the move, should `PatientBook` wrap `MovingBook`, or the other way round? What goes wrong in the other order?
12. Some customers have asked never to be sent reminders. Three colleagues propose three places for the check: in the SQL query of the store, in `Reminders`, and in the function that sends. Which is right, and is one enough?

### A quick round

Say where each of these belongs before you look: rules, page, adapter or composition root. All are requests to the workshop or its neighbours.

| Request | Where | Because |
| --- | --- | --- |
| "Long job descriptions should wrap instead of being cut." | page | no figure changes |
| "Quotes are valid for thirty days." | rules | true on paper; the date is handed in |
| "The service now wants dates as 14/04/2026." | adapter | its spelling, its problem |
| "Use the test account of the service on the training computer." | composition root | which parts are joined, and with what settings |
| "Warn the clerk if an invoice is more than twice the usual." | rules decide, page shows | *usual* is a rule; the colour of the warning is not |
| "The gauge now sends metres." | adapter | the rules go on in centimetres |
| "Sort the hire list by customer." | page | unless somebody acts on the order |
| "Never hire out more than 5,000.00 worth of costumes at once." | the hire desk's rules, asking the insurer's list | a limit on hiring, with a number that somebody else owns |
| "Save the siren's log for five years." | adapter, with a period given by the committee | keeping is machinery; *five* is not |

Two of the nine have two answers, which is about the proportion you will meet at work.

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

**5. A book in a text file.** Appending a line is a simple way to save something, and the file can be read by eye.

### Python
```python
class LinesBook:
    """One invoice on each line of a text file, in the ledger's shape. A line is only ever added."""

    def __init__(self, path):
        self._path = path

    def add(self, invoice):
        kept = self.get(invoice.number)
        if kept is not None:
            if kept != invoice:
                raise AlreadyIssued(f"number {invoice.number} belongs to another invoice")
            return
        with open(self._path, "a", encoding="utf-8") as file:
            file.write(json.dumps(to_ledger(invoice), ensure_ascii=False) + "\n")

    def get(self, number):
        try:
            with open(self._path, encoding="utf-8") as file:
                saved = [json.loads(line) for line in file if line.endswith("\n")]  # a torn last line was never promised
        except FileNotFoundError:
            return None
        return next((from_ledger(doc) for doc in saved if doc["reference"] == str(number)), None)
```

### TypeScript
```typescript
import { appendFileSync, existsSync, readFileSync } from "node:fs";

class LinesBook implements InvoiceBook {
  // One invoice on each line of a text file, in the ledger's shape. A line is only ever added.
  private readonly path: string;

  constructor(path: string) {
    this.path = path;
  }

  async add(invoice: IssuedInvoice): Promise<void> {
    const kept = await this.get(invoice.number);
    if (kept !== null) {
      if (toDocument(kept) === toDocument(invoice)) return;
      throw new AlreadyIssued(`number ${invoice.number} belongs to another invoice`);
    }
    appendFileSync(this.path, `${JSON.stringify(toLedger(invoice))}\n`, "utf8");
  }

  async get(number: number): Promise<IssuedInvoice | null> {
    if (!existsSync(this.path)) return null;
    const lines = readFileSync(this.path, "utf8").split("\n").slice(0, -1); // a torn last line was never promised
    const found = lines.map((line): LedgerDocument => JSON.parse(line)).find((doc) => doc.reference === String(number));
    return found === undefined ? null : fromLedger(found);
  }
}
```

It passes `check_book`. If the program dies while writing, the last line has no line break at its end, so `get` ignores it. That is correct, because `add` never returned and nobody was promised anything. There is one more trap. The *next* `add` would continue on the torn line and spoil both. A sturdier version looks at the last character of the file before appending and cuts off an unfinished line. `check_book` says nothing about any of this. Its promises are about results, and this one is about accidents, like the crash runs of the swimming club.

Every `get` reads the whole file, which is fine for a few thousand invoices and tedious for a million.

**6. The page in Welsh.** The layout stays, and the words become data.

### Python
```python
ENGLISH = {"invoice": "INVOICE", "subtotal": "Subtotal", "tax": "Tax {percent}% on {base}", "total": "Total"}
WELSH = {"invoice": "ANFONEB", "subtotal": "Is-gyfanswm", "tax": "Treth {percent}% ar {base}", "total": "Cyfanswm"}


def render_in(words, invoice, width=44):
    def row(label, cents):
        amount = format_cents(cents)
        return label[: width - len(amount) - 1].ljust(width - len(amount)) + amount

    taxes = [row(words["tax"].format(percent=tax.percent, base=format_cents(tax.base)), tax.tax)
             for tax in invoice.taxes]
    return "\n".join([f"{words['invoice']} W-{invoice.number:04d}  {invoice.issued_on}", invoice.customer, "",
                      *[row(job.description, job.cents) for job in invoice.jobs], "",
                      row(words["subtotal"], invoice.subtotal()), *taxes, row(words["total"], invoice.total())])
```

### TypeScript
```typescript
type Words = Readonly<{
  invoice: string;
  subtotal: string;
  tax: (percent: number, base: string) => string;
  total: string;
}>;

const ENGLISH: Words = {
  invoice: "INVOICE", subtotal: "Subtotal", tax: (percent, base) => `Tax ${percent}% on ${base}`, total: "Total",
};
const WELSH: Words = {
  invoice: "ANFONEB", subtotal: "Is-gyfanswm", tax: (percent, base) => `Treth ${percent}% ar ${base}`, total: "Cyfanswm",
};

function renderIn(words: Words, invoice: IssuedInvoice, width = 44): string {
  const row = (label: string, cents: number): string => {
    const amount = formatCents(cents);
    return label.slice(0, width - amount.length - 1).padEnd(width - amount.length) + amount;
  };
  return [
    `${words.invoice} W-${String(invoice.number).padStart(4, "0")}  ${invoice.issuedOn}`,
    invoice.customer,
    "",
    ...invoice.jobs.map((job) => row(job.description, job.cents)),
    "",
    row(words.subtotal, invoice.subtotal()),
    ...invoice.taxes.map((tax) => row(words.tax(tax.percent, formatCents(tax.base)), tax.tax)),
    row(words.total, invoice.total()),
  ].join("\n");
}
```

```text
ANFONEB W-0461  2026-04-14
Mrs Pryce, Mill Lane

Re-upholster wing chair               240.00
Horsehair and webbing                  73.52
Beeswax polish                         13.87

Is-gyfanswm                           327.39
Treth 5% ar 240.00                     12.00
Treth 20% ar 87.39                     17.48
Cyfanswm                              356.87
```

The tax line shows why a phrase must be one entry, with gaps in it, and not a series of words glued together by the page. Word order is the translator's business. In TypeScript the type `Words` makes a forgotten entry a compile error. In Python a test can compare the keys of the two tables. And the file history will still show both languages changing together, but now in one file. The descriptions of the jobs stay English, because they were typed by a clerk and are part of the record.

**7. Where the water is going.** The memory now holds the last half hour of levels. The rate at which they rose is carried forward for another half hour.

```python
@dataclass(frozen=True)
class RisingWatch:
    recent: tuple = ()       # the last half hour of levels, oldest first
    likely: int = 0          # readings in a row that point to a flood
    sounding: bool = False


def on_reading_rising(edge, watch, level, clear=400, steady=3):
    """Sounds when the water, at the rate of the last half hour, will be over the edge in half an hour."""
    recent = (*watch.recent[-6:], level)            # seven readings, five minutes apart, span thirty minutes
    rise = level - recent[0] if len(recent) == 7 else 0
    likely = watch.likely + 1 if level >= clear and level + max(0, rise) >= edge else 0
    if not watch.sounding and likely >= steady:
        return RisingWatch(recent, likely, True), "sound"
    if watch.sounding and max(recent) < clear:
        return RisingWatch(recent, likely, False), "silence"
    return RisingWatch(recent, likely, watch.sounding), None
```

On the same twenty invented winters, with five floods each:

| Rule | Alarms | Needless | At least 20 minutes' warning, of 5 |
| --- | --- | --- | --- |
| level of 415 | 19 | 14 | 2.6 |
| level of 420 | 8 | 3 | 1.6 |
| rising towards the edge | 7 | 2 | 3.4 |

![A curve of the seven warning levels from 400 to 430, trading needless alarms against floods announced in time; the point for the rising rule lies well above and to the left of the curve](02-warning-levels.svg)
<p align="center">Figure 17: moving the level only slides along the curve; the other rule leaves it</p>

Fewer needless alarms *and* more floods announced in time: a better kind of rule beats a better number. A little over three floods in five is still nothing to be proud of, and on a real quay the wind would have a say. The point for this chapter is where the change went. The box, the siren, the telephone and the tests of all three stay as they are. The core is a different function, and a committee can compare the two on a table before anything is installed.

**8. Costumes that cannot go out together.**

### Python
```python
def cannot_go_out_together(costumes):
    """Pairs of costumes that share at least one garment, with the garments they share."""
    return {(a, b): sorted(set(costumes[a]) & set(costumes[b]))
            for a, b in combinations(sorted(costumes), 2) if set(costumes[a]) & set(costumes[b])}
```

### TypeScript
```typescript
function cannotGoOutTogether(costumes: ReadonlyMap<string, readonly string[]>): Map<string, string[]> {
  // Pairs of costumes that share at least one garment, with the garments they share.
  const names = [...costumes.keys()].sort();
  const pairs = new Map<string, string[]>();
  names.forEach((a, i) =>
    names.slice(i + 1).forEach((b) => {
      const shared = (costumes.get(a) ?? []).filter((tag) => costumes.get(b)?.includes(tag)).sort();
      if (shared.length > 0) pairs.set(`${a} + ${b}`, shared);
    }),
  );
  return pairs;
}
```

It answers a question about hiring, from the hire desk's catalogue, so it belongs to the hire desk. Notice what makes it easy: a costume is a list of tags. In the spreadsheet, with one row for each costume, the sash was invisible, and two hires could promise it on the same evening.

**9. A fourth company.**

### Python
```python
def read_marsh_link(text):
    """Sentences: '9.35pm Upper Marle (bay A1) delayed 10 mins'. No remark means on time."""
    shape = re.compile(r"(1[0-2]|[1-9])\.([0-5][0-9])(am|pm) (.+?) \(bay ([A-Z][0-9]+)\)"
                       r"(?: (cancelled|delayed ([0-9]+) mins?))?")

    def read(line):
        found = shape.fullmatch(line.strip())
        if found is None:
            raise ValueError(f"cannot read: {line!r}")
        hour, minute, half, to, bay, remark, delay = found.groups()
        due = (int(hour) % 12 + (12 if half == "pm" else 0)) * 60 + int(minute)  # 12.05am is five past midnight
        return Departure(due, place(to), bay, int(delay or 0), remark == "cancelled")
    return read_each(text.splitlines(), read)
```

### TypeScript
```typescript
function readMarshLink(text: string): Heard[] {
  // Sentences: "9.35pm Upper Marle (bay A1) delayed 10 mins". No remark means on time.
  const shape =
    /^(1[0-2]|[1-9])\.([0-5]\d)(am|pm) (.+?) \(bay ([A-Z]\d+)\)(?: (cancelled|delayed (\d+) mins?))?$/;
  return readEach(linesOf(text), (line) => {
    const found = shape.exec(line.trim());
    if (found === null) throw new Error(`cannot read: ${line}`);
    const [, hour, minute, half, to = "", bay = "", remark, delay = "0"] = found;
    const due = ((Number(hour) % 12) + (half === "pm" ? 12 : 0)) * 60 + Number(minute); // 12.05am is 00:05
    return { due, to: place(to), bay, late: Number(delay), cancelled: remark === "cancelled" };
  });
}
```

Midday and midnight are the trap: 12.05am is five minutes past midnight, and 12.05pm is five past noon. Taking the hour modulo 12 before adding 12 for `pm` gets both right. What else changes? The composition root has one more line, and there is one more file of saved messages for the tests. If anything in `board` had to change, the line was not where you thought.

**10. Permissions nobody uses.**

```python
def unused_permissions(sources, allowed, root="main"):
    """Permissions in the table that no import makes use of. The root may use everything, so it is left out."""
    return sorted(f"{module} may import {used}" for module, permitted in allowed.items() if module != root
                  for used in permitted if used not in imports_of(sources[module]))
```

A permission that was needed once and is needed no longer is a door left open. Somebody will walk through it in good faith, since the table says that it is allowed. If `reminders` may import `page` for historical reasons, the function reports `reminders may import page`, and you take it out while it is free of charge.

**11. Which wraps which?** The patience belongs inside, around the new book alone: `MovingBook(old, PatientBook(new), report)`. If the ledger does not answer, only the copy is tried again. The other way round, `PatientBook` would have nothing to be patient about, because `MovingBook` reports trouble in the new book and does not raise it. Worse, if somebody "fixed" that by letting it raise, a second try would run `issue_next` again, use up a second number, and leave the first invoice in the old book with no copy anywhere. When you stack wrappers, read the stack from the outside and ask at each level what a repetition would repeat.

**12. Customers who want no reminders.** The wish is a rule about customers, so it belongs in the rules: `Reminders` asks whether the customer may be written to, and does nothing if not. In the SQL query it would be invisible to whoever reads the rules, and the next query, written for some other purpose, would forget it. In the function that sends, it would arrive after somebody had decided to send, and it would block messages that must go out, such as an invoice.

Is one place enough? For most rules, yes, and two copies would drift apart. This one is a promise to a person, and breaking it may be against the law where you live, so a second check at the door is reasonable: the sender refuses *reminders* to anybody on the list, and raises an alarm when it has to. The check at the door should never find anything. If it does, a rule was missed somewhere, and that is worth more than the message it stopped. The difference from a careless copy is that the second check is there on purpose, reads the same list, and shouts.

## Summary

Draw lines by reasons to change, and name the person behind each reason: the accountant, the designer, whoever runs the systems. Check a split by replaying a year of change requests, and merge parts that always change together. When a request seems to sit on a line, ask who would be upset if it were wrong, and whether it would make sense on paper. Prefer coupling through small interfaces. A second copy of a rule is the most expensive coupling there is, and it agrees with the first copy in every simple test.

Point the arrows at the business rules. The rules own small interfaces, called ports, in their own words, and adapters translate between those ports and real technology, including its errors. Join everything in one composition root, and hand collaborators in through constructors.

Spend your care on what crosses the line. A shape carries assumptions about what there is only one of. A port needs a sentence for whatever must happen together, such as a number and its invoice. It needs three outcomes when a network is involved: done, refused and unknown. Once something has been issued, it is a fact, and facts are kept and not recalculated.

Different pressures ask for different lines. Where actions are dangerous or slow, let the rules return a list of things to do. Where one word has three meanings, give each its own model and share only an identifier. Where others choose the format, translate at the edge, and let a bad item cost one line.

In existing code, make a seam, record every effect, including those of an interrupted run, and move one thing at a time. Let a machine check the imports, and let the history of changes tell you which lines are wrong. Test the rules with fakes, hold fakes and real books to one contract, and remember that lines turn a product of cases into a sum.

And leave lines out where one person asks for one kind of change. A function of two lines is a design too.
