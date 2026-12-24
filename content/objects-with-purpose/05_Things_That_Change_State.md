# 05. Things That Change State

An order is placed, paid, packed and sent. A door is open, closed or locked. When the actions allowed depend on what has happened so far, make the states visible in the design.

This chapter follows the orders of a small plant nursery that sells seedlings by post. You will see why yes-or-no flags let an order be sent and cancelled at once, replace them with a table of states that people outside the code can read, add the rules that tables leave out (checks, side effects and the passing of time), and deal with two people changing one order at the same moment. Then you will meet the *state pattern*, for objects whose behaviour, and not only their allowed moves, changes from state to state.

## The nursery and its orders

**Interviewer:** A plant nursery sells vegetable seedlings by post. Design the part of its shop that looks after orders.
**Candidate:** What happens to an order, start to finish?
**Interviewer:** The customer places it and pays. Staff pack it in the greenhouse, and a courier takes it.
**Candidate:** Can a customer cancel?
**Interviewer:** Before paying, yes, and nothing needs undoing. After paying, yes, but the money must go back, and the payment company takes a day or two to confirm a refund.
**Candidate:** After packing?
**Interviewer:** No. Packed seedlings are watered and boxed, and they do not survive being unpacked.
**Candidate:** What if a customer never pays?
**Interviewer:** Plants are set aside when the order is placed. If it is still unpaid after a day, it is cancelled and the plants go back on sale.
**Candidate:** Who looks at an order?
**Interviewer:** Customers, on the order page. Staff, on a packing list of paid orders. And the owner, when a customer complains and she wants to know what happened.
**Candidate:** Can two things happen to one order at the same moment?
**Interviewer:** It happens. A payment arrives just as the day runs out, or two people in the greenhouse pick the same order.

Three answers matter most. Whether a cancellation needs a refund depends on what has already happened, so the order must remember where it is. The passing of a day changes an order with nobody pressing a button, so time is one of the things that moves it. And the owner wants to know what happened, not just where things stand, so every change must leave a record.

The use cases are: *place*, *pay*, *pack*, *send* with a courier's tracking number, *cancel*, *confirm a refund*, *expire* unpaid orders, *show the status* to the customer, *list orders to pack*, and *explain the history* of one order. All amounts are in cents, and the prices are illustrative.

## The trouble with flags

It is tempting to add a yes-or-no field for each step: `is_paid`, `is_packed`, `is_sent`, `is_cancelled`. Four flags allow sixteen combinations, and perhaps five make sense. Nothing prevents an order from being sent and cancelled at once, and sooner or later one will be.

Here is how that happens. Every method below is reasonable on its own.

### Python
```python
class FlaggedOrder:
    """One yes-or-no field per step."""

    def __init__(self):
        self.is_paid = False
        self.is_packed = False
        self.is_sent = False
        self.is_cancelled = False

    def pay(self):
        self.is_paid = True

    def pack(self):
        if not self.is_paid:
            raise ValueError("pay first")
        self.is_packed = True

    def send(self):
        if not self.is_packed:
            raise ValueError("pack first")
        self.is_sent = True

    def cancel(self):
        self.is_cancelled = True  # nobody remembered to check is_packed or is_sent
```

### TypeScript
```typescript
class FlaggedOrder {
  // One yes-or-no field per step.
  isPaid = false;
  isPacked = false;
  isSent = false;
  isCancelled = false;

  pay(): void {
    this.isPaid = true;
  }

  pack(): void {
    if (!this.isPaid) throw new Error("pay first");
    this.isPacked = true;
  }

  send(): void {
    if (!this.isPacked) throw new Error("pack first");
    this.isSent = true;
  }

  cancel(): void {
    this.isCancelled = true; // nobody remembered to check isPacked or isSent
  }
}
```

Pay, pack, send, then cancel, and the order is sent *and* cancelled: the customer's page says "cancelled" while the parcel is in a van. Cancel first and then pay, and it is cancelled *and* paid, with nothing in the code that starts a refund. Each bug can be fixed with one more `if`, and each fix must be remembered in every method that touches the flags. Worse, some situations cannot be written down at all. An order that was paid and then cancelled has `is_paid` and `is_cancelled` both true, but has the refund gone out yet? The flags have no way to say.

![A four-by-four grid of the sixteen combinations of the four flags; five are marked as real states, one as ambiguous, ten as impossible](05-flag-combinations.svg)
<p align="center">Figure 1: four flags make sixteen combinations; only five are states the nursery recognises</p>

One field with a named state cannot contradict itself.

## Write the table first

| From | Event | To |
| --- | --- | --- |
| placed | pay | paid |
| placed | cancel | cancelled |
| paid | pack | packed |
| paid | cancel | refunding |
| refunding | refunded | cancelled |
| packed | send | sent |

