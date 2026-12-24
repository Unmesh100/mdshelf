# 06. Letting Others Know

When a sale is made, the stock count changes, the customer gets an email and the daily total goes up. If the till calls each of these directly, it has to know about all of them, and it changes whenever a new one is added.

This chapter follows the till of a small bookshop. You will see a till that calls everyone itself fail halfway through a sale, turn it around so that the till announces what happened and others listen, wire the shop together in one place, and trace a sale through it, including an announcement made in the middle of another. Then the shop grows. An order goes missing, a book comes back, a computer in another building stops answering, and each of these asks for something that a simple announcement cannot give. After the shop come three designs in other places, where the same idea works under different pressure. The standard names are the *observer* pattern and *publish–subscribe*.

## How to read this chapter

| Part | Sections | What you get |
| --- | --- | --- |
| The idea | from the bookshop to "Announcements that must not be lost" | versions one to three: a till that announces, a queue for announcements made inside others, a log for the ones that must survive |
| Growth | versions four to eight, and what each cost | lost orders, returned books, a slow listener, a listener that arrives late, and a book that nobody remembers ordering |
| Other pressures | a bell foundry, a sheepdog trial, a school in the snow, and a table of six shapes | values worked out from other values, listeners behind a bad connection, and finding out who has not heard |
| Repair | the spinning mill | sorting a tangled function into a deed and its consequences |
| Running it | from "Two threads, one bulletin" to "When announcements hurt" | locks, promises, events between programs, what to measure, quiet failures, and when to stop |
| Judgement | from "Alternatives rejected" to the end | tests, language differences, two mock interviews, questions and exercises |

On a first reading, take the idea and versions four and five, then try the first three exercises. On a second, read the growth to its end, choose the design closest to your own work, and go through the clinic with your own event code open. The night before an interview, read "Six ways of letting others know", both mock interviews and the questions. Listings use names from earlier ones, but each section can be read alone if you accept `Bulletin`, `SaleCompleted` and `SaleLog` as given. All shops, people, prices and incidents here are invented.

## The bookshop and its till

**Interviewer:** A bookshop has one till, a back office and a website. When a sale goes through, several things must follow.
**Candidate:** Which things?
**Interviewer:** The stock count drops. A receipt is emailed if the customer gave an address. The day's takings go up on the back-office screen. Loyalty members get a point for every whole 1.00 spent.
**Candidate:** Anything that depends on the stock?
**Interviewer:** When a title falls to its reorder level, it goes on tomorrow's order for the distributor.
**Candidate:** If the email service is down, should the sale fail?
**Interviewer:** Certainly not. The customer is standing there holding the book.
**Candidate:** And if the stock count says there are no copies, but the customer has one in hand?
**Interviewer:** Sell it. The count is wrong, not the customer.
**Candidate:** Does the till need an answer from any of these?
**Interviewer:** Only from the card reader. Everything else can happen afterwards.
**Candidate:** Must every receipt go out, even if the till restarts in the middle of a sale?
**Interviewer:** Yes. People need them to return books.
**Candidate:** What is likely to change?
**Interviewer:** The owner wants a "bestsellers this week" board by the door, and perhaps text messages instead of email.

The answers sort the work into three kinds. The card reader is a *question*: the till cannot finish without the answer. Stock, takings, loyalty and the reorder list are *consequences*: they follow from a sale, and none of them should be able to stop it. Receipts are consequences that *must not be lost*. And the last answer says that new consequences will keep arriving, so adding one should not mean editing the till.

The use cases are: *complete a sale*, *keep the stock count*, *show the takings*, *award points*, *build the reorder list*, *email receipts*, and later *show bestsellers*. Amounts are in cents, and prices are illustrative.

## The till that knows everyone

Here is the till as many shops first write it.

### Python
```python
from dataclasses import dataclass

@dataclass(frozen=True)
class Line:
    book: str
    copies: int
    price: int  # cents per copy


class CoupledTill:
    """The till calls every part of the shop itself."""

    def __init__(self, stock, mailer, takings, loyalty):
        self._stock = stock
        self._mailer = mailer
        self._takings = takings
        self._loyalty = loyalty

    def complete(self, lines, email=None, card=None):
        total = sum(line.copies * line.price for line in lines)
        for line in lines:
            self._stock.remove(line.book, line.copies)
        if email:
            self._mailer.send_receipt(email, total)
        self._takings.add(total)
        if card:
            self._loyalty.award(card, total // 100)
        return total
```

### TypeScript
```typescript
type Line = Readonly<{ book: string; copies: number; price: number }>; // price in cents per copy

type TillParts = {
  stock: { remove(book: string, copies: number): void };
  mailer: { sendReceipt(email: string, total: number): void };
  takings: { add(total: number): void };
  loyalty: { award(card: string, points: number): void };
};

class CoupledTill {
  // The till calls every part of the shop itself.
  private readonly parts: TillParts;

  constructor(parts: TillParts) {
    this.parts = parts;
  }

  complete(lines: readonly Line[], email?: string, card?: string): number {
    const total = lines.reduce((sum, line) => sum + line.copies * line.price, 0);
    for (const line of lines) this.parts.stock.remove(line.book, line.copies);
    if (email) this.parts.mailer.sendReceipt(email, total);
    this.parts.takings.add(total);
    if (card) this.parts.loyalty.award(card, Math.floor(total / 100));
    return total;
  }
}
```

It reads well, and it works on a good day. Now the email service goes down during a sale of two books at 12.99 and one at 8.99, a total of 34.97. The stock count has already dropped by three. `send_receipt` raises, so the takings never get the 34.97 and the member never gets 34 points. The error reaches the till, which reports the sale as failed, although the card has been charged and the customer has walked out with the books. One broken part, the least important one, left the shop's records disagreeing with each other and with reality.

That is the visible cost. There are three quieter ones. The till depends on four other parts, so testing it needs four fakes, and a change to any of them can break it. The order of the calls is a decision nobody made, and it decides which records survive a failure. And when the owner asks for the bestsellers board, someone edits the till, the one piece of code that must never stop working.

## Turn it around

Let the till announce that something happened, and let the others listen. The till then depends on nothing except a place to make announcements.

### Python
```python
class Bulletin:
    def __init__(self, on_error=print):
        self._listeners = {}
        self._on_error = on_error

    def listen(self, topic, action):
        actions = self._listeners.setdefault(topic, [])
        actions.append(action)

        def stop():
            if action in actions:
                actions.remove(action)

        return stop

    def announce(self, topic, details):
        for action in list(self._listeners.get(topic, [])):
            try:
                action(details)
            except Exception as error:
                self._on_error(error)
```

### TypeScript
```typescript
type Action<T> = (details: T) => void;

class Bulletin<Topics extends Record<string, unknown>> {
  private listeners = new Map<keyof Topics, Set<Action<any>>>();
  private onError: (error: unknown) => void;

  constructor(onError: (error: unknown) => void = console.error) {
    this.onError = onError;
  }

  listen<K extends keyof Topics>(topic: K, action: Action<Topics[K]>): () => void {
    const actions = this.listeners.get(topic) ?? new Set();
    this.listeners.set(topic, actions);
    actions.add(action);
    return () => actions.delete(action);
  }

  announce<K extends keyof Topics>(topic: K, details: Topics[K]): void {
    for (const action of [...(this.listeners.get(topic) ?? [])]) {
      try {
        action(details);
      } catch (error) {
        this.onError(error);
      }
    }
  }
}
```

Three small decisions in this code matter:

- **It loops over a copy.** A listener may stop listening while it is being called.
- **One failure does not silence the rest.** A broken email template should not stop the stock from being updated.
- **Listening returns a way to stop.** Forgotten listeners keep objects alive and are a common cause of memory leaks.

Each deserves a sentence more. Without the copy, a listener that removes itself during `announce` changes the list being looped over, and Python then skips the next listener without any error; in TypeScript, a listener added during an announcement would be called by it. Without the `try`, the first failing listener ends the loop, which is the coupled till's bug again. And `listen` hands back a `stop` function rather than offering an `unlisten(topic, action)` method, so the caller does not need to keep the exact function object around to remove it later; calling `stop` twice is harmless, as long as the same function is not listening twice. "Two threads, one bulletin" closes that gap.

The TypeScript version adds one thing the Python cannot: a map of topic names to the type of their details, such as `{ sale_completed: SaleCompleted }`. Announcing a sale with the wrong shape, or misspelling a topic, is then a compile error. There is also one small difference: TypeScript keeps listeners in a `Set`, so the same function registered twice runs once, while Python's list runs it twice. Neither is wrong, but code should not rely on either.

The roles have standard names. The till is the *publisher*, the parts that listen are *subscribers*, and the bulletin between them is a *broker*. When there is a broker, and publishers and subscribers do not know each other, the arrangement is called *publish–subscribe*. When the object that changes keeps its own list of listeners, as in `sale.on_completed(listener)`, it is the *observer* pattern. The idea is the same, inverted dependencies, and Figure 1 shows the change.

![Before: the till has arrows to stock, mailer, takings and loyalty. After: the till and the listeners all point at the bulletin, and the till points at nothing else](06-turned-around.svg)
<p align="center">Figure 1: before, the till depends on every part of the shop; after, everything depends on the bulletin and nobody depends on the till</p>

## Name events after what happened

`sale_completed` is a good name. `send_receipt_email` is not, because it is an order in disguise, and the till would still be deciding what others do. Past tense is a helpful habit.

Include the facts that listeners need, such as the sale number and total. Do not pass the live `Sale` object, because a listener might change it.

The till's basket changes while it scans: lines are added and removed. If a listener received the basket itself and kept it, for a bestsellers count overnight say, the next customer's scans would quietly rewrite the previous sale. So the till announces a frozen value, a snapshot of the facts at the moment of the sale. A listener can keep it for as long as it likes, and nothing it does can affect the till or the other listeners.

The details should also be enough for every listener to do its job without calling back. If the loyalty scheme needs the card number and the till announces only the sale number, the loyalty code will ask the till for the rest, and the dependency you removed has come back by a side door.

### How much should it say?

Take the takings on the back-office screen. The till could announce the same sale in three sizes: a bare number ("sale 7 happened"), the facts ("sale 7 came to 15.00"), or the new state ("today's takings are now 25.00"). All three work when every message arrives once and in order. So look at what happens when they do not. Three sales of 10.00, 15.00 and 5.00 are made, and the screen should end at 30.00.

| What goes wrong | Facts, added up | New state, copied |
| --- | --- | --- |
| nothing | 30.00 | 30.00 |
| the middle message is lost | 15.00, for ever | 30.00 |
| the middle message comes twice | 45.00, for ever | 30.00 |
| the last two change places | 30.00 | 25.00, until the next sale |

Neither size is better. They break under different accidents. Facts must each arrive exactly once and may come in any order. States may be lost and repeated freely, as long as the newest wins. Facts say *what happened*, so a loyalty scheme, a stock count and a bestsellers list can each make something different of them. A state is useful to one kind of listener only, and it leaves out how it came about: 25.00 may be two sales, or one sale and a return.

The bare number, the third size, has an advantage of its own. The listener has to come back and ask, and whatever it is told is up to date at that moment, so messages may be lost, doubled or swapped and only the newest matters. What it costs is a question for every message, and a publisher that has to be there to answer.

In a program with one bulletin in memory, messages are not lost or doubled, and facts are the natural choice. When you leave the program, look at this table again. The sheepdog trial, later in the chapter, builds a feed out of its right-hand column.

### Who reads the address?

`SaleCompleted` will carry the customer's email address, because the receipt needs it. That is convenient, and it hands the address to everybody who will ever listen: the board by the door, the day log, a statistics script that somebody writes next year. If the events are also stored, the address is stored with them for as long as they are kept, and a customer who asks to be forgotten has to be removed from a record that was never supposed to change.

For one shop with one bulletin in memory this is a small matter. For events that are kept or sent elsewhere, announce a customer *number* instead and keep the address in one place, where it can be corrected or deleted. The mailer asks for it at the moment of sending. That gives back a little of the dependency that the event had removed, on purpose and for one listener.

### How many topics?

`stock_ran_low` could have been part of a wider topic, `stock_changed`, announced after every sale with the count before and after. The reorder list would then compare the count with the level by itself. Which is better?

Think of who listens. With `stock_changed`, every listener that cares about low stock contains the rule for what "low" means, and the day the owner says "low means enough for less than a week", the rule is edited in three places. With `stock_ran_low` the rule has one home. On the other hand, a website that shows "2 left" needs every change and gets nothing from the narrow topic. So the shop may well end up with both, and that is no waste: they are two facts. One says what the count is, the other says that somebody ought to act.

Two mistakes are common. One is a topic for each *thing*: `sale_of_rock_pools`, `sale_of_harbour_walks`. A new book then needs a new topic, and nobody can listen to "all sales". What differs from sale to sale belongs in the details, and a listener that only wants cookery books looks at the details and returns. At 240 sales a day, a listener that ignores nine out of ten costs nothing worth measuring. The other mistake is one topic for *everything*, `shop_event` with a `type` field. All listeners then begin with the same chain of `if`, the compiler cannot help, and the wiring no longer shows who cares about what.

A topic is well cut if its name finishes the sentence "tell me whenever …" in the words of somebody who works there. "Tell me whenever a title runs low" is such a sentence. "Tell me whenever stock changes" is another. "Tell me whenever a shop event of type 7 occurs" is not.

## Wiring the bookshop

Here is the shop built around the bulletin: two kinds of event, the till, four listeners, and one function that connects them.

### Python
```python
@dataclass(frozen=True)
class SaleCompleted:
    number: int
    lines: tuple
    total: int
    email: str | None
    card: str | None


@dataclass(frozen=True)
class StockRanLow:
    book: str
    left: int


def money(cents):
    return f"{cents // 100}.{cents % 100:02d}"


class SaleLog:
    """The till's own record of completed sales, in order. In production, a database table."""

    def __init__(self):
        self._sales = []

    def append(self, sale):
        self._sales.append(sale)

    def after(self, position):
        return self._sales[position:]


class Till:
    def __init__(self, bulletin, card_reader, log):
        self._bulletin = bulletin
        self._reader = card_reader
        self._log = log
        self._basket = []
        self._next_number = 1

    def scan(self, book, price, copies=1):
        self._basket.append(Line(book, copies, price))

    def complete(self, email=None, card=None):
        if not self._basket:
            raise ValueError("nothing to sell")
        total = sum(line.copies * line.price for line in self._basket)
        if not self._reader.charge(total):
            return None  # declined: nothing happened, and the basket stays for another card
        sale = SaleCompleted(self._next_number, tuple(self._basket), total, email, card)
        self._next_number += 1
        self._basket = []
        self._log.append(sale)
        self._bulletin.announce("sale_completed", sale)
        return sale


class StockBook:
    """Counts copies on the shelves, and says when a title runs low."""

    def __init__(self, bulletin, counts, reorder_at):
        self._bulletin = bulletin
        self.counts = dict(counts)
        self._reorder_at = dict(reorder_at)

    def on_sale(self, sale):
        for line in sale.lines:
            before = self.counts.get(line.book, 0)
            after = max(0, before - line.copies)  # never below zero: the shelf was miscounted
            self.counts[line.book] = after
            level = self._reorder_at.get(line.book, 0)
            if before > level >= after:
                self._bulletin.announce("stock_ran_low", StockRanLow(line.book, after))


class Takings:
    def __init__(self):
        self.total = 0
        self.sales = 0

    def on_sale(self, sale):
        self.total += sale.total
        self.sales += 1


class Loyalty:
    def __init__(self):
        self.points = {}

    def on_sale(self, sale):
        if sale.card:
            self.points[sale.card] = self.points.get(sale.card, 0) + sale.total // 100


class ReorderList:
    def __init__(self):
        self.books = []

    def on_low(self, low):
        if low.book not in self.books:
            self.books.append(low.book)


class ReceiptMailer:
    def __init__(self, send):
        self._send = send  # send(address, text), supplied by an email adapter

    def on_sale(self, sale):
        if sale.email:
            self._send(sale.email, f"Receipt for sale {sale.number}: {money(sale.total)}")


@dataclass
class Shop:
    till: Till
    stock: StockBook
    takings: Takings
    loyalty: Loyalty
    reorders: ReorderList
    bulletin: object
    log: SaleLog


def open_shop(card_reader, send_email, counts, reorder_at, bulletin=None):
    bulletin = bulletin if bulletin is not None else Bulletin()
    log = SaleLog()
    stock = StockBook(bulletin, counts, reorder_at)
    takings, loyalty, reorders = Takings(), Loyalty(), ReorderList()
    receipts = ReceiptMailer(send_email)
    # Every subscription in the shop is listed here, and only here.
    bulletin.listen("sale_completed", stock.on_sale)
    bulletin.listen("sale_completed", takings.on_sale)
    bulletin.listen("sale_completed", receipts.on_sale)
    bulletin.listen("sale_completed", loyalty.on_sale)
    bulletin.listen("stock_ran_low", reorders.on_low)
    return Shop(Till(bulletin, card_reader, log), stock, takings, loyalty, reorders, bulletin, log)
```

### TypeScript
```typescript
type SaleCompleted = Readonly<{
  number: number;
  lines: readonly Line[];
  total: number;
  email: string | null;
  card: string | null;
}>;
type StockRanLow = Readonly<{ book: string; left: number }>;
type ShopTopics = { sale_completed: SaleCompleted; stock_ran_low: StockRanLow };

interface Noticeboard<T> {
  listen<K extends keyof T>(topic: K, action: Action<T[K]>): () => void;
  announce<K extends keyof T>(topic: K, details: T[K]): void;
}

function money(cents: number): string {
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
}

class SaleLog {
  // The till's own record of completed sales, in order. In production, a database table.
  private readonly sales: SaleCompleted[] = [];
  append(sale: SaleCompleted): void {
    this.sales.push(sale);
  }
  after(position: number): readonly SaleCompleted[] {
    return this.sales.slice(position);
  }
}

class Till {
  private basket: Line[] = [];
  private nextNumber = 1;
  private readonly board: Noticeboard<ShopTopics>;
  private readonly reader: { charge(amount: number): boolean };
  private readonly log: SaleLog;

  constructor(board: Noticeboard<ShopTopics>, reader: { charge(amount: number): boolean }, log: SaleLog) {
    this.board = board;
    this.reader = reader;
    this.log = log;
  }

  scan(book: string, price: number, copies = 1): void {
    this.basket.push({ book, copies, price });
  }

  complete(email: string | null = null, card: string | null = null): SaleCompleted | null {
    if (this.basket.length === 0) throw new Error("nothing to sell");
    const total = this.basket.reduce((sum, line) => sum + line.copies * line.price, 0);
    if (!this.reader.charge(total)) return null; // declined: the basket stays for another card
    const sale: SaleCompleted = { number: this.nextNumber, lines: [...this.basket], total, email, card };
    this.nextNumber += 1;
    this.basket = [];
    this.log.append(sale);
    this.board.announce("sale_completed", sale);
    return sale;
  }
}

class StockBook {
  // Counts copies on the shelves, and says when a title runs low.
  readonly counts: Map<string, number>;
  private readonly reorderAt: ReadonlyMap<string, number>;
  private readonly board: Noticeboard<ShopTopics>;

  constructor(board: Noticeboard<ShopTopics>, counts: Record<string, number>, reorderAt: Record<string, number>) {
    this.board = board;
    this.counts = new Map(Object.entries(counts));
    this.reorderAt = new Map(Object.entries(reorderAt));
  }

  onSale(sale: SaleCompleted): void {
    for (const line of sale.lines) {
      const before = this.counts.get(line.book) ?? 0;
      const after = Math.max(0, before - line.copies); // never below zero: the shelf was miscounted
      this.counts.set(line.book, after);
      const level = this.reorderAt.get(line.book) ?? 0;
      if (before > level && level >= after) this.board.announce("stock_ran_low", { book: line.book, left: after });
    }
  }
}

class Takings {
  total = 0;
  sales = 0;
  onSale(sale: SaleCompleted): void {
    this.total += sale.total;
    this.sales += 1;
  }
}

class Loyalty {
  readonly points = new Map<string, number>();
  onSale(sale: SaleCompleted): void {
    if (sale.card) this.points.set(sale.card, (this.points.get(sale.card) ?? 0) + Math.floor(sale.total / 100));
  }
}

class ReorderList {
  readonly books: string[] = [];
  onLow(low: StockRanLow): void {
    if (!this.books.includes(low.book)) this.books.push(low.book);
  }
}

class ReceiptMailer {
  private readonly send: (address: string, text: string) => void; // supplied by an email adapter
  constructor(send: (address: string, text: string) => void) {
    this.send = send;
  }
  onSale(sale: SaleCompleted): void {
    if (sale.email) this.send(sale.email, `Receipt for sale ${sale.number}: ${money(sale.total)}`);
  }
}

function openShop(
  reader: { charge(amount: number): boolean },
  sendEmail: (address: string, text: string) => void,
  counts: Record<string, number>,
  reorderAt: Record<string, number>,
  board: Noticeboard<ShopTopics> = new Bulletin<ShopTopics>(),
) {
  const log = new SaleLog();
  const stock = new StockBook(board, counts, reorderAt);
  const takings = new Takings();
  const loyalty = new Loyalty();
  const reorders = new ReorderList();
  const receipts = new ReceiptMailer(sendEmail);
  // Every subscription in the shop is listed here, and only here.
  board.listen("sale_completed", (sale) => stock.onSale(sale));
  board.listen("sale_completed", (sale) => takings.onSale(sale));
  board.listen("sale_completed", (sale) => receipts.onSale(sale));
  board.listen("sale_completed", (sale) => loyalty.onSale(sale));
  board.listen("stock_ran_low", (low) => reorders.onLow(low));
  return { till: new Till(board, reader, log), stock, takings, loyalty, reorders, board, log };
}
```

Read the till first. It depends on three things: somewhere to announce, the card reader and its own log. The card reader is called directly, because the till needs its answer; if the card is declined, `complete` returns nothing, announces nothing, and keeps the basket so the customer can try another card. Only a sale that has really happened is announced. The till also records every completed sale in its own log before announcing it. A till has to keep its sales anyway, and later in the chapter that record becomes the answer to lost announcements.

The listeners know nothing about the till. `Takings` and `Loyalty` each read the facts they need from the announced sale. `StockBook` is both a listener and a publisher: it hears about sales and announces when a title runs low. Notice the condition `before > level >= after`. It announces only when a sale *crosses* the reorder level, not every time a sale happens below it, so the third sale of a scarce title does not add it to the reorder list a third time. It also never lets a count fall below zero, which follows the owner's rule: if the shelf has a copy the count missed, the sale goes through and the count stops at zero.

`open_shop` is the composition root from Chapter 2, Drawing the Lines: the one place where parts are made and joined. All five subscriptions are written there. To answer "what happens when a sale completes?", you read one function. To add the bestsellers board, you write a `Bestsellers` class with an `on_sale` method and add one line here. The till does not change, and neither do its tests.

### Tracing one sale

The shop opens with three copies of *Rock Pools* at 12.99, reorder level one, and ten copies of *Harbour Walks* at 8.99, reorder level two. A customer buys two *Rock Pools* and one *Harbour Walks*, gives an email address and a loyalty card, and pays 34.97.

