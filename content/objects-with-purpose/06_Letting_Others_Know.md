# 06. Letting Others Know

When a sale is made, the stock count changes, the customer gets an email and the daily total goes up. If the till calls each of these directly, it has to know about all of them, and it changes whenever a new one is added.

This chapter follows the till of a small bookshop. You will see a till that calls everyone itself fail halfway through a sale, turn it around so that the till announces what happened and others listen, wire the shop together in one place, and trace a sale through it, including an announcement made in the middle of another. Then you will look at what announcements cost: listeners that fail, listeners that are never removed, loops, and the announcement that is lost when the program stops. The standard names are the *observer* pattern and *publish–subscribe*.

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

Each deserves a sentence more. Without the copy, a listener that removes itself during `announce` changes the list being looped over, and Python then skips the next listener without any error; in TypeScript, a listener added during an announcement would be called by it. Without the `try`, the first failing listener ends the loop, which is the coupled till's bug again. And `listen` hands back a `stop` function rather than offering an `unlisten(topic, action)` method, so the caller does not need to keep the exact function object around to remove it later; calling `stop` twice is harmless.

The TypeScript version adds one thing the Python cannot: a map of topic names to the type of their details, such as `{ sale_completed: SaleCompleted }`. Announcing a sale with the wrong shape, or misspelling a topic, is then a compile error. There is also one small difference: TypeScript keeps listeners in a `Set`, so the same function registered twice runs once, while Python's list runs it twice. Neither is wrong, but code should not rely on either.

The roles have standard names. The till is the *publisher*, the parts that listen are *subscribers*, and the bulletin between them is a *broker*. When there is a broker, and publishers and subscribers do not know each other, the arrangement is called *publish–subscribe*. When the object that changes keeps its own list of listeners, as in `sale.on_completed(listener)`, it is the *observer* pattern. The idea is the same, inverted dependencies, and Figure 1 shows the change.

![Before: the till has arrows to stock, mailer, takings and loyalty. After: the till and the listeners all point at the bulletin, and the till points at nothing else](06-turned-around.svg)
<p align="center">Figure 1: before, the till depends on every part of the shop; after, everything depends on the bulletin and nobody depends on the till</p>

## Name events after what happened

`sale_completed` is a good name. `send_receipt_email` is not, because it is an order in disguise, and the till would still be deciding what others do. Past tense is a helpful habit.

Include the facts that listeners need, such as the sale number and total. Do not pass the live `Sale` object, because a listener might change it.

The till's basket changes while it scans: lines are added and removed. If a listener received the basket itself and kept it, for a bestsellers count overnight say, the next customer's scans would quietly rewrite the previous sale. So the till announces a frozen value, a snapshot of the facts at the moment of the sale. A listener can keep it for as long as it likes, and nothing it does can affect the till or the other listeners.

The details should also be enough for every listener to do its job without calling back. If the loyalty scheme needs the card number and the till announces only the sale number, the loyalty code will ask the till for the rest, and the dependency you removed has come back by a side door.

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

## Tracing one sale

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

The rule is simple: whoever calls `listen` keeps the `stop` function and calls it when they are done, usually in the same object's `close` method. The third exercise at the end shows it. Some languages offer *weak references*, which let the bulletin hold a listener without keeping it alive. They hide the problem rather than fix it, since a dead screen still receives announcements until memory is cleaned up, so prefer an explicit `stop`.

## What it costs

Following the code gets harder. When you read the till, nothing tells you that an email will go out. Two habits help: keep the list of topics in one file, and register listeners in one place.

The bookshop follows both. The TypeScript `ShopTopics` type is the list of topics, and the compiler enforces it. `open_shop` is the one place listeners are registered. A useful third habit is to let the bulletin describe itself at start-up, printing each topic and the names of its listeners, so that the question "who listens to `sale_completed`?" has an answer in the log.

There is also no answer. If the till needs to know whether the payment worked, that is a question, not an announcement. Call the payment service directly.

| You want to | Use | Because |
| --- | --- | --- |
| Get a result, or stop if it fails | A direct call | The caller needs the answer before it can go on, like the card reader |
| Tell anyone who might be interested | An announcement | The publisher does not care who listens, and no listener can stop it |
| Be certain that it happens, even after a crash | A stored queue | Memory is lost when the program stops; a record on disk is not |

The last row is important. An announcement in memory is lost if the program stops halfway. If the receipt *must* go out, write the job down with the sale.

## Announcements that must not be lost

Suppose the till's computer restarts just after the card reader approves a sale and just before the bulletin reaches the receipt mailer. The sale happened and the customer paid, but nothing in memory survived, so no receipt is ever sent. A listener on an in-memory bulletin cannot fix that, because the listener is in memory too.