People who do not write code can read this and correct it. "Can you cancel after packing?" is a question about the business, and the gap in the table is what prompts someone to ask.

A few words make the rest of the chapter easier. A *state* is a named situation the order can be in. An *event* is something that happens to it. A *transition* is a row of the table: in this state, this event leads to that state. The whole arrangement is a *state machine*, and Figure 2 draws it.

![State diagram: placed to paid to packed to sent along the top; placed to cancelled, and paid to refunding to cancelled, along the bottom](05-order-states.svg)
<p align="center">Figure 2: the order's states and the events that move it; sent and cancelled are final</p>

### Python
```python
NEXT = {
    ("placed", "pay"): "paid",
    ("placed", "cancel"): "cancelled",
    ("paid", "pack"): "packed",
    ("paid", "cancel"): "refunding",
    ("refunding", "refunded"): "cancelled",
    ("packed", "send"): "sent",
}

class Order:
    def __init__(self):
        self.state = "placed"
        self.history = []

    def apply(self, event):
        target = NEXT.get((self.state, event))
        if target is None:
            raise ValueError(f"cannot {event} an order that is {self.state}")
        self.history.append((self.state, event, target))
        self.state = target
```

### TypeScript
```typescript
type State = "placed" | "paid" | "packed" | "sent" | "refunding" | "cancelled";
type OrderEvent = "pay" | "pack" | "send" | "cancel" | "refunded";

const NEXT: Record<State, Partial<Record<OrderEvent, State>>> = {
  placed: { pay: "paid", cancel: "cancelled" },
  paid: { pack: "packed", cancel: "refunding" },
  refunding: { refunded: "cancelled" },
  packed: { send: "sent" },
  sent: {},
  cancelled: {},
};

class Order {
  state: State = "placed";
  readonly history: [State, OrderEvent, State][] = [];

  apply(event: OrderEvent): void {
    const target = NEXT[this.state][event];
    if (!target) throw new Error(`cannot ${event} an order that is ${this.state}`);
    this.history.push([this.state, event, target]);
    this.state = target;
  }
}
```

Every change goes through one method. That gives you a single place to refuse bad moves, keep a history and add a log line.

The table is data, and `apply` is four lines that never change when the table does. A missing row is a refusal, so the safe answer is the default: anything nobody thought about is refused. The history records each move as *from, event, to*, which answers the owner's question "what happened?" without a separate log. In TypeScript the types do extra work. `Record<State, …>` makes the compiler insist that every state has an entry, even an empty one, so a new state added to the `State` union cannot be forgotten in the table; and `apply("dispatch")` is a compile error, because "dispatch" is not an `OrderEvent`.

## What the table makes you ask

Six states and five events make thirty pairs. The table allows six of them, so twenty-four are refused. Most refusals are obvious, such as packing a cancelled order. A few hide real business questions, and listing the pairs is the quickest way to find them.

| Pair | Refused today | The question it raises |
| --- | --- | --- |
| packed, cancel | yes | The interviewer said no. But what about a customer who phones in tears ten minutes after packing? Perhaps staff, and only staff, may cancel a packed order. |
| refunding, cancel | yes | The customer presses cancel twice. Should the second press be an error, or quietly ignored? |
| cancelled, pay | yes | Money arrived for an order that no longer exists. Refusing is right, but the money is real. Someone must send it back. |
| sent, refunded | yes | The payment company confirms a refund nobody asked for. That is a fault worth an alert, not a customer message. |

The second row shows that "refused" is not one thing. A customer double-clicking cancel needs no error message; the order is already cancelling. A message from the payment company that arrives twice, which happens because such services retry until they hear back, must not cause a second refund. And a payment for a cancelled order needs action. The table should stay strict, because it is the one place that knows the rules. The code that receives events from outside decides what a refusal means for its kind of sender: ignore a repeat, alert on a fault, or start a refund.

## Guards, actions and time

The table says which moves exist. A real order needs three more things that the table leaves out.

A *guard* is a condition that must also be true for a move to happen. Paying is allowed in the placed state, but only for the right amount.

An *action* is work done as part of a move. When an unpaid order is cancelled, its plants go back on sale; when a paid order is cancelled, they go back on sale *and* a refund starts. Notice that actions belong to transitions, not to states. If you attached "release the plants" to *entering* cancelled, a paid order would release its plants only when the refund was confirmed, days later, and the seedlings would wilt on the bench meanwhile.

And *time* is an event too. "Cancel unpaid orders after a day" is another row in the table: *placed, expire, cancelled*. Pass the current time in from outside instead of reading the clock inside the class, so that a test does not have to wait a day.