| Step | Who runs | What happens |
| --- | --- | --- |
| 1 | `Till.complete` | card reader approves 3497; sale 1 is logged and `sale_completed` announced |
| 2 | `StockBook.on_sale` | *Rock Pools* 3 → 1: crosses level 1, so `stock_ran_low` is announced |
| 3 | `ReorderList.on_low` | *Rock Pools* added to tomorrow's order |
| 4 | `StockBook.on_sale` continues | *Harbour Walks* 10 → 9, above its level, nothing announced |
| 5 | `Takings.on_sale` | total 3497, one sale |
| 6 | `ReceiptMailer.on_sale` | "Receipt for sale 1: 34.97" sent to the customer |
| 7 | `Loyalty.on_sale` | 34 points to the card |

Steps 2 and 3 show something easy to miss. `StockBook` announced `stock_ran_low` from inside its handling of `sale_completed`, and the bulletin delivered it at once, before the takings, the receipt or the points. The bulletin is *depth-first*: a nested announcement is finished before the outer one continues.

A second customer then buys the last-but-one *Rock Pools*. The count goes from 1 to 0. Before was not above the level, so nothing is announced, and the reorder list still names the book once.

## Announcements inside announcements

Depth-first delivery is usually harmless, but it surprises people. Suppose the owner adds a day log, one listener on both topics that writes a line for each event. With the plain bulletin the log reads:

```text
Rock Pools ran low (1 left)
sale 1 completed: 34.97
```

The consequence is written before its cause. When the owner investigates a reorder, the log reads backwards. Worse, any listener that runs after `StockBook` and assumes "everything about this sale is done" is wrong while the nested announcement is running.

The fix is a bulletin that queues an announcement made during another one and delivers it when the current one has finished, *breadth-first*.

### Python
```python
from collections import deque


class QueuedBulletin:
    """Like Bulletin, but an announcement made during another one waits its turn."""

    def __init__(self, on_error=print, limit=1000):
        self._inner = Bulletin(on_error)
        self._on_error = on_error
        self._limit = limit
        self._waiting = deque()
        self._delivering = False

    def listen(self, topic, action):
        return self._inner.listen(topic, action)

    def announce(self, topic, details):
        self._waiting.append((topic, details))
        if self._delivering:
            return  # the loop below will reach it
        self._delivering = True
        try:
            delivered = 0
            while self._waiting:
                if delivered == self._limit:
                    self._on_error(RuntimeError(f"{self._limit} announcements in a row: is there a loop?"))
                    break
                self._inner.announce(*self._waiting.popleft())
                delivered += 1
        finally:
            self._waiting.clear()
            self._delivering = False
```

### TypeScript
```typescript
class QueuedBulletin<Topics extends Record<string, unknown>> {
  // Like Bulletin, but an announcement made during another one waits its turn.
  private readonly inner: Bulletin<Topics>;
  private readonly onError: (error: unknown) => void;
  private readonly limit: number;
  private waiting: { topic: keyof Topics; details: Topics[keyof Topics] }[] = [];
  private delivering = false;

  constructor(onError: (error: unknown) => void = console.error, limit = 1000) {
    this.inner = new Bulletin<Topics>(onError);
    this.onError = onError;
    this.limit = limit;
  }

  listen<K extends keyof Topics>(topic: K, action: Action<Topics[K]>): () => void {
    return this.inner.listen(topic, action);
  }

  announce<K extends keyof Topics>(topic: K, details: Topics[K]): void {
    this.waiting.push({ topic, details });
    if (this.delivering) return; // the loop below will reach it
    this.delivering = true;
    try {
      let delivered = 0;
      for (let next = this.waiting.shift(); next !== undefined; next = this.waiting.shift()) {
        if (delivered === this.limit) {
          this.onError(new Error(`${this.limit} announcements in a row: is there a loop?`));
          break;
        }
        this.inner.announce(next.topic, next.details);
        delivered += 1;
      }
    } finally {
      this.waiting = [];
      this.delivering = false;
    }
  }
}
```

`QueuedBulletin` does not inherit from `Bulletin`; it holds one and passes `listen` straight through, as Chapter 3 recommended. Its `announce` always queues. The outermost call, the one that finds nobody delivering, drains the queue; any call made during delivery just adds to the queue and returns. Pass it to `open_shop` and the day log reads cause first, then consequence, and every listener on `sale_completed` runs before anything the sale caused.

The `limit` deals with loops. Suppose a listener on topic A announces B, and a listener on B announces A. With the plain bulletin, the calls nest until the program runs out of stack. In a quick test, that took about five hundred listener calls in Python and over two thousand in Node; the exact number depends on the stack size. The bulletin then catches the overflow like any other listener failure, reports one baffling error, and carries on, every listener having run hundreds of times. With the queue there is no nesting at all, so the loop would run forever. Instead, after a thousand deliveries from one outer announcement, it reports a clear error and stops. A real shop sale causes a handful of announcements, so a thousand is never reached by accident.

![Two columns tracing the same sale: depth-first delivers stock_ran_low inside sale_completed, queued delivery runs it after all sale listeners](06-delivery-order.svg)
<p align="center">Figure 2: the same sale under the two bulletins; the queued one finishes every listener of the sale before the announcement it caused</p>

## When a listener fails

The bulletin catches every listener's exception and passes it to `on_error`, so one failure cannot stop the others. That protects the sale, but it also hides failures, so `on_error` must do something useful. In production, log the error with the topic, the listener and the sale number, and count failures per listener so that an alert fires when the receipt mailer has failed twenty times in a row. In tests, do the opposite: pass an `on_error` that raises or records, so that a broken listener fails the test instead of printing a line nobody reads.

Two failures are not the listener's fault and need a different answer. A listener that is slow, such as an email sent synchronously over a bad connection, holds up the till, because every listener runs inside `complete`. And a listener that has partly done its work before failing leaves its own records half-changed. Both are reasons to keep listeners small and quick, and to move slow or must-happen work out of the announcement altogether, as the next sections show.

## Listeners that outlive their screens

The back-office screen shows the day's takings and updates on every sale. Each time someone opens it, it calls `listen`. If closing the screen does not call the `stop` function it was given, the bulletin keeps the old listener, and the listener keeps the closed screen alive in memory. Open and close the screen two hundred times in a day, and each sale now updates two hundred screens nobody can see. Memory grows until the till is restarted, and if the dead screens do any work, such as fetching a report, the till slows down too.

This is common enough to have a name, the *lapsed listener problem*. The rule against it is simple: whoever calls `listen` keeps the `stop` function and calls it when they are done, usually in the same object's `close` method. The third exercise at the end shows it. Some languages offer *weak references*, which let the bulletin hold a listener without keeping it alive. They hide the problem rather than fix it, since a dead screen still receives announcements until memory is cleaned up, so prefer an explicit `stop`.

## What it costs

Following the code gets harder. When you read the till, nothing tells you that an email will go out. Two habits help: keep the list of topics in one file, and register listeners in one place.

The bookshop follows both. The TypeScript `ShopTopics` type is the list of topics, and the compiler enforces it. `open_shop` is the one place listeners are registered. A useful third habit is to let the bulletin describe itself at start-up, printing each topic and the names of its listeners, so that the question "who listens to `sale_completed`?" has an answer in the log. `SteadyBulletin`, later in this chapter, has a method for it.

There is also no answer. If the till needs to know whether the payment worked, that is a question, not an announcement. Call the payment service directly.

| You want to | Use | Because |
| --- | --- | --- |
| Get a result, or stop if it fails | A direct call | The caller needs the answer before it can go on, like the card reader |
| Tell anyone who might be interested | An announcement | The publisher does not care who listens, and no listener can stop it |
| Be certain that it happens, even after a crash | A stored queue | Memory is lost when the program stops; a record on disk is not |

The last row is important. An announcement in memory is lost if the program stops halfway. If the receipt *must* go out, write the job down with the sale.

## Announcements that must not be lost

Suppose the till's computer restarts just after the card reader approves a sale and just before the bulletin reaches the receipt mailer. The sale happened and the customer paid, but nothing in memory survived, so no receipt is ever sent. A listener on an in-memory bulletin cannot fix that, because the listener is in memory too.

The till already writes every sale to its log before announcing it. In a real shop the log is a database table. So the log *is* a durable announcement: every completed sale is in it, in order, whatever happened afterwards. Work that must happen reads the log instead of listening to the bulletin.

### Python
```python
class Follower:
    """Works through the sale log in order, remembering how far it has got."""

    def __init__(self, log, handle):
        self._log = log
        self._handle = handle
        self.position = 0  # in production, saved in the same database as the log

    def catch_up(self):
        done = 0
        for sale in self._log.after(self.position):
            self._handle(sale)  # if this raises, position stays put and the sale is tried again
            self.position += 1
            done += 1
        return done


class ReceiptSender:
    """Sends each receipt once, even when it is handed the same sale twice."""

    def __init__(self, send):
        self._send = send
        self._sent = set()  # in production, a table of sale numbers already sent

    def handle(self, sale):
        if sale.number in self._sent or not sale.email:
            return
        self._send(sale.email, f"Receipt for sale {sale.number}: {money(sale.total)}")
        self._sent.add(sale.number)
```

### TypeScript
```typescript
class Follower {
  // Works through the sale log in order, remembering how far it has got.
  position = 0; // in production, saved in the same database as the log
  private readonly log: SaleLog;
  private readonly handle: (sale: SaleCompleted) => void;

  constructor(log: SaleLog, handle: (sale: SaleCompleted) => void) {
    this.log = log;
    this.handle = handle;
  }

  catchUp(): number {
    let done = 0;
    for (const sale of this.log.after(this.position)) {
      this.handle(sale); // if this throws, position stays put and the sale is tried again
      this.position += 1;
      done += 1;
    }
    return done;
  }
}

class ReceiptSender {
  // Sends each receipt once, even when it is handed the same sale twice.
  private readonly send: (address: string, text: string) => void;
  private readonly sent = new Set<number>(); // in production, a table of sale numbers already sent

  constructor(send: (address: string, text: string) => void) {
    this.send = send;
  }

  handle(sale: SaleCompleted): void {
    if (this.sent.has(sale.number) || !sale.email) return;
    this.send(sale.email, `Receipt for sale ${sale.number}: ${money(sale.total)}`);
    this.sent.add(sale.number);
  }
}
```

In `open_shop`, the receipt mailer moves off the bulletin:

```text
-    receipts = ReceiptMailer(send_email)
-    bulletin.listen("sale_completed", receipts.on_sale)
+    receipts = Follower(log, ReceiptSender(send_email).handle)  # a worker calls receipts.catch_up() every few seconds
```

![The till writes each sale to its log in one step; a follower reads the log from its saved position and hands each sale to the receipt sender, which skips sales it has already sent](06-sale-log.svg)
<p align="center">Figure 3: the log is the durable announcement; the follower's position and the sender's record of sent receipts make delivery safe to repeat</p>

Walk through the failures. If the email service is down, `handle` raises, `catch_up` stops with the position unchanged, and the next run tries the same sale again; receipts are delayed, never lost, and they go out in order. If the program stops after a receipt is sent but before the position is saved, the next run hands the same sale to the sender again, and the sender skips it because the sale number is in its record. That makes the delivery *at least once*, and the sender *idempotent*: doing it twice has the same effect as doing it once. One gap remains: a crash between sending the email and recording the sale number sends a second copy. If the email service accepts an idempotency key, pass the sale number as the key and the gap closes; if not, an occasional duplicate receipt is the honest price.

Which work belongs on which path? Takings on the screen and the bestsellers board can be rebuilt from the log at any time, so the bulletin is fine for them. Receipts and loyalty points must not be lost, so they follow the log. And whatever follows the log must be safe to repeat: a loyalty follower that adds points needs its own record of sales already counted, or a restart will award them twice. Work That Can Wait, Chapter 5 of Systems at Scale, takes stored queues further.

### Pulling the plug after every step

"Safe to repeat" is easy to say, so test it by being unkind. A sale has five steps that matter: the card is charged, the sale is logged, the receipt is sent, its number is recorded, and the follower's place is saved. Cut the power after each of them in turn, start again, and count the receipts that the customer ends up with. There are few enough cases to try them all.

```python
class PowerCut(BaseException):
    """Not an Exception, so that no `except Exception` on the way can swallow it."""


def receipts_after(cut, worker, reads_log=True):
    """One sale, a power cut just after the step `cut`, one restart. How many receipts went out?"""
    disk, receipts = set(), 0  # the disk survives the cut

    def do(step):
        nonlocal cut, receipts
        if step == "send":
            receipts += 1
        else:
            disk.add(step)
        if step == cut:
            cut = None
            raise PowerCut

    def work():
        sent_before = "record" in disk
        for step in worker:
            if not (sent_before and step in ("send", "record")):
                do(step)

    try:
        for step in ("charge", "log"):
            do(step)
        work()
    except PowerCut:
        if reads_log and "log" in disk and "save place" not in disk:
            work()  # after the restart, the follower goes on where it was
    return receipts


WORKERS = {
    "bulletin in memory": ("send",),
    "send, save place": ("send", "save place"),
    "send, record, save place": ("send", "record", "save place"),
    "record, send, save place": ("record", "send", "save place"),
}


def power_cut_table():
    cuts = ("charge", "log", "record", "send", "save place")
    return {name: {cut: receipts_after(cut, worker, reads_log=name != "bulletin in memory")
                   for cut in cuts if cut in ("charge", "log", *worker)}
            for name, worker in WORKERS.items()}
```

`disk` is what survives. `PowerCut` inherits from `BaseException` and not from `Exception`, because a bulletin that catches every `Exception` would otherwise survive its own power cut.

![A grid: four designs in rows, five moments of the power cut in columns; the bulletin loses the receipt if the power goes before it is sent; two designs send it twice when the cut comes just after sending; recording before sending loses it](06-power-cut.svg)
<p align="center">Figure 4: every design under every power cut; no order of the last three steps gives "one" in all columns</p>

Read the third row, which is the design above. It fails in one place out of five, when the power goes between sending and recording. The fourth row tries the obvious repair, recording first, and the hole changes sides: now a cut between the two loses the receipt, and nothing will ever bring it back, because the record claims that it was sent. Two receipts or none: with two separate machines, yours and the email service's, some moment between the two steps always remains. For a receipt, choose two. For "open the gate", choose none.

The gap closes only if the other side helps. If the email service remembers the keys of messages it has accepted, a second sending with the same key is dropped there, and the third row reads "one" from the second column on. In the simulation that would be a line that never counts above one.

The first column is worse than anything a listener can do. The card is charged, the power goes, and no log knows about it. The customer has paid for a sale that never happened. No follower can help, because the hole is in front of the log. The till has to write its *intention* first: "sale 1, 34.97, about to charge", then charge, then complete the entry. After a restart it finds an entry that is neither completed nor cancelled, and asks the card service what became of it. That is a question again, and it is the only honest way to find out.

### When the work is in the same database

The trouble above comes from having two machines. Loyalty points live in the shop's own database, next to the follower's place, and there the problem disappears. Change both in one transaction, and a power cut finds either both changes or neither.

```python
import sqlite3


def open_ledger(path=":memory:"):
    db = sqlite3.connect(path)
    db.execute("CREATE TABLE IF NOT EXISTS points (card TEXT PRIMARY KEY, total INTEGER NOT NULL)")
    db.execute("CREATE TABLE IF NOT EXISTS progress (follower TEXT PRIMARY KEY, position INTEGER NOT NULL)")
    return db


def award_from(db, log):
    """Points for every sale not counted yet. The points and the place change together or not at all."""
    row = db.execute("SELECT position FROM progress WHERE follower = 'loyalty'").fetchone()
    position = row[0] if row else 0
    for sale in log.after(position):
        position += 1
        with db:  # one transaction: committed at the end, rolled back on an error
            if sale.card:
                db.execute("INSERT INTO points VALUES (?, ?) ON CONFLICT (card)"
                           " DO UPDATE SET total = total + excluded.total", (sale.card, sale.total // 100))
            db.execute("INSERT INTO progress VALUES ('loyalty', ?) ON CONFLICT (follower)"
                       " DO UPDATE SET position = excluded.position", (position,))
```

`with db:` commits at the end of the block, and rolls everything back if the block raises. Suppose that the program dies after the points are added and before the place is saved. The database forgets the points too, the next run reads the old place, and the sale is counted once. No record of sales already counted is needed, and no luck.

This works for anything whose effect is a row in the same database: points, takings, the bestsellers list, a letter *to be sent*. It does not work for the sending itself. That suggests a general shape. Do as much as possible inside the transaction, let the last step be as small as possible, and make that one step safe to repeat. Writing the outgoing message into a table together with the change that caused it, and sending from the table, is known as the *transactional outbox*. The sale log is one.

### More than one follower

The receipts, the loyalty points and the accountant's program can all follow the same log. Each keeps its own position, and that independence is the beauty of it. If the email service is down for a morning, the receipts fall behind and the points do not notice. Nobody has to delete an entry when it is "done", because done for whom?

| Follower | Position | Behind by | Meaning |
| --- | --- | --- | --- |
| points | 412 | 0 | up to date |
| receipts | 405 | 7 | the email service has been away since sale 406 |
| accountant | 371 | 41 | runs at night; normal at five in the afternoon |

The number in the third column means nothing by itself. Forty-one is normal for one and would be an alarm for another. A better measure is the *age* of the oldest entry not yet handled, compared with what that follower has promised. Receipts after ten minutes are late, the accountant after 26 hours.

A new follower needs a starting position, and there are two honest ones. Zero, for work that concerns the whole past, such as the bestsellers. Or "the end of the log now", for work that begins today. Starting a letter-writer at zero would write to every customer since the opening.

### How long to keep it

One sale written as JSON is about 150 bytes. At 240 sales a day and 300 days a year, the log grows by 11 megabytes a year. For a bookshop the answer is: keep it. The tax office will want to see the sales for years in any case.

Size is not the only reason to shorten a log. The other one is in the entry itself: an email address and a loyalty card, with a list of the books that somebody has read. Two things help. Keep the person out of the entry, as the section on addresses suggested, with a customer number that leads to one row which can be deleted. Or give the log a horizon: after two years, reduce the old entries to a summary (copies per title and month, takings per day) and delete them. Followers that start at zero then have to begin with the summary, which is the sheet with a number on it that you will meet in the sheepdog trial.

## Version four: a line that is never crossed

That is the shop's third version: a bulletin, a queue inside it, and a log beside it. It opens, and in spring the owner has a complaint.

**Interviewer:** *Harbour Walks* has been sold out for five weeks. It is on no order.
**Candidate:** Did it ever fall below its reorder level?
**Interviewer:** The level was one. In February I raised it to five, for the season.
**Candidate:** How many copies were on the shelf on that day?
**Interviewer:** Three.

`StockBook` announces when a sale takes the count from above the level to the level or below. On the day the level went from one to five, three copies became "too few" without any sale. The next sale took the count from three to two. Before was not above five, so nothing was announced, and the same happened at one and at nothing. The line moved past the count, and the count never crossed the line.

It is not the only way to miss a crossing. The owner may correct a count after a stocktake. The program may stop between the sale and the reorder list. `ReorderList` may raise an error, which the bulletin catches and prints. In every case a moment passes, and the moment was the only chance.

Electronic circuits have the same two ways of noticing something. An *edge-triggered* part reacts when a signal changes. A *level-triggered* part looks at what the signal is. An edge is quick and says exactly when. A level can be asked again.

### Python
```python
def needs_ordering(counts, reorder_at, on_order):
    """Every title at or below its level and not yet on order. Asks the shelves, not the events."""
    return [book for book, level in reorder_at.items()
            if counts.get(book, 0) <= level and book not in on_order]
```

### TypeScript
```typescript
function needsOrdering(
  counts: ReadonlyMap<string, number>,
  reorderAt: ReadonlyMap<string, number>,
  onOrder: ReadonlySet<string>,
): string[] {
  // Every title at or below its level and not yet on order. Asks the shelves, not the events.
  return [...reorderAt]
    .filter(([book, level]) => (counts.get(book) ?? 0) <= level && !onOrder.has(book))
    .map(([book]) => book);
}
```

`needs_ordering` looks at the shelves and the orders, and does not care how things came to be like this. Run it every night. Whatever the announcements missed during the day, for whatever reason, is found within a day, including reasons that nobody has thought of. What does a missed announcement cost without it? Here is an invented year, with 200 titles, a delivery two days after each order, and one announcement in fifty lost.

```python
import random


def empty_shelves(check_nightly, days=300, titles=200, seed=6):
    """An invented year. One announcement in fifty is lost. Counts titles sold out with none on order."""
    rng, bulletin = random.Random(seed), Bulletin()
    books = [f"title {n}" for n in range(titles)]
    levels = dict.fromkeys(books, 2)
    stock, on_order, history = StockBook(bulletin, dict.fromkeys(books, 6), levels), {}, []

    def order(book, today):
        on_order.setdefault(book, today + 2)  # the van comes two days later

    for day in range(days):
        for book in [book for book, due in on_order.items() if due == day]:
            stock.counts[book] += 6
            del on_order[book]
        stop = bulletin.listen("stock_ran_low", lambda low: rng.random() < 0.02 or order(low.book, day))
        for book in books:
            if stock.counts[book] and rng.random() < 0.15:
                stock.on_sale(SaleCompleted(0, (Line(book, 1, 999),), 999, None, None))
        stop()
        if check_nightly:
            for book in needs_ordering(stock.counts, levels, on_order):
                order(book, day)
        history.append(sum(stock.counts[book] == 0 and book not in on_order for book in books))
    return history
```

![A curve over 300 trading days: with orders placed only on the announcement, the number of sold-out titles with nothing on order climbs in steps to 28; with a nightly look at the shelves it stays at zero](06-empty-shelves.svg)
<p align="center">Figure 5: one lost announcement in fifty; each one takes a title out of the shop for good</p>

After 300 days, 28 of the 200 titles are sold out and will never be ordered again. The curve only climbs. A title that has once fallen through cannot announce anything any more: at zero copies there are no sales, and without sales there are no crossings. One lost message in fifty sounds like a small fault, and it is a small *rate*. But each loss is permanent, and permanent things add up.

Why keep the announcement at all, if the nightly look finds everything? Because it is fast. The owner sees "ran low" while the distributor's order is still open. The two belong together: react to the edge, and check the level often enough that a missed edge does not matter. Whenever a listener's work is *to bring something about* and not only to show it, ask what would notice if one message were lost. If the answer is "nothing", write the check.

## Version five: a book comes back

**Interviewer:** People return books. They have a receipt, usually.
**Candidate:** What should happen?
**Interviewer:** The book goes back on the shelf, they get their money, and the loyalty points are taken back.
**Candidate:** Can they return one book out of three? And another a week later?
**Interviewer:** Both happen all the time.

There is a tempting short cut. A return is a sale of minus one copy, so announce it as one, and every listener does the arithmetic by itself. Try it. The customer from the trace returns one *Rock Pools* at 12.99.

| Listener | What it does with a sale of -1 copies | Right? |
| --- | --- | --- |
| `StockBook` | 1 becomes 2 | yes, by luck |
| `Takings` | 34.97 becomes 21.98; the number of sales goes to 2 | the second figure is wrong |
| `Loyalty` | `-1299 // 100` is -13, so 34 points become 21 | yes |
| `ReceiptMailer` | sends "Receipt for sale 2: -13.01" | no |