The till already writes every sale to its log before announcing it. In a real shop the log is a database table, and writing the sale is part of the same transaction that records the payment. So the log *is* a durable announcement: every completed sale is in it, in order, whatever happened afterwards. Work that must happen reads the log instead of listening to the bulletin.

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

## Alternatives rejected

| Alternative | Why it is tempting | Why it was rejected |
| --- | --- | --- |
| The till calls everyone | Easy to follow | One failure stops the rest; every new consequence edits the till |
| One `after_sale(sale)` function that calls everyone, called by the till | Easy to follow, and the till is shorter | Honest for three or four steps; it still needs one `try` per step and an edit per new step. A fine first step before a bulletin |
| The till keeps its own list of observers | No broker | Every publisher re-implements the copy, the `try` and `stop`; listeners must find each publisher |
| A message broker service between programs | Durable, works across machines | Needed when listeners run in other programs; far too heavy for one till |
| Make every listener durable | Nothing is ever lost | Every listener then needs its own position and duplicate check; only work that must happen deserves the cost |

## Extensions an interviewer might ask for

**"Add the bestsellers board."** One class with `on_sale` that adds copies per book and a `top(n)` method, and one line in `open_shop`. The till and its tests do not change, which was the point.

**"Text messages instead of email."** The receipt sender takes a `send(address, text)` function. A text-message adapter is another function with the same shape, chosen in `open_shop` from the customer's preference. Nothing about announcements changes.

**"Stock must be updated before the reorder list is checked."** It already is, because `StockBook` announces only after updating its count. Do not make listeners depend on the order they were registered in; if one piece of work needs another's result, have the first announce a new event, as `StockBook` does.

**"A second till."** Both tills write to one shared log and one shared bulletin. The bulletin is in memory, so it only works if both tills run in the same program; across machines, the log, a database table, becomes the meeting place, and followers read from it.

**"The back-office screen opens mid-afternoon and needs today's takings so far."** Do not replay the morning's announcements. Ask `Takings` for its current total, which is a question, then listen for changes.

## How to test the design

Each listener is a plain class with a method that takes a value, so test it by calling the method with a hand-built `SaleCompleted`. No bulletin is needed. `StockBook` needs a bulletin to announce into, and the test passes a small fake that records announcements, then checks that crossing the reorder level announces once and staying below it announces nothing.

Test the till with a recording bulletin and a fake card reader. A declined card must announce nothing and keep the basket; an approved one must log the sale and announce it once, with a frozen value that later scans do not change.

One integration test runs `open_shop` with fakes for the card reader and email, makes the sale from the trace above, and checks every number in the table: stock counts 1 and 9, takings 3497, 34 points, one receipt, one book on the reorder list. Run it with both bulletins, and check the day log's order differs as described.

Test the bulletins themselves for the three decisions: a listener that stops itself mid-announcement does not make another listener miss the message; a failing listener does not stop the others; `stop` works and is safe to call twice. For the durable path, simulate the two crashes: a failing send leaves the position unchanged, and resetting the position after a successful send does not send a second receipt.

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

## Try it

1. A listener for one topic announces another, whose listener announces the first. How would you notice?
2. Which of these should be announcements: checking stock, updating a scoreboard, logging a sign-in?
3. Write the back-office takings screen so that opening and closing it two hundred times leaves no listeners behind.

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

The screen keeps the `stop` function it was given and calls it in `close`, so two hundred openings and closings leave the bulletin exactly as it was. `open` first *asks* for the current total, a question, and then listens for changes, which handles the screen opening mid-afternoon. The refresh reads the total from `Takings` rather than adding the sale's total itself, so the screen can never drift from the takings it shows. It is registered after `Takings`, so by the time it runs, the total already includes the sale; if that order ever matters more, have `Takings` announce `takings_changed` and listen to that instead.

## Summary

When one action has many consequences, let the object that acted announce a fact, and let the consequences listen, so that it depends on a bulletin rather than on every part of the system. Name events in the past tense, pass frozen values with every fact listeners need, and keep the till's questions, such as the card payment, as direct calls. Make the bulletin loop over a copy, isolate failing listeners, and hand back a `stop` function, and make whoever listens call it.

Know what announcements cost. The flow is harder to follow, so list topics in one place and register every listener in one composition root. Delivery is depth-first unless you queue nested announcements, and a queue also lets you catch loops. Listeners must be quick and their errors must be reported. And an announcement in memory dies with the program: for work that must happen, write the fact down with the action, let a follower work through the record at least once, and make its handler safe to repeat.