### Python
```python
PLANT_NEXT = {**NEXT, ("placed", "expire"): "cancelled"}

WHO_SENDS = {"pay": "customer", "cancel": "customer", "pack": "staff", "send": "staff",
             "refunded": "payments", "expire": "clock"}


class PlantOrder:
    """A nursery order. Times are minutes on the shop's clock, passed in by the caller."""

    UNPAID_LIMIT = 24 * 60

    def __init__(self, number, total, placed_at, stock, payments):
        self.number = number
        self.total = total
        self.placed_at = placed_at
        self.state = "placed"
        self.tracking = None
        self.history = [(placed_at, "place", "placed")]
        self._stock = stock
        self._payments = payments

    def allowed(self, who):
        return sorted(e for (s, e) in PLANT_NEXT if s == self.state and WHO_SENDS[e] == who)

    def pay(self, amount, now):
        self._target("pay")  # refuse first if paying is not possible now
        if amount != self.total:
            raise ValueError(f"order {self.number} costs {self.total}, not {amount}")
        self._move("pay", now)

    def pack(self, now):
        self._move("pack", now)

    def send(self, tracking, now):
        self._target("send")
        if not tracking:
            raise ValueError("a parcel needs a tracking number")
        self._move("send", now)
        self.tracking = tracking

    def cancel(self, now):
        was_paid = self.state == "paid"
        self._move("cancel", now)
        self._stock.release(self.number)
        if was_paid:
            self._payments.refund(self.number, self.total)

    def refund_confirmed(self, now):
        self._move("refunded", now)

    def expire_if_due(self, now):
        if self.state != "placed" or now - self.placed_at < self.UNPAID_LIMIT:
            return False
        self._move("expire", now)
        self._stock.release(self.number)
        return True

    def _target(self, event):
        target = PLANT_NEXT.get((self.state, event))
        if target is None:
            raise ValueError(f"cannot {event} order {self.number} while it is {self.state}")
        return target

    def _move(self, event, now):
        target = self._target(event)
        self.history.append((now, event, target))
        self.state = target
```

### TypeScript
```typescript
type PlantEvent = OrderEvent | "expire";
type Sender = "customer" | "staff" | "payments" | "clock";

const PLANT_NEXT: Record<State, Partial<Record<PlantEvent, State>>> = {
  ...NEXT,
  placed: { ...NEXT.placed, expire: "cancelled" },
};

const WHO_SENDS: Record<PlantEvent, Sender> = {
  pay: "customer", cancel: "customer", pack: "staff", send: "staff", refunded: "payments", expire: "clock",
};

interface Stock {
  release(order: string): void;
}

interface Payments {
  refund(order: string, amount: number): void;
}

class PlantOrder {
  // A nursery order. Times are minutes on the shop's clock, passed in by the caller.
  static readonly UNPAID_LIMIT = 24 * 60;
  readonly number: string;
  readonly total: number;
  readonly placedAt: number;
  state: State = "placed";
  tracking: string | null = null;
  readonly history: [number, PlantEvent | "place", State][];
  private readonly stock: Stock;
  private readonly payments: Payments;

  constructor(number: string, total: number, placedAt: number, stock: Stock, payments: Payments) {
    this.number = number;
    this.total = total;
    this.placedAt = placedAt;
    this.history = [[placedAt, "place", "placed"]];
    this.stock = stock;
    this.payments = payments;
  }

  allowed(who: Sender): PlantEvent[] {
    const events = Object.keys(PLANT_NEXT[this.state]) as PlantEvent[];
    return events.filter((event) => WHO_SENDS[event] === who).sort();
  }

  pay(amount: number, now: number): void {
    this.target("pay"); // refuse first if paying is not possible now
    if (amount !== this.total) throw new Error(`order ${this.number} costs ${this.total}, not ${amount}`);
    this.move("pay", now);
  }

  pack(now: number): void {
    this.move("pack", now);
  }

  send(tracking: string, now: number): void {
    this.target("send");
    if (!tracking) throw new Error("a parcel needs a tracking number");
    this.move("send", now);
    this.tracking = tracking;
  }

  cancel(now: number): void {
    const wasPaid = this.state === "paid";
    this.move("cancel", now);
    this.stock.release(this.number);
    if (wasPaid) this.payments.refund(this.number, this.total);
  }

  refundConfirmed(now: number): void {
    this.move("refunded", now);
  }

  expireIfDue(now: number): boolean {
    if (this.state !== "placed" || now - this.placedAt < PlantOrder.UNPAID_LIMIT) return false;
    this.move("expire", now);
    this.stock.release(this.number);
    return true;
  }

  private target(event: PlantEvent): State {
    const target = PLANT_NEXT[this.state][event];
    if (target === undefined) throw new Error(`cannot ${event} order ${this.number} while it is ${this.state}`);
    return target;
  }

  private move(event: PlantEvent, now: number): void {
    const target = this.target(event);
    this.history.push([now, event, target]);
    this.state = target;
  }
}
```