The receipt is the fault that somebody sees, and a customer who is owed 12.99 will ask about it. `money` divides rounding downwards, which it was never meant to do with negative amounts. The points are worse, because they look right. Let the same customer return the other two books as well, one at a time, and the account loses 13, 13 and 9. It ends at minus one. Rounding down three times is not rounding down once.

Patching each listener with `if sale.total < 0` would work, and it would mean that every listener written from now on has to know that a sale may not be a sale. A return is a different fact. Give it a name.

### Python
```python
@dataclass(frozen=True)
class BooksReturned:
    sale: SaleCompleted
    lines: tuple           # what came back this time
    refund: int
    refunded_before: int   # in earlier returns on the same sale

    def kept_before(self):
        return self.sale.total - self.refunded_before


class ReturnsDesk:
    """Takes books back against a receipt, never more than were sold on it."""

    def __init__(self, bulletin):
        self._bulletin = bulletin
        self._back = {}  # sale number -> lines returned so far

    def take_back(self, sale, book, copies=1):
        earlier = self._back.get(sale.number, ())
        sold = [line for line in sale.lines if line.book == book]
        left = sum(line.copies for line in sold) - sum(line.copies for line in earlier if line.book == book)
        if copies < 1 or copies > left:
            raise ValueError(f"receipt {sale.number} has {left} of {book} to return")
        line = Line(book, copies, sold[0].price)
        refunded = sum(line.copies * line.price for line in earlier)
        self._back[sale.number] = (*earlier, line)
        back = BooksReturned(sale, (line,), copies * line.price, refunded)
        self._bulletin.announce("books_returned", back)
        return back


def listen_for_returns(shop):
    """What each part of the shop does about a return. The receipt and the reorder list do nothing."""
    def restock(back):
        for line in back.lines:
            shop.stock.counts[line.book] = shop.stock.counts.get(line.book, 0) + line.copies

    def pay_out(back):
        shop.takings.total -= back.refund

    def take_points(back):
        if back.sale.card:
            before = back.kept_before()
            shop.loyalty.points[back.sale.card] -= before // 100 - (before - back.refund) // 100

    return [shop.bulletin.listen("books_returned", action) for action in (restock, pay_out, take_points)]
```

### TypeScript
```typescript
type BooksReturned = Readonly<{
  sale: SaleCompleted;
  lines: readonly Line[]; // what came back this time
  refund: number;
  refundedBefore: number; // in earlier returns on the same sale
}>;
type TopicsWithReturns = ShopTopics & { books_returned: BooksReturned };

const costOf = (lines: readonly Line[]): number => lines.reduce((sum, line) => sum + line.copies * line.price, 0);
const copiesOf = (lines: readonly Line[], book: string): number =>
  lines.reduce((sum, line) => sum + (line.book === book ? line.copies : 0), 0);

class ReturnsDesk {
  // Takes books back against a receipt, never more than were sold on it.
  private readonly back = new Map<number, readonly Line[]>(); // sale number -> lines returned so far
  private readonly board: Noticeboard<TopicsWithReturns>;

  constructor(board: Noticeboard<TopicsWithReturns>) {
    this.board = board;
  }

  takeBack(sale: SaleCompleted, book: string, copies = 1): BooksReturned {
    const earlier = this.back.get(sale.number) ?? [];
    const sold = sale.lines.find((line) => line.book === book);
    const left = copiesOf(sale.lines, book) - copiesOf(earlier, book);
    if (sold === undefined || copies < 1 || copies > left) {
      throw new Error(`receipt ${sale.number} has ${left} of ${book} to return`);
    }
    const line: Line = { book, copies, price: sold.price };
    this.back.set(sale.number, [...earlier, line]);
    const back: BooksReturned = { sale, lines: [line], refund: costOf([line]), refundedBefore: costOf(earlier) };
    this.board.announce("books_returned", back);
    return back;
  }
}

type ShopRecords = { stock: StockBook; takings: Takings; loyalty: Loyalty };

function listenForReturns(shop: ShopRecords, board: Noticeboard<TopicsWithReturns>): (() => void)[] {
  // What each part of the shop does about a return. The receipt and the reorder list do nothing.
  const restock = (back: BooksReturned): void => {
    for (const { book, copies } of back.lines) shop.stock.counts.set(book, (shop.stock.counts.get(book) ?? 0) + copies);
  };
  const payOut = (back: BooksReturned): void => {
    shop.takings.total -= back.refund;
  };
  const takePoints = ({ sale, refund, refundedBefore }: BooksReturned): void => {
    if (!sale.card) return;
    const before = sale.total - refundedBefore;
    const lost = Math.floor(before / 100) - Math.floor((before - refund) / 100);
    shop.loyalty.points.set(sale.card, (shop.loyalty.points.get(sale.card) ?? 0) - lost);
  };
  return [restock, payOut, takePoints].map((action) => board.listen("books_returned", action));
}
```

No existing class changed, and the wiring has one more place where it is written, right beside the first. Look at what the fact carries. The loyalty rule is "a point for every whole 1.00 *kept*", so the listener needs to know what the customer had kept before this return and what is left after it. Points are taken away as the difference of two rounded amounts, and not as a rounded difference: 34.97 to 21.98 costs 13 points, 21.98 to 8.99 another 13, and 8.99 to nothing the last 8. The account ends at zero whatever the order of the returns, since the terms in the middle cancel. `refunded_before` is on the event for this listener alone. Without it, `Loyalty` would have to ask the returns desk, and the desk would have to stay in touch with somebody who should have been told.

Two listeners do nothing about returns, and that is a decision as well. The receipt mailer could send a confirmation, but the owner prints one at the desk. The reorder list could drop a title when a copy returns, but tomorrow's order is about to go out, and one returned copy does not change it. A new fact is a question to every listener that exists: *do you care?* Write the answers down where the wiring is, as the comment in `listen_for_returns` does, so that the next reader can tell "decided against" from "forgot".

What about the sale itself, in the log? It stays as it was. The customer did buy three books that day. A log is a list of things that happened, and a return is a second thing that happened. Changing entry 1 to two books would leave the takings of a closed day different from what was counted in the drawer that evening. In a real shop the return goes into the log too, as an entry of its own, so that a follower sees both in order.

## Version six: the club that answers slowly

The bookshop joins a town loyalty club, shared with the café and the cinema. Points are now sent to the club's computer. On most days it answers in a third of a second. On one Saturday, between 12:00 and 12:40, it takes a minute.

Every listener runs inside `Till.complete`. The bulletin protects the till from a listener that *fails*, and does nothing about one that *waits*. So each customer in those forty minutes stands at the till for an extra minute, and so does everybody behind.

The remedy is something between the bulletin and the slow listener that takes the announcement at once and does the work later.

### Python
```python
class Inbox:
    """Stands between the bulletin and one slow listener. put() is quick; work() does the work later."""

    def __init__(self, action, limit=1000, same=None):
        self._action = action
        self._limit = limit
        self._same = same      # details with the same key: only the latest is worth doing
        self._waiting = {}     # key -> details, oldest first
        self._count = 0
        self.refused = 0

    def __len__(self):
        return len(self._waiting)

    def put(self, details):
        self._count += 1
        key = self._same(details) if self._same else self._count
        if key not in self._waiting and len(self._waiting) >= self._limit:
            self.refused += 1
            raise RuntimeError(f"the inbox is full: {self._limit} waiting")
        self._waiting[key] = details

    def work(self, most=None):
        """Does up to `most` waiting jobs. A job that fails stays at the front."""
        done = 0
        while self._waiting and (most is None or done < most):
            key, details = next(iter(self._waiting.items()))
            self._action(details)
            if self._waiting.get(key) is details:
                del self._waiting[key]
            done += 1
        return done
```

### TypeScript
```typescript
class Inbox<T> {
  // Stands between the bulletin and one slow listener. put() is quick; work() does the work later.
  refused = 0;
  private count = 0;
  private readonly waiting = new Map<unknown, T>(); // key -> details, oldest first
  private readonly action: (details: T) => void;
  private readonly limit: number;
  private readonly same: ((details: T) => unknown) | undefined;

  constructor(action: (details: T) => void, limit = 1000, same?: (details: T) => unknown) {
    this.action = action;
    this.limit = limit;
    this.same = same; // details with the same key: only the latest is worth doing
  }

  get length(): number {
    return this.waiting.size;
  }

  put(details: T): void {
    this.count += 1;
    const key = this.same ? this.same(details) : this.count;
    if (!this.waiting.has(key) && this.waiting.size >= this.limit) {
      this.refused += 1;
      throw new Error(`the inbox is full: ${this.limit} waiting`);
    }
    this.waiting.set(key, details);
  }

  work(most = Infinity): number {
    // Does up to `most` waiting jobs. A job that fails stays at the front.
    let done = 0;
    while (this.waiting.size > 0 && done < most) {
      const [key, details] = this.waiting.entries().next().value as [unknown, T];
      this.action(details);
      if (this.waiting.get(key) === details) this.waiting.delete(key);
      done += 1;
    }
    return done;
  }
}
```

An `Inbox` has two ends. The bulletin calls `put`, which writes the details down and returns. Someone else calls `work`, in a loop, at whatever speed the club allows: in Python a second thread, in Node a timer. `bulletin.listen("sale_completed", inbox.put)` is the whole change to the wiring.

To see what it buys, let 240 invented customers arrive at one till over eight hours, and give each till and club their own clock in seconds. No real time passes.

```python
def saturday(through_inbox, seed=3):
    """An invented Saturday: 240 customers, one till, times in seconds after 10:00.

    The loyalty service answers in 0.3 s, but in 60 s from 12:00 to 12:40."""
    rng = random.Random(seed)
    till_free = service_free = 0
    waited, points_took = [], []
    for arrived in sorted(rng.uniform(0, 8 * 3600) for _ in range(240)):
        begins = max(arrived, till_free)
        paid = begins + rng.uniform(40, 100)
        asked = max(paid, service_free) if through_inbox else paid
        service_free = asked + (60 if 7200 <= asked < 9600 else 0.3)
        till_free = paid if through_inbox else service_free
        waited.append((arrived, begins - arrived))
        points_took.append((paid, service_free - paid))
    return waited, points_took
```