Walk through the decisions. `PLANT_NEXT` extends the original table with one row instead of editing it, and the simple `Order` keeps working. The methods are named after events, so callers write `order.pack(now)`, but each one ends in `_move`, so the table still has the last word. `pay` and `send` check that the move is possible *before* their guards, so a payment for a cancelled order is refused as "cannot pay order N-1001 while it is cancelled", not with a puzzling complaint about the amount. And `send` records the tracking number only after the move succeeds: check first, then change, so a refused call leaves the order untouched.

The two collaborators, `stock` and `payments`, are small interfaces of one method each, in the style of Chapter 2, Drawing the Lines. The order says *what* must happen; how the greenhouse records plants and how refunds reach a bank are not its business, and tests replace both with simple recorders.

`allowed(who)` answers "which buttons should this person see?" from the same table that `_move` enforces, so the screen and the rules cannot disagree. For a placed order, `allowed("customer")` is `["cancel", "pay"]` and `allowed("staff")` is empty; once it is paid, staff see `["pack"]`. The `WHO_SENDS` table also documents who is responsible for each event, which is exactly what the owner needs when she reads a history.

`expire_if_due` takes `now` as an argument. Something outside the order, a job that runs every five minutes, calls it on each placed order and passes the time. The order compares; it never reads a clock. A test can therefore check the day's limit in a millisecond, at 1,439 minutes and at 1,440.

## Walking through the nursery

Order N-1001 is six tomato plants and postage, 19.95 in total, placed on Monday at 10:00. The shop's clock counts minutes from midnight on Monday, so it was placed at minute 600.

| Time | Call | State after | Effects | History gains |
| --- | --- | --- | --- | --- |
| Mon 10:00 | created | placed | plants set aside | (600, place, placed) |
| Mon 10:05 | `pay(1995, 605)` | paid | none | (605, pay, paid) |
| Mon 14:00 | `pack(840)` | packed | none | (840, pack, packed) |
| Mon 14:00 | `cancel(840)` | packed | refused: cannot cancel while packed | nothing |
| Tue 09:30 | `send("TRK-88", 2010)` | sent | tracking recorded | (2010, send, sent) |

The cancellation at 14:00 is refused with the order unchanged, and the customer page offers no cancel button from that moment, because `allowed("customer")` is empty for a packed order.

Now two shorter stories. Order N-1002 is paid at 10:05 and cancelled at 11:00. `cancel` sees it was paid, moves it to refunding, puts the plants back on sale at once, and asks the payment company for a refund of the full total. On Wednesday the refund is confirmed, `refund_confirmed` moves it to cancelled, and nothing else happens: the plants were released two days earlier, which is what the transition action was for.

Order N-1003 is placed at 10:00 on Monday and never paid. The expiry job runs every five minutes. At Tuesday 09:55, minute 2,035, the order is 1,435 minutes old and `expire_if_due` returns false. At Tuesday 10:00, minute 2,040, it is exactly 1,440 minutes old; the order expires, the plants go back on sale, and the history shows `(2040, expire, cancelled)`, so the owner can see it was the clock, not the customer.

### A payment that arrives too late

Suppose N-1003's customer pays at 10:01 on Tuesday, a minute after the job ran. `pay` is refused, because the order is cancelled. That refusal is correct, but the customer's money has still left their account, so the code that receives payments must not simply log the error. It should start a refund and email the customer. The order's table stays strict and simple; the payment handler decides what a refusal means for money.

Had the payment arrived at 09:59, a minute *before* the job, the order would have been paid, and at 10:00 `expire_if_due` would return false because the state is no longer placed. Whichever event is applied first wins, and the second is refused cleanly. That is only true if the two cannot be applied at the same instant, which is the next section.

## Saving state, and two people at once

In a database, the state is a column holding the state's name, and the history is a separate table with one row per move. Store names, never numbers, so that a person reading the table can understand it, and check on loading that the stored name is a known state. A misspelt state in the database should fail loudly when the order is loaded, not later when `apply` finds no row for it.

Two greenhouse staff tapping "pack" on the same order, or a payment arriving while the expiry job runs, are the same problem: two processes each load the order as *placed*, each decides its move is allowed, and each saves. The second save silently overwrites the first. The fix is to make the save conditional on the state the decision was based on:

```text
UPDATE orders SET state = 'cancelled'
 WHERE number = 'N-1003' AND state = 'placed';

-- 1 row changed: this caller won; add the history row and release the plants
-- 0 rows changed: someone else moved the order first; reload it and decide again
```

This is called *compare-and-set*, or optimistic locking: nobody waits, and the loser finds out and retries with fresh information. If the payment wins, the expiry job's update changes nothing, it reloads, sees *paid*, and leaves the order alone. If the job wins, the payment handler's update changes nothing, it reloads, sees *cancelled*, and starts a refund. The table of states tells each of them what to do on the retry.

Actions need the same care. The order moves to refunding and then asks for a refund; if the program stops between the two, the order waits forever. Keep a small repair job that looks for orders that have been refunding for more than an hour with no refund request on record, and asks again. Because the payment company identifies refunds by order number, asking twice is harmless. Chapter 6, Letting Others Know, returns to work that must not be lost.

## When states carry data

A sent order has a tracking number; no other state does. A refunding order has a refund reference. In `PlantOrder`, `tracking` is a field that is empty most of the time, and nothing stops code from reading it when the order is merely paid. Languages that can describe "one of these shapes" let you remove the problem entirely: give each state its own small value, holding exactly the data that state has.

### Python
```python
from dataclasses import dataclass

@dataclass(frozen=True)
class Placed:
    placed_at: int

@dataclass(frozen=True)
class Paid:
    paid_at: int

@dataclass(frozen=True)
class Packed:
    packed_by: str

@dataclass(frozen=True)
class Sent:
    tracking: str

@dataclass(frozen=True)
class Refunding:
    refund_reference: str

@dataclass(frozen=True)
class Cancelled:
    reason: str  # "customer" or "unpaid"


def send_parcel(parcel, tracking):
    if not isinstance(parcel, Packed):
        raise ValueError(f"only a packed parcel can be sent, not {parcel}")
    return Sent(tracking)


def customer_status(parcel):
    match parcel:
        case Placed():
            return "Waiting for payment"
        case Paid():
            return "Paid: we will pack it soon"
        case Packed():
            return "Packed and waiting for the courier"
        case Sent(tracking=code):
            return f"On its way: tracking number {code}"
        case Refunding():
            return "Cancelled: your refund is on its way"
        case Cancelled(reason="unpaid"):
            return "Cancelled because it was not paid within a day"
        case Cancelled():
            return "Cancelled"
    raise TypeError(f"not an order state: {parcel!r}")
```

### TypeScript
```typescript
type Parcel =
  | { state: "placed"; placedAt: number }
  | { state: "paid"; paidAt: number }
  | { state: "packed"; packedBy: string }
  | { state: "sent"; tracking: string }
  | { state: "refunding"; refundReference: string }
  | { state: "cancelled"; reason: "customer" | "unpaid" };

type PackedParcel = Extract<Parcel, { state: "packed" }>;

function sendParcel(parcel: PackedParcel, tracking: string): Parcel {
  return { state: "sent", tracking };
}

function customerStatus(parcel: Parcel): string {
  switch (parcel.state) {
    case "placed":
      return "Waiting for payment";
    case "paid":
      return "Paid: we will pack it soon";
    case "packed":
      return "Packed and waiting for the courier";
    case "sent":
      return `On its way: tracking number ${parcel.tracking}`;
    case "refunding":
      return "Cancelled: your refund is on its way";
    case "cancelled":
      return parcel.reason === "unpaid" ? "Cancelled because it was not paid within a day" : "Cancelled";
  }
}
```

In TypeScript the checks happen before the program runs. Inside `case "sent"` the compiler knows the parcel has a `tracking` field, and anywhere else, reading `parcel.tracking` is an error. `sendParcel` accepts only a packed parcel, so code that tries to send a paid one does not compile. And if someone adds a seventh state to `Parcel` and forgets `customerStatus`, the function no longer returns a string on every path, which strict TypeScript reports. Python checks the same things while running: `send_parcel` refuses anything but `Packed`, and `customer_status` raises for anything it does not recognise. A type checker such as mypy can catch some of these earlier.

The customer-facing words are a separate mapping, and that is deliberate. "Refunding" is the nursery's word; customers read "Cancelled: your refund is on its way". Internal states change for operational reasons, and the page should not change every time they do.

This style pairs well with the table: the table decides *whether* a move is allowed, and the values make sure each state carries what it needs. Use it when states carry different data; when they do not, a name is enough.

## When states behave differently

Sometimes the states differ in more than which moves they allow. A music player that is *playing* responds to every button differently from one that is *paused*. Then it can pay to give each state its own class with the same methods, and let the player pass each button press to its current state. Use this when the table has grown full of special cases, and not before.

The player has four buttons, play, pause, stop and next, and it also hears the passage of time as a `tick`. While playing, a tick moves the position on, rolls into the next track, and stops after the last one. While paused or stopped, a tick does nothing. Play starts a stopped player, resumes a paused one, and is ignored by a playing one. A table of *from, event, to* cannot say "move the position on by the number of seconds", so this is behaviour, not just a move.