![Three strips over one Saturday: customers' waits climb to twelve minutes around 12:30 when the till calls the club itself; with an inbox they stay below four minutes; the points arrive at most two minutes late](06-saturday.svg)
<p align="center">Figure 6: the same customers twice; the second strip has the ordinary queues of the day and no trace of the club's trouble</p>

| | Till calls the club | Till fills an inbox |
| --- | --- | --- |
| mean wait of customers arriving 12:00 to 13:00 | 380 s | 36 s |
| longest wait of the day | 729 s | 225 s |
| customers who waited over five minutes | 21 | 0 |
| latest arrival of points after payment | 60 s | 106 s |

This is one Saturday, chosen because it shows the effect clearly. Over a hundred of them the noon hour has a mean wait of 262 seconds without the inbox and 48 with it. Look also at what happens *after* 12:40 in the first strip. The club is quick again, and the queue is not gone until five past one. A listener that dawdles for a while costs the till more than that while.

The last row is the price. The points come up to 106 seconds late, instead of 60, and nobody at the till hears whether they came at all. The inbox moves the waiting from people who mind to a place where nobody does.

### An inbox that fills up

What if the club is down until Monday? A few hundred sales wait, which is nothing. What if it never comes back? Then the inbox grows until the program runs out of memory, weeks later, with an error in some innocent place. So it has a limit, and at the limit something has to give. There are only four choices, and somebody should choose.

| At the limit | Good for | Danger |
| --- | --- | --- |
| refuse the new one, loudly | points, letters: work that must be done | the caller has to do something with the refusal |
| drop the oldest | a live temperature, a map position | silent loss if used for the wrong thing |
| make the publisher wait | a copy job that can slow down | the till stands still again |
| keep only the newest of each kind | screens, totals | wrong for anything that counts |

`put` raises an error, which the bulletin catches and reports, so a full inbox turns into a line in the log for every sale. For points that is still not enough, since an inbox is memory and dies with the program. The club's points belong on a `Follower`, which has the log as its inbox: it has no limit but the disk, and survives the power cut. Use an `Inbox` for a listener that is slow and whose work may be lost.

The last row of the table is built in. Give the inbox a `same` function, and a new announcement with the same key replaces the one that is waiting. The back-office screen redraws the day's total; if six sales come while it is still drawing, it needs one more drawing and not six. `Inbox(screen.redraw, same=lambda sale: "takings")` never holds more than one entry. It is the right-hand column of the earlier table at work: a *state* may skip what is out of date, and a count may not.

### Sixty boxes at once

The opposite of a slow listener is a publisher in a hurry. On Tuesdays the van brings sixty titles. `StockBook` could announce `stock_arrived` for each, and that is sixty redraws of the screen, sixty calls to the website, and sixty letters if somebody is waiting. Or it could announce one `delivery_unpacked` with sixty lines.

Ask what happened, in the words of the shop. *A delivery came.* Nobody says that sixty deliveries came. The event should be as large as the deed, and a listener that wants single titles can walk through the lines. It cannot go the other way: from sixty separate events, no listener can tell when the delivery is complete, or whether the fifty-ninth was the last. The sale of three books has been one event with three lines from the first page, for the same reason. If you find yourself wishing for a "that was all" announcement, the event was cut too small.

## Version seven: the board that arrives late

The board by the door is ready, the class takes eight lines, and one more in the wiring makes it listen. On the first morning it is empty. It has heard about no sales, because the sales happened before it was there.

A listener hears the present. The log has the past. So hand the board the log first and the bulletin afterwards. The words "first" and "afterwards" hide a trap, since the shop does not stop selling while the board reads.

![Three ways to change from reading the log to listening: reading first misses the sale made in between; listening first counts it twice; listening into a tray while reading, and skipping what the log already gave, counts it once](06-handover.svg)
<p align="center">Figure 7: sale 5 is made in the seconds between; only the third way counts it once</p>

### Python
```python
class Bestsellers:
    def __init__(self):
        self.copies = {}

    def on_sale(self, sale):
        for line in sale.lines:
            self.copies[line.book] = self.copies.get(line.book, 0) + line.copies

    def top(self, n):
        return sorted(self.copies, key=lambda book: (-self.copies[book], book))[:n]


def join_late(log, bulletin, action):
    """Every sale in the log so far, then every new one: each once, in order. Returns stop."""
    last, ready, early = 0, False, []

    def on_sale(sale):
        nonlocal last
        if not ready:
            early.append(sale)      # made while we were still reading the log
        elif sale.number > last:    # otherwise the log has already told us
            action(sale)
            last = sale.number

    stop = bulletin.listen("sale_completed", on_sale)  # first listen, then read
    for sale in log.after(0):
        action(sale)
        last = sale.number
    ready = True
    for sale in early:
        on_sale(sale)
    return stop
```

### TypeScript
```typescript
class Bestsellers {
  readonly copies = new Map<string, number>();

  onSale(sale: SaleCompleted): void {
    for (const { book, copies } of sale.lines) this.copies.set(book, (this.copies.get(book) ?? 0) + copies);
  }

  top(n: number): string[] {
    const byCopies = ([a, x]: [string, number], [b, y]: [string, number]): number => y - x || (a < b ? -1 : 1);
    return [...this.copies].sort(byCopies).slice(0, n).map(([book]) => book);
  }
}

function joinLate(
  log: { after(position: number): Iterable<SaleCompleted> },
  board: Noticeboard<ShopTopics>,
  action: (sale: SaleCompleted) => void,
): () => void {
  // Every sale in the log so far, then every new one: each once, in order. Returns stop.
  let last = 0;
  let ready = false;
  const early: SaleCompleted[] = [];
  const onSale = (sale: SaleCompleted): void => {
    if (!ready) {
      early.push(sale); // made while we were still reading the log
    } else if (sale.number > last) { // otherwise the log has already told us
      action(sale);
      last = sale.number;
    }
  };
  const stop = board.listen("sale_completed", onSale); // first listen, then read
  for (const sale of log.after(0)) {
    action(sale);
    last = sale.number;
  }
  ready = true;
  early.forEach(onSale);
  return stop;
}
```

Listen first, into a tray. Then read the log. Then empty the tray, skipping every sale whose number the log has already given. The numbers do the work: without them, nothing could tell sale 5 from the tray and sale 5 from the log apart. In a program with one thread and no `await`, no sale can squeeze in between the two lines, and the simple order would do. With two tills, or a log that is read from a database while the program goes on, it happens in the first busy week. With several *threads* the change-over needs a lock of its own, since a sale may arrive between the last look into the tray and the word "ready".

Now the owner asks for "bestsellers this *week*", and there the log has a surprise. `SaleCompleted` has a number and a total, and no date. Nobody needed one: the listeners were told at once, and "now" was always the right answer. A log is read later, by people with questions that did not exist when it was written. Every entry should say when it happened, by the clock of whoever recorded it. The field can be added today, with a default for the old entries, but the dates of the old entries are gone. The board has to say "since 1 December".

### What must not be told twice

Reading the past into a new listener is so convenient that somebody will do it to the old ones as well. The following incident is invented, and so is the shop, which never got as far as version three.

| When | What happened |
| --- | --- |
| Tue 17:40 | A new colleague adds the board. The quickest way to fill it seems to be `for sale in log.after(0): bulletin.announce("sale_completed", sale)`. |
| Tue 17:55 | Tried on the test shop. The board fills up. The test shop has no email service and nine sales. |
| Wed 08:50 | Installed. The board fills up. 412 sales are announced again, to everybody. |
| Wed 08:51 | 288 customers receive a second receipt, some for books they bought in September. |
| Wed 09:10 | The first two telephone the shop, and ask whether their card has been charged again. The owner believes that it has, takes the card reader out of service, and rings the bank. |
| Wed 09:30 | The website shows a third of the titles as sold out. Every sale has been taken off the stock a second time. |
| Wed 10:15 | The bank confirms that there were no charges. Somebody looks at what was installed that morning. |
| Wed, until 18:00 | Counting shelves. |

What was *seen* looked like a payment fault. What was *true* was that a fact had been told twice to people who act on it. An announcement says "this has just happened", and for 412 sales that was a lie.

Three changes were made. A replay now goes to one named listener, as in `join_late`, and never through the bulletin. The listeners were sorted into those that only *remember* something (takings, bestsellers, a search index), which may be wiped and filled again from the log at any time, and those that *do* something in the world (letters, orders, points at the club), which never see a replay. And the receipts were moved to a `ReceiptSender` with its record of numbers, which had been planned since spring. With that record, the mistake would have sent nothing.

## Version eight: why is this book on the order?

**Interviewer:** The distributor has sent twelve copies of a book that nobody remembers ordering.
**Candidate:** What does the day log say?
**Interviewer:** "Order line added." Eleven hundred times this month.

This is the bill for the first page of this chapter. When the till called everybody, a debugger or a stack trace showed who had called whom. With a queued bulletin, the call that adds a line to the order comes from the bulletin's own loop, and so does every other call. The cause has been cut off, on purpose.

It can be written down instead. While the bulletin delivers one announcement, any new one must come from a listener of that one. So give each a number, and note under which number it was made.

### Python
```python
@dataclass(frozen=True)
class Told:
    number: int
    topic: str
    details: object
    cause: int | None  # the number of the announcement during which this one was made
    depth: int         # 1 for a first cause


class TracingBulletin:
    """A queued bulletin that remembers what each announcement came from."""

    def __init__(self, on_error=print, deepest=20):
        self._listeners = Bulletin(on_error)
        self._on_error = on_error
        self._deepest = deepest
        self._waiting = deque()
        self._now = None   # the one being delivered
        self.history = []  # every Told; in a shop that runs for months, keep the last few thousand

    def listen(self, topic, action):
        return self._listeners.listen(topic, action)

    def announce(self, topic, details):
        cause, depth = (self._now.number, self._now.depth + 1) if self._now else (None, 1)
        told = Told(len(self.history) + 1, topic, details, cause, depth)
        self.history.append(told)
        if depth > self._deepest:
            self._on_error(RuntimeError(f"{depth} deep: " + " -> ".join(self.why(told.number)[-3:])))
            return
        self._waiting.append(told)
        if self._now:
            return  # the loop below will reach it
        try:
            while self._waiting:
                self._now = self._waiting.popleft()
                self._listeners.announce(self._now.topic, self._now.details)
        finally:
            self._now = None
            self._waiting.clear()

    def why(self, number):
        """The topics that led to this announcement, the first cause first."""
        chain = []
        while number is not None:
            told = self.history[number - 1]
            chain.append(told.topic)
            number = told.cause
        return chain[::-1]
```

### TypeScript
```typescript
type Told<Topics> = Readonly<{
  number: number;
  topic: keyof Topics;
  details: Topics[keyof Topics];
  cause: number | null; // the number of the announcement during which this one was made
  depth: number; // 1 for a first cause
}>;

class TracingBulletin<Topics extends Record<string, unknown>> {
  // A queued bulletin that remembers what each announcement came from.
  readonly history: Told<Topics>[] = []; // in a shop that runs for months, keep the last few thousand
  private waiting: Told<Topics>[] = [];
  private now: Told<Topics> | null = null; // the one being delivered
  private readonly listeners: Bulletin<Topics>;
  private readonly onError: (error: unknown) => void;
  private readonly deepest: number;

  constructor(onError: (error: unknown) => void = console.error, deepest = 20) {
    this.listeners = new Bulletin<Topics>(onError);
    this.onError = onError;
    this.deepest = deepest;
  }

  listen<K extends keyof Topics>(topic: K, action: Action<Topics[K]>): () => void {
    return this.listeners.listen(topic, action);
  }

  announce<K extends keyof Topics>(topic: K, details: Topics[K]): void {
    const depth = (this.now?.depth ?? 0) + 1;
    const told: Told<Topics> = { number: this.history.length + 1, topic, details, cause: this.now?.number ?? null, depth };
    this.history.push(told);
    if (depth > this.deepest) {
      this.onError(new Error(`${depth} deep: ` + this.why(told.number).slice(-3).join(" -> ")));
      return;
    }
    this.waiting.push(told);
    if (this.now !== null) return; // the loop below will reach it
    try {
      for (let next = this.waiting.shift(); next !== undefined; next = this.waiting.shift()) {
        this.now = next;
        this.listeners.announce(next.topic, next.details);
      }
    } finally {
      this.now = null;
      this.waiting = [];
    }
  }

  why(number: number): string[] {
    // The topics that led to this announcement, the first cause first.
    const chain: string[] = [];
    for (let at: number | null = number; at !== null; at = this.history[at - 1].cause) {
      chain.unshift(String(this.history[at - 1].topic));
    }
    return chain;
  }
}
```

Let the reorder list announce `order_line_added`, make the sale of the trace once more, and read the history.

```text
1  sale_completed                    a first cause
2  stock_ran_low      caused by 1    Rock Pools, 1 left
3  order_line_added   caused by 2    Rock Pools

why(3)    sale_completed -> stock_ran_low -> order_line_added
```

The question about the twelve copies is answered by a line of the history, back to the sale and its number. Print the chain in the order's margin, and the owner need not ask at all.

There is a second use, which is better than the first. `QueuedBulletin` stops a loop after a thousand deliveries and says that there may be one. This one knows how *deep* the present announcement is. Real chains in the shop are three deep. At more than twenty it reports the end of the chain, and that names the culprits:

```text
21 deep: price_changed -> page_updated -> price_changed
```

Breadth cannot fool it. A delivery of two thousand titles that causes two thousand announcements is two deep. A loop of two tiny listeners is deep without end.

The cause is only known as long as the consequences are announced *during* the delivery. A listener behind an `Inbox` works later, when the bulletin is busy with something else or with nothing. If its consequences should be traceable too, the number has to travel with the details, into the inbox, into the log and to other programs. That is why events that leave a program so often carry two numbers: their own, and that of the event that caused them.

## What each version cost

Counted from the Python listings, without blank lines and simulations.

| Version | New lines | Edits to code that already worked |
| --- | --- | --- |
| one: a bulletin and a wired shop | 120 | the coupled till, 23 lines, was thrown away |
| two: announcements wait their turn | 27 | none; `open_shop` is given another bulletin |
| three: a log and its followers | 41 | two lines of wiring: the mailer leaves the bulletin |
| four: a look at the shelves every night | 4 | none |
| five: returns | 37 | none |
| six: an inbox | 28 | one line of wiring |
| seven: a board that arrives late | 26 | none |
| eight: every announcement knows its cause | 43 | none; `open_shop` is given another bulletin |

The till is not in the right-hand column at all. It has announced `sale_completed` since the first day, and seven versions have gone past it. That was the promise, and it held.

The other column tells a less comfortable story. Version one, which does what the owner asked for, takes 120 lines. The later versions add 206, and only the 37 lines for returns and the 8 of the board itself bring something that a customer or the owner would recognise. The rest makes up for what an announcement does not do: it does not wait its turn, does not survive a restart, does not notice what it missed, does not hurry a slow listener, does not tell latecomers and does not say where it came from. A direct call has none of these problems. It has the one problem that this chapter began with.

So the trade is real, and it can be put in one sentence. The bulletin makes *adding* a consequence cheap, and makes *relying* on one expensive. For consequences that somebody relies on, count those lines before you choose.

## The bell foundry's price sheet

In the shop, a listener writes something down and that is the end of it. Now let the listeners produce values that others listen to in turn.

**Interviewer:** A foundry casts bells. The price list depends on the price of copper and tin, which arrives every morning. We'd like a sheet that follows it.
**Candidate:** How does the metal get into a price?
**Interviewer:** Our bronze is 78 parts copper and 22 parts tin. A ship's bell takes six kilos, and 95.00 of work.
**Candidate:** And the customer pays that plus something?
**Interviewer:** 199.00 on the list. When bronze costs more than 12.00 a kilo, we add a surcharge of 7.00 for each 1.00 above it.
**Candidate:** What do you do with the numbers?
**Interviewer:** The website shows the price. And if the margin on a bell falls below 30.00, the owner wants a message on her phone, because then we stop taking orders until she has looked.
**Candidate:** How many bells?
**Interviewer:** Forty sizes. Everything hangs on the same two metals.

Every number is either typed in or worked out from others, and a change has to travel. The first design that comes to mind is an observer at every cell. Each formula listens to the cells that it uses, and when one of them changes, it calculates itself again and announces its own new value.

```python
class EagerSheet:
    """Every cell tells the next at once. Simple, and wrong for a moment on every change."""

    def __init__(self):
        self.values = {}
        self.calculated = 0
        self._bulletin = Bulletin()

    def number(self, name, value):
        self.values[name] = value

    def formula(self, name, uses, function):
        def calculate(_):
            self.calculated += 1
            self.values[name] = function(*(self.values[used] for used in uses))
            self._bulletin.announce(name, self.values[name])

        calculate(None)
        for used in uses:
            self._bulletin.listen(used, calculate)

    def watch(self, name, action):
        return self._bulletin.listen(name, action)

    def change(self, **numbers):
        for name, value in numbers.items():
            self.values[name] = value
            self._bulletin.announce(name, value)


def ship_bell(sheet):
    """Prices in cents. 6 kg of bronze, 78 parts copper to 22 parts tin, and 95.00 of work."""
    sheet.number("copper", 900)   # per kg, both invented
    sheet.number("tin", 3000)
    sheet.formula("bronze", ["copper", "tin"], lambda copper, tin: (78 * copper + 22 * tin + 50) // 100)
    sheet.formula("cost", ["bronze"], lambda bronze: 6 * bronze + 9500)
    sheet.formula("surcharge", ["bronze"], lambda bronze: max(0, 7 * (bronze - 1200)))
    sheet.formula("price", ["surcharge"], lambda surcharge: 19900 + surcharge)
    sheet.formula("margin", ["price", "cost"], lambda price, cost: price - cost)
    return sheet
```

This is short and pleasant to read, and after every change all the values are right. Type in a copper price of 10.00 instead of 9.00. The margin rises, from 33.62 to 34.40, because the surcharge climbs faster than the cost. The owner's phone buzzes: margin 28.94, stop taking orders.

![A graph of cells: copper and tin feed bronze, bronze feeds cost and surcharge, surcharge feeds price, cost and price feed margin; numbered arrows show that margin is calculated first with the new cost and the old price, giving 28.94, and again at the end](06-sheet-graph.svg)
<p align="center">Figure 8: two ways lead from bronze to margin, and the news arrives by the short one first</p>

Follow the numbers in the figure. Bronze tells `cost` first, `cost` tells `margin`, and `margin` subtracts a cost of today from a price of yesterday. A moment later the surcharge and the price have caught up and the margin is calculated again, correctly. For an instant the sheet held a combination of values that was never true. In reactive programming this is called a *glitch*, and wherever two paths lead from one cell to another, it is waiting.

A program that only reads the sheet in the evening will never see it. A listener sees everything. It cannot tell a passing value from a settled one, and this one has a telephone.

How bad is it here? Work out the settled margin on paper, in cents, for a bronze price of $b$. Below 12.00 there is no surcharge, and the margin is $19900 - 9500 - 6b$, which falls as bronze gets dearer. Above 12.00 the surcharge adds $7b$ against a cost of $6b$, so it rises again. The lowest point lies exactly at 12.00, and there the margin is 32.00. As long as wages stay the same, no metal price in the world can bring the settled margin below 30.00. Every message that the owner has ever had from this sheet on a morning when only the metals moved was false.

### Settle first, then tell

Two rules cure it. Calculate each cell only when everything it uses has settled. And tell the watchers nothing until the whole sheet has.

### Python
```python
class Sheet:
    """Numbers and formulas. Watchers hear of a change once, when everything has settled."""

    def __init__(self, bulletin=None):
        self._values = {}
        self._formulas = {}  # name -> (function, names it uses), in the order of definition
        self._board = bulletin if bulletin is not None else QueuedBulletin()
        self.calculated = 0

    def __getitem__(self, name):
        return self._values[name]

    def number(self, name, value):
        self._check_new(name)
        self._values[name] = value

    def formula(self, name, uses, function):
        self._check_new(name)
        missing = [used for used in uses if used not in self._values]
        if missing:
            raise ValueError(f"{name} uses {', '.join(missing)}, which is not defined yet")
        self._formulas[name] = (function, tuple(uses))
        self._values[name] = function(*(self._values[used] for used in uses))

    def watch(self, name, action):
        self[name]  # an unknown name is an error now, not silence later
        return self._board.listen(name, action)

    def change(self, **numbers):
        wrong = [name for name in numbers if name not in self._values or name in self._formulas]
        if wrong:
            raise ValueError(f"not a number that can be set: {', '.join(wrong)}")
        values = self._values | numbers  # a copy: if a formula fails, nothing has changed
        changed = {name for name in numbers if numbers[name] != self._values[name]}
        for name, (function, uses) in self._formulas.items():
            if changed.isdisjoint(uses):
                continue
            self.calculated += 1
            values[name] = function(*(values[used] for used in uses))
            if values[name] != self._values[name]:
                changed.add(name)
        self._values = values
        for name in values:
            if name in changed:
                self._board.announce(name, values[name])

    def _check_new(self, name):
        if name in self._values:
            raise ValueError(f"{name} is already defined")
```

### TypeScript
```typescript
type Formula = Readonly<{ uses: readonly string[]; work: (...numbers: number[]) => number }>;

class Sheet {
  // Numbers and formulas. Watchers hear of a change once, when everything has settled.
  calculated = 0;
  private values = new Map<string, number>();
  private readonly formulas = new Map<string, Formula>(); // in the order of definition
  private readonly board = new QueuedBulletin<Record<string, number>>();

  get(name: string): number {
    const value = this.values.get(name);
    if (value === undefined) throw new Error(`${name} is not defined yet`);
    return value;
  }

  number(name: string, value: number): void {
    this.checkNew(name);
    this.values.set(name, value);
  }

  formula(name: string, uses: readonly string[], work: (...numbers: number[]) => number): void {
    this.checkNew(name);
    const value = work(...uses.map((used) => this.get(used)));
    this.formulas.set(name, { uses, work });
    this.values.set(name, value);
  }

  watch(name: string, action: Action<number>): () => void {
    this.get(name); // an unknown name is an error now, not silence later
    return this.board.listen(name, action);
  }

  change(numbers: Readonly<Record<string, number>>): void {
    const values = new Map(this.values); // a copy: if a formula fails, nothing has changed
    const changed = new Set<string>();
    const put = (name: string, value: number): void => {
      if (value !== this.values.get(name)) changed.add(name);
      values.set(name, value);
    };
    for (const [name, value] of Object.entries(numbers)) {
      if (!values.has(name) || this.formulas.has(name)) throw new Error(`not a number that can be set: ${name}`);
      put(name, value);
    }
    for (const [name, { uses, work }] of this.formulas) {
      if (!uses.some((used) => changed.has(used))) continue;
      this.calculated += 1;
      put(name, work(...uses.map((used) => values.get(used) ?? NaN)));
    }
    this.values = values;
    for (const [name, value] of values) if (changed.has(name)) this.board.announce(name, value);
  }

  private checkNew(name: string): void {
    if (this.values.has(name)) throw new Error(`${name} is already defined`);
  }
}
```

The first rule needs an order in which every formula comes after the cells it uses. Such an order is called *topological*, and there are algorithms to find one. This sheet gets it for nothing: `formula` refuses names that are not defined yet, so the order of definition *is* a topological order. The same check makes a circle impossible. A cell could only take part in one if it used something defined after it.

`change` then walks down the formulas once. `changed` holds the names whose values differ from before; a formula that uses none of them is skipped. If a formula comes out the same, its name does not go into the set, and everything that hangs on it alone is skipped as well. The surcharge is a good example: as long as bronze stays below 12.00 it is zero, and changes in the metal price stop there.

Three more details carry weight. The new values are worked out in a copy, so if a formula divides by zero on a day without a tin price, the sheet still shows yesterday, complete, and not half of each. The watchers are told through a `QueuedBulletin`, so one that changes another number starts a new round after this one instead of inside it. And `change` accepts several numbers together.

That last one matters more than it seems to. Copper goes to 11.00 and tin falls to 24.00 on the same morning. Typed in one after the other, no sheet can know that a second number is on its way. Here is what a watcher of the margin hears.

| | What the watcher of the margin hears |
| --- | --- |
| `EagerSheet` | 24.26, 35.18, 43.10, 33.86 |
| `Sheet`, two calls of `change` | 35.18, 33.86 |
| `Sheet`, one call with both numbers | 33.86 |

The first number would have stopped the orders, and the third would have made somebody happy for a moment. The middle row is glitch-free and still says 35.18, which was the margin at no time today: copper and tin came in one message. What belongs together must be changed together, and only the caller knows what belongs together.

### Before and after

The website only needs the new price. The owner's telephone would like to say more. On the day when the work on a bell goes from 95.00 to 99.00, it should read: "margin down from 33.62 to 29.62". A watcher could remember the last value that it was told, and then each watcher has a memory of its own, which is empty after a restart. The sheet has both values at hand in `change`, in the old map and in the new one. Announcing the pair costs nothing, and it lets a watcher see the *crossing* that the bookshop needed: was at or above 30.00, is below. Without the pair, a margin that stays around 29.62 for three weeks sends a message on every morning on which it moves by a cent.

Give both values when listeners react to a change, and the new one alone when they show a state. If you give both, a lost message shows too: its "before" is not the last "after".

### Why the small sheet hides the cost

On the ship's bell the eager sheet calculates 6 cells for a change of copper, and the calm one 5. Nobody would notice. Let the sheet grow in depth: put layers of two cells on top of each other, each cell using both cells of the layer below, and change one number at the bottom.

| Layers | Cells calculated, `EagerSheet` | Cells calculated, `Sheet` |
| --- | --- | --- |
| 1 | 2 | 2 |
| 2 | 6 | 4 |
| 5 | 62 | 10 |
| 10 | 2,046 | 20 |
| 15 | 65,534 | 30 |

Each announcement in one layer causes two in the next, so the work doubles with every layer: $2^{n+1} - 2$ for $n$ layers. That is a sheet with thirty formulas in it. Nobody draws such a tower on purpose. But "subtotal, discount, tax, total, share, rounded share", each using two of the earlier ones, is one that people build in an afternoon.

### What was given up

`Sheet` checks every formula on every change, if only to skip it. For forty bells with five formulas each that is 200 looks, and no reason to worry. For a sheet with a million cells, keep a list for each cell of those that use it, and walk only the part that is reached.

There is also the opposite approach. On a change, mark the cells that depend on it as *stale* and calculate nothing. A stale cell calculates itself when somebody reads it. That is right for a sheet that changes a hundred times for every time that it is read, and useless for the owner's alarm, because an alarm is a cell that nobody reads. It wants to be told.

And the formulas must be pure calculations. One that sends a message or reads the clock would do so at moments that depend on what the sheet decided to skip. Watchers act, formulas calculate. The shop kept the same two apart when it sorted out what may be replayed.

## A sheepdog trial in a valley without signal

Both designs so far had their listeners in the same program. A listener that is called has heard. Now put some distance between them.

**Interviewer:** Every June there is a sheepdog trial in our valley. Sixty dogs, four phases each: gather, drive, split, pen. The judges sit in a caravan and write down points. People want to follow it.
**Candidate:** Where are they?
**Interviewer:** On the hill, in the beer tent, at home. There is a big board by the gate, and about three hundred phones.
**Candidate:** What is the signal like?
**Interviewer:** You can stand up and have it, and sit down and lose it.
**Candidate:** Do points ever change after they are given?
**Interviewer:** Now and then. A judge sees that he has written them in the wrong row.
**Candidate:** What is worse, a phone that is a minute behind or a phone that is wrong?
**Interviewer:** Behind is fine. Last year two people had different winners on their phones until the evening, and there was a bet.

The caravan sends a small message for every mark, to all who listen. A message may be lost, may come twice, may overtake another. And here is the difficulty: a phone that has missed a mark looks exactly like a phone for which there was no mark. Nothing on it is broken. It is quietly wrong.

The bookshop solved half of this already. A follower that remembers its position can always say what it needs next. So number the marks, and let each phone remember the last number it has.

### Python
```python
@dataclass(frozen=True)
class Mark:
    number: int  # 1, 2, 3 and so on, without a gap
    dog: str
    phase: str
    points: int  # what stands on the sheet now, not the difference


@dataclass(frozen=True)
class Beat:
    number: int  # "the last mark was number so-and-so"


@dataclass(frozen=True)
class Everything:
    number: int
    points: dict


class ScoreFeed:
    """The judges' table. Numbers every mark, sends it without a promise, and brings anybody up to date."""

    def __init__(self, send, keep=40):
        self._send = send
        self._points = {}  # (dog, phase) -> points
        self._recent = deque(maxlen=keep)
        self.number = 0

    def enter(self, dog, phase, points):
        self.number += 1
        mark = Mark(self.number, dog, phase, points)
        self._points[dog, phase] = points
        self._recent.append(mark)
        self._send(mark)

    def beat(self):
        self._send(Beat(self.number))

    def since(self, number):
        """What somebody needs who has everything up to `number`: a few marks, or the whole sheet."""
        missing = self.number - number
        if 0 <= missing <= len(self._recent):
            return tuple(self._recent)[len(self._recent) - missing:]
        return Everything(self.number, dict(self._points))


class ScoreBoard:
    """One screen or phone. Knows the last number it has, so it knows when it has missed something."""

    def __init__(self, ask):
        self._ask = ask  # ask(number) gives what ScoreFeed.since gives, or None when there is no signal
        self.seen = 0
        self.points = {}
        self.asked = 0

    def hear(self, message):
        if isinstance(message, Mark) and message.number == self.seen + 1:
            self._write(message)
        elif message.number > self.seen:
            self.catch_up()
        # anything else is old news: heard twice, or late

    def catch_up(self):
        self.asked += 1
        answer = self._ask(self.seen)
        if isinstance(answer, Everything):
            self.points, self.seen = dict(answer.points), answer.number
        else:
            for mark in answer or ():
                self._write(mark)

    def total(self, dog):
        return sum(points for (name, _), points in self.points.items() if name == dog)

    def _write(self, mark):
        self.points[mark.dog, mark.phase] = mark.points
        self.seen = mark.number
```

### TypeScript
```typescript
type Mark = Readonly<{
  kind: "mark";
  number: number; // 1, 2, 3 and so on, without a gap
  dog: string;
  phase: string;
  points: number; // what stands on the sheet now, not the difference
}>;
type Beat = Readonly<{ kind: "beat"; number: number }>; // "the last mark was number so-and-so"
type Everything = Readonly<{ kind: "everything"; number: number; marks: readonly Mark[] }>;

const cellOf = (mark: Mark): string => JSON.stringify([mark.dog, mark.phase]);

class ScoreFeed {
  // The judges' table. Numbers every mark, sends it without a promise, and brings anybody up to date.
  number = 0;
  private readonly sheet = new Map<string, Mark>();
  private recent: Mark[] = [];
  private readonly send: (message: Mark | Beat) => void;
  private readonly keep: number;

  constructor(send: (message: Mark | Beat) => void, keep = 40) {
    this.send = send;
    this.keep = keep;
  }

  enter(dog: string, phase: string, points: number): void {
    this.number += 1;
    const mark: Mark = { kind: "mark", number: this.number, dog, phase, points };
    this.sheet.set(cellOf(mark), mark);
    this.recent = [...this.recent, mark].slice(-this.keep);
    this.send(mark);
  }

  beat(): void {
    this.send({ kind: "beat", number: this.number });
  }

  since(number: number): readonly Mark[] | Everything {
    // What somebody needs who has everything up to `number`: a few marks, or the whole sheet.
    const missing = this.number - number;
    if (missing >= 0 && missing <= this.recent.length) return this.recent.slice(this.recent.length - missing);
    return { kind: "everything", number: this.number, marks: [...this.sheet.values()] };
  }
}

class ScoreBoard {
  // One screen or phone. Knows the last number it has, so it knows when it has missed something.
  seen = 0;
  asked = 0;
  private sheet = new Map<string, Mark>();
  private readonly ask: (number: number) => readonly Mark[] | Everything | null; // null: no signal

  constructor(ask: (number: number) => readonly Mark[] | Everything | null) {
    this.ask = ask;
  }

  hear(message: Mark | Beat): void {
    if (message.kind === "mark" && message.number === this.seen + 1) this.write(message);
    else if (message.number > this.seen) this.catchUp();
    // anything else is old news: heard twice, or late
  }

  catchUp(): void {
    this.asked += 1;
    const answer = this.ask(this.seen);
    if (answer !== null && "kind" in answer) {
      this.sheet = new Map(answer.marks.map((mark) => [cellOf(mark), mark]));
      this.seen = answer.number;
    } else {
      for (const mark of answer ?? []) this.write(mark);
    }
  }

  total(dog: string): number {
    return [...this.sheet.values()].reduce((sum, mark) => sum + (mark.dog === dog ? mark.points : 0), 0);
  }

  private write(mark: Mark): void {
    this.sheet.set(cellOf(mark), mark);
    this.seen = mark.number;
  }
}
```

`hear` sorts every message into one of three cases. The next number in line is written down. A higher one means that something is missing, so ask. A lower or equal one is old news, heard twice or late, and is ignored. There is no fourth case, and that is what makes the phone simple. It does not keep a list of holes or put early messages aside. It has everything up to `seen` and nothing after.

A mark says "dog 38, drive: 17", which is what stands on the judges' sheet, and not "3 more". That is the right-hand column of the table at the beginning of the chapter, chosen for its reason: writing 17 twice does no harm, and a correction is simply another mark for the same cell.

`since` answers in the cheaper of two ways. The feed keeps the last forty marks. Somebody who has missed five gets five. Somebody who has just switched on, or has been out of reach for a long lunch, gets the whole sheet with the number that it stands for, and goes on from there. The feed never keeps the entire history, and it never has to refuse. A whole sheet that says "this is how things stand at mark 214" is called a *snapshot*, and it must carry its number. A sheet without one cannot be joined to the marks that follow it.

### The last mark of the day

Let the valley do its worst. Sixty dogs run, 240 marks are sent to 300 phones, and each message to each phone has its own bad luck. Some are lost, three in a hundred come twice, and three in a hundred are held up behind the next one. Questions get lost at the same rate as marks. `Trusting` is the board that most people would write first: it writes down whatever arrives.

```python
PHASES = ("gather", "drive", "split", "pen")


class Trusting(ScoreBoard):
    """Writes down whatever arrives and never asks."""

    def hear(self, message):
        if isinstance(message, Mark):
            self._write(message)


def afternoon(board_type, lost, beats, phones=300, dogs=60, seed=5):
    """Sixty dogs, four marks each. Every message to every phone is lost, doubled or late by chance."""
    rng, boards = random.Random(seed), []
    late = {}  # phone -> a message that has been held up behind the next one

    def send(message):
        for n, board in enumerate(boards):
            if rng.random() < lost:
                continue
            arriving = [message] * (2 if rng.random() < 0.03 else 1)
            if rng.random() < 0.03 and n not in late:
                late[n] = message
                continue
            if n in late:
                arriving.append(late.pop(n))
            for each in arriving:
                board.hear(each)

    feed = ScoreFeed(send)
    boards += [board_type(lambda number: None if rng.random() < lost else feed.since(number)) for _ in range(phones)]
    for dog in range(dogs):
        for phase in PHASES:
            feed.enter(f"dog {dog + 1}", phase, rng.randint(5, 25))
    for _ in range(beats):
        feed.beat()
    truth = feed.since(-1).points
    wrong = sum(board.points != truth for board in boards)
    return wrong, sum(board.asked for board in boards) / phones
```

How many of the 300 phones show a wrong sheet at the end of the afternoon?

| Messages lost | `Trusting` | `ScoreBoard` | `ScoreBoard`, one beat at the end | five beats |
| --- | --- | --- | --- | --- |
| 1 in 100 | 277 | 9 | 0 | 0 |
| 1 in 10 | 300 | 34 | 9 | 0 |
| 1 in 4 | 300 | 102 | 42 | 3 |

With one message in a hundred lost, 277 of 300 phones are wrong. That is no surprise after a short calculation: a phone is right only if it was lucky 240 times running, and $0.99^{240}$ is about 0.09.

The second column needs more thought. These phones notice every gap. Why are 34 of them still wrong when one message in ten is lost? Because a gap is noticed when the *next* message arrives, and after the last mark of the day there is no next message. A listener cannot hear a silence. It cannot tell "nothing has happened" from "I have not been told".

So the feed must speak when it has nothing to say. `beat` sends the number of the last mark, every twenty seconds, whether anything has happened or not. A phone that has 213 and hears "the last was 214" asks. A beat can be lost like everything else, and so can the question that it causes, so at one in ten a beat fails to help about one time in five, and nine phones are left. Five failures in a row happen to one phone in four thousand. In the valley the beats never stop, and a phone is wrong for twenty seconds, or forty, and then it is right.

![Messages between the judges' table and a phone: mark 212 is lost and noticed when 213 arrives; mark 214 is lost and noticed only when a beat says that the last was 214](06-gap.svg)
<p align="center">Figure 9: a gap shows when something comes after it; the beat makes sure that something always does</p>

The beat gives the phone something else. It can say how old its knowledge is. "Nothing heard for three minutes" next to the standings is a better answer to a bet than standings alone.

### Why not send everything, every time?

It is a fair question, because sending the whole sheet after every mark needs none of this machinery. A phone that misses one gets the next. Written as JSON, a mark is about 52 bytes and the full sheet after the last dog about 3,250.

| | Bytes for one phone | For 300 phones |
| --- | --- | --- |
| every mark once | 12 kB | 3.7 MB |
| the whole sheet after every mark | 388 kB | 116 MB |
| the whole sheet once a minute, for eight hours | up to 1.6 MB | up to 470 MB |

For the board by the gate, which is one listener on a cable, send the whole sheet and go home early. For phones on a hill with one bar of signal, 388 kilobytes in small pieces is not outrageous either, and if the organisers have one evening to build it, it is the right design, with the number of the latest mark printed on the page. The feed earns its place when the sheet is large, the changes are small or the listeners are many. A design that sends states has a cheap version and an expensive version, and the cheap one is a good place to start.

### When the mast comes back

At two in the afternoon the mast on the ridge fails. All 300 phones go quiet, and at four they all come back. What happens in the first second? Every phone hears the next beat, sees that it is far behind, and asks. About sixty marks have been missed, the feed keeps forty, so each gets the whole sheet: 300 answers of 3,250 bytes, about a megabyte in one moment, from a laptop in a caravan with a signal that is only just alive. Some of the answers are lost, and those phones ask again at the next beat, together.

Listeners that react to the same event react at the same time. It is the one thing they have in common. The cure is to make them different: a phone that has to ask waits a random part of the next twenty seconds first. The megabyte becomes fifty kilobytes a second, and nobody on the hill notices that some phones were twenty seconds later than others. If a second question fails, wait longer the next time. The feed can help as well. It makes the text of the whole sheet once for each number and hands out the same text three hundred times, instead of building it three hundred times.

You will not find this in a test with one phone. It is worth a question for every design in which many listen: *what is the largest number of listeners that will do the same thing in the same second, and what do they do it to?*

Two loose ends. The beats and marks go to anybody who listens, and there is no list of phones in the caravan. A phone that is switched off costs nothing, so no `stop` is needed. And the numbers live in one computer. If it restarts and begins again at 1, all phones will treat the rest of the day as old news. Exercise 9 deals with that.

## The school's telephone tree

The third design turns the first one's proudest feature into its problem. The bulletin does not know who listens. Sometimes that is precisely what somebody wants to know.

**Interviewer:** A village school. When it snows in the night, the head decides at six whether the bus can come up the hill. By half past seven, 120 families have to know.
**Candidate:** A message to all phones?
**Interviewer:** We send one. A third of the parents have their phones silent until seven, and one family walked down the hill in a snowstorm. Now we ring people. A telephone wakes them up.
**Candidate:** Who rings 120 families?
**Interviewer:** The head did, last January. It took until eight.
**Candidate:** Then other families have to help.
**Interviewer:** They would. But she wants to know who has *not* been reached. Somebody can knock on a door.

A bulletin tells everybody it knows of, and has no opinion about those who did not hear. Here the wish is the opposite. The announcement is not finished when it has been made. It is finished when nobody is left who has not heard.

### A tree of calls

Let the school ring three families, and each of those ring three more. The number of callers triples with every round, and four rounds are enough for 120. The list can be made once, in autumn, and everybody pins three names beside the telephone.

There is a cost to relying on listeners to pass the news on. A family that does not answer is not only one family. Everybody below it in the tree is not rung either, and nobody notices, for the people who were not rung have nothing to complain about yet. So the rule needs a second half: *if nobody answers, take over their list*.

### Python
```python
from collections import Counter
from heapq import heappop, heappush


@dataclass(frozen=True)
class Spread:
    heard: dict       # name -> the minute in which they heard
    silent: tuple     # rung, and nobody answered
    never_rung: tuple
    calls: Counter    # name -> calls they made


def spread(names, fan_out, answers, take_over=True):
    """Rings round a tree of families; a call takes a minute. names[0] begins.

    The family at place i rings the `fan_out` places after i * fan_out."""
    if fan_out < 1:
        raise ValueError("everybody has to ring at least one other")

    def below(place):
        return range(place * fan_out + 1, min(place * fan_out + fan_out + 1, len(names)))

    heard, silent, calls = {names[0]: 0}, [], Counter()
    to_ring, free = {0: deque(below(0))}, [(0, 0)]  # free: (minute, place) of everybody by a telephone
    while free:
        minute, caller = heappop(free)
        if not to_ring[caller]:
            continue
        place = to_ring[caller].popleft()
        calls[names[caller]] += 1
        if answers(names[place]):
            heard[names[place]] = minute + 1
            to_ring[place] = deque(below(place))
            heappush(free, (minute + 1, place))
        else:
            silent.append(names[place])
            if take_over:
                to_ring[caller].extend(below(place))  # nobody there, so their list becomes ours
        heappush(free, (minute + 1, caller))
    rung = heard.keys() | set(silent)
    return Spread(heard, tuple(silent), tuple(name for name in names if name not in rung), calls)
```

### TypeScript
```typescript
type Spread = Readonly<{
  heard: ReadonlyMap<string, number>; // name -> the minute in which they heard
  silent: readonly string[]; // rung, and nobody answered
  neverRung: readonly string[];
  calls: ReadonlyMap<string, number>; // name -> calls they made
}>;

function spread(names: readonly string[], fanOut: number, answers: (name: string) => boolean, takeOver = true): Spread {
  // Rings round a tree of families; a call takes a minute. names[0] begins.
  // The family at place i rings the `fanOut` places after i * fanOut.
  if (fanOut < 1) throw new Error("everybody has to ring at least one other");
  const below = (place: number): number[] =>
    names.slice(place * fanOut + 1, place * fanOut + fanOut + 1).map((_, n) => place * fanOut + 1 + n);
  const heard = new Map([[names[0], 0]]);
  const silent: string[] = [];
  const calls = new Map<string, number>();
  const toRing = new Map([[0, below(0)]]);
  let ringing = [0];
  for (let minute = 1; ringing.length > 0; minute++) {
    const next: number[] = [];
    for (const caller of ringing) { // everybody by a telephone makes one call in this minute
      const place = toRing.get(caller)?.shift();
      if (place === undefined) continue;
      calls.set(names[caller], (calls.get(names[caller]) ?? 0) + 1);
      if (answers(names[place])) {
        heard.set(names[place], minute);
        toRing.set(place, below(place));
        next.push(place);
      } else {
        silent.push(names[place]);
        if (takeOver) toRing.get(caller)?.push(...below(place)); // nobody there, so their list becomes ours
      }
      next.push(caller);
    }
    ringing = next.sort((a, b) => a - b);
  }
  const rung = new Set([...heard.keys(), ...silent]);
  return { heard, silent, neverRung: names.filter((name) => !rung.has(name)), calls };
}
```

The function plays one morning minute by minute. A call takes a minute, whether it is answered or not. Everybody who has heard becomes a caller with a list of their own, and `take_over` says whether the caller inherits the list of a family that did not answer. `answers` is a function from outside, so that a test can decide who is asleep.

![A tree of 39 families twice; two families do not answer; without help 15 others below them are never rung and 22 hear; when callers take over the lists, 36 hear](06-phone-tree.svg)
<p align="center">Figure 10: the first three rounds on one invented morning; two silent telephones cost fifteen other families the news, until somebody takes over their lists</p>

In the figure, two silent families cost fifteen others the news. With the second half of the rule all fifteen are rung, one of them does not answer, and the three who sleep are the only ones who miss it.

Try different trees on 500 invented mornings, in which each family sleeps through the telephone one day in ten. At most 108 of 120 can be reached on average, whatever the plan.

```text
             nobody steps in          lists are taken over
calls each   heard   done by minute   heard   done by minute   most calls by one caller
1              9.3        9           108.1       120                  2.8
2             72.6       11           108.1        12                  5.3
3             83.1       12           108.1        12                  7.6
5             91.1       13           108.1        15                 12.0
120          108.1      120           108.1       120                120
```

```python
def mornings(fan_out, take_over, families=120, silent=0.1, count=500, seed=7):
    """The same invented mornings for every tree: each family sleeps through the telephone one day in ten."""
    rng, names = random.Random(seed), ["school", *(f"family {n}" for n in range(1, families + 1))]
    reached = last = busiest = 0
    for _ in range(count):
        asleep = {name for name in names[1:] if rng.random() < silent}
        result = spread(names, fan_out, lambda name: name not in asleep, take_over)
        reached += len(result.heard) - 1
        last += max(result.heard.values())
        busiest += max(result.calls.values())
    return round(reached / count, 1), round(last / count, 1), round(busiest / count, 1)
```

The first line is a chain, each family ringing one other. Without help it dies at the first silent telephone, after nine families on average. The last line is the head doing it alone, which reaches everybody who can be reached and takes two hours. In between, the tree is ten times as fast and loses a quarter of those who could have heard, until the lists are taken over. Then it is as thorough as the head and as fast as the tree.

![Curves of how many of 120 families have heard after each minute: a tree of three calls with lists taken over reaches 108 in about 12 minutes; without help it stops at 83; one caller ringing in turn has reached 36 after 40 minutes](06-heard-by.svg)
<p align="center">Figure 11: average of 200 invented mornings; the tree is fast in both cases, and complete in one</p>

It is worth asking who pays. With three names each and the lists taken over, the busiest family makes seven or eight calls on an average morning, and on a bad one more than twenty. If that is too much, ask for help when a list grows beyond six, which is a message in the other direction.

### Whom do you put at the top?

The list is made in autumn, and usually in alphabetical order. Suppose that half of the families nearly always answer, 99 mornings in a hundred, and the other half 81, so that nine in ten still answer on average. Only the *places* are different.

| Who rings early | Heard, nobody steps in | Heard, lists taken over |
| --- | --- | --- |
| families in no particular order | 83 | 108 |
| the reliable ones first | 105 | 108 |
| the unreliable ones first | 63 | 108 |

The same people, the same telephones, and between 63 and 105 families who know. A silent telephone in the first round costs forty families the news, one in the last round costs one. A family at the bottom answers for itself, and one at the top for forty. With the lists taken over the order hardly matters, except that the bad one takes two minutes longer. Do both, since taking over is a rule for people who have just been woken up, and one morning somebody will forget it.

Programs have the same tree when a listener passes news on to listeners of its own. The part that stands near the root needs the care, the tests and the alarm, whatever else it does.

### Who has not heard?

The tree is fast because the news travels through many hands, and for the same reason nobody has the whole picture. The caller at the bottom knows that the Novaks did not answer. The head does not. So the answers have to travel back up. Each family rings back the one who rang them when their list is done, with the names that did not answer, and the lists run together at the school.

At the school there is a list of all families, and each name is ticked off.

### Python
```python
class Roll:
    """Who ought to hear a notice, and who has said that they did."""

    def __init__(self, names):
        self._waiting = dict.fromkeys(names)
        self._known = frozenset(self._waiting)

    def confirm(self, name):
        if name not in self._known:
            raise ValueError(f"{name} is not on the roll")
        self._waiting.pop(name, None)  # saying it twice is fine

    def waiting(self):
        return list(self._waiting)
```

### TypeScript
```typescript
class Roll {
  // Who ought to hear a notice, and who has said that they did.
  private readonly known: ReadonlySet<string>;
  private readonly open: Set<string>;

  constructor(names: Iterable<string>) {
    this.known = new Set(names);
    this.open = new Set(this.known);
  }

  confirm(name: string): void {
    if (!this.known.has(name)) throw new Error(`${name} is not on the roll`);
    this.open.delete(name); // saying it twice is fine
  }

  waiting(): string[] {
    return [...this.open];
  }
}
```

It is a small class with one unusual property: it has to know everybody. The bulletin was proud of not knowing its listeners. A `Roll` is useless without them. Both are right, for different promises. "I have told whoever wanted to know" needs no list. "Everybody who must know has heard" cannot even be stated without one, and the list has to come from somewhere, be kept up to date when a family moves away, and be somebody's job.

By half past six `waiting()` gives twelve names. Now people do what programs cannot. Two families live next to the baker, one is on holiday, and somebody walks over to the Novaks.

In software the same thing goes by the name of *acknowledgement*. When a listener's work must have been done before something else may happen, a backup finished before the old disk is wiped, every branch informed before a price takes effect, then the listeners are not anonymous any more. Keep a roll, set a time by which the last name must be ticked, and decide in advance what happens to those who are still on it.

### The sentence that changes on the way

Three rounds of telephoning have a second weakness, and everybody has played it as a game. "The bus isn't coming, but school is open" goes in at the top and "no school today" comes out at the bottom. Each listener is also a publisher here, and passes on what it understood.

The remedy is one that you have seen. Do not pass on a retelling. Pass on the notice itself, read out word for word, or pass on only its number: "notice 3 is on the school's door and on the website". A thin event that points to the original is slower to use, and it cannot be garbled. The number helps for another reason. At twenty to seven the snow plough comes through, and the head changes her mind. Notice 4 runs down the same tree, some families hear 4 before 3 because somebody rang twice, and whoever hears a lower number than the one they have can ignore it.

## Six ways of letting others know

| | Knows its listeners? | What a listener may miss | When the listener hears | Use it when |
| --- | --- | --- | --- | --- |
| a direct call | exactly one | nothing, or the caller fails | now | you need the answer |
| a bulletin | no | whatever happens before it listens or after a crash | now, inside the caller | several parts of one program are curious |
| an inbox | no | what does not fit in, what a crash destroys | soon | a listener is slow, and its work can be lost |
| a log and followers | no; each remembers its own place | nothing | later, in order | the work must be done |
| a sheet, or a numbered feed of states | no | steps in between, never the end | when things have settled | only the present state matters |
| a tree with a roll | everybody, by name | nothing, without somebody noticing | in rounds | every one of them must have heard |

Read the third column first. It is the question to ask the person who wants to be told, and most people have an answer to it: "may you miss one?" The second question is the one that the bookshop answered for its email service: "if you are not there, should I go on without you?" With those two answers, most of the table falls away.

One design will often use several. The bookshop has a direct call for the card, a bulletin for the screen, an inbox for the club while it was only a trial, and a log for the receipts. It would be a mistake to look for the best one and use it everywhere.

## Refactoring the spinning mill

Nobody starts with a bulletin. What you will usually find is a function that began with one line and has had consequences added to it for years. Farmers bring fleeces to a small mill, which washes, cards and spins them. This runs when a batch comes off the machines.

### Python
```python
def finish_batch(batch, bays, accounts, counters, send):
    """Everything that happens when a batch comes off the machines. Grown over six years."""
    letters = {}
    for farmer, grams, result in batch["fleeces"]:
        if result == "yarn":
            bay = min(number for number, owner in bays.items() if owner is None)
            bays[bay] = farmer
            letters.setdefault(farmer, []).append(f"{grams} g in bay {bay}")
            accounts[farmer] = accounts.get(farmer, 0) + 2 * grams  # cents
        else:
            letters.setdefault(farmer, []).append(f"{grams} g felted, no charge")
    for farmer, parts in letters.items():
        send(farmer, f"Batch {batch['number']}: " + "; ".join(parts))
    counters["batches"] += 1
    if counters["batches"] % 50 == 0:
        send("technician", f"Service due after {counters['batches']} batches")
```

### TypeScript
```typescript
type Batch = Readonly<{ number: number; fleeces: readonly (readonly [farmer: string, grams: number, result: string])[] }>;
type Send = (to: string, text: string) => void;

function finishBatch(
  batch: Batch,
  bays: Map<number, string | null>,
  accounts: Map<string, number>,
  counters: { batches: number },
  send: Send,
): void {
  // Everything that happens when a batch comes off the machines. Grown over six years.
  const letters = new Map<string, string[]>();
  const note = (farmer: string, text: string) => letters.set(farmer, [...(letters.get(farmer) ?? []), text]);
  for (const [farmer, grams, result] of batch.fleeces) {
    if (result === "yarn") {
      const free = [...bays].filter(([, owner]) => owner === null).map(([number]) => number);
      if (free.length === 0) throw new Error("no bay is free");
      const bay = Math.min(...free);
      bays.set(bay, farmer);
      note(farmer, `${grams} g in bay ${bay}`);
      accounts.set(farmer, (accounts.get(farmer) ?? 0) + 2 * grams); // cents
    } else {
      note(farmer, `${grams} g felted, no charge`);
    }
  }
  for (const [farmer, parts] of letters) send(farmer, `Batch ${batch.number}: ` + parts.join("; "));
  counters.batches += 1;
  if (counters.batches % 50 === 0) send("technician", `Service due after ${counters.batches} batches`);
}
```

It works. The mill would like the farmers to get a text message instead of a letter, and the last person who changed this function broke the service counter. Before moving anything, look for what is wrong with it, because a refactoring should not repair faults by accident.

Batch 212 has four fleeces: 2,100 g and 900 g from Aske, 1,500 g from Birk that felted in the wash, and 1,200 g from Moss. The postal service refuses Birk's address. The function has already taken bays 1 to 3 and charged Aske 60.00 and Moss 24.00 when the error comes. Aske's letter is out, Moss's is not, and the batch has not been counted, although it is the fiftieth and the technician is due. Somebody corrects the address and starts the function again. The yarn is given bays 4 to 6 as well, Aske gets a second letter, and both are charged a second time.

### Step 0: write down what each part sees

A test for this function has to be able to compare two versions of it, so it should record what the function *did* and not how. The question is how strictly. If the test insisted on the exact order of all effects, "charge Aske, then letter to Aske, then letter to Moss", no refactoring towards independent consequences could ever pass, because independent things have no order. So keep the order *for each receiver*, and none between them.

```python
def mill_after(finish, batch, batches_before=0, bays=8, post_down_for=()):
    """What each part of the mill looks like afterwards. Order is kept for each receiver, not between them."""
    shelves, accounts, counters, post = dict.fromkeys(range(1, bays + 1)), {}, {"batches": batches_before}, {}

    def send(to, text):
        if to in post_down_for:
            raise ConnectionError(f"no post for {to}")
        post.setdefault(to, []).append(text)

    try:
        finish(batch, shelves, accounts, counters, send)
        trouble = None
    except Exception as error:
        trouble = type(error).__name__
    return {"bays": shelves, "accounts": accounts, "counters": counters, "post": post, "trouble": trouble}


def random_batch(rng):
    fleeces = [(rng.choice(["Aske", "Birk", "Moss"]), rng.randrange(800, 3000, 50),
                "yarn" if rng.random() < 0.8 else "felted") for _ in range(rng.randint(0, 8))]
    return {"number": rng.randint(1, 999), "fleeces": fleeces}


def same_as_before(finish, count=500, seed=8):
    """Does the new version leave the mill exactly as the old one does, on `count` made-up batches?"""
    rng = random.Random(seed)
    for _ in range(count):
        batch, before = random_batch(rng), rng.randint(0, 100)
        if mill_after(finish, batch, before) != mill_after(finish_batch, batch, before):
            return batch, before  # the first one that differs
    return None
```

`same_as_before` runs the old and the new version on 500 made-up batches, and returns the first one on which they differ. For now, the old function is compared with itself, and the answer is `None`. That is worth a run too. A test that fails here depends on the time or on chance.

### Step 1: sort the lines

Take a pencil and put one of three letters at every line. *D* belongs to the deed: without it, the batch is not finished. *Q* asks somebody something. *C* follows from the deed, and nobody inside the function waits for it.

| Line | First guess | On second thoughts |
| --- | --- | --- |
| take the lowest free bay | C, it is only storage | D: the yarn has to be somewhere, and the letter needs the number |
| charge the farmer | D, it is money | C: nothing in the function uses the balance |
| collect words for the letter | C | C, and it needs the bay |
| send the letters | C | C |
| count, and call the technician at 50 | C | C |

No line gets a *Q* here; the bookshop's card reader would have been one. The first two rows are the interesting ones. "It is money" feels important, and importance is not what the letters mean. An important consequence is still a consequence; it may need a log and a follower to be safe, but the deed does not wait for it. The bay looks like housekeeping, and the letter cannot be written without it. When one consequence needs the result of another, one of them is not a consequence.

That is what makes this function hard to take apart, and it is why "turn every line into a listener" fails. If the bays and the letters both listened to `batch_finished`, the letter would depend on who listens first.

![Left: the old function as a loop of steps in which the bay number passes from one step to the next; right: give_bays produces the fact BatchFinished with the bay in it, and charge, letters and count each work from the fact](06-mill.svg)
<p align="center">Figure 12: the bay number was the thread that held the loop together; once it is part of the fact, the three consequences come apart</p>

### Step 2: separate, and keep the order

Do the deed first, write its result down as a fact, and call the consequences one by one, in plain sight.

```python
@dataclass(frozen=True)
class Spun:
    farmer: str
    grams: int
    bay: int | None  # None when the fleece felted


@dataclass(frozen=True)
class BatchFinished:
    number: int
    fleeces: tuple


def give_bays(batch, bays):
    """The deed itself: yarn goes into bays, all of it or none."""
    free = sorted(number for number, owner in bays.items() if owner is None)
    good = sum(result == "yarn" for _, _, result in batch["fleeces"])
    if good > len(free):
        raise ValueError(f"batch {batch['number']} needs {good} bays and {len(free)} are free")
    places = iter(free)
    spun = tuple(Spun(farmer, grams, next(places) if result == "yarn" else None)
                 for farmer, grams, result in batch["fleeces"])
    bays.update({fleece.bay: fleece.farmer for fleece in spun if fleece.bay is not None})
    return BatchFinished(batch["number"], spun)


def charge_farmers(finished, accounts):
    for fleece in finished.fleeces:
        if fleece.bay is not None:
            accounts[fleece.farmer] = accounts.get(fleece.farmer, 0) + 2 * fleece.grams


def write_letters(finished, send):
    letters = {}
    for fleece in finished.fleeces:
        words = "felted, no charge" if fleece.bay is None else f"in bay {fleece.bay}"
        letters.setdefault(fleece.farmer, []).append(f"{fleece.grams} g {words}")
    for farmer, parts in letters.items():
        send(farmer, f"Batch {finished.number}: " + "; ".join(parts))


def count_batch(counters, send):
    counters["batches"] += 1
    if counters["batches"] % 50 == 0:
        send("technician", f"Service due after {counters['batches']} batches")


def finish_in_steps(batch, bays, accounts, counters, send):
    finished = give_bays(batch, bays)
    charge_farmers(finished, accounts)
    write_letters(finished, send)
    count_batch(counters, send)
```

`same_as_before(finish_in_steps)` returns `None`: 500 batches, no difference. One thing did change that the test does not see, because its mill has eight bays and never more than eight fleeces. When the bays ran out in the middle of a batch, the old function had already shelved and charged half of it. The new one checks first and takes nothing. Write such a change down and tell the mill. It is an improvement, and it is not for the person doing the refactoring to decide that silently.

Stop here if you like. `finish_in_steps` is five lines long and says what happens. If the next request had been a new price per gram, this would be a good place to spend the rest of the afternoon somewhere else.

### Step 3: announce

The request was text messages for some farmers, and the shop that sells the yarn has asked to hear about finished batches too. So the calls become listeners. (The TypeScript tab brings the parts from step 2 along.)

### Python
```python
def finish_and_announce(batch, bays, accounts, counters, send, on_error=print):
    bulletin = Bulletin(on_error)  # in the real mill, made once and wired once at the start
    bulletin.listen("batch_finished", lambda finished: charge_farmers(finished, accounts))
    bulletin.listen("batch_finished", lambda finished: write_letters(finished, send))
    bulletin.listen("batch_finished", lambda finished: count_batch(counters, send))
    bulletin.announce("batch_finished", give_bays(batch, bays))


def try_each(jobs):
    """Runs every job, whatever happens to the others, and then raises all the failures together."""
    failures = []
    for job in jobs:
        try:
            job()
        except Exception as error:
            failures.append(error)
    if failures:
        raise ExceptionGroup(f"{len(failures)} failed", failures)
```

### TypeScript
```typescript
type Spun = Readonly<{ farmer: string; grams: number; bay: number | null }>; // null when the fleece felted
type BatchFinished = Readonly<{ number: number; fleeces: readonly Spun[] }>;

function giveBays(batch: Batch, bays: Map<number, string | null>): BatchFinished {
  // The deed itself: yarn goes into bays, all of it or none.
  const free = [...bays].filter(([, owner]) => owner === null).map(([number]) => number).sort((a, b) => a - b);
  const good = batch.fleeces.filter(([, , result]) => result === "yarn").length;
  if (good > free.length) throw new Error(`batch ${batch.number} needs ${good} bays and ${free.length} are free`);
  const fleeces = batch.fleeces.map(([farmer, grams, result]): Spun => {
    const bay = result === "yarn" ? (free.shift() ?? null) : null;
    if (bay !== null) bays.set(bay, farmer);
    return { farmer, grams, bay };
  });
  return { number: batch.number, fleeces };
}

function chargeFarmers(finished: BatchFinished, accounts: Map<string, number>): void {
  for (const { farmer, grams, bay } of finished.fleeces) {
    if (bay !== null) accounts.set(farmer, (accounts.get(farmer) ?? 0) + 2 * grams);
  }
}

function writeLetters(finished: BatchFinished, send: Send): void {
  const letters = new Map<string, string[]>();
  for (const { farmer, grams, bay } of finished.fleeces) {
    const words = bay === null ? "felted, no charge" : `in bay ${bay}`;
    letters.set(farmer, [...(letters.get(farmer) ?? []), `${grams} g ${words}`]);
  }
  for (const [farmer, parts] of letters) send(farmer, `Batch ${finished.number}: ` + parts.join("; "));
}

function countBatch(counters: { batches: number }, send: Send): void {
  counters.batches += 1;
  if (counters.batches % 50 === 0) send("technician", `Service due after ${counters.batches} batches`);
}

function finishAndAnnounce(
  batch: Batch,
  bays: Map<number, string | null>,
  accounts: Map<string, number>,
  counters: { batches: number },
  send: Send,
  onError: (error: unknown) => void = console.error,
): void {
  const board = new Bulletin<{ batch_finished: BatchFinished }>(onError); // in the real mill, wired once at the start
  board.listen("batch_finished", (finished) => chargeFarmers(finished, accounts));
  board.listen("batch_finished", (finished) => writeLetters(finished, send));
  board.listen("batch_finished", () => countBatch(counters, send));
  board.announce("batch_finished", giveBays(batch, bays));
}

function tryEach(jobs: readonly (() => void)[]): void {
  // Runs every job, whatever happens to the others, and then throws all the failures together.
  const failures: unknown[] = [];
  for (const job of jobs) {
    try {
      job();
    } catch (error) {
      failures.push(error);
    }
  }
  if (failures.length > 0) throw new AggregateError(failures, `${failures.length} failed`);
}
```

The test is content again: `same_as_before(finish_and_announce)` is `None`. Now repeat the story of Birk's address. The failing letter is reported, the batch is counted, the technician is called at batch 50. And Moss still gets no letter.

The bulletin has isolated the *listeners* from each other. Inside `write_letters` there is a loop over farmers, and in that loop the first failure stops the rest. It is the coupled till once more, one floor down. Wherever one listener serves many, the same care is needed again.

`try_each` runs every job and raises all the failures together at the end. Python has `ExceptionGroup` for that, JavaScript has `AggregateError`. The change to `write_letters` is its last two lines:

```text
    try_each([lambda farmer=farmer, parts=parts:
              send(farmer, f"Batch {finished.number}: " + "; ".join(parts))
              for farmer, parts in letters.items()])
```

This is the first step that changes what the mill does on purpose, so it is a commit of its own with a test that failed before it. And one question is left for the mill, which code cannot answer: Birk's letter has still not been written. A listener that only reports has turned a crash into a line in a log. If the letters matter, they belong on a follower.

### What the steps were worth

After each step the program could have gone live. The largest risk, moving the bays out of the loop, was taken while everything else stood still, with 500 comparisons to catch a slip. Suppose that you had gone to the bulletin in one jump. The letters would have been written without bay numbers, or with them by luck of the order, and you would have looked for the fault in the bulletin.

## Two threads, one bulletin

The bookshop opens a second till, in a second thread of the same program. The first thing to go wrong is small. `self.total += sale.total` reads a number, adds to it and writes it back. Two threads can both read 100.00, and one of the two sales is gone. Nothing about that is special to announcements, except that the announcement hides it. `Takings` was written for one till, and nobody who added the second had a reason to open it.

There are two ways out. Every listener can protect itself with a lock, or all announcements can be delivered by *one* thread, with an `Inbox` in front of it, protected once. The second is easier to get right, because listeners can stay as simple as they are. It costs a little delay, and gives you one thing back that threads take away: all listeners hear all sales in the same order.

### The lock that is held too long

The bulletin itself is shared too. A listener may be added while an announcement goes round. The obvious remedy is a lock around everything that the bulletin does, `announce` included. The program runs well for weeks, and one afternoon both the till and the back-office screen stand still.

![Two threads: the till's announce holds the bulletin's lock and waits for the screen's lock inside refresh; the screen's close holds its own lock and waits for the bulletin's lock inside stop](06-lock-held.svg)
<p align="center">Figure 13: a deadlock made from two innocent locks</p>

The till's thread holds the bulletin's lock while it calls the listeners. One of them, the screen's `refresh`, needs the screen's own lock. At that moment somebody closes the screen: `close` takes the screen's lock and calls `stop`, which needs the bulletin's. Each waits for the other, for good. Neither piece of code is wrong when read alone, and neither author could have known.

The rule is short. *Never call out while you hold a lock.* A listener is code that you have not read and that may do anything, including coming back to you. So take the lock, read the list, let go, and call.

### Python
```python
import threading


class SteadyBulletin:
    """Each call of listen() counts for itself, the topics are fixed, and several threads may use it."""

    def __init__(self, topics, on_error=print):
        self._listeners = {topic: () for topic in topics}  # topic -> ((token, action), ...)
        self._on_error = on_error
        self._lock = threading.Lock()  # held while the list changes, never while a listener runs

    def listen(self, topic, action):
        token = object()
        with self._lock:
            self._listeners[topic] = (*self._of(topic), (token, action))

        def stop():
            with self._lock:
                self._listeners[topic] = tuple(pair for pair in self._listeners[topic] if pair[0] is not token)

        return stop

    def announce(self, topic, details):
        for _, action in self._of(topic):  # a tuple never changes, so there is nothing to copy
            try:
                action(details)
            except Exception as error:
                self._on_error(error)

    def who_listens(self):
        return {topic: [getattr(action, "__qualname__", repr(action)) for _, action in pairs]
                for topic, pairs in self._listeners.items()}

    def _of(self, topic):
        if topic not in self._listeners:
            raise ValueError(f"no such topic: {topic}")
        return self._listeners[topic]
```

### TypeScript
```typescript
class SteadyBulletin<Topics extends Record<string, unknown>> {
  // Each call of listen() counts for itself, and an announcement works on a list that never changes.
  private readonly listeners = new Map<keyof Topics, readonly { action: Action<any> }[]>();
  private readonly onError: (error: unknown) => void;

  constructor(onError: (error: unknown) => void = console.error) {
    this.onError = onError;
  }

  listen<K extends keyof Topics>(topic: K, action: Action<Topics[K]>): () => void {
    const mine = { action }; // a new object for every call, so it is equal to nothing else
    this.listeners.set(topic, [...this.of(topic), mine]);
    return () => {
      this.listeners.set(topic, this.of(topic).filter((entry) => entry !== mine));
    };
  }

  announce<K extends keyof Topics>(topic: K, details: Topics[K]): void {
    for (const { action } of this.of(topic)) {
      try {
        action(details);
      } catch (error) {
        this.onError(error);
      }
    }
  }

  whoListens(): Record<string, string[]> {
    return Object.fromEntries([...this.listeners].map(([topic, entries]) =>
      [String(topic), entries.map(({ action }) => action.name || "(no name)")]));
  }

  private of(topic: keyof Topics): readonly { action: Action<any> }[] {
    return this.listeners.get(topic) ?? [];
  }
}
```

The Python version replaces the whole tuple of listeners under the lock and never changes one in place. `announce` picks up whichever tuple is there and walks along it without holding anything. JavaScript runs one piece of code at a time, so the TypeScript version needs no lock, but it uses the same trick to get rid of the copying.

Two more repairs are included. Every call of `listen` gets a token of its own, so the same function may listen twice, and stopping one leaves the other. The first `Bulletin` got that wrong, in two different ways: in Python, a `stop` that is called twice removes the other registration of the same function; in TypeScript, the second registration never happens. And in Python the topics are given to the constructor, so a misspelled one is an error on the spot, which TypeScript has checked all along.

One consequence of letting go of the lock cannot be repaired. A till has picked up its tuple, the screen calls `stop`, and the till goes on to call the screen. So *a listener may be called once more just after it has stopped*. A screen's `refresh` should look whether the screen is still open. The alternative is a `stop` that waits until all announcements under way are over, and that is the deadlock again.

### Listeners that promise

JavaScript has no second thread here, but it has `async` functions, and they slip through the `try`.

```text
bulletin.listen("sale_completed", async (sale) => {
  await club.award(sale.card, sale.total);     // the club is down: this throws
});
```

The compiler accepts it, since a function that returns a promise may stand where a function that returns nothing is wanted. `announce` calls it, gets a promise back, and is done. The error comes later, when the `try` block is long gone. Nobody is waiting for that promise, and in Node, since version 15, a rejection that nobody handles ends the process by default. The bulletin's own promise, that no listener can harm the till, is broken by the one kind of listener that is most likely to fail.

```typescript
const reporting = <T>(action: (details: T) => Promise<void>, onError: (error: unknown) => void): Action<T> =>
  (details) => {
    action(details).catch(onError); // nobody waits for the promise, so it has to report for itself
  };
```

Wrap every asynchronous listener in it where it is registered. Python fails in the opposite way. Calling an `async def` function only makes a coroutine, and if nobody awaits it, the body never runs. The listener does nothing at all, and the only trace is a warning, "coroutine … was never awaited". In one language the work is done and its failure escapes; in the other the work is not done and nothing fails.

## Events that leave the program

So far an event was an object, and every listener was compiled or started together with the till. Put it into a log, or send it to the website, and it becomes a text that will be read by other programs, some of them older than the writer, some much younger.

### Python
```python
import json


def write_sale(sale):
    return json.dumps({"v": 2, "number": sale.number, "total": sale.total, "email": sale.email, "member": sale.card,
                       "lines": [[line.book, line.copies, line.price] for line in sale.lines]})


def read_sale(text):
    """A sale from any program, any year. Older shapes are brought up to date here and nowhere else."""
    data = json.loads(text)
    if data["v"] == 1:
        data = {**data, "v": 2, "member": data["card"]}  # version 1 called it a card
    if data["v"] != 2:
        raise ValueError(f"this sale is written in version {data['v']}, and I read up to 2")
    return SaleCompleted(data["number"], tuple(Line(*line) for line in data["lines"]),
                         data["total"], data["email"], data["member"])
```

### TypeScript
```typescript
function writeSale(sale: SaleCompleted): string {
  const lines = sale.lines.map((line) => [line.book, line.copies, line.price]);
  return JSON.stringify({ v: 2, number: sale.number, total: sale.total, email: sale.email, member: sale.card, lines });
}

function readSale(text: string): SaleCompleted {
  // A sale from any program, any year. Older shapes are brought up to date here and nowhere else.
  let data = JSON.parse(text);
  if (data.v === 1) data = { ...data, v: 2, member: data.card }; // version 1 called it a card
  if (data.v !== 2) throw new Error(`this sale is written in version ${data.v}, and I read up to 2`);
  const lines = data.lines.map(([book, copies, price]: [string, number, number]): Line => ({ book, copies, price }));
  return { number: data.number, lines, total: data.total, email: data.email, card: data.member };
}
```

`read_sale` is the only place that knows about old versions. Whatever comes in, the rest of the program sees a `SaleCompleted` of today. Without that, each listener would grow its own `if` for old sales, and a new one written next year would be written by somebody who has never seen version 1.

A version from the *future* is refused loudly. What should happen then depends on the reader. A follower that awards points must stop and wait for an update, for if it skipped the sale nobody would ever come back to it. A board by the door may skip it. The reader raises, and the caller decides.

Which changes need a new version at all?

| Change | An old reader | So |
| --- | --- | --- |
| add a field | does not look at it | allowed; never make old readers fail on unknown fields |
| add a new topic | does not listen to it | allowed, and ask who should |
| rename or remove a field | breaks, or worse, reads nothing | write both names until the last old reader is gone |
| change a meaning: `total` now without the deposit | reads it, and is wrong | a new field with a new name; never reuse the old one |
| change a unit: cents to euros | is wrong by a factor of a hundred | the same |
| rename a topic | hears nothing, and says nothing | see below |

The rows get more dangerous towards the bottom, since errors turn into wrong numbers and then into silence.

### The day the orders stopped

Another invented incident. In a chain of nine shops, the tills and the ordering service were separate programs, and the bulletin between them was a message broker.

| When | What happened |
| --- | --- |
| Mon 2 March | The till team tidies its topic names. `stock_ran_low` becomes `stock.low`. They search their own code, change four places, and all their tests pass. |
| Mon 2 March, evening | The release goes out. No errors anywhere. |
| Tue to Fri | The ordering service hears nothing, and there is nothing unusual in that: some days no title runs low. Its health page is green, because it is healthy. |
| Mon 9 March | A shop telephones the distributor about a late delivery. The distributor has no order. |
| Mon 9 March, noon | Everybody believes that the distributor has lost it, because that has happened before. |
| Tue 10 March | A second shop, the same story. Somebody counts orders per day on a chart and sees a cliff on 2 March. |
| Tue 10 March, 15:00 | Both names are announced. The missing orders are found by comparing shelves with levels in all nine shops, by hand. |

A direct call to a function that has been renamed does not compile, or fails at the first try. A listener on a name that no longer exists waits politely. This is the darkest side of not knowing each other: *nobody can be told that the connection is gone*.

What was changed afterwards? The names of topics moved into one small shared file that both teams build from, so that renaming one breaks the other's build. Every listener now reports how many messages it has handled, and there is an alarm for a listener that is much quieter than on the same weekday before. That is an odd thing to have an alarm for, and it is the only one that would have rung on the Tuesday. And the comparison of shelves with levels, which was done by hand on that afternoon, became a job that runs every night. You have seen that job. It has four lines.

### Two writers, one order

The office sets prices, and the website runs its own offers. Both announce `price_set`, and the tills listen to both. On Friday at 17:00 the office sets *Tide Tables* to 9.50, and in the same second the website's offer sets it to 7.99.

| | hears first | hears second | charges |
| --- | --- | --- | --- |
| till 1 | 9.50 | 7.99 | 7.99 |
| till 2 | 7.99 | 9.50 | 9.50 |

Neither till has lost anything. Each has applied both events correctly, in the order in which they came, and the shop sells one book at two prices. Numbers do not help so far, because each writer numbers its own events, and "office 118" and "website 52" cannot be compared.

What must be in one order must go through one place. The shortest remedy is to let one part own the price: the website *asks* the office's price book for an offer, and only the price book announces. Its numbers then decide, and a till ignores a lower one than it has. If two places must be able to write, give all tills the same rule for choosing, for example the later time, and on equal times the office. The rule may be crude, as long as it gives the same answer in whatever order the events arrive.

Compare this with sales. Two tills announce sales at the same moment, and the takings do not care which comes first, since addition gives the same sum either way. Facts that are *added* need no common order. Settings that *replace* each other do. Before you worry about order, ask which of the two you have.

## Watching the listeners at work

The shop with the renamed topic had a green health page and no orders. Ask what you would have to see in order to know that announcements work, and it comes down to four numbers for each listener. The first three can be collected by a wrapper that is itself a listener.

### Python
```python
class Watched:
    """Wraps a listener and keeps a record of how it is doing. clock() gives seconds."""

    def __init__(self, name, action, clock):
        self.name = name
        self._action = action
        self._clock = clock
        self.handled = self.failed = self.failed_in_a_row = 0
        self.slowest = 0.0
        self.last_heard = clock()

    def __call__(self, details):
        began = self.last_heard = self._clock()
        try:
            self._action(details)
        except Exception:
            self.failed += 1
            self.failed_in_a_row += 1
            raise  # the bulletin still has to report it
        else:
            self.handled += 1
            self.failed_in_a_row = 0
        finally:  # a failure is often the slowest of all
            self.slowest = max(self.slowest, self._clock() - began)

    def worries(self, now, quiet_after):
        found = []
        if self.failed_in_a_row >= 5:
            found.append(f"{self.name} has failed {self.failed_in_a_row} times in a row")
        if self.slowest > 0.2:
            found.append(f"{self.name} has kept the till waiting for {self.slowest:.1f} s")
        if now - self.last_heard > quiet_after:
            found.append(f"{self.name} has heard nothing for {(now - self.last_heard) / 60:.0f} minutes")
        return found
```

### TypeScript
```typescript
class Watched<T> {
  // Wraps a listener and keeps a record of how it is doing. clock() gives seconds.
  handled = 0;
  failed = 0;
  failedInARow = 0;
  slowest = 0;
  lastHeard: number;
  readonly name: string;
  private readonly action: Action<T>;
  private readonly clock: () => number;

  constructor(name: string, action: Action<T>, clock: () => number) {
    this.name = name;
    this.action = action;
    this.clock = clock;
    this.lastHeard = clock();
  }

  readonly hear = (details: T): void => {
    const began = (this.lastHeard = this.clock());
    try {
      this.action(details);
      this.handled += 1;
      this.failedInARow = 0;
    } catch (error) {
      this.failed += 1;
      this.failedInARow += 1;
      throw error; // the bulletin still has to report it
    } finally { // a failure is often the slowest of all
      this.slowest = Math.max(this.slowest, this.clock() - began);
    }
  };

  worries(now: number, quietAfter: number): string[] {
    const found: string[] = [];
    const quiet = now - this.lastHeard;
    if (this.failedInARow >= 5) found.push(`${this.name} has failed ${this.failedInARow} times in a row`);
    if (this.slowest > 0.2) found.push(`${this.name} has kept the till waiting for ${this.slowest.toFixed(1)} s`);
    if (quiet > quietAfter) found.push(`${this.name} has heard nothing for ${(quiet / 60).toFixed(0)} minutes`);
    return found;
  }
}
```

Wire `Watched("reorder list", reorders.on_low, clock)` in place of `reorders.on_low`, and nothing else changes. In TypeScript the method is called `hear`, and it is written as a field with an arrow function so that it can be handed over by itself.

| Number | Worry when | Why there |
| --- | --- | --- |
| failures in a row | 5 | one failure is a bad sale, five different sales in a row are a broken listener |
| slowest call | 0.2 s, for anything called by the till | below that nobody at a counter notices; above it, the listener needs an inbox |
| time since it last heard something | three times the longest normal quiet | the only number that sees a lost connection |
| age of the oldest entry it has not handled, for followers | what was promised to the person who waits | the length of the line says little, the waiting time says everything |

The thresholds are a beginning. The reasons in the third column are what you should argue about, since they tell you how to move the number when the shop changes.

The third row deserves some care. The reorder list hears something a few times a day, and never at night. A fixed limit of two hours would ring every evening, and after a week somebody would switch it off. Compare with the same hours of earlier weeks, or turn the question round: let a small test sale of a book that does not exist go through every morning at opening time, and check that each listener has heard it. A test sale is the beat of the sheepdog trial in other clothes, and like all invented data it needs a mark that keeps it out of the takings.

What should somebody do who is called at eight in the evening because the receipts have failed five times in a row? A page of four lines is enough. *Look at the error: is it one address or all?* If it is one, the sale can be put aside, and the rest goes on. *If it is all, is the email service up?* If it is not, do nothing; the follower tries again by itself, and nothing is lost. *Is the till slow?* Then take the listener out of the wiring and restart, for the log will still be there tomorrow. *Never announce old sales again.* The last line is there since the Wednesday with the 288 second receipts, in the shop where that happened.

## A clinic for quiet failures

Broken event code rarely crashes. It does too little, too often, or with yesterday's values. Seven short patients; try to find the fault before reading the diagnosis.

**1. The screen that cannot be closed.**

```text
open()  { window.addEventListener("resize", this.draw.bind(this)); }
close() { window.removeEventListener("resize", this.draw.bind(this)); }
```

After ten openings, one resize draws ten times. `bind` makes a new function on every call, so the function that is removed is not the one that was added, and `removeEventListener` says nothing when it finds no match. Python is kinder with `self.draw`: two bound methods of one object and one function compare equal. Two lambdas with the same text do not. Keep the function in a field, or use an interface that hands back its own `stop`. In browsers, `addEventListener` accepts a `signal`, and aborting it removes every listener that was given it.

**2. The frozen event that thaws.**

```text
@dataclass(frozen=True)
class SaleCompleted:
    number: int
    lines: list          # was: tuple

def on_sale(self, sale):
    while sale.lines:                      # print a label for each line
        self.printer.label(sale.lines.pop())
```

The labels are printed, and every listener after this one hears about a sale without books. Frozen means that the *field* cannot be set to another list. The list itself is as soft as before. Use a tuple, and in TypeScript `readonly Line[]`, which stops `pop` from compiling. The order of listeners makes this one nasty: move the printer to the end of the wiring, and the fault disappears until somebody adds another line below it.

**3. Told too early.**

```text
def set_level(self, book, level):
    self.board.announce("level_changed", book)
    self.levels[book] = level
```

A listener hears `level_changed`, asks the stock book for the level, and gets the old one. With a queued bulletin the same code works, when the announcement happens to be nested in another. Change first, then announce, and best of all put the new value into the announcement. The rule has a stricter form: when `announce` is called, the object must be *completely* finished, since a listener may call any of its methods.

**4. Two fields that correct each other.**

A form has a price with tax and one without. Type into either, and the other follows. The tax is 20%, and prices are rounded to cents.

```text
gross.listen(value -> net.set(round(value / 1.2)))
net.listen(value -> gross.set(round(value * 1.2)))
```

Without a check for "is this a change?", the two call each other until the stack is full. With the check, the loop ends, and it ends in the wrong place. Type 9.99 with tax. Without tax that is 8.325, rounded to 8.33. The other listener turns 8.33 into 9.996, rounded to 10.00, and puts it into the field where somebody has just typed 9.99. Of all prices below 10.00, one in six cannot survive the round trip. Two values that each follow from the other are one value shown twice. Store the one that was typed, together with which of them it was, and work out the other for display.

**5. The listener that was never there.**

```text
self._listeners.append(weakref.ref(action))      # so that nobody has to call stop()
...
bulletin.listen("sale_completed", takings.on_sale)
```

Takings stay at zero. `takings.on_sale` creates a bound method object on the spot. The weak reference is the only thing that points to it, so in CPython it is gone before the next line runs. Python has `weakref.WeakMethod` for this. It keeps the listener alive for as long as `takings` lives, and then the other weakness of weak references begins: nobody can say exactly when a listener stops hearing.

**6. The first announcement.**

```text
class Sensor:
    def __init__(self, board):
        self.level = self.read()
        board.announce("level", self.level)

sensor = Sensor(board)
board.listen("level", display.show)
```

The display stays empty until the level changes, which on a calm day takes hours. The announcement was made in the constructor, before anybody could listen. Do not announce from a constructor, wire first and start afterwards, and let a listener that needs a present value *ask* for it when it begins, as `TakingsScreen` does in the exercises. Some libraries repeat the last value to every newcomer. That is convenient for states and wrong for facts: a printer that starts listening should not print the last label again.

**7. Always different.**

```text
set filter(next: Filter) {
  if (next !== this.current) {
    this.current = next;
    board.announce("filter_changed", { ...next });
  }
}
board.listen("filter_changed", (f) => { panel.filter = f; });
board.listen("filter_changed", (f) => { list.filter = f; });
```

The panel and the list each have such a setter, and the check should stop them from calling each other for ever. It never does. `{ ...next }` is a new object, and in JavaScript two objects are different unless they are the *same* object, however alike their contents. So every set is a change. The same check in Python works if `Filter` is a dataclass, because `!=` then compares the fields. In TypeScript, compare the fields that matter, or pass the same object along and never change it.

## When announcements hurt

A museum's cloakroom gave out paper tickets, and then had this written.

```text
desk:      announce("coat_handed_in", coat)
hooks:     on coat_handed_in   -> find a free hook;   announce("hook_found", coat, hook)
           or, if none is free -> announce("coat_refused", coat)
tickets:   on hook_found       -> make a number;      announce("ticket_made", coat, hook, number)
printer:   on ticket_made      -> print;              announce("ticket_printed", number)
desk:      on ticket_printed   -> give the ticket to the visitor
desk:      on coat_refused     -> send the visitor to the lockers
```

Each part is small, none knows the others, and every test passes. Now answer three questions. What does the desk do when the printer has no paper? How does it know that the ticket belongs to *this* visitor, when two attendants work side by side? And where in the program does it say how a coat is handed in?

It says so nowhere. The process is spread over five listeners, and the only way to see it is to trace the names. For the second question somebody will soon add a `request_id` to each event, and for the first a timer. Those are the tools for conversations between distant machines. Here the machines are four objects in one program, and the desk is standing there waiting for the answer. It is a chain of questions, dressed up.

```text
def hand_in(coat):
    hook = hooks.take_free()
    if hook is None:
        return None                      # the desk points to the lockers
    number = tickets.next()
    printer.print(number)                # out of paper: the error arrives here, at the desk
    board.announce("coat_stored", CoatStored(number, hook))
    return number
```

Eight lines, read from top to bottom, and an error has somewhere to go. One announcement is left, at the end, for those who are merely interested: the counter for the insurance, and the sign that says how many hooks are free.

Four signs tell you that announcements have gone too far. The publisher waits for another announcement as a reply. A topic has exactly one listener, and the program would be broken without it. The name is an order, `print_ticket`, or a wish, `ticket_needed`. The order of the listeners matters. Any of these means that a call has been hidden, and a hidden call is worse than an open one, because the reader has to find it.

The reverse question is asked less often. Where in a program do announcements belong? At its *seams*: between the till and the back office, between the mill and the yarn shop, between what this team maintains and what others do. Within one part, objects that were designed together may simply call each other. Django's documentation gives its users the same advice about signals, its name for announcements: where possible, call the handling code directly.

And one listener is not yet a reason. The first version of the bookshop could have been the coupled till with a `try` around each call, and with two consequences it should have been. The bulletin pays from about the third, or from the first that somebody else maintains.

## Alternatives rejected

| Alternative | Why it is tempting | Why it was rejected |
| --- | --- | --- |
| The till calls everyone | Easy to follow | One failure stops the rest; every new consequence edits the till |
| One `after_sale(sale)` function that calls everyone, called by the till | Easy to follow, and the till is shorter | Honest for three or four steps; it still needs one `try` per step and an edit per new step. A fine first step before a bulletin |
| The till keeps its own list of observers | No broker | Every publisher re-implements the copy, the `try` and `stop`; listeners must find each publisher |
| A message broker service between programs | Durable, works across machines | Needed when listeners run in other programs; far too heavy for one till |
| Make every listener durable | Nothing is ever lost | Every listener then needs its own position and duplicate check; only work that must happen deserves the cost |

## How to test the design

Each listener is a plain class with a method that takes a value, so test it by calling the method with a hand-built `SaleCompleted`. No bulletin is needed. `StockBook` needs a bulletin to announce into, and the test passes a small fake that records announcements, then checks that crossing the reorder level announces once and staying below it announces nothing.

Test the till with a recording bulletin and a fake card reader. A declined card must announce nothing and keep the basket; an approved one must log the sale and announce it once, with a frozen value that later scans do not change.

One integration test runs `open_shop` with fakes for the card reader and email, makes the sale from the trace above, and checks every number in the table: stock counts 1 and 9, takings 3497, 34 points, one receipt, one book on the reorder list. Run it with both bulletins, and check the day log's order differs as described.

Test the bulletins themselves for the three decisions: a listener that stops itself mid-announcement does not make another listener miss the message; a failing listener does not stop the others; `stop` works and is safe to call twice. For the durable path, simulate the two crashes: a failing send leaves the position unchanged, and resetting the position after a successful send does not send a second receipt.

### Is it still a bulletin?

There are four bulletins in this chapter by now, and somebody will write a fifth. What does every one of them promise? Write the promises down once, as a function that takes *any* bulletin and says which it breaks.

### Python
```python
def broken_promises(make):
    """Tries any bulletin. make(on_error) returns a new one; the answer lists what it gets wrong."""
    broken = []

    def expect(promise, heard, wanted):
        if heard != wanted:
            broken.append(promise)

    heard, errors = [], []
    b = make(errors.append)
    b.listen("a", lambda d: heard.append(("first", d)))
    b.listen("a", lambda d: 1 / 0)
    b.listen("b", lambda d: heard.append(("other topic", d)))
    b.listen("a", lambda d: heard.append(("last", d)))
    b.announce("a", 7)
    expect("in order, and past a failure", heard, [("first", 7), ("last", 7)])
    expect("a failure is reported once", [type(error) for error in errors], [ZeroDivisionError])

    heard, b = [], make(errors.append)
    stop = b.listen("a", heard.append)
    b.listen("a", heard.append)  # the same function, a second listener
    b.announce("a", 1)
    stop()
    stop()
    b.announce("a", 2)
    expect("one stop ends one listening", heard, [1, 1, 2])

    heard, b = [], make(errors.append)
    stops = [b.listen("a", lambda d: stops[0]()), b.listen("a", heard.append)]
    b.announce("a", 1)
    expect("stopping during an announcement harms nobody else", heard, [1])

    heard, b = [], make(errors.append)
    b.listen("a", lambda d: b.listen("a", heard.append))
    b.announce("a", 1)
    expect("a newcomer waits for the next announcement", heard, [])
    return broken
```

### TypeScript
```typescript
type AnyBoard = Noticeboard<{ a: number; b: number }>;

function brokenPromises(make: (onError: (error: unknown) => void) => AnyBoard): string[] {
  // Tries any bulletin. make(onError) returns a new one; the answer lists what it gets wrong.
  const broken: string[] = [];
  const expect = (promise: string, heard: unknown, wanted: unknown): void => {
    if (JSON.stringify(heard) !== JSON.stringify(wanted)) broken.push(promise);
  };
  const errors: unknown[] = [];
  const fresh = (): [number[], AnyBoard] => [[], make((error) => errors.push(error))];

  let [heard, b] = fresh();
  b.listen("a", (d) => heard.push(d));
  b.listen("a", () => { throw new Error("broken on purpose"); });
  b.listen("b", () => heard.push(-1));
  b.listen("a", (d) => heard.push(d + 100));
  b.announce("a", 7);
  expect("in order, and past a failure", heard, [7, 107]);
  expect("a failure is reported once", errors.length, 1);

  [heard, b] = fresh();
  const hear = (d: number): void => { heard.push(d); };
  const stop = b.listen("a", hear);
  b.listen("a", hear); // the same function, a second listener
  b.announce("a", 1);
  stop();
  stop();
  b.announce("a", 2);
  expect("one stop ends one listening", heard, [1, 1, 2]);

  [heard, b] = fresh();
  const stopFirst = b.listen("a", () => stopFirst());
  b.listen("a", (d) => heard.push(d));
  b.announce("a", 1);
  expect("stopping during an announcement harms nobody else", heard, [1]);

  [heard, b] = fresh();
  b.listen("a", () => b.listen("a", (d) => heard.push(d)));
  b.announce("a", 1);
  expect("a newcomer waits for the next announcement", heard, []);
  return broken;
}
```

The function gets a way to make a bulletin and not a bulletin, because each promise needs a fresh one. It knows nothing about lists, sets or locks. Here is what it says about the four, and about four careless copies in which one line of `Bulletin` has been spoilt.

```python
class NoCopy(Bulletin):
    def announce(self, topic, details):
        for action in self._listeners.get(topic, []):
            try:
                action(details)
            except Exception as error:
                self._on_error(error)


class NoCatch(Bulletin):
    def announce(self, topic, details):
        for action in list(self._listeners.get(topic, [])):
            action(details)


class Hushed(Bulletin):
    def announce(self, topic, details):
        for action in list(self._listeners.get(topic, [])):
            try:
                action(details)
            except Exception:
                pass


class NewestFirst(Bulletin):
    def announce(self, topic, details):
        for action in reversed(self._listeners.get(topic, [])):
            try:
                action(details)
            except Exception as error:
                self._on_error(error)
```

| Bulletin | Promises it breaks |
| --- | --- |
| `Bulletin`, `QueuedBulletin`, `TracingBulletin` | one stop ends one listening |
| `SteadyBulletin` | none |
| `NoCopy` | stopping during an announcement harms nobody else; a newcomer waits for the next announcement; one stop ends one listening |
| `NoCatch` | the listener's error comes out of `announce` and ends the test |
| `Hushed` | a failure is reported once; one stop ends one listening |
| `NewestFirst` | in order, and past a failure; one stop ends one listening |

The first row is the interesting one. The gap has been in the first listing all along, in both languages, and nothing in the shop ever fell into it. A list of promises that is run is a better reader than a person who already knows what the code is supposed to do.

One promise is missing on purpose. Whether a nested announcement comes first or waits is a *difference* between the bulletins, and code that is written for any of them must not rely on it. Test it separately for the one that promises it.

### Is everything connected?

Unit tests cannot see a listener that was never registered: every part works. `who_listens` makes the wiring visible, so one more test reads it. For the shop on a `SteadyBulletin` with three topics it returns

```text
sale_completed    StockBook.on_sale, Takings.on_sale, ReceiptMailer.on_sale, Loyalty.on_sale
stock_ran_low     ReorderList.on_low
books_returned    (nobody)
```

An empty line is either a mistake or a decision. Let the test hold a list of the topics that may be without a listener, with a reason for each, and fail for any other. The day somebody renames a topic, or adds one and forgets the wiring, the test asks. In TypeScript the names are only as good as the functions: an arrow function written straight into the call of `listen` has none, and appears as "(no name)".

### Time, without waiting

An inbox, a nightly check and a beat all have to do with time, and none of the tests needs to wait. `Inbox.work` is called by the test itself, between two announcements or after ten. The beat is a method, and so is the nightly look at the shelves. The timer that calls them is one line in the wiring, too simple to be wrong in an interesting way. Keep it that way, and the tests of a whole Saturday run in a few milliseconds.

## Python and TypeScript, where they differ

Some differences have come up on the way: `async` listeners, bound methods, the set and the list, names of functions. A few more belong together here.

**What gets caught.** Python's `except Exception` lets `KeyboardInterrupt` and `SystemExit` through, and that is right: a listener should not be able to stop the program from being stopped. In JavaScript a `catch` catches whatever was thrown, and that may be a string or `undefined`. That is why `onError` takes `unknown`, and why it should not call `error.message` without looking.

**Defining an event.** A Python event is a class, and two classes with the same fields are different things. In TypeScript, a type alias is only a shape. A `BooksReturned` with the fields of a `SaleCompleted` would be accepted as one. Where two events look alike, give each a `kind` with a fixed text, as `Mark` and `Beat` have, and the compiler can tell them apart, also in a `switch`.

**Topics and their details.** `listen<K extends keyof Topics>` ties the name of a topic to the type of its details, so a typo or a wrong field is found while typing. In Python, one way to come close is to use the event's class as the topic: `listen(SaleCompleted, stock.on_sale)`, and `announce(sale)` looks up `type(sale)`. Then there are no strings to misspell. It costs you the freedom to announce the same kind of value under two names.

**Listeners with the wrong parameters.** TypeScript accepts a listener that takes *fewer* parameters than it is given, so `() => countBatch(counters, send)` is fine. Python calls with exactly one argument, and a listener without a parameter fails at the first announcement. In the bulletin that failure is caught and reported like any other, which means that it is easy to miss. It is a good reason for tests to raise in `on_error`.

### The bulletins you already have

You will rarely write a bulletin yourself. Most programs get one from their platform or framework, and each has answered the questions of this chapter in its own way. These answers come from the documentation of Node.js, the DOM standard and MDN, and the documentation of Django, as they stand at the end of 2026.

| | Node's `EventEmitter` | `EventTarget` in browsers | Django's signals |
| --- | --- | --- | --- |
| the same function twice | is called twice | is added once | is added once for a plain function |
| a listener fails | the error comes out of `emit`, and later listeners are not called | reported, and the others go on | `send` lets it out, `send_robust` catches it and returns it |
| a listener is removed during an announcement | is still called this time | is not called any more | not described there |
| how to stop | `off` with the same function | `removeEventListener`, or a `signal` | `disconnect` |
| a special habit | a warning on more than ten listeners for one event; an `error` event that nobody hears is thrown | a `once` option | receivers are held by weak references, unless you say `weak=False` |

The first and second rows disagree completely between two things that JavaScript programmers use every day. Code that is moved from a browser to a server and still runs may behave differently on the day a listener fails. `Bulletin` sides with the browser on failures and with Node on removal, and `SteadyBulletin` with Node on doubles. None of these is the right answer. But you should know which one you are standing on.

## Extensions an interviewer might ask for

**"Add the bestsellers board."** One class with `on_sale` that adds copies per book and a `top(n)` method, and one line in `open_shop`. The till and its tests do not change, which was the point.

**"Text messages instead of email."** The receipt sender takes a `send(address, text)` function. A text-message adapter is another function with the same shape, chosen in `open_shop` from the customer's preference. Nothing about announcements changes.

**"Stock must be updated before the reorder list is checked."** It already is, because `StockBook` announces only after updating its count. Do not make listeners depend on the order they were registered in; if one piece of work needs another's result, have the first announce a new event, as `StockBook` does.

**"A second till."** Both tills write to one shared log and one shared bulletin. The bulletin is in memory, so it only works if both tills run in the same program; across machines, the log, a database table, becomes the meeting place, and followers read from it.

**"The back-office screen opens mid-afternoon and needs today's takings so far."** Do not replay the morning's announcements. Ask `Takings` for its current total, which is a question, then listen for changes.

**"One listener must run before all the others."** Ask why. If it is because the others need its result, that result belongs in the event, and the work belongs in front of the announcement, as the bay did at the mill. If it is because it matters more, order will not help it, since a listener that fails is as failed at the front as at the back. Priorities on listeners are a sign that two of them are talking to each other in secret.

**"Can a listener say no? A sale over 500.00 needs the manager."** That is a question, and it has to be asked before the card is charged. Give the till a list of checks that it calls directly, each of which returns a reason or nothing, and announce the sale when all have agreed. A bulletin whose listeners can cancel the event is no longer telling anybody that something *happened*.

**"The owner wants to be told on his phone, but not forty times a day."** Collect. A listener writes the lines down, and a timer sends them together. Exercise 7 builds it. The interesting question is when to send: an hour after the *first* line, so that nothing waits for longer than an hour, or after an hour of quiet, which on a busy day never comes.

## Mock interview: forty places on the tower

This one goes well. The pauses are left out, and the remarks in italics say what the interviewer is weighing.

**Interviewer:** A town has an old watchtower with one narrow stair. At most forty people may be up there at once. There is a gate at the bottom for going in and another for coming out. Design the software.
**Candidate:** Who wants to know something from it?
**Interviewer:** The sign at the door says how many places are free. The website says it too. The ticket desk stops selling when it is full. And at closing time the warden wants to know whether anybody is still up.
**Candidate:** And the gate itself wants to know whether it may open.
**Interviewer:** Yes. I was wondering whether you would mention it.
**Candidate:** Because that one is different. The other four are told something. The gate *asks*, and it can't open until it has the answer.

*In the third sentence she has separated the question from the announcements. Most candidates put the gate on the list of listeners and get into trouble ten minutes later.*

**Candidate:** So I'd have one object, the tower, that owns the count. `enter()` checks and counts in one step, and says yes or no. If the gate asked "are there places?" and then said "one in", two people at two gates could both get the last place.
**Interviewer:** There is only one gate.
**Candidate:** Today. And it costs nothing to do it in one step.

```text
class Tower:
    enter() -> bool      # false when 40 are up; otherwise counts and announces
    leave()              # counts and announces
    up, free             # for anybody who wants to ask
```

**Interviewer:** What do you announce?
**Candidate:** I'm choosing between "somebody went in" and "31 are up now". For the sign and the website I want the second. If the website misses one, the next one puts it right. If it added and subtracted by itself, one lost message would leave it wrong for the rest of the day.
**Interviewer:** The tourist office wants the number of visitors per hour.
**Candidate:** That one needs the first kind, since you can't get it from "31 are up": two in and two out looks like nothing. I'd put both into the event, "went in, 31 are up now, number 512 of today". The sign reads one half and the tourist office the other.

*A clear distinction, with a reason that comes from what goes wrong, and an event designed for its listeners.*

**Interviewer:** The sign's connection is slow. Every visitor waits two seconds at the gate.
**Candidate:** Then the gate mustn't wait for the sign. `enter()` returns as soon as the count is changed, and the sign gets its news from something that keeps only the newest number. If five people go in quickly, the sign shows 31 and then 36. Nobody needs to see 32.
**Interviewer:** The gate for coming out is an old one. It misses somebody now and then.
**Candidate:** How often?
**Interviewer:** Say one in five hundred.
**Candidate:** And how many visitors in a day?
**Interviewer:** Six hundred.
**Candidate:** So a bit more than one a day who has left and is still counted. Nothing in my design ever corrects that. After thirty days there are 36 people up there who don't exist, and the tower is full with four visitors.

*He leaned back at this point. The number was not asked for. She found a fault in her own design by multiplying, and it took her one sentence.*

**Candidate:** The count isn't the truth, it's what we believe. So it needs a moment when somebody looks. The warden goes up at closing time anyway. When he's down again he presses a button, "empty", and the count is set to nought. I'd also write down what it was before he pressed. If it's one or two every day, that's the gate. If it's eight one evening, he should go up again.
**Interviewer:** Could you use that during the day?
**Candidate:** If somebody can count the people on the platform, yes, the same button with a number. I'd announce the correction as its own kind of event, so that the tourist office doesn't take it for eight people leaving at once.
**Interviewer:** The fire brigade asks for access to the number.
**Candidate:** I'd give them the number, the time of the last change, and the size of the last correction. And I'd ask them what they would do with it. If they'd decide on that number whether to send somebody up, I'd tell them not to. It can be wrong by one or two, and that's one or two people.

*She refuses to let a listener rely on more than the publisher can promise. That is rare, and it is exactly what one hopes for in somebody who will be on call.*

**Interviewer:** How would you test it?
**Candidate:** The tower by itself, with a recorder as its bulletin: forty in, the next one refused, and a refused one announces nothing. A random day of comings and goings, checking after each step that nobody is counted below zero or above forty. Leaving when the count is zero must not make it minus one. Then the wiring, once, with everything connected.
**Interviewer:** What did we leave out?
**Candidate:** What happens to the count when the program restarts at noon. It has to be on disk, or the warden has to go up. I'd rather have it on disk.

*Strong. If there is something to add: a refused visitor is worth an announcement of its own, since "how many did we send away?" is the first thing the town council will ask.*

## Mock interview: where is the bus?

This one goes wrong first. Watch where it turns.

**Interviewer:** Parents want to know when the school bus is about to arrive at their stop. The driver has a phone with a map. Design it.
**Candidate:** This is the observer pattern. The bus is the subject, the parents are observers.

He writes at once.

```text
class Bus:
    observers = []
    def attach(self, parent): self.observers.append(parent)
    def set_position(self, position):
        self.position = position
        for parent in self.observers:
            parent.phone.push(f"The bus is at {position}")
```

**Interviewer:** How often does the driver's phone report a position?
**Candidate:** Every five seconds.
**Interviewer:** And the ride takes?
**Candidate:** About forty minutes, so... 480 messages. To each parent. No. I need a condition: only when it's near their stop.

*He knew the name of the pattern, and the name did the thinking. That is common. What counts is that one question is enough for him to test his own drawing.*

**Candidate:** So each parent gives a stop, and I push when the bus is two stops away.
**Interviewer:** The bus stands at a level crossing, 300 metres before that point, and the position jumps about a little.
**Candidate:** Then "two stops away" comes and goes, and they get four messages. I should push when it *becomes* two stops away, once per morning, and remember that I have. And I'd count stops and not metres. The driver's phone knows which stop it has left, and that only goes up.

*Better. He has replaced a noisy signal by a fact that happens once.*

**Interviewer:** It's Thursday, 7:51. The bus breaks down between stops 4 and 5. At 8:04 another bus takes over the children and drives on.
**Candidate:** The driver of the new bus logs in, and... the parents are attached to the first bus. Nobody hears anything. I could copy the list from one bus to the other.
**Interviewer:** You could.
**Candidate:** But then both have it, and if the first bus gets going and drives to the garage past stop 6, they get a message from that one too.

He is silent for a while, and the interviewer lets him be.

**Candidate:** I've attached them to the wrong thing. Nobody wants to know about bus 7. They want to know about the *ride*, the morning run to their school on this day. Which bus drives it is just something that's true about the run at the moment, and can change.

*This is the turn. Nothing in the code looked wrong. The question that found it was "what does the listener care about?", and he put it himself.*

![Left: homes subscribed to bus 7, which has broken down, while bus 12 has no listeners; right: homes subscribed to the morning run, which bus 7 served until 7:51 and bus 12 serves from 8:04](06-bus-run.svg)
<p align="center">Figure 14: a subscription should hang on the thing the listener cares about, and that is seldom the thing that sends the data</p>

```text
Run("morning", "14 May"):  stops, last stop left, minutes late, bus
    left_stop(stop, at)       reported by whoever drives
    taken_over_by(bus)

announces  stop_left(run, stop, at),  run_late(run, minutes),  bus_changed(run, bus)
```

**Candidate:** The bus reports to the run. The run announces. And parents subscribe to "the morning run", every school day, so they don't need to do it again each day.
**Interviewer:** Who turns "stop 4 left" into a push message for the parents at stop 6?
**Candidate:** A listener of its own. It has the list of who wants to hear at which stop. The run shouldn't know that there are phones.
**Interviewer:** A father opens the app at 7:58.
**Candidate:** He has missed everything so far. He shouldn't wait for the next event, he should *ask*: which stop did it leave last, and when? And from then on he gets the changes. In this case the answer is "left stop 4 at 7:49", and it's now 7:58, which already tells him that something's wrong, even before anybody has pressed a button.
**Interviewer:** So should the program tell him that something is wrong?
**Candidate:** Yes. The timetable says how long it takes from 4 to 5. If it takes five minutes longer and no `stop_left` has come, that's news, and no event will ever announce it, because it's the *absence* of one. So something with a clock has to look. Once a minute is enough. I'd write "no news since 7:49" and not "the bus has broken down", since it might only be the driver's phone.

*From here he is ahead of the questions, and careful about the difference between what he knows and what he has not heard.*

**Interviewer:** Is there anything about this that worries you?
**Candidate:** The position of a bus full of children. Parents need the last stop and the delay, not a dot on a map. Then I don't have to protect a dot. And the messages name the run and the stop, never a child.

*Result: hire. The note reads: "Began with the pattern instead of the problem. Found the wrong subject by himself when the bus changed. Good on absence and privacy." He lost six minutes to the first drawing. He would have lost the interview by defending it.*

## Interview questions

**What is the difference between observer and publish–subscribe?**
In the observer pattern, the object that changes keeps its own list of listeners and notifies them. In publish–subscribe, a broker sits between them, and publishers and subscribers know only the broker and the topic names. The bookshop uses a small in-memory broker.

**When should you not use an announcement?**
When the caller needs an answer, such as whether a payment worked, or when it must be certain the work happens. Use a direct call for the first and a stored record for the second.

**Why should events be named in the past tense?**
Because they report facts, and a fact leaves listeners free to decide what to do. `send_receipt_email` is a command wearing an event's clothes: the publisher is still deciding what others do.

**How do you guarantee an event is handled exactly once?**
You usually cannot guarantee delivery exactly once across a crash. Deliver at least once, by recording the work durably and retrying until it succeeds, and make the handler idempotent, by recording what it has done and skipping repeats. Together they give the effect of exactly once.

**What does synchronous delivery cost?**
Every listener runs inside the publisher's call, so a slow listener slows the till and a nested announcement runs before the rest. Asynchronous delivery, through a queue and a worker, keeps the till fast but means listeners see events a little later, and errors cannot be reported back to the till.

**How do you find out who listens to an event?**
Keep all subscriptions in one composition root, keep topic names in one place, and log the bulletin's subscriptions at start-up.

**Should an event carry the data or only an identifier?**
Data, when listeners work in the same program or must be able to work without asking, and when messages arrive reliably. An identifier, when the data is large, private, or likely to be out of date by the time it is read. The price of data is that everybody sees all of it. The price of an identifier is a question for each listener, and a publisher that has to be there to answer.

**Two listeners must run in a certain order. How do you ensure it?**
By removing the need. If the second uses something that the first produces, then the first is part of the deed or should announce a fact of its own when it is done, and the second listens to that. Relying on the order of registration works until somebody sorts the wiring alphabetically.

**What is backpressure?**
The way in which a slow consumer slows down its producer. A direct call has it built in: the caller waits. An inbox removes it, so the inbox needs a limit and a decision about what happens at the limit: refuse, drop, make the publisher wait, or keep only the newest. "It has never been full" is not a decision.

**How would you add a bulletin to a program that has none?**
At one seam. Take a function with several consequences, separate the deed from what follows, and make the consequences plain functions of one fact. That step is useful even if you stop there. Then replace the calls by announcements for those consequences that belong to other parts of the program. Leave the rest as calls.

**Can you use announcements across a network with the same interface?**
You can give it the same interface, and it will mislead everyone who uses it. In memory, a listener is called once, in order, before `announce` returns. Over a network each of the three may fail. A remote feed needs numbers, a way to ask for what is missing, and something that shows it is alive, and its interface should show them.

**What is the difference between an event and a command?**
An event says what happened, may have any number of listeners, and cannot be refused. A command asks for something, has exactly one receiver, and may fail. `sale_completed` and `send_receipt`. If the sender minds when nobody reacts, it is a command, whatever it is called.

**Why not let listeners return something, and use the answers?**
Then the publisher would have to know how many answers to expect, what to do with two different ones, and whom to believe. That is a list of checks or a strategy (Chapter 4), and both are clearer when they are called by those names. Node's `EventEmitter` ignores what listeners return.

**How do you debug "sometimes the stock is wrong"?**
Give every event a number and write one line for each delivery: event, listener, result. Then the question is no longer "why is the stock wrong?" but "which sale did the stock book not handle, or handle twice?". Compare the numbers in the log with those that the listener has handled. A gap points to a lost message, a double to a repeated one, and if neither exists, the fault is in the listener's arithmetic.

**What changes with ten thousand listeners?**
A loop over ten thousand direct calls is no problem for a computer. Ten thousand telephones are. First, the publisher must not send to each by itself: it sends once to something that spreads the message, as the school does with its tree. Second, listeners that all react at the same moment, by asking for the whole sheet for instance, will arrive together. Let each wait a random few seconds. Third, at any moment some of them are gone, so whatever needs all of them to answer will never finish.

**Your bestsellers list and your takings disagree for a second after every sale. Is that a bug?**
Not if nobody compares them. Each listener is right about what it has handled so far, and they are at different places. If one screen shows both, it can show both as of the same sale, by taking them from one listener that handles the sale completely before it shows anything. If a decision depends on both, they should not be two listeners.

## Try it

1. A listener for one topic announces another, whose listener announces the first. How would you notice?
2. Which of these should be announcements: checking stock, updating a scoreboard, logging a sign-in?
3. Write the back-office takings screen so that opening and closing it two hundred times leaves no listeners behind.
4. A visitor waits for one copy of *Tide Tables*, and wants to hear when it arrives, once. Write `listen_once`. What happens if the action itself announces the same topic?
5. The back-office screen takes two seconds to draw. It sits behind an `Inbox` with the same key for every sale. Sale 1 arrives, and while it is being drawn, sales 2 to 7 come in. How often does the screen draw, and what does it show?
6. A sale in the log has an email address without an `@`, and the email service rejects it every time. What does `Follower` do, and what happens to all later receipts? Write a follower that copes.
7. The owner wants to hear about titles that run low, in one message and not forty. The first line should never wait longer than an hour. Write it so that a test needs no clock.
8. In the foundry's sheet, which cells can a change of the tin price touch? Write a function that answers it for any sheet. Where would you use it?
9. The judges' computer restarts at noon and numbers its marks from 1 again. What do the phones show? Repair it.
10. Name the shape for each: (a) a photograph has been uploaded, and three sizes of it have to be made; (b) the brightness of the screen follows a slider; (c) a train is cancelled, and every station on the line must know before it is struck off the board; (d) may this card open this door?; (e) a player has reached level ten, and there may be a badge for it; (f) an invoice has been paid, and the accountant's program, which runs at night, wants to know.
11. The bestsellers board should take off returned books, also those from before it was installed. What has to change in the log, and what in `join_late`?
12. Without anybody stepping in, how many of the 120 families does the telephone tree with three calls each reach on average, if one in ten does not answer? Work it out without a simulation.
13. The shop's computer has burnt. A copy of the log is safe, and everything else is to be built again from it. Go through the listeners of the shop, and say for each whether the log may be read into it from the beginning.

### Worked answers

**1. A loop between two topics.** With the plain bulletin you notice late and confusingly. The calls nest until the stack runs out, hundreds or thousands of calls later, and the bulletin reports a single stack-overflow error as though one listener had failed. By then every listener in the loop has run many times, so any listener with effects, such as sending a message, has done it hundreds of times. With `QueuedBulletin` the loop is flat, so the program does not crash, and after `limit` deliveries from one outer announcement it reports "1000 announcements in a row: is there a loop?". To catch loops before they ship, keep a test that announces each topic once and checks that the total number of deliveries stays small.

**2. Which should be announcements.** *Checking stock* is a question: the website needs the answer before it can show "in stock", so it is a direct call to `StockBook`. *Updating a scoreboard* is a consequence nobody waits for, so it is an announcement, like the bestsellers board. *Logging a sign-in* depends on why. For an activity feed, an announcement is fine. For a security audit that must record every sign-in, an in-memory announcement can be lost, so write the record in the same step as the sign-in, as the till writes its log.

**3. A screen that cleans up after itself.**

### Python
```python
class TakingsScreen:
    def __init__(self, bulletin, takings):
        self._bulletin = bulletin
        self._takings = takings
        self._stop = None
        self.shown = None

    def open(self):
        self.close()  # opened twice? then the first listener has to go
        self.shown = self._takings.total  # ask for the current total, then listen for changes
        self._stop = self._bulletin.listen("sale_completed", self._refresh)

    def close(self):
        if self._stop is not None:
            self._stop()
            self._stop = None

    def _refresh(self, sale):
        self.shown = self._takings.total
```

### TypeScript
```typescript
class TakingsScreen {
  shown: number | null = null;
  private stop: (() => void) | null = null;
  private readonly board: Noticeboard<ShopTopics>;
  private readonly takings: Takings;

  constructor(board: Noticeboard<ShopTopics>, takings: Takings) {
    this.board = board;
    this.takings = takings;
  }

  open(): void {
    this.close(); // opened twice? then the first listener has to go
    this.shown = this.takings.total; // ask for the current total, then listen for changes
    this.stop = this.board.listen("sale_completed", () => {
      this.shown = this.takings.total;
    });
  }

  close(): void {
    this.stop?.();
    this.stop = null;
  }
}
```

The screen keeps the `stop` function it was given and calls it in `close`, so two hundred openings and closings leave the bulletin exactly as it was. `open` first *asks* for the current total, a question, and then listens for changes, which handles the screen opening mid-afternoon. `open` begins with `close`, so that opening twice does not lose the first `stop`. The refresh reads the total from `Takings` rather than adding the sale's total itself, so the screen can never drift from the takings it shows. It is registered after `Takings`, so by the time it runs, the total already includes the sale; if that order ever matters more, have `Takings` announce `takings_changed` and listen to that instead.

**4. Once.** The flag is set and the listener removed *before* the action runs.

### Python
```python
def listen_once(bulletin, topic, action):
    """The next announcement and no other. Returns stop, for a caller who gives up waiting."""
    done = False

    def first_only(details):
        nonlocal done
        if not done:
            done = True   # before the action, which may itself announce
            stop()
            action(details)

    stop = bulletin.listen(topic, first_only)
    return stop
```

### TypeScript
```typescript
function listenOnce<T, K extends keyof T>(board: Noticeboard<T>, topic: K, action: Action<T[K]>): () => void {
  // The next announcement and no other. Returns stop, for a caller who gives up waiting.
  // The compiler cannot work out T from an interface, so name it: listenOnce<ShopTopics, "sale_completed">(...)
  let done = false;
  const stop = board.listen(topic, (details) => {
    if (done) return;
    done = true; // before the action, which may itself announce
    stop();
    action(details);
  });
  return stop;
}
```

If the action ran first, and announced the same topic, the listener would still be there and be called again, inside its own first call. The flag looks superfluous after `stop()`, and it is not: with `SteadyBulletin` or a second thread, an announcement that is already under way may still arrive.

**5. Two drawings.** Sale 1 is being drawn. Sale 2 goes into the inbox, and sales 3 to 7 each replace the one before. When the first drawing is done, one entry is left, and the second drawing shows the total after sale 7, because `redraw` reads the total from `Takings`. If it added the amount of the sale that it was handed, it would be short by five sales. An inbox that keeps only the newest may only serve a listener that shows a state.

**6. A sale that never works.** `catch_up` meets the error, leaves the position where it is, and tries the same sale at the next run, and the next. Every later receipt waits behind it. One bad address has stopped the post for all. This is known as a *poison message*. Give each sale a number of tries, then put it aside where a person will see it, and go on.

### Python
```python
class PatientFollower:
    """A Follower that puts a sale aside after `tries` failures, and goes on with the next."""

    def __init__(self, log, handle, tries=5):
        self._log = log
        self._handle = handle
        self._tries = tries
        self._failed = 0
        self.position = 0
        self.aside = []  # (sale, the last error), for a person to look at

    def catch_up(self):
        for sale in self._log.after(self.position):
            try:
                self._handle(sale)
            except Exception as error:
                self._failed += 1
                if self._failed < self._tries:
                    return  # the same sale again next time
                self.aside.append((sale, str(error)))
            self.position += 1
            self._failed = 0
```

### TypeScript
```typescript
class PatientFollower {
  // A Follower that puts a sale aside after `tries` failures, and goes on with the next.
  position = 0;
  readonly aside: { sale: SaleCompleted; error: string }[] = []; // for a person to look at
  private failed = 0;
  private readonly log: SaleLog;
  private readonly handle: (sale: SaleCompleted) => void;
  private readonly tries: number;

  constructor(log: SaleLog, handle: (sale: SaleCompleted) => void, tries = 5) {
    this.log = log;
    this.handle = handle;
    this.tries = tries;
  }

  catchUp(): void {
    for (const sale of this.log.after(this.position)) {
      try {
        this.handle(sale);
      } catch (error) {
        this.failed += 1;
        if (this.failed < this.tries) return; // the same sale again next time
        this.aside.push({ sale, error: String(error) });
      }
      this.position += 1;
      this.failed = 0;
    }
  }
}
```

Two warnings. If the email service is down for an hour, *every* sale fails, and this follower would put them aside one after another. Distinguish the two: a refusal of this address counts as a try, and a service that does not answer does not. And `aside` has to be looked at. A list that nobody reads is a slower way of losing receipts.

**7. A digest.** The time comes in as an argument, so a test can let an hour pass in one line.

### Python
```python
class Digest:
    """Collects lines and sends them together, at most one letter in `every` minutes."""

    def __init__(self, send, every):
        self._send = send
        self._every = every
        self._lines = {}   # a dict keeps the order and drops repeats
        self._due = None   # when the present letter must go; None when nothing is waiting

    def add(self, line, now):
        if not self._lines:
            self._due = now + self._every
        self._lines[line] = True

    def tick(self, now):
        """Called every minute by a timer. The first line decides when the letter goes."""
        if self._due is not None and now >= self._due:
            self._send("\n".join(self._lines))
            self._lines, self._due = {}, None  # after sending: a failed letter is tried again
```

### TypeScript
```typescript
class Digest {
  // Collects lines and sends them together, at most one letter in `every` minutes.
  private lines = new Set<string>(); // a set keeps the order and drops repeats
  private due: number | null = null; // when the present letter must go; null when nothing is waiting
  private readonly send: (text: string) => void;
  private readonly every: number;

  constructor(send: (text: string) => void, every: number) {
    this.send = send;
    this.every = every;
  }

  add(line: string, now: number): void {
    if (this.lines.size === 0) this.due = now + this.every;
    this.lines.add(line);
  }

  tick(now: number): void {
    // Called every minute by a timer. The first line decides when the letter goes.
    if (this.due === null || now < this.due) return;
    this.send([...this.lines].join("\n"));
    this.lines = new Set(); // after sending: a failed letter is tried again
    this.due = null;
  }
}
```

The hour is counted from the first line, so nothing waits longer than that. If every new line put the letter off, a busy day would produce one letter, at closing time. The wiring is `bulletin.listen("stock_ran_low", lambda low: digest.add(f"{low.book}: {low.left} left", now()))` and a timer that calls `tick`.

**8. What tin can touch.** Walk down the formulas in the order of definition, and collect every cell that uses something collected already.

### Python
```python
def reach(formulas, name):
    """Every cell that a change of `name` can touch. formulas: cell -> the names it uses, in order of definition."""
    touched = {name}
    for cell, uses in formulas.items():
        if not touched.isdisjoint(uses):
            touched.add(cell)
    return touched - {name}
```

### TypeScript
```typescript
function reach(formulas: ReadonlyMap<string, readonly string[]>, name: string): Set<string> {
  // Every cell that a change of `name` can touch. formulas: cell -> the names it uses, in order of definition.
  const touched = new Set([name]);
  for (const [cell, uses] of formulas) if (uses.some((used) => touched.has(used))) touched.add(cell);
  touched.delete(name);
  return touched;
}
```

For the ship's bell it gives bronze, cost, surcharge, price and margin: everything except copper. `Sheet.change` contains the same walk, with real values, and stops earlier when a value has not changed. The function is useful for the question that people ask before a change, "what will this affect?", and for a test that nothing hangs on a cell by accident.

**9. A new beginning.** The phones have seen number 131, say. Marks 1, 2 and 3 of the afternoon are lower, so they are old news, and the standings freeze at noon, with beats that keep them reassured. The number alone is not enough; it needs the name of the *run* of numbers that it belongs to.

### Python
```python
class BoardForEachRun:
    """Starts a fresh board when the judges' computer has started again. A run is named by its start time."""

    def __init__(self, make_board):
        self._make_board = make_board  # make_board(run) gives a ScoreBoard that asks about that run
        self.run = ""
        self.board = None

    def hear(self, run, message):
        if run < self.run:
            return  # a late message from before the restart
        if run > self.run:
            self.run, self.board = run, self._make_board(run)
        self.board.hear(message)
```

### TypeScript
```typescript
class BoardForEachRun {
  // Starts a fresh board when the judges' computer has started again. A run is named by its start time.
  run = "";
  board: ScoreBoard | null = null;
  private readonly makeBoard: (run: string) => ScoreBoard; // a board that asks about that run

  constructor(makeBoard: (run: string) => ScoreBoard) {
    this.makeBoard = makeBoard;
  }

  hear(run: string, message: Mark | Beat): void {
    if (run < this.run) return; // a late message from before the restart
    if (run > this.run) {
      this.run = run;
      this.board = this.makeBoard(run);
    }
    this.board?.hear(message);
  }
}
```

The name is the time at which the computer started, written so that later runs sort after earlier ones. That way a message from the morning that was held up in the valley cannot bring the old run back. The new board begins with nothing and asks for the whole sheet. That only helps if the judges' marks survived the restart, so the caravan needs a log as well.

**10. Six shapes.** (a) A log with a follower: the work must be done, and it takes time. (b) A state, newest wins; in one program, a bulletin or a sheet. (c) A tree or a list with a roll: "must know before" needs names. (d) A direct call. (e) A bulletin: the game goes on if nobody has a badge to give. (f) A log. The night program keeps its own place in it and reads on from there. An announcement in the afternoon would find nobody at home.

**11. Returns in the log.** So far the log holds sales only, so the past returns are nowhere. They must be written into the same log, as entries of their own kind, in the order in which things happened. Then `join_late` can no longer go by the sale's number, since a return has no such number or a different one. Give every *entry* a number, in one sequence for all kinds, listen to both topics with the same tray, and let the action look at the kind. The general rule: whatever a latecomer must put in order has to share one sequence. For the returns that were made before anybody wrote them down, the honest board says "without returns before 3 March".

**12. On paper.** A family in the first round hears if it answers: $0.9$. One in the second round hears if it answers and the one above it did: $0.9^2$. There are 3, 9, 27 and 81 families in the four rounds.

$$3 \times 0.9 + 9 \times 0.81 + 27 \times 0.729 + 81 \times 0.6561 \approx 82.8$$

The simulation said 83.1 over 500 mornings, which is as close as one can ask. The sum also shows where the loss is. Two thirds of the families are in the last round, and only 66 in a hundred of them hear. A flatter tree loses less: with five calls each, 90 families hear, and the busiest makes more calls. When everybody takes over the lists of the silent, the depth no longer matters, and each family hears if it answers, 108 in all.

**13. After the fire.** Forget and refill: takings, bestsellers, stock counts (if deliveries are in the log as well, otherwise a stocktake is due), the loyalty points in the shop's own database, and the day log. Never replay: receipts, orders to the distributor, and points sent to the town's club, which has kept its own books. The follower positions decide what is left to do for these three, and they were in the database. If the positions are gone too, do not guess at zero. Set each to the end of the log, find out from the email service, the distributor and the club what they last received, and send the difference by hand.

## Summary

When one action has many consequences, let the object that acted announce a fact, and let the consequences listen. It then depends on a bulletin and not on every part of the system. Name events in the past tense, pass frozen values with every fact that listeners need, and keep questions, such as the card payment, as direct calls. If one consequence needs the result of another, one of them belongs to the deed: do it first, and put its result into the event.

A good bulletin isolates failing listeners, survives changes to its list during an announcement, gives back a `stop` that stops one listening and no other, and never calls out while it holds a lock. Whoever listens calls `stop`. Register every listener in one place, and check that every topic has somebody on the other end, because a broken connection makes no noise.

Know what an announcement does not do. It is lost when the program stops: write the fact into a log with the action, let followers work through it, and make each safe to repeat, or change its result and its place in one transaction. It is lost when nobody hears the moment: check the *state* now and then, and not only the change. It makes the publisher wait: put an inbox in front of a slow listener, and decide what happens when it is full. It does not tell latecomers: listen into a tray, read the log, then empty the tray by number. And never replay the past to listeners that act on the world.

When listeners compute values for other listeners, let everything settle before you tell anyone. When they are far away, number the messages, send states where you can, and keep a beat going, since a silence and a loss look the same. When everybody *must* hear, keep a roll of names.

And count the cost. With one or two consequences, or inside one part of a program, a plain call is shorter, fails where you can see it, and can be read from top to bottom.