### Python
```python
class PlayerState:
    """What a button does by default. Each state overrides only where it differs."""

    name = "?"

    def play(self, player):
        return self

    def pause(self, player):
        return self

    def stop(self, player):
        player.rewind()
        return STOPPED

    def next(self, player):
        player.skip()
        return self

    def tick(self, player, seconds):
        return self


class Stopped(PlayerState):
    name = "stopped"

    def play(self, player):
        return PLAYING


class Playing(PlayerState):
    name = "playing"

    def pause(self, player):
        return PAUSED

    def tick(self, player, seconds):
        return self if player.advance(seconds) else STOPPED


class Paused(PlayerState):
    name = "paused"

    def play(self, player):
        return PLAYING


STOPPED, PLAYING, PAUSED = Stopped(), Playing(), Paused()


class Player:
    def __init__(self, lengths):
        if not lengths or min(lengths) <= 0:
            raise ValueError("an album needs tracks, each with a length")
        self._lengths = list(lengths)
        self.track = 0
        self.position = 0
        self._state = STOPPED

    @property
    def state(self):
        return self._state.name

    def press_play(self):
        self._state = self._state.play(self)

    def press_pause(self):
        self._state = self._state.pause(self)

    def press_stop(self):
        self._state = self._state.stop(self)

    def press_next(self):
        self._state = self._state.next(self)

    def tick(self, seconds):
        self._state = self._state.tick(self, seconds)

    def rewind(self):
        self.position = 0

    def skip(self):
        self.track = (self.track + 1) % len(self._lengths)
        self.position = 0

    def advance(self, seconds):
        """Move on through the album; return False once the last track has ended."""
        self.position += seconds
        while self.position >= self._lengths[self.track]:
            self.position -= self._lengths[self.track]
            self.track += 1
            if self.track == len(self._lengths):
                self.track, self.position = 0, 0
                return False
        return True
```

### TypeScript
```typescript
class PlayerState {
  // What a button does by default. Each state overrides only where it differs.
  readonly name: string = "?";
  play(_player: Player): PlayerState {
    return this;
  }
  pause(_player: Player): PlayerState {
    return this;
  }
  stop(player: Player): PlayerState {
    player.rewind();
    return STOPPED;
  }
  next(player: Player): PlayerState {
    player.skip();
    return this;
  }
  tick(_player: Player, _seconds: number): PlayerState {
    return this;
  }
}

class Stopped extends PlayerState {
  readonly name = "stopped";
  play(): PlayerState {
    return PLAYING;
  }
}

class Playing extends PlayerState {
  readonly name = "playing";
  pause(): PlayerState {
    return PAUSED;
  }
  tick(player: Player, seconds: number): PlayerState {
    return player.advance(seconds) ? this : STOPPED;
  }
}

class Paused extends PlayerState {
  readonly name = "paused";
  play(): PlayerState {
    return PLAYING;
  }
}

const STOPPED = new Stopped();
const PLAYING = new Playing();
const PAUSED = new Paused();

class Player {
  track = 0;
  position = 0;
  private readonly lengths: readonly number[];
  private current: PlayerState = STOPPED;

  constructor(lengths: readonly number[]) {
    if (lengths.length === 0 || Math.min(...lengths) <= 0) throw new Error("an album needs tracks, each with a length");
    this.lengths = lengths;
  }

  get state(): string {
    return this.current.name;
  }

  pressPlay(): void {
    this.current = this.current.play(this);
  }
  pressPause(): void {
    this.current = this.current.pause(this);
  }
  pressStop(): void {
    this.current = this.current.stop(this);
  }
  pressNext(): void {
    this.current = this.current.next(this);
  }
  tick(seconds: number): void {
    this.current = this.current.tick(this, seconds);
  }

  rewind(): void {
    this.position = 0;
  }

  skip(): void {
    this.track = (this.track + 1) % this.lengths.length;
    this.position = 0;
  }

  advance(seconds: number): boolean {
    // Move on through the album; return false once the last track has ended.
    this.position += seconds;
    while (this.position >= this.lengths[this.track]) {
      this.position -= this.lengths[this.track];
      this.track += 1;
      if (this.track === this.lengths.length) {
        this.track = 0;
        this.position = 0;
        return false;
      }
    }
    return true;
  }
}
```

Each button press is one line in `Player`: ask the current state what the button means, and keep whatever state it returns. A state *chooses its successor*, which is the difference from Chapter 4's strategies, where something outside chose the rule. The states hold no data of their own, so one shared object per state is enough; the track and position live in the player, and the states change them only through three small methods, `rewind`, `skip` and `advance`.

![Class diagram: Player holds one current PlayerState; Stopped, Playing and Paused extend it and override only what differs](05-player-states.svg)
<p align="center">Figure 3: the player passes every button to its current state; each state overrides only the buttons it treats differently</p>

Trace an album of three tracks, 200, 180 and 240 seconds long. Press play: the stopped state returns `PLAYING`. Tick 150 seconds: position 150 on track 0. Press pause, then tick 60 seconds: the paused state ignores the tick, so the position stays at 150. Press play, then tick 100: position 250 passes the end of track 0, so `advance` moves to track 1 at position 50. Press next: track 2, position 0, still playing. Tick 250: track 2 ends at 240, there is no track 3, so `advance` returns false, the playing state returns `STOPPED`, and the player rests at track 0, position 0.

Here the states inherit from a small base class that supplies the defaults: ignore play, pause and ticks; stop rewinds; next skips. Chapter 3 warned against inheritance, and this is one of the cases its last table allowed: a closed family of three classes, written together, one level deep, where the base class exists to be overridden. The cost to watch is that a new state silently inherits every default. If a "buffering" state is added and should not skip tracks, someone must remember to override `next`. When the defaults are not obviously right for every state, drop the base class and make each state spell out all five methods.

The state pattern is heavier than a table: five methods per state instead of one line per move, and behaviour spread over several classes. Choose it when states really behave differently, as here, and keep the table when they only allow different moves, as in the nursery.

## Alternatives rejected

| Alternative | Why it is tempting | Why it was rejected |
| --- | --- | --- |
| Yes-or-no flags | One field per step feels natural | Sixteen combinations for five states; contradictions such as sent and cancelled; some situations cannot be expressed |
| A state field, but `if` checks scattered through every method | No table to maintain | The rules are spread out, so nobody can read them in one place, and each new state touches every method |
| The state pattern for the nursery order | It is the textbook answer | The states differ only in which moves they allow; a table says that in six lines, and the owner can read it |
| A workflow engine or library | Drawn diagrams, built-in persistence | Heavy for six states; worth it when workflows are long-running, many and edited by non-programmers |
| Keeping only the event history and replaying it to find the state | Perfect history; nothing overwritten | Called *event sourcing*. Powerful, but it changes how every query is answered; overkill for a small shop |

## Extensions an interviewer might ask for

**"Hold suspicious orders for a fraud check."** Add a state *held* between paid and packed, with events *hold* (from paid), *clear* (back to paid) and *reject* (to refunding). Because packing is only possible from paid, a held order can never be packed by mistake, and the greenhouse's packing list, which shows paid orders, hides it automatically.

**"Let customers change the delivery address until the order is packed."** That is not a move between states at all. It is an edit allowed only in some states, so it is a guard: `change_address` checks that the state is placed or paid, and changes no state. Not everything that depends on state needs a row in the table.

**"Partial dispatch: send the tomatoes today and the peppers next week."** Now one order has parts in different states. Model each parcel as its own small state machine, and let the order's status be worked out from its parcels: sent when all are sent, part-sent when some are.

**"Show the customer a timeline."** It is already there: the history, with the internal names translated by the same mapping as `customer_status`.

## How to test the design

The table is small enough to test completely. For each of the six states and each of the six events, build an order in that state, apply the event, and compare the result with an independent list of the allowed moves: thirty-six cases, of which seven succeed. Put the expected table in the test as plain data, written separately, so a mistake in `PLANT_NEXT` cannot hide by being copied.

Then test the rules around the table. Guards: the wrong amount is refused and leaves the order placed; an empty tracking number is refused. Actions: a fake stock and a fake payment service record calls, and the tests check that cancelling a placed order releases plants without a refund, cancelling a paid order does both, and confirming the refund does neither. Time: an order is still placed at 1,439 minutes and cancelled at 1,440, and the second call to `expire_if_due` returns false.

Finally, random walks. Apply hundreds of random events to fresh orders, ignore the refusals, and check that the history is always a connected chain, each step's *from* being the previous step's *to*, and that plants are released at most once per order. Random sequences find the orders nobody thought to write a test for.

## Interview questions

**When would you use the state pattern instead of a table?**
When states behave differently, not just allow different moves: the playing state advances the position on each tick, the paused state does not. If every state would just say yes or no to each event, a table is shorter and readable by people who do not program.

**What is the difference between the state and strategy patterns?**
Both hold an object and pass work to it. A strategy is chosen from outside and does not replace itself. A state returns the next state, so the object changes its own behaviour as it goes.

**Where do side effects belong: entering a state, leaving it, or the transition?**
Usually the transition. Releasing plants belongs to "cancel from placed" and "cancel from paid", not to entering cancelled, which would run days late on the refund path. Entry actions suit things that are true however you arrive, such as showing a "cancelled" banner.

**How do you handle the same event arriving twice?**
Decide per sender. Outside services retry, so their events must be safe to repeat: check whether the order is already in the target state and treat a repeat as done. People double-click, so ignore repeated button presses. Keep the table strict and put this decision at the edge.

**How do you stop two updates from overwriting each other?**
Save with a condition on the state you read: `update … where state = 'placed'`. If no row changed, someone else moved first; reload and decide again.

**Why pass the time in?**
So the order is a pure function of its events and the time it is told, which makes tests instant and exact, and lets a repair job replay what should have happened at a given time.

## Try it

1. Draw the table for a washing machine. Which events should be ignored, and which should raise an error?
2. Add returns to the order table. Which new states do you need?

### Worked answers

**1. A washing machine.** The machine has a door and a drum. Its states are *open*, *closed*, *washing*, *paused*, *spinning* and *finished*. Events come from two kinds of sender: people pressing buttons (open, close, start, pause) and the machine's own sensors (wash done, spin done).

### Python
```python
WASHER_NEXT = {
    ("open", "close"): "closed",
    ("closed", "open"): "open",
    ("closed", "start"): "washing",
    ("washing", "pause"): "paused",
    ("paused", "start"): "washing",
    ("washing", "wash_done"): "spinning",
    ("spinning", "spin_done"): "finished",
    ("finished", "open"): "open",
}
BUTTONS = {"open", "close", "start", "pause"}


class Washer:
    def __init__(self):
        self.state = "open"
        self.beeps = 0

    def handle(self, event):
        target = WASHER_NEXT.get((self.state, event))
        if target is not None:
            self.state = target
        elif event in BUTTONS:
            self.beeps += 1  # a person pressed a button that means nothing now
        else:
            raise RuntimeError(f"sensor reported {event} while {self.state}")
```

### TypeScript
```typescript
const WASHER_NEXT: Record<string, string> = {
  "open:close": "closed",
  "closed:open": "open",
  "closed:start": "washing",
  "washing:pause": "paused",
  "paused:start": "washing",
  "washing:wash_done": "spinning",
  "spinning:spin_done": "finished",
  "finished:open": "open",
};
const BUTTONS = new Set(["open", "close", "start", "pause"]);

class Washer {
  state = "open";
  beeps = 0;

  handle(event: string): void {
    const target = WASHER_NEXT[`${this.state}:${event}`];
    if (target !== undefined) this.state = target;
    else if (BUTTONS.has(event)) this.beeps += 1; // a person pressed a button that means nothing now
    else throw new Error(`sensor reported ${event} while ${this.state}`);
  }
}
```

Buttons pressed at the wrong moment are *ignored with a beep*: pressing start while washing, or trying to open the door of a paused machine with water inside. A person cannot be shown a stack trace, and nothing is wrong with the machine. Sensor events at the wrong moment, such as "spin done" while the door is open, mean something is broken, so they *raise*, and the code around the machine should drain the water and show a fault. The rule generalises: refusals caused by people are part of normal use; refusals caused by the system's own parts are faults.

**2. Returns.** The nursery now sells garden tools, which may be returned within 14 days of delivery. You need *delivered* (the courier confirms), *return requested*, and a separate *refunding a return*, ending in *returned*.

### Python
```python
RETURN_NEXT = {
    **PLANT_NEXT,
    ("sent", "delivered"): "delivered",
    ("delivered", "request_return"): "return_requested",
    ("return_requested", "parcel_back"): "refunding_return",
    ("return_requested", "expire"): "delivered",
    ("refunding_return", "refunded"): "returned",
}
```

### TypeScript
```typescript
const RETURN_NEXT: Record<string, Partial<Record<string, string>>> = {
  ...PLANT_NEXT,
  sent: { delivered: "delivered" },
  delivered: { request_return: "return_requested" },
  return_requested: { parcel_back: "refunding_return", expire: "delivered" },
  refunding_return: { refunded: "returned" },
  returned: {},
};
```

Why not reuse *refunding*? Because its only way out leads to *cancelled*, and a returned order is not a cancelled one: the nursery's reports would count returns as cancellations, and the customer's page would say the wrong thing. When the same situation must end differently depending on how you got there, the state machine needs two states. The 14-day limit is a guard on `request_return`, using the time of the *delivered* step from the history, and *expire* from *return requested* puts the order back to delivered if no parcel arrives within, say, 30 days.

## Summary

When what an object may do depends on what has already happened, give it one field with a named state instead of a flag per step: four flags make sixteen combinations, and the contradictions will happen. Write the states down as a table of *from, event, to* that the business can read, push every change through one method that consults it, and keep a history of every move. The gaps in the table are the questions to ask.

Tables leave out three things. Guards are extra conditions on a move. Actions are work done during a move, and they belong to transitions, not states. Time is an event too, passed in from outside so tests need not wait. Keep the table strict and decide at the edge what a refusal means for each sender: a beep, an alert, or a refund. Save with a condition on the state you read, so two updates cannot overwrite each other. When states carry different data, give each its own small type. And when states behave differently, not just allow different moves, give each state a class that chooses its successor: the state pattern.
