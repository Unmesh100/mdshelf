# 05. Things That Change State

An order is placed, paid, packed and sent. A door is open, closed or locked. When the actions allowed depend on what has happened so far, make the states visible in the design.

This chapter follows the orders of a small plant nursery that sells seedlings by post. You will see why yes-or-no flags let an order be sent and cancelled at once, replace them with a table of states that people outside the code can read, and add the rules that tables leave out: checks, side effects and the passing of time. Then the nursery grows, and the table has to cope with frost, with boxes that do not keep, and with orders that travel in two parcels. Five other machines show the same idea in other shapes, among them a canal lock whose rules are tested by visiting every situation it can ever be in.

## How to read this chapter

| Part | Sections | What you get |
| --- | --- | --- |
| The idea | from the nursery to "Walking through the nursery" | states, events, guards, actions, time, and a way to tell what is not a state |
| Growth | versions four to six, and what each cost | an order on hold, deadlines, an order in several parcels |
| Other shapes | states with data, a waiting screen, a music player, a canal lock, a kiln, a street party | answers that come too late, states that behave, states that must never meet, states inside states, and a state worked out from facts |
| Repair | the clock repairer's cards | turning five flags in two thousand stored records into one state, without a day of closing |
| Running it | from "Saving state, and two people at once" to "Where do orders wait?" | the same order on two screens, power cuts, adding a state to a system that is in use, and an incident |
| Judgement | from "Four machines with a fault" to the end | a debugging clinic, when a plain field is better, tests, two mock interviews, questions and exercises |

On a first reading, take the idea, versions four and five, and the first three exercises. On a second, read the canal lock and "Between the move and the deed" slowly, since most of the expensive mistakes live there, and then the clock repairer with a table of your own open beside it. The night before an interview, read "Is that a state?", "Five shapes of state", the mock interview about the auction, and the questions.

Listings build on the ones before them, so the code runs from top to bottom. The nursery, the canal, the shop and all their numbers are invented. Where the text says that a program printed something, it is a program in this chapter.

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

The table is data, and `apply` is four statements that never change when the table does. A missing row is a refusal, so the safe answer is the default: anything nobody thought about is refused. The history records each move as *from, event, to*, which answers the owner's question "what happened?" without a separate log. In TypeScript the types do extra work. `Record<State, …>` makes the compiler insist that every state has an entry, even an empty one, so a new state added to the `State` union cannot be forgotten in the table; and `apply("dispatch")` is a compile error, because "dispatch" is not an `OrderEvent`.

## What the table makes you ask

Six states and five events make thirty pairs. The table allows six of them, so twenty-four are refused. Most refusals are obvious, such as packing a cancelled order. A few hide real business questions, and listing the pairs is the quickest way to find them.

| Pair | Refused today | The question it raises |
| --- | --- | --- |
| packed, cancel | yes | The interviewer said no. But what about a customer who phones in tears ten minutes after packing? Perhaps staff, and only staff, may cancel a packed order. |
| refunding, cancel | yes | The customer presses cancel twice. Should the second press be an error, or quietly ignored? |
| cancelled, pay | yes | Money arrived for an order that no longer exists. Refusing is right, but the money is real. Someone must send it back. |
| sent, refunded | yes | The payment company confirms a refund nobody asked for. That is a fault worth an alert, not a customer message. |

The second row shows that "refused" is not one thing. A customer double-clicking cancel needs no error message; the order is already cancelling. A message from the payment company that arrives twice, which happens because such services retry until they hear back, must not cause a second refund. And a payment for a cancelled order needs action. The table should stay strict, because it is the one place that knows the rules. The code that receives events from outside decides what a refusal means for its kind of sender: ignore a repeat, alert on a fault, or start a refund.


### Find the states by telling stories

The nursery's table came out of an interview that lasted two minutes, because the interviewer knew all the answers. In a real shop nobody has them ready. Ask the owner "what states can an order have?" and she will list the words on her screen, or shrug. She does not think in states. She thinks in Mrs Okafor's tomatoes.

So ask for those. Take five real orders from last week, at least one of them with trouble, and let her tell each story from the beginning. Write down only what *happened*, one card for each thing, in the past tense, and lay the cards on the table from left to right.

```text
Mrs Okafor     ordered -> paid -> packed -> collected by the courier
Mr Lindqvist   ordered -> paid -> asked for his money back -> money arrived
The Pereiras   ordered -> (nothing for a day) -> we gave up on them
Ms Adeyemi     ordered -> paid -> paid again -> packed -> one payment sent back
Mr Tan         ordered -> paid -> packed -> box fell off the trolley -> packed again -> collected
```

The cards are events. States are what lies in the *gaps* between them. Put a finger on a gap and ask: "What are we waiting for here, and who is it that has to do something?" Between *ordered* and *paid* we are waiting for the customer. Between *paid* and *packed* we are waiting for the greenhouse. Between *asked for his money back* and *money arrived* we are waiting for a bank, and nobody in the shop can do anything. Those are three states, and you have learnt something about each that its name alone would not tell you: whose turn it is.

A state is a kind of waiting. It is a useful definition to have in a meeting, because it settles arguments quickly. If two gaps wait for the same person to do the same thing, they are one state, whatever the screens call them. If one word covers two gaps with different people in them, such as "in progress", it is two states. If nobody is waiting for anything, the story has ended there. And if nobody can say *who* should act, you have found out why orders get stuck.

Then come the questions that the cards do not answer. Take a card from one story and hold it against a gap in another. "Could the money come back *here*?" "Could the box fall down *here*?" Most answers are "no, silly". One in ten is "oh, that did happen, in the spring". Ms Adeyemi paid twice, and nobody would have thought of a second payment while looking at an empty table.

Two warnings. People leave out what embarrasses them, so ask what happened the last time that something went wrong, and not whether anything ever goes wrong. And they tell you how it should be done. If you can, stand in the greenhouse for a morning, and compare the cards with what you see.

The result is the table, and something else that is easy to throw away: five true stories, with their endings. They are your first tests.

## Is that a state?

Once people have seen a table of states, they want to put everything into it. Within a month somebody proposes *late*, *gift*, *urgent* and *problem*. Before a word goes into the table, ask four questions about it.

1. Does it change which events are allowed next?
2. Could you work it out from facts that you already keep, and the time?
3. Does it make sense together with every state there is? Then it is a second fact, and not another state.
4. Is it about this object, or about something standing next to it?

Here are nine proposals from the nursery's own whiteboard. Decide each one before you read the answer.

**"Late." The order was promised for Friday and it is Saturday.** No. Lateness follows from a date and a clock, and it becomes true with nobody doing anything. Store it, and some job has to run at midnight to make it true, and another has to make it false when the owner agrees on a new date. Keep the promised date and write a function. What *is* worth storing is that the customer was told: an apology that was sent is a fact with a time, and nothing can work it out later.

**"Gift." Pack it with a card and leave out the price.** No. A gift can be placed, paid, packed or sent like any other order. It is a setting, given once when the order is made. The packing screen reads it, and the table never does.

**"Urgent."** No, for the same reason, but with a warning. If urgent orders are only packed *earlier*, urgency sorts a list. If the owner says that urgent orders may be packed before they are paid, it changes which moves are allowed, and then it needs a guard: `pack` from *placed*, when the order is urgent.

**"Printed." The packing slip has come out of the printer.** Probably not. Ask what happens differently afterwards. If the answer is "nothing, but we want to know", put a line in the history. If the answer is "the customer may no longer change the address", you have found a real state, and its name is not *printed*. It is something like *being packed*, and the printer has merely announced it.

**"Blocked." This customer has three unpaid invoices.** Yes, but it is not the order's. Customers have lives of their own: active, blocked, closed. Placing an order asks the customer, once. Copy "blocked" into each order, and you will have to visit all of them on the day the invoices are paid.

**"Draft." The customer has put plants in the basket and has not pressed the button.** This is a different object. A draft has no number, no fixed prices and no plants set aside, and every method of the order would have to begin with "unless this is a draft". Call it a basket, and let *place* turn a basket into an order. Chapter 7, Making Things Properly, comes back to objects that are not ready yet.

**"On hold." The owner wants to keep it back for a few days.** Try question 3. An order can be held while it is placed, paid or packed, and when the hold ends it goes on from where it was. That makes it a second fact beside the state, and it gets a section of its own below.

**"Problem." Something is wrong and a person should look.** Resist it. The word does not say what happened, what may happen next, or who is expected to act, and orders that go in will not come out. Find out which problems there are. *Refund rejected by the bank* and *address does not exist* have different ways out, and once each has a name, each can have a row that leads on.

**"Sent." Yes, but by whom?** The nursery means that the box has left the greenhouse. The courier means that it has been scanned at the depot, which happens four hours later. Both are right about their own machine. When two organisations use one word, write down whose word it is, and do not let the courier's messages move your order unless you have a row for them.

Seven of the nine did not become a state. That is normal. The table stays readable because most things that people call a status are dates, settings, facts about somebody else, or work for a person whom nobody has named.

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
  readonly history: [at: number, what: string, state: State][];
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

  protected target(event: PlantEvent): State {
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

Had the payment arrived at 09:59, a minute *before* the job, the order would have been paid, and at 10:00 `expire_if_due` would return false because the state is no longer placed. Whichever event is applied first wins, and the second is refused cleanly. That is only true if the two cannot be applied at the same instant. The section "Saving state, and two people at once" makes sure of it.

## Version four: an order on hold

The flags were version one, the table was version two, and `PlantOrder`, with its guards, its actions and its sense of time, is version three. It goes into use in the autumn, and works. Then the owner comes back with a list.

**Interviewer:** The first cold week has come. Seedlings freeze in the courier's van, so the owner wants to keep back everything that has not left yet, and let it go when the frost is over.
**Candidate:** What may still happen to an order that is kept back?
**Interviewer:** Everything except packing and sending. People can pay, and they can cancel.
**Candidate:** Does the day for paying still run?
**Interviewer:** Yes. The frost is not the customer's excuse.
**Candidate:** Who else keeps orders back?
**Interviewer:** Customers who are on holiday. And now and then the owner looks at an odd-looking payment first.
**Candidate:** Can two of those be true at once?
**Interviewer:** I suppose so. Yes.

The obvious move is a seventh state, *held*, with a row in and a row out. Try to write the row out. A paid order that is held must go back to *paid*. A packed order that is held must go back to *packed*. The table knows only where the order *is*, and the way back depends on where it *was*.

So each state that can be held gets a twin: *held while placed*, *held while paid*, *held while packed*. That works, and it can be counted. The table had six states and seven rows. Now it has nine states and seventeen rows, because everything a held order may still do has to be written out for its twin as well: a held placed order can be paid, which makes it a held paid order. Then the second reason arrives. If frost and holiday can come and go separately, each of the three states exists in four versions, and the table has fifteen states and forty-three rows. A third reason makes twenty-seven states.

The numbers are saying something. Every combination *means* something, so the two facts are independent, and one table is being made to do the work of two.

![Two grids: above, three flags of version one, with four of eight combinations possible, all of them steps on one road; below, the six states against held or not held, where nine of twelve combinations are possible](05-two-facts.svg)
<p align="center">Figure 3: draw the grid before you choose; the cells that can happen above form a single path, and below they fill the grid</p>

This looks like the flags from the start of the chapter coming back, and it is worth being exact about the difference. The flags were wrong because so many of their combinations contradicted each other: packed but not paid, sent and cancelled. A hold contradicts nothing. The test is the grid. Write one fact across and the other down, and cross out the cells that cannot happen. If the cells that are left form a path, each step taking the place of the one before, you have one fact, and it needs one field. If hardly any are crossed out, you have two.

The second trap is to store the hold as a yes-or-no field. The owner holds N-1004 on Monday because of the frost, the customer asks for it to wait until Thursday because she is away, and on Wednesday the frost is over and somebody presses "release". With one flag, the box leaves on Wednesday for an empty house. What must be kept is the *set of reasons*. An order may go when the set is empty.

### Python
```python
class HoldableOrder(PlantOrder):
    """A nursery order that can be kept back, for any number of reasons, without losing its place."""

    HOLDABLE = {"placed", "paid", "packed"}
    KEPT_BACK = {"pack", "send"}

    def __init__(self, number, total, placed_at, stock, payments):
        super().__init__(number, total, placed_at, stock, payments)
        self._holds = {}  # reason -> who asked for it

    def hold(self, reason, who, now):
        if self.state not in self.HOLDABLE:
            raise ValueError(f"order {self.number} is {self.state}: there is nothing to keep back")
        if reason not in self._holds:
            self._holds[reason] = who
            self.history.append((now, f"hold: {reason}", self.state))

    def release(self, reason, now):
        if self._holds.pop(reason, None) is not None:
            self.history.append((now, f"release: {reason}", self.state))

    def allowed(self, who):
        events = super().allowed(who)
        return [e for e in events if e not in self.KEPT_BACK] if self._holds else events

    def _target(self, event):
        target = super()._target(event)
        if self._holds and event in self.KEPT_BACK:
            reasons = ", ".join(f"{reason} ({who})" for reason, who in sorted(self._holds.items()))
            raise ValueError(f"order {self.number} is on hold: {reasons}")
        return target
```

### TypeScript
```typescript
class HoldableOrder extends PlantOrder {
  // A nursery order that can be kept back, for any number of reasons, without losing its place.
  static readonly HOLDABLE: ReadonlySet<State> = new Set<State>(["placed", "paid", "packed"]);
  static readonly KEPT_BACK: ReadonlySet<PlantEvent> = new Set<PlantEvent>(["pack", "send"]);
  private readonly holds = new Map<string, string>(); // reason -> who asked for it

  hold(reason: string, who: string, now: number): void {
    if (!HoldableOrder.HOLDABLE.has(this.state)) {
      throw new Error(`order ${this.number} is ${this.state}: there is nothing to keep back`);
    }
    if (!this.holds.has(reason)) {
      this.holds.set(reason, who);
      this.history.push([now, `hold: ${reason}`, this.state]);
    }
  }

  release(reason: string, now: number): void {
    if (this.holds.delete(reason)) this.history.push([now, `release: ${reason}`, this.state]);
  }

  allowed(who: Sender): PlantEvent[] {
    const events = super.allowed(who);
    return this.holds.size > 0 ? events.filter((event) => !HoldableOrder.KEPT_BACK.has(event)) : events;
  }

  protected target(event: PlantEvent): State {
    const target = super.target(event);
    if (this.holds.size > 0 && HoldableOrder.KEPT_BACK.has(event)) {
      const reasons = [...this.holds].sort().map(([reason, who]) => `${reason} (${who})`);
      throw new Error(`order ${this.number} is on hold: ${reasons.join(", ")}`);
    }
    return target;
  }
}
```

The class inherits from `PlantOrder`, one level deep, and changes what two of its methods answer. Chapter 3 is strict about this, so here is the case for it. `_target` is the method that says no, and saying no in one more situation surprises nobody, because every caller of `pack` already has to live with a refusal. No caller may count on a paid order being packable. If the subclass *allowed* something that its parent forbids, that would be another matter. In TypeScript, `target` is `protected` so that a subclass can reach it.

| Time | Call | Result |
| --- | --- | --- |
| Mon 15:00 | `hold("frost", "owner", 900)` | still paid, one reason |
| Mon 16:00 | `hold("customer away", "customer", 960)` | still paid, two reasons |
| Tue 08:00 | `pack(1920)` | refused: order N-1004 is on hold: customer away (customer), frost (owner) |
| Wed 08:00 | `release("frost", 3360)` | still kept back |
| Thu 09:00 | `release("customer away", 4860)` | nothing in the way |
| Thu 09:05 | `pack(4865)` | packed |

The refusal on Tuesday names each reason and who gave it, so the person at the packing table knows whom to ask. Holding twice for the same reason changes nothing, and so does releasing a reason that is not there, which makes a list of orders safe to hold a second time when the first attempt broke off in the middle.

One question is left over, and the code has answered it without asking. May a customer cancel an order that is held? Yes: `cancel` is not in `KEPT_BACK`. The reasons then stay on a cancelled order, where they do no harm. Had the interviewer said "no, not while we are looking at the payment", the set of kept-back events would depend on the reason, and `KEPT_BACK` would become a table from reason to events. It is a small change, and a good sign: the new rule would have an obvious place to go.

## Version five: boxes that do not keep

**Interviewer:** The frost lasted nine days. When it was over, we sent out boxes that had been standing in the shed all that time, and the customers got compost. Packed seedlings keep for three days.
**Candidate:** What happens on the fourth?
**Interviewer:** The box is thrown away, new plants are set aside, and somebody packs the order again.
**Candidate:** So a packed order goes *back* to being paid.
**Interviewer:** Yes. The same if somebody drops a box.
**Candidate:** Is there anything else that must not wait for ever?
**Interviewer:** Refunds. If the payment company hasn't answered within five days, ask them again.

Up to now an order only ever moved forward. The new row, *packed, spoil, paid*, makes a ring, and an order can now be in the same state twice. Keep that in mind, because it causes trouble in two later sections.

There are also three deadlines now: one day for *placed*, three for *packed* and five for *refunding*. `expire_if_due` knows one of them, in code. Before copying that method twice, look at what the nursery needs from an order by this time. A job must go through thousands of orders and ask each of them when it is due. A database must load and save them. And every move has consequences that so far are carried out in the middle of a method, by objects that the order holds on to.

All three get easier if the order becomes a plain value, and the rules become a function that takes one value and returns the next one, together with a list of what has to be done. The function does nothing itself. It releases no plants and calls no bank. It says what should happen, and somebody else does it.

### Python
```python
from dataclasses import dataclass, replace


@dataclass(frozen=True)
class Snapshot:
    """One order at one moment. Nothing changes it: a move makes a new one."""

    number: str
    total: int
    state: str
    since: int                      # when it entered this state
    version: int = 1                # goes up by one with every change
    holds: frozenset = frozenset()  # the reasons it may not be packed or sent
    tracking: str | None = None


MOVES = {  # (state, event): (next state, what has to be done about it)
    ("placed", "pay"): ("paid", ()),
    ("placed", "cancel"): ("cancelled", ("release",)),
    ("placed", "expire"): ("cancelled", ("release",)),
    ("paid", "pack"): ("packed", ()),
    ("paid", "cancel"): ("refunding", ("release", "refund")),
    ("packed", "send"): ("sent", ()),
    ("packed", "spoil"): ("paid", ("set aside",)),
    ("refunding", "refunded"): ("cancelled", ()),
    ("refunding", "chase"): ("refunding", ("refund",)),
}


def step(order, event, now, fact=None):
    """The order after the event, and the deeds that must follow. Or a refusal, with nothing changed."""
    if (order.state, event) not in MOVES:
        raise ValueError(f"cannot {event} order {order.number} while it is {order.state}")
    if event in ("pack", "send") and order.holds:
        raise ValueError(f"order {order.number} is on hold: {', '.join(sorted(order.holds))}")
    if event == "pay" and fact != order.total:
        raise ValueError(f"order {order.number} costs {order.total}, not {fact}")
    if event == "send" and not fact:
        raise ValueError("a parcel needs a tracking number")
    state, deeds = MOVES[order.state, event]
    tracking = fact if event == "send" else order.tracking
    return replace(order, state=state, since=now, version=order.version + 1, tracking=tracking), deeds


def keep_back(order, reason):
    if order.state not in ("placed", "paid", "packed"):
        raise ValueError(f"order {order.number} is {order.state}: there is nothing to keep back")
    return replace(order, holds=order.holds | {reason}, version=order.version + 1)


def let_go(order, reason):
    return replace(order, holds=order.holds - {reason}, version=order.version + 1)
```

### TypeScript
```typescript
type NurseryEvent = PlantEvent | "spoil" | "chase";
type Deed = "set aside" | "release" | "refund";

type Snapshot = Readonly<{
  // One order at one moment. Nothing changes it: a move makes a new one.
  number: string;
  total: number;
  state: State;
  since: number; // when it entered this state
  version: number; // goes up by one with every change
  holds: readonly string[]; // the reasons it may not be packed or sent
  tracking: string | null;
}>;

const MOVES: Record<State, Partial<Record<NurseryEvent, readonly [next: State, ...deeds: Deed[]]>>> = {
  placed: { pay: ["paid"], cancel: ["cancelled", "release"], expire: ["cancelled", "release"] },
  paid: { pack: ["packed"], cancel: ["refunding", "release", "refund"] },
  packed: { send: ["sent"], spoil: ["paid", "set aside"] },
  refunding: { refunded: ["cancelled"], chase: ["refunding", "refund"] },
  sent: {},
  cancelled: {},
};

function step(order: Snapshot, event: NurseryEvent, now: number, fact?: number | string): [Snapshot, Deed[]] {
  // The order after the event, and the deeds that must follow. Or a refusal, with nothing changed.
  const row = MOVES[order.state][event];
  if (row === undefined) throw new Error(`cannot ${event} order ${order.number} while it is ${order.state}`);
  if ((event === "pack" || event === "send") && order.holds.length > 0) {
    throw new Error(`order ${order.number} is on hold: ${[...order.holds].sort().join(", ")}`);
  }
  if (event === "pay" && fact !== order.total) throw new Error(`order ${order.number} costs ${order.total}, not ${fact}`);
  let tracking = order.tracking;
  if (event === "send") {
    if (typeof fact !== "string" || fact === "") throw new Error("a parcel needs a tracking number");
    tracking = fact;
  }
  const [state, ...deeds] = row;
  return [{ ...order, state, since: now, version: order.version + 1, tracking }, deeds];
}

function keepBack(order: Snapshot, reason: string): Snapshot {
  if (order.state !== "placed" && order.state !== "paid" && order.state !== "packed") {
    throw new Error(`order ${order.number} is ${order.state}: there is nothing to keep back`);
  }
  return { ...order, holds: [...new Set([...order.holds, reason])], version: order.version + 1 };
}

const letGo = (order: Snapshot, reason: string): Snapshot =>
  ({ ...order, holds: order.holds.filter((other) => other !== reason), version: order.version + 1 });
```

Compare the table with the first one in this chapter. A row used to say where an event leads. Now it also says what has to be done on the way, so that *placed, cancel* and *paid, cancel* differ in plain sight: the second has a refund. The line in `cancel` that asked `was_paid` is gone, since the row knows.

Call the things in the second place *deeds*. `step` returns them as words, and that has a pleasant effect on tests: no fake stock and no fake bank, only a comparison of two values.

```text
step(N-1002 paid, "cancel", 660)       refunding, version 3, deeds: release, refund
step(N-1002 refunding, "chase", 7860)  refunding, version 4, deeds: refund
```

A deed can fail, too. When a box has spoiled there may be no tomato plants left to set aside. The answer exists already: keep the order back with the reason *no plants*, and ask the customer.

`chase` leads from *refunding* to *refunding*. A row that ends where it began is not pointless. Its deed is carried out, and `since` starts again, so the next reminder comes five days after this one. Whether time should start again is a decision to make for each such row. For a reminder it should. If the rule were "an unpaid order expires after a day, and the customer may ask for a new payment link", asking for a link must *not* give her another day, and then it is an event without a row, handled beside the table.

`keep_back` and `let_go` are not in the table, since a hold moves nothing. They do raise the version. A version that counts only moves would miss half of what can change about an order, and the section about saving will need all of it.

### Deadlines are rows too

Which states have a limit, and what happens at the end of it, fits into a small table beside the first one. Two functions read it: one says when an order is due, and the other does something about it.

### Python
```python
LIMITS = {  # state: (minutes it may last, the event that ends it)
    "placed": (24 * 60, "expire"),
    "packed": (3 * 24 * 60, "spoil"),
    "refunding": (5 * 24 * 60, "chase"),
}


def due(order):
    """When the clock will move this order, and with which event. None if it may wait for ever."""
    if order.state not in LIMITS:
        return None
    minutes, event = LIMITS[order.state]
    return order.since + minutes, event


def wake(order, now):
    """Whatever the clock has to do with this order now. Harmless if called too early or twice."""
    when = due(order)
    if when is None or now < when[0]:
        return order, ()
    return step(order, when[1], now)
```

### TypeScript
```typescript
const LIMITS: Partial<Record<State, readonly [minutes: number, event: NurseryEvent]>> = {
  placed: [24 * 60, "expire"],
  packed: [3 * 24 * 60, "spoil"],
  refunding: [5 * 24 * 60, "chase"],
};

function due(order: Snapshot): [at: number, event: NurseryEvent] | null {
  // When the clock will move this order, and with which event. Null if it may wait for ever.
  const limit = LIMITS[order.state];
  return limit === undefined ? null : [order.since + limit[0], limit[1]];
}

function wake(order: Snapshot, now: number): [Snapshot, Deed[]] {
  // Whatever the clock has to do with this order now. Harmless if called too early or twice.
  const when = due(order);
  return when === null || now < when[0] ? [order, []] : step(order, when[1], now);
}
```

`due` does not wait for anything. It answers a question about the order, from the state and the minute at which that state began. `wake` is what the clock is allowed to do: look, and act only if the time has come. Called too early it changes nothing, and called twice it changes nothing the second time, because the first call started a new state.

Somebody still has to call it. The simplest way is a sweep: every five minutes, go through the orders that are not finished and call `wake` on each. With a few hundred orders that is all you need, and it has a virtue that cleverer designs lose. If the job was off all weekend, the first sweep on Monday puts everything right.

When there are too many orders to look at, keep a list of alarms, sorted by time. Whenever an order enters a state with a limit, set an alarm for it.

### Python
```python
from heapq import heappop, heappush


class Alarms:
    """Says which orders to look at, and when. It never says what to do with them."""

    def __init__(self):
        self._heap = []

    def set_for(self, order):
        when = due(order)
        if when is not None:
            heappush(self._heap, (when[0], order.number))

    def ringing(self, now):
        numbers = []
        while self._heap and self._heap[0][0] <= now:
            numbers.append(heappop(self._heap)[1])
        return numbers
```

### TypeScript
```typescript
class Alarms {
  // Says which orders to look at, and when. It never says what to do with them.
  private waiting: [at: number, order: string][] = [];

  setFor(order: Snapshot): void {
    const when = due(order);
    if (when !== null) this.waiting.push([when[0], order.number]);
  }

  ringing(now: number): string[] {
    const rung = this.waiting.filter(([at]) => at <= now).sort((a, b) => a[0] - b[0]);
    this.waiting = this.waiting.filter(([at]) => at > now);
    return rung.map(([, order]) => order);
  }
}
```

An alarm here holds a time and an order number. It does not hold the event, and the reason deserves a story. Order N-1005 is packed on Monday at 14:00, so its alarm is set for Thursday at 14:00. On Tuesday at 09:00 the box falls off a trolley. Somebody records `spoil`, and at 10:00 there is a new box, which will keep until Friday at 10:00.

![Time line of order N-1005: the first box is packed on Monday at 14:00 and dropped on Tuesday at 09:00; the second is packed on Tuesday at 10:00 and keeps until Friday at 10:00; the alarm of the first box still rings on Thursday at 14:00](05-old-alarm.svg)
<p align="center">Figure 4: the alarm on Thursday belongs to a box that no longer exists; whether it does harm depends on what it is allowed to say</p>

Nobody cancelled the first alarm. On Thursday at 14:00 it rings. If alarms say what to do, this one says "spoil N-1005". The order is packed, `spoil` is allowed for a packed order, and a good box goes on the compost heap. If alarms only say where to look, the program calls `wake`, which works out that the box is due on Friday, and nothing happens.

You could also cancel the old alarm when the order moves. People do, and then the cancelling has to be right in every place that moves an order, including the one that is written next year. An alarm that asks a question cannot be out of date.

### Where does this money belong?

The walk through the nursery left a payment in the air: money that arrives for an order which can no longer take it. A refusal is a fine answer to a button. It is not an answer to money, because the money has already left the customer's account. Every payment that arrives must end up in exactly one place.

### Python
```python
def take_payment(order, amount, reference, now, seen):
    """Where money that has arrived belongs: on the order, back to its sender, or nowhere new."""
    if reference in seen:
        return order, "repeat"
    seen.add(reference)
    try:
        after, _ = step(order, "pay", now, amount)
    except ValueError:
        return order, "send back"
    return after, "kept"
```

### TypeScript
```typescript
function takePayment(
  order: Snapshot, amount: number, reference: string, now: number, seen: Set<string>,
): [Snapshot, "kept" | "repeat" | "send back"] {
  // Where money that has arrived belongs: on the order, back to its sender, or nowhere new.
  if (seen.has(reference)) return [order, "repeat"];
  seen.add(reference);
  try {
    return [step(order, "pay", now, amount)[0], "kept"];
  } catch {
    return [order, "send back"];
  }
}
```

The payment company sends each payment with a reference of its own. Five things can happen to order N-1003, which costs 19.95:

| What arrives | Result |
| --- | --- |
| 19.95, reference P-71, while placed | kept: the order is paid |
| the same message again, reference P-71 | repeat: nothing to do |
| 19.95, reference P-72, a minute later | send back: she paid by card and then again by bank transfer |
| 19.95, reference P-80, after the order expired | send back |
| 15.00, reference P-81, while placed | send back, and tell her the postage was missing |

The second and the third row look alike from the order's side: a payment for an order that is already paid. If the desk decided by the *state* alone, it would call both of them repeats, and one of them is 19.95 of somebody else's money. The state can tell you that an event is not wanted. Only the identity of the event can tell you whether you have seen it before.

The set `seen` has to outlive the program, or the first restart forgets every reference. In the shop it is a table in the same database as the orders, and a reference is saved together with the payment that it belongs to, for the reason that the section "Between the move and the deed" gives.

`take_payment` catches the refusal because at this door a refusal has a meaning. The table stays as strict as it was.

## Version six: one order, two parcels

**Interviewer:** Tomatoes are ready now, and peppers only next week. Customers want to order both together and pay the postage once.
**Candidate:** So one order leaves in two boxes, on different days.
**Interviewer:** Yes, and she may change her mind about the peppers after the tomatoes have gone.

What state is an order in when the tomatoes have been sent and the peppers have not been packed? You could add *partly sent*. Then comes *partly packed*, then *partly sent and the rest cancelled*, and each needs rows for what may happen next. With three boxes, the table would have to know which of them had gone.

Ask instead whose life it is. Packing, sending and spoiling never happened to the *order*. They happen to a box, and as long as there was one box for each order, the difference could not be seen. So the boxes get the small table, and the order's progress is worked out from them.

### Python
```python
BOX_NEXT = {
    ("waiting", "pack"): "packed",
    ("waiting", "drop"): "dropped",
    ("packed", "send"): "sent",
    ("packed", "spoil"): "waiting",
}


@dataclass(frozen=True)
class Box:
    name: str
    price: int
    state: str = "waiting"


@dataclass(frozen=True)
class SplitOrder:
    """One payment, several boxes. Each box has a small life of its own; the rest is worked out."""

    number: str
    postage: int
    boxes: tuple

    def __post_init__(self):
        if not self.boxes or len({box.name for box in self.boxes}) != len(self.boxes):
            raise ValueError("a split order needs boxes, each with its own name")

    def total(self):
        return self.postage + sum(box.price for box in self.boxes)

    def move(self, name, event):
        """The order after one box has moved, and the money to give back because of it."""
        box = next((box for box in self.boxes if box.name == name), None)
        if box is None:
            raise ValueError(f"order {self.number} has no box called {name}")
        target = BOX_NEXT.get((box.state, event))
        if target is None:
            raise ValueError(f"cannot {event} the {name} box while it is {box.state}")
        moved = replace(box, state=target)
        after = replace(self, boxes=tuple(moved if b is box else b for b in self.boxes))
        return after, after.given_back() - self.given_back()

    def progress(self):
        states = {box.state for box in self.boxes} - {"dropped"}
        if not states:
            return "cancelled"
        if len(states) == 1:
            return states.pop()
        return "partly sent" if "sent" in states else "partly packed"

    def given_back(self):
        """The price of every dropped box, and the postage too if nothing was posted at all."""
        dropped = sum(box.price for box in self.boxes if box.state == "dropped")
        return dropped + (self.postage if self.progress() == "cancelled" else 0)
```

### TypeScript
```typescript
type BoxState = "waiting" | "packed" | "sent" | "dropped";
type BoxEvent = "pack" | "send" | "spoil" | "drop";
type Box = Readonly<{ name: string; price: number; state: BoxState }>;

const BOX_NEXT: Record<BoxState, Partial<Record<BoxEvent, BoxState>>> = {
  waiting: { pack: "packed", drop: "dropped" },
  packed: { send: "sent", spoil: "waiting" },
  sent: {},
  dropped: {},
};

class SplitOrder {
  // One payment, several boxes. Each box has a small life of its own; the rest is worked out.
  readonly number: string;
  readonly postage: number;
  readonly boxes: readonly Box[];

  constructor(number: string, postage: number, boxes: readonly Box[]) {
    if (boxes.length === 0 || new Set(boxes.map((box) => box.name)).size !== boxes.length) {
      throw new Error("a split order needs boxes, each with its own name");
    }
    this.number = number;
    this.postage = postage;
    this.boxes = boxes;
  }

  total(): number {
    return this.boxes.reduce((sum, box) => sum + box.price, this.postage);
  }

  move(name: string, event: BoxEvent): [after: SplitOrder, refund: number] {
    // The order after one box has moved, and the money to give back because of it.
    const box = this.boxes.find((candidate) => candidate.name === name);
    if (box === undefined) throw new Error(`order ${this.number} has no box called ${name}`);
    const target = BOX_NEXT[box.state][event];
    if (target === undefined) throw new Error(`cannot ${event} the ${name} box while it is ${box.state}`);
    const boxes = this.boxes.map((b) => (b === box ? { ...box, state: target } : b));
    const after = new SplitOrder(this.number, this.postage, boxes);
    return [after, after.givenBack() - this.givenBack()];
  }

  progress(): "waiting" | "partly packed" | "packed" | "partly sent" | "sent" | "cancelled" {
    const states = new Set<BoxState>(this.boxes.map((box) => box.state).filter((state) => state !== "dropped"));
    if (states.size === 0) return "cancelled";
    if (states.has("sent")) return states.size === 1 ? "sent" : "partly sent";
    if (states.has("packed")) return states.size === 1 ? "packed" : "partly packed";
    return "waiting";
  }

  givenBack(): number {
    // The price of every dropped box, and the postage too if nothing was posted at all.
    const dropped = this.boxes.reduce((sum, box) => sum + (box.state === "dropped" ? box.price : 0), 0);
    return dropped + (this.progress() === "cancelled" ? this.postage : 0);
  }
}
```

Follow order N-1006: tomatoes for 15.00, peppers for 9.00 and postage of 4.95, so 28.95 in all.

![Three lanes over one week: the tomato box goes from waiting through packed to sent, the pepper box from waiting to dropped, and the lane of the order below follows from the two: waiting, partly packed, partly sent, sent](05-two-boxes.svg)
<p align="center">Figure 5: the lowest lane is never stored; it is worked out from the two above it</p>

On Thursday the customer cancels the peppers, and the order's progress goes from *partly sent* to *sent*. Look at what happened there. The order was completed by an event that had nothing to do with sending. If the progress were a stored field, written by whoever sends a box, the code that drops a box would have to know that it may be finishing somebody else's work. It would be forgotten, and N-1006 would say *partly sent* for the rest of its life. When something is worked out, there is nobody who could forget to update it.

With three boxes in four states there are sixty-four combinations. Thirty of them mean *partly sent*, twelve *partly packed*, one *cancelled*, and seven each *waiting*, *packed* and *sent*. A test can go through all of them and compare `progress` with a slow definition that counts boxes. This chapter's tests do.

Money is where part of an order gets difficult. Dropping the peppers gives back 9.00. Dropping the tomatoes too, before anything has been sent, gives back the other 15.00 *and* the postage, 19.95 together, since nothing was posted. If the tomatoes have gone, the postage has been used, and it stays with the nursery. None of this is written as a rule about an event. `given_back` says how much should have been returned in the present situation, and `move` returns the difference between after and before. The sum of all refunds is therefore always right, whatever the order in which the boxes are dropped.

An amount that is worked out from the situation has a second advantage. If somebody asks in May why 9.00 went back in March, the answer can be computed again.

What happened to the order's own table? It is smaller. *Placed*, *paid*, *refunding* and *cancelled* are about money, and they stay. *Packed* and *sent* have moved to the boxes. Each table now has one subject, and each can be read in one breath. That is the usual sign that a line has been drawn in the right place.

### What each version cost

These are the numbers from the listings above, blank lines and comments included.

| Version | New lines, Python | New lines, TypeScript | What had to change in what existed |
| --- | --- | --- | --- |
| Two: the table | 20 | 23 | the flags went |
| Three: guards, actions, time | 67 | 93 | nothing; the table was extended |
| Four: holds | 31 | 34 | nothing in Python; `target` became `protected` in TypeScript |
| Five: the order as a value, deadlines, alarms | 92 | 81 | everything: the classes of versions three and four were replaced |
| Six: several boxes | 54 | 55 | packing and sending left the order |

Version five is the expensive one, and it is fair to ask whether it should have come first. Probably not. With one deadline and one payment service, `PlantOrder` is easier to read than a function that returns words. The value pays for itself when several programs need the same rules, when deeds must survive a power cut, and when somebody wants to try every situation in a test. Two of those needs did not exist on the first day.

What survived all the versions is the table. It gained rows, then deeds, then lost rows to the boxes, and in every version it could be printed and put in front of the owner. If you can keep only one thing from the design, keep that.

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


### Getting a parcel back from the database

Types like these make a promise that holds inside the program. A row in a database, or a message from another program, has made no promises. Somebody writes `row as Parcel`, the compiler believes it, and three calls later a page says "tracking number undefined".

The place where rows come in is therefore the place to check them, once, and from there on the types are true. A function of this kind is called a *parser*: it takes something loose and returns something exact, or refuses.

### Python
```python
from dataclasses import fields

SHAPES = {"placed": Placed, "paid": Paid, "packed": Packed, "sent": Sent,
          "refunding": Refunding, "cancelled": Cancelled}


def parcel_from_row(row):
    """A parcel from a stored row, or a refusal that shows the row."""
    found = dict(row)
    shape = SHAPES.get(str(found.pop("state", None)))
    if shape is None:
        raise ValueError(f"not a state we know: {row}")
    if {name: type(value) for name, value in found.items()} != {f.name: f.type for f in fields(shape)}:
        raise ValueError(f"a {row['state']} parcel does not look like this: {row}")
    if shape is Cancelled and found["reason"] not in ("customer", "unpaid"):
        raise ValueError(f"not a reason we know: {row}")
    return shape(**found)
```

### TypeScript
```typescript
function parcelFromRow(row: Readonly<Record<string, unknown>>): Parcel {
  // A parcel from a stored row, or a refusal that shows the row.
  const strange = () => new Error(`a ${row.state} parcel does not look like this: ${JSON.stringify(row)}`);
  const only = (name: string): unknown => {
    if (Object.keys(row).length !== 2 || !(name in row)) throw strange();
    return row[name];
  };
  const minute = (name: string): number => {
    const value = only(name);
    if (typeof value !== "number" || !Number.isInteger(value)) throw strange();
    return value;
  };
  const words = (name: string): string => {
    const value = only(name);
    if (typeof value !== "string") throw strange();
    return value;
  };
  switch (row.state) {
    case "placed": return { state: "placed", placedAt: minute("placed_at") };
    case "paid": return { state: "paid", paidAt: minute("paid_at") };
    case "packed": return { state: "packed", packedBy: words("packed_by") };
    case "sent": return { state: "sent", tracking: words("tracking") };
    case "refunding": return { state: "refunding", refundReference: words("refund_reference") };
    case "cancelled": {
      const reason = words("reason");
      if (reason !== "customer" && reason !== "unpaid") throw new Error(`not a reason we know: ${JSON.stringify(row)}`);
      return { state: "cancelled", reason };
    }
    default: throw new Error(`not a state we know: ${JSON.stringify(row)}`);
  }
}
```

Four rows show what it is for.

| Row | Result |
| --- | --- |
| state sent, tracking "TRK-88" | `Sent("TRK-88")` |
| state sent, no tracking | refused: a sent parcel without a tracking number |
| state paid, paid_at 605, tracking "TRK-88" | refused: a paid parcel does not have one |
| state dispatched | refused: not a state we know |

The third row is the interesting one. Nothing that is needed is missing, and a tolerant reader would drop the extra field and carry on. But a paid parcel with a tracking number is a contradiction, and one of the two facts is wrong. Either the parcel has been sent and somebody forgot to write the state, or the number belongs to another order. The program cannot know which, and a person can find out in a minute, on the day when it happens. Six months later nobody can.

## A screen that waits for an answer

You have probably written the next machine many times without calling it one. A lakeside town has a page that shows the temperature of the water at twelve beaches. Tap a beach, and the page asks a server. The answer takes a moment, or longer, or never comes.

The usual way to write this is with three fields.

```text
is_loading = false
error      = empty
degrees    = empty
```

They are the flags again, in other clothes. Each field is there or not, which makes eight combinations, and the page has to decide what to draw for each. Loading *and* an error? An error *and* a temperature? Everybody has seen a page with a spinner turning under the words "something went wrong".

The bug that costs more does not look like a contradiction. Somebody taps North Pier. The network is slow. She taps Mill Bay instead, and that answer comes quickly: Mill Bay, 19 degrees. Then the first answer arrives, and the program does with it what it does with every answer. It writes the number into `degrees`. The page now says "Mill Bay: 14 degrees", and a child jumps in at Mill Bay or does not. No field contradicts another.

What went wrong is that the page forgot what it was waiting for. Say it in the state.

### Python
```python
@dataclass(frozen=True)
class NothingChosen:
    pass


@dataclass(frozen=True)
class Shown:
    beach: str
    degrees: float


@dataclass(frozen=True)
class Asking:
    beach: str
    question: int              # every request has a number of its own
    meanwhile: Shown | None    # what may stay on the screen until the answer comes


@dataclass(frozen=True)
class Failed:
    beach: str
    reason: str


def choose(page, beach, question):
    """Somebody has tapped a beach, for the first time or to refresh it."""
    if isinstance(page, Asking):
        page = page.meanwhile
    same = isinstance(page, Shown) and page.beach == beach
    return Asking(beach, question, page if same else None)


def answered(page, question, degrees):
    match page:
        case Asking(beach=beach, question=asked) if asked == question:
            return Shown(beach, degrees)
    return page  # the answer to a question that nobody is asking any more


def went_wrong(page, question, reason):
    match page:
        case Asking(beach=beach, question=asked) if asked == question:
            return Failed(beach, reason)
    return page


def words(page):
    match page:
        case NothingChosen():
            return "Choose a beach"
        case Asking(beach=beach, meanwhile=None):
            return f"{beach}: one moment"
        case Asking(beach=beach, meanwhile=Shown(degrees=degrees)):
            return f"{beach}: {degrees} degrees (checking again)"
        case Shown(beach=beach, degrees=degrees):
            return f"{beach}: {degrees} degrees"
        case Failed(beach=beach, reason=reason):
            return f"{beach}: {reason}. Try again?"
    raise TypeError(f"not a page: {page!r}")
```

### TypeScript
```typescript
type Reading = Readonly<{ is: "shown"; beach: string; degrees: number }>;
type Page =
  | Readonly<{ is: "nothing chosen" }>
  | Reading
  | Readonly<{
      is: "asking";
      beach: string;
      question: number; // every request has a number of its own
      meanwhile: Reading | null; // what may stay on the screen until the answer comes
    }>
  | Readonly<{ is: "failed"; beach: string; reason: string }>;

function choose(page: Page, beach: string, question: number): Page {
  // Somebody has tapped a beach, for the first time or to refresh it.
  const old = page.is === "asking" ? page.meanwhile : page;
  const meanwhile = old !== null && old.is === "shown" && old.beach === beach ? old : null;
  return { is: "asking", beach, question, meanwhile };
}

function answered(page: Page, question: number, degrees: number): Page {
  if (page.is !== "asking" || page.question !== question) return page; // nobody is asking this any more
  return { is: "shown", beach: page.beach, degrees };
}

function wentWrong(page: Page, question: number, reason: string): Page {
  if (page.is !== "asking" || page.question !== question) return page;
  return { is: "failed", beach: page.beach, reason };
}

function words(page: Page): string {
  switch (page.is) {
    case "nothing chosen": return "Choose a beach";
    case "shown": return `${page.beach}: ${page.degrees} degrees`;
    case "failed": return `${page.beach}: ${page.reason}. Try again?`;
    case "asking":
      return page.meanwhile === null
        ? `${page.beach}: one moment`
        : `${page.beach}: ${page.meanwhile.degrees} degrees (checking again)`;
  }
}
```

While the page is *asking*, it knows the beach and the number of its question. An answer has to carry the number of the question that it belongs to, and is taken only if that is the one the page is asking.

| Event | Page afterwards | Words on the screen |
| --- | --- | --- |
| tap North Pier, question 1 | asking 1 | North Pier: one moment |
| tap Mill Bay, question 2 | asking 2 | Mill Bay: one moment |
| answer to 2: 19 degrees | shown | Mill Bay: 19 degrees |
| answer to 1: 14 degrees | shown, unchanged | Mill Bay: 19 degrees |
| tap Mill Bay again, question 3 | asking 3, meanwhile 19 | Mill Bay: 19 degrees (checking again) |
| question 3 failed: no connection | failed | Mill Bay: no connection. Try again? |

Compare the question's number with the reference that came with each payment. It is the same thought: a message that arrives later has to say what it is *about*. Would the beach's name have been enough? Not quite. If she taps Mill Bay, then North Pier, then Mill Bay again, two questions about Mill Bay are under way, and the older answer may arrive last.

The fifth row is a case that three flags handle badly. When somebody refreshes, the old number should stay on the screen while the new one is fetched, with a note that it is being checked. With flags, "loading with old data" and "loading for the first time" differ by what happens to be left in `degrees`, and if the beach has changed in the meantime, the wrong number is left standing there. Here the difference has a name, `meanwhile`, and `choose` decides on purpose when an old reading may stay: only if it is for the same beach.

The last row is a decision that could go the other way. When a refresh fails, should the old reading vanish? The town said yes, since a temperature of unknown age is worse than none for people with small children. A timetable would keep it. Then *failed* needs a `meanwhile` as well, and the compiler will show you the two places that have to know about it.

Nothing in these functions draws anything or calls the network. They take the page and an event, and return the next page. So a test can try every order in which three answers can arrive, without a server and without a clock. This chapter's tests do, and look at the only thing that matters: whenever a temperature is shown, it is the last chosen beach's own.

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
<p align="center">Figure 6: the player passes every button to its current state; each state overrides only the buttons it treats differently</p>

Trace an album of three tracks, 200, 180 and 240 seconds long. Press play: the stopped state returns `PLAYING`. Tick 150 seconds: position 150 on track 0. Press pause, then tick 60 seconds: the paused state ignores the tick, so the position stays at 150. Press play, then tick 100: position 250 passes the end of track 0, so `advance` moves to track 1 at position 50. Press next: track 2, position 0, still playing. Tick 250: track 2 ends at 240, there is no track 3, so `advance` returns false, the playing state returns `STOPPED`, and the player rests at track 0, position 0.

Here the states inherit from a small base class that supplies the defaults: ignore play, pause and ticks; stop rewinds; next skips. Chapter 3 warned against inheritance, and this is one of the cases that it allowed: a closed family of three classes, written together, one level deep, where the base class exists to be overridden. The cost to watch is that a new state silently inherits every default. If a "buffering" state is added and should not skip tracks, someone must remember to override `next`. When the defaults are not obviously right for every state, drop the base class and make each state spell out all five methods.

The state pattern is heavier than a table: five methods per state instead of one line per move, and behaviour spread over several classes. Choose it when states really behave differently, as here, and keep the table when they only allow different moves, as in the nursery.

## A canal lock that cannot flood

In the nursery, a mistake costs a refund. In the next machine it can sink a boat, and "we tested the usual cases" is not enough.

A lock lets boats climb. It is a chamber with a gate at each end, between a lower and a higher stretch of canal. A boat enters at the bottom, the bottom gate is shut behind it, water is let in from above until the chamber is as full as the upper canal, and the top gate opens. The water passes through shutters in the gates called *paddles*. Raise the top paddle and the chamber fills; raise the bottom paddle and it empties. There is no pump. The water does all the work, and it does it whether you meant it to or not.

![Six pictures of a lock from the side: the boat enters below, the bottom gate shuts, the top paddle is raised, the water rises through the middle level to the high one, and the top gate opens](05-lock-passage.svg)
<p align="center">Figure 7: a boat goes up; orange marks what has just moved</p>

**Interviewer:** The canal company wants the lock worked by motors, from a panel with a button for each gate and each paddle. Some of the people pressing the buttons are on holiday and have never seen a lock.
**Candidate:** What must never happen?
**Interviewer:** The upper canal must never have a way straight through to the lower one. That is a river going downhill, with a boat in it.
**Candidate:** Anything else?
**Interviewer:** A gate must never be anything but shut while the water on its two sides is at different heights. The motor would tear it off its hinges.
**Candidate:** How does the panel know that a gate is shut?
**Interviewer:** There is a switch at each end of its travel. A gate needs about forty seconds to move.
**Candidate:** And between the two switches?
**Interviewer:** Then it is moving.

The last answer matters most. "Shut the gate" is a wish. For forty seconds after the button has been pressed the gate is neither open nor shut, and only the switch can say when that is over. So a gate needs four states: shut, opening, open, closing. The panel moves it into *opening* and *closing*. Only a switch moves it into *open* and *shut*. You have seen the same shape before, in *refunding*: asked for, and not yet confirmed.

What is the state of the whole lock? Two gates with four states each, two paddles that are up or down, and three levels of water make 4 × 4 × 2 × 2 × 3 = 192 combinations. Nobody is going to give those names and write a table. The state is a value with five parts, and the rules are conditions on the parts. A machine like this cannot be checked by reading the table, since there is none. It needs another kind of check.

### Visit every situation

A hundred and ninety-two is a great many for a person and nothing at all for a program. Start with an empty lock. Make every move that is allowed from there, then every move from each of the situations you have reached, and go on until nothing new turns up. That finds everything that can *ever* happen, in any order, including the orders that nobody would think of trying.

### Python
```python
from collections import deque


def explore(start, moves):
    """Every situation that can be reached from `start`, each with a shortest way of getting there."""
    ways, queue = {start: ()}, deque([start])
    while queue:
        here = queue.popleft()
        for label, there in moves(here):
            if there not in ways:
                ways[there] = (*ways[here], label)
                queue.append(there)
    return ways


def shortest_way(start, moves, goal):
    """The shortest list of moves to a situation where `goal` is true, or None."""
    return min((way for at, way in explore(start, moves).items() if goal(at)), key=len, default=None)
```

### TypeScript
```typescript
type Moves<T> = (here: T) => Iterable<readonly [label: string, there: T]>;

function explore<T>(start: T, moves: Moves<T>): { at: T; way: string[] }[] {
  // Every situation that can be reached from `start`, each with a shortest way of getting there.
  const found = [{ at: start, way: [] as string[] }];
  const seen = new Set([JSON.stringify(start)]);
  for (const here of found) {
    // the list grows while we walk along it
    for (const [label, there] of moves(here.at)) {
      const key = JSON.stringify(there);
      if (seen.has(key)) continue;
      seen.add(key);
      found.push({ at: there, way: [...here.way, label] });
    }
  }
  return found;
}

function shortestWay<T>(start: T, moves: Moves<T>, goal: (at: T) => boolean): string[] | null {
  // The shortest list of moves to a situation where `goal` is true, or null.
  return explore(start, moves).find(({ at }) => goal(at))?.way ?? null; // found in order of length
}
```

`explore` knows nothing about locks. It is given a start and a function that lists the moves from any situation. Because it goes level by level, the first way it finds to a situation is a shortest one. That matters for people: when something is wrong, you want to be shown three steps and not thirty.

It has one condition. The number of situations must be limited, as it is here. Give it a machine with a counter that can rise for ever, and it will never come back. The usual cure is to put a small limit into the model, such as three cars in a lane or two failed attempts, because most mistakes show themselves with small numbers.

Now the lock itself. The moves come from three sources: the keeper's buttons, the switches on the gates, and the water. The last two are in brackets, since nobody decides about them.

### Python
```python
LEVELS = ("low", "middle", "high")
EVEN = {"bottom": "low", "top": "high"}  # the level at which each gate has equal water on both sides


@dataclass(frozen=True)
class End:
    gate: str = "shut"    # shut, opening, open or closing
    paddle: str = "down"  # a shutter in the gate: raised, it lets water through

    def lets_water_through(self):
        return self.gate != "shut" or self.paddle == "up"


@dataclass(frozen=True)
class Lock:
    bottom: End = End()
    top: End = End()
    level: str = "low"


def lock_moves(safe):
    """The moves of a lock whose control box trusts the other end when `safe` says so."""
    def moves(lock):
        for end, other in (("bottom", "top"), ("top", "bottom")):
            here = getattr(lock, end)

            def with_(**change):
                return replace(lock, **{end: replace(here, **change)})

            # What the keeper may press.
            if safe(getattr(lock, other)):
                if here.gate in ("shut", "closing") and lock.level == EVEN[end]:
                    yield f"open the {end} gate", with_(gate="opening")
                if here.paddle == "down":
                    yield f"raise the {end} paddle", with_(paddle="up")
            if here.gate in ("open", "opening"):
                yield f"shut the {end} gate", with_(gate="closing")
            if here.paddle == "up":
                yield f"lower the {end} paddle", with_(paddle="down")
            # What the switches on the gates report.
            if here.gate == "opening":
                yield f"({end} gate is open)", with_(gate="open")
            if here.gate == "closing":
                yield f"({end} gate is shut)", with_(gate="shut")
        # What the water does by itself.
        flow = lock.top.lets_water_through() - lock.bottom.lets_water_through()
        level = max(0, min(2, LEVELS.index(lock.level) + flow))
        if LEVELS[level] != lock.level:
            yield f"(water {'rises' if flow > 0 else 'falls'})", replace(lock, level=LEVELS[level])
    return moves


def dangers(lock):
    """What must never be true, said without looking at the rules above."""
    found = []
    if lock.bottom.lets_water_through() and lock.top.lets_water_through():
        found.append("water runs straight through")
    if lock.bottom.gate != "shut" and lock.level != "low" or lock.top.gate != "shut" and lock.level != "high":
        found.append("a gate is not shut against uneven water")
    return found


def gate_is_shut(other):
    return other.gate == "shut"


def nothing_is_open(other):
    return other.gate != "open" and other.paddle == "down"


def all_is_closed(other):
    return other.gate == "shut" and other.paddle == "down"
```

### TypeScript
```typescript
type Level = "low" | "middle" | "high";
type End = Readonly<{ gate: "shut" | "opening" | "open" | "closing"; paddle: "up" | "down" }>; // a raised paddle lets water through
type Lock = Readonly<{ bottom: End; top: End; level: Level }>;

const LEVELS: readonly Level[] = ["low", "middle", "high"];
const EVEN = { bottom: "low", top: "high" } as const; // the level at which each gate has equal water on both sides
const CLOSED: End = { gate: "shut", paddle: "down" };
const EMPTY_LOCK: Lock = { bottom: CLOSED, top: CLOSED, level: "low" };

const letsWaterThrough = (end: End): boolean => end.gate !== "shut" || end.paddle === "up";

function lockMoves(safe: (other: End) => boolean): Moves<Lock> {
  // The moves of a lock whose control box trusts the other end when `safe` says so.
  return function* (lock) {
    for (const [end, other] of [["bottom", "top"], ["top", "bottom"]] as const) {
      const here = lock[end];
      const change = (part: Partial<End>): Lock => ({ ...lock, [end]: { ...here, ...part } });

      // What the keeper may press.
      if (safe(lock[other])) {
        if ((here.gate === "shut" || here.gate === "closing") && lock.level === EVEN[end]) {
          yield [`open the ${end} gate`, change({ gate: "opening" })];
        }
        if (here.paddle === "down") yield [`raise the ${end} paddle`, change({ paddle: "up" })];
      }
      if (here.gate === "open" || here.gate === "opening") yield [`shut the ${end} gate`, change({ gate: "closing" })];
      if (here.paddle === "up") yield [`lower the ${end} paddle`, change({ paddle: "down" })];
      // What the switches on the gates report.
      if (here.gate === "opening") yield [`(${end} gate is open)`, change({ gate: "open" })];
      if (here.gate === "closing") yield [`(${end} gate is shut)`, change({ gate: "shut" })];
    }
    // What the water does by itself.
    const flow = Number(letsWaterThrough(lock.top)) - Number(letsWaterThrough(lock.bottom));
    const level = LEVELS[Math.max(0, Math.min(2, LEVELS.indexOf(lock.level) + flow))];
    if (level !== lock.level) yield [`(water ${flow > 0 ? "rises" : "falls"})`, { ...lock, level }];
  };
}

function dangers(lock: Lock): string[] {
  // What must never be true, said without looking at the rules above.
  const found: string[] = [];
  if (letsWaterThrough(lock.bottom) && letsWaterThrough(lock.top)) found.push("water runs straight through");
  if ((lock.bottom.gate !== "shut" && lock.level !== "low") || (lock.top.gate !== "shut" && lock.level !== "high")) {
    found.push("a gate is not shut against uneven water");
  }
  return found;
}

const gateIsShut = (other: End): boolean => other.gate === "shut";
const nothingIsOpen = (other: End): boolean => other.gate !== "open" && other.paddle === "down";
const allIsClosed = (other: End): boolean => other.gate === "shut" && other.paddle === "down";
```

The rules leave one thing open. Before anything at one end may be opened, the other end has to be safe, and `lock_moves` takes the meaning of "safe" as an argument. Three people have suggested three meanings, and all three sound right:

- `gate_is_shut`: the gate at the other end is shut.
- `nothing_is_open`: the other gate is not open, and its paddle is down.
- `all_is_closed`: the other gate is shut, and its paddle is down.

`dangers` says what must never be true. It is written from the interviewer's two sentences and does not mention the rules, so that a mistake in the rules cannot be repeated in the check. Then the program looks for a shortest way into danger.

```text
gate_is_shut       36 situations, 15 of them dangerous
                   raise the bottom paddle, raise the top paddle
nothing_is_open    27 situations, 6 of them dangerous
                   open the bottom gate, raise the top paddle
all_is_closed      21 situations, none dangerous
```

The first suggestion fails in two presses. Both gates are shut, both paddles go up, and the upper canal runs through the chamber into the lower one. Whoever wrote it was thinking of gates.

The second suggestion is subtler, and it is a mistake that experienced people make. It says *not open* where it means *shut*. While gates had two states, the two were the same. Now there are two more, and a gate that is opening is not open. On Tuesday somebody adds a state, and on Wednesday a condition that was written in March means something else. Write conditions for what you need, and not for what you fear: `gate == "shut"` still says the right thing when a fifth state is added, and `gate != "open"` will let it through.

There is more to be got from the third line. Of the 192 combinations, how many are free of danger? Counting them takes a loop, and the answer is 21. The rules reach 21. So the third rule does not only keep the lock out of danger. It gives the keeper everything that is not dangerous, and a stricter rule would be forbidding something harmless.

![Map of the twenty-one situations in three columns: nine at the low level, eight of them with the top end closed; three at the middle level; nine at the high level, eight of them with the bottom end closed; every way from one side to the other passes a situation in which both ends are closed](05-lock-map.svg)
<p align="center">Figure 8: everything that can ever happen in this lock; to get from one side to the other, both ends must be closed</p>

### Rules can be too strict

Two volunteers from the canal society look at the panel and ask for two more rules. *Lower the paddle before you shut its gate.* And: *never touch a paddle while its gate is open*, since a boat may be passing. Both are sensible, and neither can cause a danger, since they only take moves away.

### Python
```python
def fussy(moves):
    """The same lock with two more rules, each of which sounds sensible."""
    def fewer(lock):
        for label, there in moves(lock):
            here = lock.bottom if "bottom" in label else lock.top
            if label.startswith("shut") and here.paddle == "up":
                continue  # "lower the paddle before you shut its gate"
            if label.startswith("lower") and here.gate == "open":
                continue  # "never touch a paddle while its gate is open"
            yield label, there
    return fewer


def trapped(start, moves, goal):
    """The situations that can be reached, but from which `goal` can no longer be."""
    return [at for at in explore(start, moves) if shortest_way(at, moves, goal) is None]
```

### TypeScript
```typescript
function fussy(moves: Moves<Lock>): Moves<Lock> {
  // The same lock with two more rules, each of which sounds sensible.
  return function* (lock) {
    for (const [label, there] of moves(lock)) {
      const here = label.includes("bottom") ? lock.bottom : lock.top;
      if (label.startsWith("shut") && here.paddle === "up") continue; // "lower the paddle before you shut its gate"
      if (label.startsWith("lower") && here.gate === "open") continue; // "never touch a paddle while its gate is open"
      yield [label, there];
    }
  };
}

function trapped<T>(start: T, moves: Moves<T>, goal: (at: T) => boolean): T[] {
  // The situations that can be reached, but from which `goal` can no longer be.
  return explore(start, moves).map(({ at }) => at).filter((at) => shortestWay(at, moves, goal) === null);
}
```

`dangers` is still never true. But `trapped` finds one situation from which the top gate can never be opened again:

```text
open the bottom gate, raise the bottom paddle, (bottom gate is open)
```

The gate is open and its paddle is up. The gate may not be shut because the paddle is up, and the paddle may not be lowered because the gate is open. The keeper can press whatever he likes. Each rule was tested alone and was fine, and together they lock the lock.

So there are two questions to ask of any set of rules. *Can something bad ever happen?* And: *can something good always still happen?* Taking moves away makes the first answer better and the second one worse. A state machine that never lets anybody do anything is perfectly safe. The nursery has the same trap in a milder form: a state such as *problem*, from which no row leads out.

### The same search writes the program for the button

The holidaymakers do not want a row of buttons. They want one, with a boat and an arrow on it. What should it do? It has to find a way from wherever the lock is now to "the top gate is open", which is what `shortest_way` returns:

```text
from an open bottom gate:
shut the bottom gate, (bottom gate is shut), raise the top paddle, (water rises), (water rises),
open the top gate, (top gate is open)
```

The steps without brackets are commands, and those in brackets are what to wait for before the next one. If the last crew left the bottom paddle up, the way begins with "shut the bottom gate, lower the bottom paddle", and nobody had to think of that case. The test has become a feature, because the rules were written as *data about what is possible* and not as a script of what usually happens.

What if a branch is caught in the gate, and it never reports that it is shut? Then the lock waits in *closing*, safely, because `all_is_closed` does not trust a gate that is closing. Safe is not the same as good, though. *Closing* gets a limit, as *packed* did: after ninety seconds the panel says that something is in the way, and a person goes to look.

## The kiln and its door

A pottery school has one electric kiln and twelve evening classes. Clay goes in soft and has to come out as pots, and the kiln does the rest overnight: two hours at 90 degrees to dry the clay slowly, then up to 1,000, twenty minutes there, and a long time cooling down.

**Interviewer:** The school wants a controller for it. What do you ask?
**Candidate:** What can hurt somebody?
**Interviewer:** The door. It must stay locked until the kiln is below 50 degrees, whatever else happens.
**Candidate:** Can a firing be stopped?
**Interviewer:** At any time. Then the heating goes off and the kiln cools.
**Candidate:** What if the thermometer breaks?
**Interviewer:** Heating off at once, door stays locked, and the siren sounds until somebody has seen to it.
**Candidate:** Can power fail in the middle?
**Interviewer:** Twice last winter.

Begin with a table, as always. The states are *ready*, *warming*, *climbing*, *soaking*, *cooling* and *fault*. The events are clear as well. Then you write the rows, and notice your hand repeating itself: *warming, stop, cooling*; *climbing, stop, cooling*; *soaking, stop, cooling*. A broken thermometer leads to *fault* from four different states. When the school adds a second hold at another temperature, somebody will have to remember all the rows that every heating state must have, and the one that is forgotten is *stop*.

Look at the conversation again. Nobody in it said "warming, climbing or soaking". They spoke of a *firing*, which can be stopped, and of a kiln that is *hot*, whose door stays locked. Those are states too. They are larger ones, with the others inside.

![Nested boxes: ready stands alone; a large box, hot, contains the box firing, with warming, climbing and soaking inside it, and beside it cooling and fault; the arrow for stop starts at the edge of firing, the arrow for no reading at the edge of hot](05-kiln-nesting.svg)
<p align="center">Figure 9: an arrow that starts at the edge of a box holds for everything inside the box</p>

Diagrams with states inside states are called *statecharts*. David Harel described them in 1987, and most tools that draw state machines use his idea. Two rules make them work.

First, an event looks for its row from the inside outwards. If the kiln is soaking and `stop` arrives, there is no row for *soaking, stop*, so the machine tries *firing*, and finds one. The innermost row wins, which lets a state make an exception.

Second, each box can have something that is true *while* the machine is in it. While the kiln is hot, the door is locked. While it is firing, the power is on. These come as pairs, one deed on entering the box and one on leaving it. A move leaves some boxes and enters others, and the ones that it stays inside are not touched.

### Python
```python
class NestedMachine:
    """States inside states. A rule for the outer one holds in every state inside it."""

    def __init__(self, inside, rows, while_in):
        self.inside = inside      # state -> the state around it, for those that have one
        self.rows = rows          # (state, event) -> next state, always an innermost one
        self.while_in = while_in  # state -> (deed on entering, deed on leaving)

    def around(self, state):
        """The state and everything around it, outermost first."""
        line = [state]
        while line[0] in self.inside:
            line.insert(0, self.inside[line[0]])
        return line

    def step(self, state, event):
        """The next state, and the deeds on the way there, in order."""
        line = self.around(state)
        found = [self.rows[s, event] for s in reversed(line) if (s, event) in self.rows]
        if not found:
            raise ValueError(f"{event} means nothing while {' > '.join(line)}")
        goal = self.around(found[0])  # the innermost rule wins
        shared = sum(a == b for a, b in zip(line, goal))
        leaving = [self.while_in[s][1] for s in reversed(line[shared:]) if s in self.while_in]
        entering = [self.while_in[s][0] for s in goal[shared:] if s in self.while_in]
        return found[0], leaving + entering

    def on_waking(self, state):
        """The deeds that make the hardware agree with a state that was read back from storage."""
        return [self.while_in[s][0] for s in self.around(state) if s in self.while_in]

    def flat(self):
        """The same machine as one plain table."""
        states = {s for s in {*self.inside, *self.rows.values()} if s not in self.inside.values()}
        events = {event for _, event in self.rows}
        table = {}
        for state in states:
            for event in events:
                found = [self.rows[s, event] for s in reversed(self.around(state)) if (s, event) in self.rows]
                if found:
                    table[state, event] = found[0]
        return table


KILN = NestedMachine(
    inside={"warming": "firing", "climbing": "firing", "soaking": "firing",
            "firing": "hot", "cooling": "hot", "fault": "hot"},
    rows={
        ("ready", "start"): "warming",
        ("warming", "dry"): "climbing",
        ("climbing", "at the top"): "soaking",
        ("soaking", "time up"): "cooling",
        ("firing", "stop"): "cooling",
        ("hot", "no reading"): "fault",
        ("fault", "reading again"): "cooling",
        ("cooling", "cool"): "ready",
    },
    while_in={
        "hot": ("lock the door", "free the door"),
        "firing": ("power on", "power off"),
        "fault": ("siren on", "siren off"),
    },
)
```

### TypeScript
```typescript
type Rows = Readonly<Record<string, Readonly<Record<string, string>>>>;

class NestedMachine {
  // States inside states. A rule for the outer one holds in every state inside it.
  readonly inside: Readonly<Record<string, string>>; // state -> the state around it, if there is one
  readonly rows: Rows; // state -> event -> next state, always an innermost one
  readonly whileIn: Readonly<Record<string, readonly [entering: string, leaving: string]>>;

  constructor(
    inside: Readonly<Record<string, string>>,
    rows: Rows,
    whileIn: Readonly<Record<string, readonly [entering: string, leaving: string]>>,
  ) {
    this.inside = inside;
    this.rows = rows;
    this.whileIn = whileIn;
  }

  around(state: string): string[] {
    // The state and everything around it, outermost first.
    const outer = this.inside[state];
    return outer === undefined ? [state] : [...this.around(outer), state];
  }

  step(state: string, event: string): [next: string, deeds: string[]] {
    // The next state, and the deeds on the way there, in order.
    const line = this.around(state);
    const next = this.rowFor(state, event);
    if (next === undefined) throw new Error(`${event} means nothing while ${line.join(" > ")}`);
    const goal = this.around(next);
    const shared = line.filter((s, i) => s === goal[i]).length;
    const leaving = line.slice(shared).reverse().flatMap((s) => this.whileIn[s]?.[1] ?? []);
    const entering = goal.slice(shared).flatMap((s) => this.whileIn[s]?.[0] ?? []);
    return [next, [...leaving, ...entering]];
  }

  onWaking(state: string): string[] {
    // The deeds that make the hardware agree with a state that was read back from storage.
    return this.around(state).flatMap((s) => this.whileIn[s]?.[0] ?? []);
  }

  flat(): Record<string, string> {
    // The same machine as one plain table, with keys such as "warming, stop".
    const outer = new Set(Object.values(this.inside));
    const targets = Object.values(this.rows).flatMap((row) => Object.values(row));
    const states = new Set([...Object.keys(this.inside), ...targets].filter((s) => !outer.has(s)));
    const events = new Set(Object.values(this.rows).flatMap((row) => Object.keys(row)));
    const table: Record<string, string> = {};
    for (const state of states) {
      for (const event of events) {
        const next = this.rowFor(state, event);
        if (next !== undefined) table[`${state}, ${event}`] = next;
      }
    }
    return table;
  }

  private rowFor(state: string, event: string): string | undefined {
    const owner = this.around(state).findLast((s) => this.rows[s]?.[event] !== undefined); // the innermost rule wins
    return owner === undefined ? undefined : this.rows[owner][event];
  }
}

const KILN = new NestedMachine(
  {
    warming: "firing", climbing: "firing", soaking: "firing",
    firing: "hot", cooling: "hot", fault: "hot",
  },
  {
    ready: { start: "warming" },
    warming: { dry: "climbing" },
    climbing: { "at the top": "soaking" },
    soaking: { "time up": "cooling" },
    firing: { stop: "cooling" },
    hot: { "no reading": "fault" },
    fault: { "reading again": "cooling" },
    cooling: { cool: "ready" },
  },
  {
    hot: ["lock the door", "free the door"],
    firing: ["power on", "power off"],
    fault: ["siren on", "siren off"],
  },
);
```

Eight rows say what a flat table would say in fourteen, and `flat` writes that table out, so that it can be shown to somebody or compared in a test. The saving is not the point. What matters is that nobody can now forget the fourteenth.

### The boxes that a move stays inside

Here is what `step` returns for four events.

```text
ready,    start          warming      lock the door, power on
soaking,  stop           cooling      power off
climbing, no reading     fault        power off, siren on
cooling,  cool           ready        free the door
```

Read the second line slowly. The kiln goes from *soaking* to *cooling*. It leaves *firing*, so the power goes off. It does not leave *hot*, since both states are inside it, and so the door is not mentioned. `step` finds that out by comparing the two lines of boxes, *hot > firing > soaking* and *hot > cooling*, and leaving alone whatever they share at the front.

A simpler program would run every leaving deed on the way out and every entering deed on the way in. Its answer would be *power off, free the door, lock the door*. The state afterwards is the same, and a test that looks only at the final state passes. For perhaps half a second, the door of a kiln at 1,000 degrees is unlocked. If deeds have an order, test the order.

One case looks odd. In *fault*, the broken thermometer may go on reporting that it has no reading. *Fault* is inside *hot*, *hot* has a row for that event, and it leads to *fault*. The machine moves to where it is already, both lines are the same from front to back, and nothing is left or entered. The siren does not stutter.

### A night in the kiln

To see the machine work, it needs something to control. This listing invents a kiln: the elements add a fixed amount of heat each minute, and the bricks lose more the hotter they are. At about 1,850 degrees the two would balance, and a kiln that was told to reach 1,900 would climb for ever. So `fire` refuses a top temperature that is out of its reach.

```python
def fire(top=1000, soak=20):
    """An invented kiln, minute by minute: [(minute, degrees, state)], from cold to cold."""
    if not 90 <= top <= 1500:
        raise ValueError(f"this kiln fires between 90 and 1,500 degrees, not at {top}")
    state, degrees, entered, minute = "ready", 20.0, 0, 0
    state, _ = KILN.step(state, "start")
    log = [(minute, degrees, state)]
    while state != "ready":
        minute += 1
        aim = {"warming": 90, "climbing": top, "soaking": top}.get(state)
        if aim is not None and degrees < aim:
            degrees += 5.5                       # the elements are glowing
        degrees -= (degrees - 20) * 0.003        # and the bricks lose heat all the time
        spent = minute - entered
        event = {
            "warming": "dry" if spent >= 120 else None,
            "climbing": "at the top" if degrees >= top else None,
            "soaking": "time up" if spent >= soak else None,
            "cooling": "cool" if degrees < 50 else None,
        }[state]
        if event is not None:
            state, _ = KILN.step(state, event)
            entered = minute
        log.append((minute, degrees, state))
    return log
```

![Curve of the temperature over twenty-six hours: two hours level near 90 degrees, a climb to 1,000 by six hours, a short level piece, and a long fall to 50 at almost twenty-six hours; bands underneath show the states, the power and the lock](05-kiln-curve.svg)
<p align="center">Figure 10: one invented firing, minute by minute; the lock outlasts the power by more than nineteen hours</p>

The kiln reaches the top after 6 hours and 2 minutes, begins to cool at 6 hours 22, and frees the door after 25 hours 43. For three quarters of that time it does nothing except keep the door shut. The events that move the machine are all made in one place, from the temperature and the minutes spent in the present state. The machine itself has never heard of degrees, so another kiln with another thermometer can use the same eight rows.

### After the power cut

At two in the morning the power fails, and at twenty to three it comes back. The controller had written its state to a small memory that keeps its contents: *climbing*. It reads that back, and is *climbing* again. What about the door?

The lock is a magnet, and it let go when the power went. The relay for the heating is open. The software believes that it is hot and firing, and the hardware is in the state of a kiln that has just been unpacked. Nothing in the table will repair that, because nothing *moves*: the machine is where it was.

`on_waking("climbing")` returns *lock the door, power on*: the entering deeds of every box that the state lies in, from the outside in. After a restart, run them before anything else. This only works because of what those deeds are. "Lock the door" can be repeated without harm, since it describes how things should be *while* the kiln is hot. "Start a refund" cannot, without the extra care that a later section takes. This gives a clean answer to an old question, where side effects belong. A deed that keeps something true while a state lasts belongs to the state, and must be safe to repeat. A deed that happens once belongs to the move.

Waking up is also the moment for a decision. A kiln that has lost 15 degrees can go on climbing. One that has fallen from 700 to 200 has cooled clay in it that should not be heated quickly again. So the controller compares the temperature with the last one that it saved, and if the fall is too great, the first event after waking is `stop`.

And a warning, from the same hour. Between twenty to three and the first call of `on_waking`, the door is not locked. If that matters, and at 700 degrees it does, the answer is not in the software. Buy a lock that needs power to *open*.

## Closing a street for a party

The next design is about people, and it takes weeks. A town lets its residents close a street for an afternoon, if they apply.

**Interviewer:** What would you want to know?
**Candidate:** Who decides?
**Interviewer:** A clerk, but she has to ask others first. The fire service, the bus company and the road department.
**Candidate:** In that order?
**Interviewer:** All at once. They answer when they answer.
**Candidate:** What if one of them does not answer?
**Interviewer:** The bus company never answers when it has no objection. After fourteen days, silence counts as a yes. From the fire service we need a real answer.
**Candidate:** What do the answers look like?
**Interviewer:** Yes, no, or yes with a condition, such as "keep three metres free".
**Candidate:** Do these rules change?
**Interviewer:** From January, the neighbours must be asked too, and everybody gets twenty-one days.

Start with a table again, and watch it grow. *Waiting for all three. Waiting for fire and buses. Waiting for fire and roads.* Three replies that come in any order make eight situations before anybody has said no, and with the neighbours it is sixteen. None of these names would help the clerk. She asks "whom are we still waiting for?", and that is a list and not a state.

The orders of the nursery moved because somebody did something to them. This case moves in another way. Facts come in, each with its date, and at any moment you can look at all of them and say how things stand. So store the facts and compute the standing.

### Python
```python
@dataclass(frozen=True)
class Rulebook:
    """What the town asks before a street is closed. A new one is written when the rules change."""

    asks: tuple                 # who must be asked, all at the same time
    silence_is_yes: frozenset   # those whose silence counts as consent
    days: int                   # how long they have to reply


RULEBOOKS = {
    2026: Rulebook(("fire", "buses", "roads"), frozenset({"buses"}), 14),
    2027: Rulebook(("fire", "buses", "roads", "neighbours"), frozenset({"buses", "neighbours"}), 21),
}


@dataclass(frozen=True)
class PartyCase:
    """One application to close a street: dated facts, and once made, a decision."""

    street: str
    asked_on: int            # days are counted from 1 January 2026
    party_on: int
    rules: int               # the rulebook it is judged by
    replies: tuple = ()      # (day, who, "yes" or "no", remark), as they came in
    decided: tuple = ()      # (day, "granted" or "refused", remarks)

    def reply(self, day, who, answer, remark=""):
        if who not in RULEBOOKS[self.rules].asks or answer not in ("yes", "no"):
            raise ValueError(f"nobody asked {who} for {answer!r}")
        return replace(self, replies=(*self.replies, (day, who, answer, remark)))

    def standing(self, today):
        """(phase, detail) as of `today`: worked out from the facts until there is a decision."""
        if self.decided:
            return self.decided[1], self.decided[2]
        if today > self.party_on:
            return "lapsed", ()
        book = RULEBOOKS[self.rules]
        latest = {who: (answer, remark) for day, who, answer, remark in self.replies if day <= today}
        against = tuple(who for who in book.asks if who in latest and latest[who][0] == "no")
        if against:
            return "to be refused", against
        time_is_up = today >= self.asked_on + book.days
        missing = tuple(who for who in book.asks
                        if who not in latest and not (time_is_up and who in book.silence_is_yes))
        if missing:
            return "waiting", missing
        return "to be granted", tuple(remark for _, remark in latest.values() if remark)

    def decide(self, today):
        """A clerk signs. From now on the facts may change, and the promise does not."""
        phase, detail = self.standing(today)
        if phase not in ("to be granted", "to be refused"):
            raise ValueError(f"{self.street} cannot be decided: {phase} {', '.join(detail)}")
        return replace(self, decided=(today, "granted" if phase == "to be granted" else "refused", detail))
```

### TypeScript
```typescript
type Consulted = "fire" | "buses" | "roads" | "neighbours";
type Reply = Readonly<{ day: number; who: Consulted; answer: "yes" | "no"; remark?: string }>;
type Decision = Readonly<{ day: number; phase: "granted" | "refused"; detail: readonly string[] }>;
type Phase = "granted" | "refused" | "lapsed" | "to be refused" | "waiting" | "to be granted";

type Rulebook = Readonly<{
  // What the town asks before a street is closed. A new one is written when the rules change.
  asks: readonly Consulted[]; // who must be asked, all at the same time
  silenceIsYes: ReadonlySet<Consulted>; // those whose silence counts as consent
  days: number; // how long they have to reply
}>;

const RULEBOOKS: Readonly<Record<2026 | 2027, Rulebook>> = {
  2026: { asks: ["fire", "buses", "roads"], silenceIsYes: new Set<Consulted>(["buses"]), days: 14 },
  2027: {
    asks: ["fire", "buses", "roads", "neighbours"],
    silenceIsYes: new Set<Consulted>(["buses", "neighbours"]),
    days: 21,
  },
};

type PartyCase = Readonly<{
  // One application to close a street: dated facts, and once made, a decision.
  street: string;
  askedOn: number; // days are counted from 1 January 2026
  partyOn: number;
  rules: 2026 | 2027; // the rulebook it is judged by
  replies: readonly Reply[]; // as they came in
  decided: Decision | null;
}>;

function withReply(from: PartyCase, reply: Reply): PartyCase {
  if (!RULEBOOKS[from.rules].asks.includes(reply.who)) throw new Error(`nobody asked ${reply.who}`);
  return { ...from, replies: [...from.replies, reply] };
}

function standing(of: PartyCase, today: number): { phase: Phase; detail: readonly string[] } {
  // Worked out from the facts, as of `today`, until there is a decision.
  if (of.decided !== null) return { phase: of.decided.phase, detail: of.decided.detail };
  if (today > of.partyOn) return { phase: "lapsed", detail: [] };
  const book = RULEBOOKS[of.rules];
  const latest = new Map(of.replies.filter((r) => r.day <= today).map((r) => [r.who, r]));
  const against = book.asks.filter((who) => latest.get(who)?.answer === "no");
  if (against.length > 0) return { phase: "to be refused", detail: against };
  const timeIsUp = today >= of.askedOn + book.days;
  const missing = book.asks.filter((who) => !latest.has(who) && !(timeIsUp && book.silenceIsYes.has(who)));
  if (missing.length > 0) return { phase: "waiting", detail: missing };
  return { phase: "to be granted", detail: [...latest.values()].flatMap((r) => (r.remark ? [r.remark] : [])) };
}

function decide(open: PartyCase, today: number): PartyCase {
  // A clerk signs. From now on the facts may change, and the promise does not.
  const { phase, detail } = standing(open, today);
  if (phase !== "to be granted" && phase !== "to be refused") {
    throw new Error(`${open.street} cannot be decided: ${phase} ${detail.join(", ")}`);
  }
  return { ...open, decided: { day: today, phase: phase === "to be granted" ? "granted" : "refused", detail } };
}
```

`standing` takes today's date, because it depends on it. No event happens on the fourteenth day. Nobody writes a row that says "the bus company has been silent". The days pass, and the answer to the same question is different.

![Time line of the Mill Street application from day 100: the roads reply with a condition on day 103, the fire service says yes on day 110, the silence of the buses counts from day 114, the clerk signs on day 115, and a late no from the buses arrives on day 117](05-party-days.svg)
<p align="center">Figure 11: replies move the case, and so does silence; after the signature, nothing does by itself</p>

Mill Street applies on day 100 for a party on day 150. Ask how it stands on various days:

| Day | What has come in | `standing` |
| --- | --- | --- |
| 101 | nothing | waiting: fire, buses, roads |
| 104 | roads, yes: "keep three metres free" | waiting: fire, buses |
| 113 | fire, yes | waiting: buses |
| 114 | nothing new | to be granted: keep three metres free |
| 115 | the clerk signs | granted |
| 118 | the buses say no, on day 117 | granted |

### Why there is a signature

Leave out the clerk for a moment, and let the computed standing be the answer. On day 114 the page says "granted", and the residents order a band. On day 117 the bus company wakes up and says no. The facts have changed, `standing` is computed again, and the page says "refused". Every line of the code is right, and the town has broken its word.

A computed answer follows the facts, and a promise must not. So there has to be a moment at which somebody looks at the answer and *decides*, and from then on the decision is a fact of its own, with a date and the conditions as they were that day. `decide` does this. The late no is still stored and still visible. If it turns out to be serious, the clerk can revoke the permission, which is a new event with a letter and an apology, and not a cell that quietly changes its value.

This is the line between what to compute and what to store. While a question is open, compute. When an answer has been given to somebody, store it.

### The rules change while cases are open

On 1 January 2027, which is day 366, the new rulebook comes into force. On that morning the town has five cases that are not decided. What happens if the program simply uses the newest rules for everybody?

| Case | Asked on day | Under the 2026 rules | Under the 2027 rules |
| --- | --- | --- | --- |
| Ferry Road | 340 | waiting: fire | waiting: fire |
| Quay Lane | 350 | to be granted | waiting: neighbours |
| Orchard Row | 356 | waiting: buses | waiting: buses, neighbours |
| Bell Yard | 345 | to be granted | to be granted |
| Tanner's Hill | 360 | to be refused: fire | to be refused: fire |

Quay Lane catches the eye. Its case was complete, the clerk was about to sign, and now it waits for neighbours whom nobody has told that they should reply. She will notice, because something has gone backwards.

Bell Yard is worse, and it looks fine. It was asked on day 345, and twenty-one days have passed. The neighbours have not replied, and under the new rules their silence counts as a yes. So the case may be granted with the consent of people who were never asked. The table shows "to be granted" on both sides, and nobody will look at it twice.

That is why each case carries the number of its rulebook. Open cases finish under the rules they began with, and only new ones use the new book. If the town had wanted otherwise, the program would have needed more than a new entry in `RULEBOOKS`. A single `asked_on` would no longer do, since the neighbours would have been asked on another day than the buses, and each silence would have to be counted from its own letter. Requirements of this kind are cheap to hear about in November.

The old rulebook stays in the program after its last case is closed. In March somebody will ask why Quay Lane had its party without a word to the neighbours.

Does the nursery have the same problem? Its limits can change as well. Suppose the owner learns that packed seedlings keep for two days and not for three. That should count at once, also for the boxes that are already standing there, because plants do not care what was believed when they were packed. Now suppose that she cuts the time for paying from a day to six hours. A customer who ordered at breakfast was told that she had a day. Her order should keep the old limit, and that means storing the promised time with the order. When a rule changes, ask what kind of rule it is. Facts about the world apply to everything from now on. Promises to people last until they have been kept.

## Five shapes of state

You have now seen five ways of writing down what an object may do next. They answer different needs, and choosing the wrong one is the commonest way to make a small problem large.

| Shape | Where in this chapter | Choose it when | What it costs |
| --- | --- | --- | --- |
| A table of named states | the nursery | there are few states, with names that people use | rows multiply if a second fact is squeezed in |
| A class for each state | the music player | the same event means different *work* in each state | rules are spread over classes, and nobody outside can read them |
| Conditions on several parts | the canal lock | the parts move independently, and some combinations are forbidden | there is no table to read, so you need the search |
| States inside states | the kiln | several states share a way out, or share something that must stay true | needs an interpreter and people who can read the diagram |
| Dated facts, state computed | the street party | things arrive in any order, or time alone changes the answer | a promise has to be frozen on purpose |

They combine. The nursery's split order has a table for each box and computes the rest. A gate of the lock is a table of four states inside a machine of conditions. The kiln could keep its firing programs as data. What does not work is to use one shape for a part that needs another, and to notice it only by the number of special cases.

### Which shape fits?

Seven short descriptions. Choose a shape for each before you read what gives it away.

**A toy library lends puzzles and scooters. A toy is reserved, fetched, brought back, checked for missing pieces, and now and then lost.** A table. The states have names, there are five or six of them, and what may happen next differs from one to the other. Somebody will propose *overdue* as a state. It is a due date and a clock.

**In a drawing program, pressing, moving and releasing the mouse does something different for the pen, the eraser and the hand.** A class for each tool. The three events are the same everywhere and never refused. What differs is the work, and it needs data of its own while the button is down.

**On a stage, the fire curtain, the trapdoor and the flying harness have motors. The harness may only move when the trapdoor is shut, and nothing may move while the curtain is coming down.** Conditions on parts, and a search. The word *while* and the word *only* are about combinations. No one of the three has a difficult life.

**A canteen's dishwasher fills, washes, rinses and dries. Opening the door in any of these stops the water, and a leak in any of them starts the pump.** States inside states. *In any of these* is the phrase to listen for.

**Thirty children go on a school trip. Each needs a signed form, a payment and, some of them, a doctor's letter. The bus is booked when enough of them are ready.** Dated facts. The papers come in any order, "ready" is a conclusion for each child, and "enough" is a conclusion about conclusions. Booking the bus is the decision that has to be written down.

**A choir's conductor marks each piece as learning, ready or resting.** A field. She may change it from anything to anything, and nobody would thank you for a refusal.

**A ferry ticket is valid on any one day of the summer.** A date: the day on which it was used, empty until then. It is tempting to call the two situations *unused* and *used*, and that would be right, but the date says the same and also answers the question that comes at the ticket gate: "it says here that you came over this morning."

## Refactoring the clock repairer's cards

New designs are pleasant. More often the flags are already there, five years old, in a database that is used every day. This section takes one from flags to states without closing the shop.

A clock and watch repairer keeps a card for each job. When something new had to be remembered, somebody added a box to tick.

### Python
```python
def old_tag(card):
    """What the tag on the clock says. Five years of `if`s."""
    if card["gone"]:
        return "gone"
    if card["done"]:
        return "ready to collect"
    if card["agreed"] and card["parts"]:
        return "waiting for parts"
    if card["agreed"]:
        return "on the bench"
    if card["quoted"]:
        return "waiting for the customer"
    return "to be looked at"


def old_may_work(card):
    return card["agreed"] and not card["parts"] and not card["done"]


def old_finish(card):
    card["done"] = True


def old_hand_over(card):
    card["gone"] = True
```

### TypeScript
```typescript
type CardFlags = { quoted: boolean; agreed: boolean; parts: boolean; done: boolean; gone: boolean };

function oldTag(card: CardFlags): string {
  // What the tag on the clock says. Five years of `if`s.
  if (card.gone) return "gone";
  if (card.done) return "ready to collect";
  if (card.agreed && card.parts) return "waiting for parts";
  if (card.agreed) return "on the bench";
  if (card.quoted) return "waiting for the customer";
  return "to be looked at";
}

const oldMayWork = (card: CardFlags): boolean => card.agreed && !card.parts && !card.done;

function oldFinish(card: CardFlags): void {
  card.done = true;
}

function oldHandOver(card: CardFlags): void {
  card.gone = true;
}
```

It works. She has two complaints. "The list of clocks that are waiting for parts is always too long, and half of it is wrong." And: "I want to know how many people take their clock back because the quote is too high, and I can't get that out of it."

The second sounds like a new report and the first like a bug. Both have the same cause. The cards do not say what has happened. They say which boxes have been ticked.

### Step 0: ask the data what it contains

Five boxes can be ticked in thirty-two ways. Before deciding which of them make sense, find out which ones exist. The shop's cards are private, so this listing invents two thousand, made by the habits that the shop has: batteries are changed without a quote, and nobody goes back to untick a box.

```python
import random
from collections import Counter

FLAGS = ("quoted", "agreed", "parts", "done", "gone")


def pattern(card):
    """The flags as five letters, a dot where the flag is off: 'qa...' is quoted and agreed."""
    return "".join(name[0] if card[name] else "." for name in FLAGS)


def shoebox(count=2000, seed=11):
    """Invented cards, made the way the shop makes them, shortcuts and slips included."""
    rng, cards = random.Random(seed), []
    for _ in range(count):
        card = dict.fromkeys(FLAGS, False)
        cards.append(card)
        path = rng.random()
        if path < 0.02:
            continue                                      # came in this week, not looked at yet
        if path < 0.10:
            card["done"] = True                           # a battery or a strap, done while they wait
            card["gone"] = rng.random() < 0.9
            continue
        card["quoted"] = True
        if path < 0.22:
            card["gone"] = path < 0.20                    # too dear: taken back, or not answered yet
            continue
        card["agreed"] = True
        card["parts"] = rng.random() < 0.3                # something had to be ordered
        if path > 0.96:
            continue                                      # still being worked on
        if card["parts"] and rng.random() < 0.8:
            card["parts"] = False                         # sometimes nobody unticks the box
        card["done"] = True
        card["gone"] = rng.random() < 0.95
    return cards


def survey(cards):
    return Counter(map(pattern, cards)).most_common()
```

`pattern` turns a card into five letters, so that *qa.d.* reads as quoted, agreed, done. The survey finds eleven patterns out of thirty-two.

![Eleven patterns of ticked boxes on the left with the number of cards for each, joined by lines to seven stages on the right; collected and ready each receive three patterns, and quoted-and-gone leads to a stage of its own, taken back](05-cards-survey.svg)
<p align="center">Figure 12: what two thousand cards say, and what they mean; the three shaded patterns explain both complaints</p>

Now go to her with the list, not with a proposal. Five of the eleven looked like mistakes to the programmer.

- **...d.** and **...dg**, done without a quote: 157 cards. "Those are batteries and straps. I don't write a quote for a battery."
- **qapd.** and **qapdg**, done while waiting for parts: 78 cards. "The parts came and I repaired it. Was I supposed to untick that?" There is the first complaint. Of the 95 cards with the parts box ticked, 17 are really waiting.
- **q...g**, gone but never done: 189 cards. "They thought it was too expensive and took it home."

The last answer is worth stopping at. On the screen, those 189 clocks say "gone", the same as the ones that were repaired. A programmer who had drawn the table first, from his own idea of the shop, would have left this pattern out as impossible, or worse, cleaned it up. It is a perfectly good state. It happens almost ten times in a hundred, and it had never had a name. Combinations that should not exist come in two kinds, slips and states that nobody has named, and only the person who ticked the boxes can tell you which is which.

### Step 1: say what the boxes mean, and change nothing

The first change in the code is a translation, from patterns to stages. Nothing is written with it yet.

### Python
```python
STAGE_OF = {
    ".....": "arrived",
    "q....": "quoted",
    "qa...": "on the bench",
    "qap..": "waiting for parts",
    "qa.d.": "ready",
    "qapd.": "ready",            # the parts had come; nobody unticked the box
    "...d.": "ready",            # a battery, done while the customer waited
    "qa.dg": "collected",
    "qapdg": "collected",
    "...dg": "collected",
    "q...g": "taken back",       # the quote was too high
}


def stage_of(card):
    if pattern(card) not in STAGE_OF:
        raise ValueError(f"no stage for a card that says {pattern(card)}")
    return STAGE_OF[pattern(card)]


TAGS = {
    "arrived": "to be looked at", "quoted": "waiting for the customer", "on the bench": "on the bench",
    "waiting for parts": "waiting for parts", "ready": "ready to collect", "collected": "gone",
    "taken back": "gone",
}


def tag(card):
    return TAGS[stage_of(card)]


def may_work(card):
    return stage_of(card) == "on the bench"
```

### TypeScript
```typescript
type Stage = "arrived" | "quoted" | "on the bench" | "waiting for parts" | "ready" | "collected" | "taken back";

const STAGE_OF: Readonly<Record<string, Stage>> = {
  ".....": "arrived",
  "q....": "quoted",
  "qa...": "on the bench",
  "qap..": "waiting for parts",
  "qa.d.": "ready",
  "qapd.": "ready", // the parts had come; nobody unticked the box
  "...d.": "ready", // a battery, done while the customer waited
  "qa.dg": "collected",
  "qapdg": "collected",
  "...dg": "collected",
  "q...g": "taken back", // the quote was too high
};

const pattern = (card: CardFlags): string =>
  (["quoted", "agreed", "parts", "done", "gone"] as const).map((name) => (card[name] ? name[0] : ".")).join("");

function stageOf(card: CardFlags): Stage {
  const stage = STAGE_OF[pattern(card)];
  if (stage === undefined) throw new Error(`no stage for a card that says ${pattern(card)}`);
  return stage;
}

const TAGS: Readonly<Record<Stage, string>> = {
  arrived: "to be looked at", quoted: "waiting for the customer", "on the bench": "on the bench",
  "waiting for parts": "waiting for parts", ready: "ready to collect", collected: "gone", "taken back": "gone",
};

const tag = (card: CardFlags): string => TAGS[stageOf(card)];
const mayWork = (card: CardFlags): boolean => stageOf(card) === "on the bench";
```

`STAGE_OF` has eleven entries, one for each pattern that exists, and it refuses the twenty-one others. It would be possible to give them a stage, such as "arrived", and be done with it. But a card that has been agreed and never quoted has not been seen in five years, and if one turns up tomorrow, something new has gone wrong, and that should be heard.

In `TAGS`, *taken back* still says "gone". That is deliberate. She wants something better there, and she will get it, but not in this step. When `tag` and `old_tag` give the same words for all eleven patterns, and `may_work` and `old_may_work` the same answer, the step is finished, and it can go live on an ordinary afternoon.

### Step 2: readers first, one at a time

The tag on the shelf, the bench list and the reminder letters each read the boxes in their own way. Move them over to `stage_of` one after the other. After each move, run old and new side by side over all the cards, and compare. Nothing is stored differently, so going back means putting back one function.

Reading comes before writing for a reason. As long as the old code is still writing boxes, every reader that understands boxes is right. Begin with the writers instead, and any reader you have not moved yet will be looking at boxes that nobody ticks any more.

### Step 3: one door for the writers

Now the table, and a single function that uses it.

### Python
```python
CARD_NEXT = {
    ("arrived", "quote"): "quoted",
    ("arrived", "finish"): "ready",
    ("quoted", "agree"): "on the bench",
    ("quoted", "hand over"): "taken back",
    ("on the bench", "order parts"): "waiting for parts",
    ("waiting for parts", "parts came"): "on the bench",
    ("waiting for parts", "finish"): "ready",  # people do this, and forget the step before it
    ("on the bench", "finish"): "ready",
    ("ready", "hand over"): "collected",
}
FLAGS_OF = {stage: letters for letters, stage in reversed(STAGE_OF.items())}  # the first pattern of each stage


def move_card(card, event):
    """The one door. Writes the stage, and for now the old flags as well."""
    target = CARD_NEXT.get((stage_of(card), event))
    if target is None:
        raise ValueError(f"cannot {event} a clock that is {stage_of(card)}")
    card.update({name: letter != "." for name, letter in zip(FLAGS, FLAGS_OF[target])})
    card["stage"] = target


def disagreements(cards):
    """Cards whose stored stage and flags tell different stories: somebody still writes past the door."""
    return [card for card in cards if "stage" in card and STAGE_OF.get(pattern(card)) != card["stage"]]
```

### TypeScript
```typescript
type CardEvent = "quote" | "agree" | "order parts" | "parts came" | "finish" | "hand over";
type Card = CardFlags & { stage?: Stage };

const CARD_NEXT: Record<Stage, Partial<Record<CardEvent, Stage>>> = {
  arrived: { quote: "quoted", finish: "ready" },
  quoted: { agree: "on the bench", "hand over": "taken back" },
  "on the bench": { "order parts": "waiting for parts", finish: "ready" },
  "waiting for parts": { "parts came": "on the bench", finish: "ready" }, // people do this, and forget the step before it
  ready: { "hand over": "collected" },
  collected: {},
  "taken back": {},
};

const flagsOf = (stage: Stage): CardFlags => {
  const letters = Object.keys(STAGE_OF).find((key) => STAGE_OF[key] === stage) ?? "....."; // the first of each stage
  const [quoted, agreed, parts, done, gone] = [...letters].map((letter) => letter !== ".");
  return { quoted, agreed, parts, done, gone };
};

function moveCard(card: Card, event: CardEvent): void {
  // The one door. Writes the stage, and for now the old flags as well.
  const target = CARD_NEXT[stageOf(card)][event];
  if (target === undefined) throw new Error(`cannot ${event} a clock that is ${stageOf(card)}`);
  Object.assign(card, flagsOf(target), { stage: target });
}

// Cards whose stored stage and flags tell different stories: somebody still writes past the door.
const disagreements = (cards: readonly Card[]): Card[] =>
  cards.filter((card) => card.stage !== undefined && STAGE_OF[pattern(card)] !== card.stage);
```

`move_card` writes the stage *and* the five boxes. The boxes are written for the readers that nobody has thought of: the accountant's spreadsheet and the script that a nephew wrote. As long as both are there, they can be compared, and `disagreements` does that every night. On the first morning it finds four cards. Somebody has been collecting payments on a tablet, with an app that ticks *gone* on its own. No search through the code would have turned that up, since the app is in another project. The data did.

One row deserves a second look: *waiting for parts, finish, ready*. By the book, the parts have to arrive before the clock can be finished. The first draft of the table left the row out, and it would have refused something that had been done 78 times. So the row is there, with a comment. A new table should at first allow what people do. Forbidding is a change of behaviour, it needs a conversation, and it can be made next month by deleting one line.

The parts list is right from now on, because a finished clock gets the pattern of *ready*, in which that box is not ticked. For the 78 old cards, a small script moves each to the pattern of the stage that it already has.

### Step 4: let go of the boxes

After a month in which `disagreements` has found nothing, stop writing the boxes. Wait again, and then remove them. The order of events was: read the new way, write both, compare, stop writing the old, delete. At every point there was a version to go back to, and the only step without a way back is the last one, which is also the only one that nobody is waiting for.

### Step 5: now do what she asked

*Taken back* gets words of its own on the screen, by changing one line in `TAGS`. The report is a count by stage: 189 of 2,000 clocks went home unrepaired, and of the 1,766 marked "gone", 1,577 had been mended. She has already asked for the next thing, the reason why, and there is a place for that now, since *quoted, hand over, taken back* is a move, and a move can take a remark.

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

### The same state is not the same box

The condition on the state works as long as an order never comes back to a state that it has left. Since version five, it can.

On Tuesday at 08:55, Marta opens N-1005 on her tablet. It is packed. She prints a label with the number TRK-90, sticks it on the box and is called to the telephone. At 09:00 a colleague drops the box and records it. The box, label and all, goes on the compost heap. At 10:00 there is a new one. At 10:05 Marta comes back to her tablet, which still shows the order as packed, and presses "send".

![Two rows over Tuesday morning: Marta's tablet still shows version 3 of the order, packed; the database moves from packed, version 3, to paid, version 4, to packed, version 5; her save at 10:05 matches the state and not the version](05-wrong-box.svg)
<p align="center">Figure 13: a condition on the state lets the save through; a condition on the version stops it</p>

`WHERE state = 'packed'` is true. The save goes through, and the customer receives the tracking number of a label that is lying in the compost. The order had left the state and come back, and a check that looks only at the state cannot see that. People who write programs with threads know this as the *ABA problem*: the value was A, it is A again, and in between it was something else.

The version makes the difference visible. It is a number that goes up with every change and never comes down. Marta's tablet had read version 3, and the order is at version 5.

```python
import json
import sqlite3


class OrderStore:
    """Orders in a database. A save goes through only if nobody has changed the order since it was read."""

    STATES = {"placed", *PLANT_NEXT.values()}

    def __init__(self, path=":memory:"):
        self._db = sqlite3.connect(path)
        self._db.executescript("""
            CREATE TABLE IF NOT EXISTS orders (
                number TEXT PRIMARY KEY, total INTEGER NOT NULL, state TEXT NOT NULL, since INTEGER NOT NULL,
                version INTEGER NOT NULL, holds TEXT NOT NULL, tracking TEXT);
            CREATE TABLE IF NOT EXISTS history (
                number TEXT, version INTEGER, at INTEGER, event TEXT, state TEXT, PRIMARY KEY (number, version));
            CREATE TABLE IF NOT EXISTS todo (
                number TEXT, version INTEGER, deed TEXT, done INTEGER DEFAULT 0, PRIMARY KEY (number, version, deed));
        """)

    def add(self, number, total, now):
        order = Snapshot(number, total, "placed", now)
        with self._db:  # one transaction: everything in the block is saved, or nothing is
            self._db.execute("INSERT INTO orders VALUES (?, ?, ?, ?, ?, '[]', NULL)",
                             (number, total, order.state, order.since, order.version))
            self._note(order, "place", now, ("set aside",))
        return order

    def load(self, number):
        row = self._db.execute("SELECT * FROM orders WHERE number = ?", (number,)).fetchone()
        if row is None:
            raise KeyError(number)
        number, total, state, since, version, holds, tracking = row
        if state not in self.STATES:
            raise ValueError(f"order {number} is stored in a state we do not know: {state}")
        return Snapshot(number, total, state, since, version, frozenset(json.loads(holds)), tracking)

    def save(self, after, event, now, deeds=()):
        """False if somebody else has changed the order since the snapshot that `after` was made from."""
        with self._db:
            changed = self._db.execute(
                "UPDATE orders SET state = ?, since = ?, version = ?, holds = ?, tracking = ?"
                " WHERE number = ? AND version = ?",
                (after.state, after.since, after.version, json.dumps(sorted(after.holds)), after.tracking,
                 after.number, after.version - 1)).rowcount
            if changed:
                self._note(after, event, now, deeds)
        return changed == 1

    def history(self, number):
        return self._db.execute(
            "SELECT at, event, state FROM history WHERE number = ? ORDER BY version", (number,)).fetchall()

    def deeds_to_do(self):
        return self._db.execute("SELECT number, version, deed FROM todo WHERE done = 0 ORDER BY rowid").fetchall()

    def did(self, number, version, deed):
        with self._db:
            self._db.execute("UPDATE todo SET done = 1 WHERE number = ? AND version = ? AND deed = ?",
                             (number, version, deed))

    def _note(self, order, event, now, deeds):
        self._db.execute("INSERT INTO history VALUES (?, ?, ?, ?, ?)",
                         (order.number, order.version, now, event, order.state))
        self._db.executemany("INSERT INTO todo (number, version, deed) VALUES (?, ?, ?)",
                             [(order.number, order.version, deed) for deed in deeds])


def happen(store, number, event, now, fact=None):
    """Load, decide, save. If somebody else was quicker, look again and decide again."""
    while True:
        after, deeds = step(store.load(number), event, now, fact)
        if store.save(after, event, now, deeds):
            return after
```

Four things are saved in one transaction, or none of them: the order, its new version, a line of history, and the list of deeds, which the next section needs. `save` works out the old version from the new one, so the caller cannot pass the wrong one by accident. Loading a number that does not exist raises a `KeyError`, and adding one that exists already is refused by the database, with an `IntegrityError`. And `happen` puts the pattern into one place: load, decide, save, and if the save fails, *decide again*. It would be wrong to repeat only the save. The decision was made about an order that no longer exists.

Whether to retry at all depends on who decided. For the payment desk and the expiry job, looking again is right, since the rule decides and the rule is still there. For Marta it is not. She decided to send the box that she had in front of her. Her tablet should say "this order has changed since you opened it" and show her the new box.

A hold raises the version for the same reason. If the owner holds everything because of the frost at 10:04, Marta's screen from 08:55 must not be able to send anything, although no order has moved.

### What the clock asks the database

The sweep of version five calls `wake` on every order that is not finished. In a database you do not load them all. You ask for those that are due, one query for each row of `LIMITS`:

```text
SELECT number FROM orders WHERE state = 'placed' AND since <= :now - 1440;

CREATE INDEX waiting ON orders (state, since);
```

Without the index, the database reads every order that the nursery has ever had, to find the three that are due. With it, the database goes to the placed orders, begins with the oldest and stops at the first that is young enough. Both columns have to be there, and in this order.

The query only makes suggestions. Between its answer and the moment at which the job gets to an order, the customer may have paid. So the job still loads the order, calls `wake`, and saves on the condition of the version, and if any of the three says no, it goes on to the next. A list of orders, like an alarm, is a list of places to look.

## Between the move and the deed

When a paid order is cancelled, three things happen in three places. The order becomes *refunding* in the nursery's database. The plants go back on sale in the greenhouse's system. The payment company gets a request. No transaction reaches across all three, so there is always a moment at which one has happened and the next has not, and one day the power fails at that moment.

You can think hard about what goes wrong then, or you can pull the plug on purpose. The next listing cancels N-1002 again and again and cuts the power after no steps, after one, after two, and so on. After each cut it starts the program again and lets things take their natural course: a worker looks at its list, or a customer whose order still says "paid" presses "cancel" a second time.

```python
class PowerCut(Exception):
    pass


class Outside:
    """The greenhouse and the payment company, reached by a program whose plug is pulled after some steps."""

    def __init__(self, steps):
        self.steps, self.done, self.keys = steps, Counter(), set()

    def tick(self):
        if self.steps == 0:
            raise PowerCut
        self.steps -= 1

    def do(self, deed, key=None):
        self.tick()
        if key is None or key not in self.keys:  # a deed whose key they have seen before is not done again
            self.keys.add(key)
            self.done[deed] += 1


def save_then_act(store, world):
    after, deeds = step(store.load("N-1002"), "cancel", 660)
    world.tick()
    store.save(after, "cancel", 660)
    for deed in deeds:
        world.do(deed)


def act_then_save(store, world):
    after, deeds = step(store.load("N-1002"), "cancel", 660)
    for deed in deeds:
        world.do(deed)
    world.tick()
    store.save(after, "cancel", 660)


def save_with_list(store, world):
    """The deeds are saved with the move, as a list. A worker does each and ticks it off."""
    if store.load("N-1002").state == "paid":
        after, deeds = step(store.load("N-1002"), "cancel", 660)
        world.tick()
        store.save(after, "cancel", 660, deeds)
    for number, version, deed in store.deeds_to_do():
        if deed != "set aside":
            world.do(deed, key=f"{number} {deed}")
            world.tick()
            store.did(number, version, deed)


def pull_the_plug(way, longest=9):
    """Cut the power after 0, 1, 2 ... steps and restart. Returns [(steps, released, refunded)]."""
    results = []
    for steps in range(longest):
        store, world = OrderStore(), Outside(steps)
        store.add("N-1002", 1995, 600)
        happen(store, "N-1002", "pay", 605, 1995)
        try:
            way(store, world)
        except PowerCut:
            world.steps = 99
            if way is save_with_list or store.load("N-1002").state == "paid":
                way(store, world)  # the worker starts again, or the customer presses "cancel" again
            results.append((steps, world.done["release"], world.done["refund"]))
        else:
            return results
    return results
```

Each of the three functions is a way in which people really write this. Here is what is left when the dust has settled. A good row has one release and one refund.

![Three rows of outcomes for a power cut after each step: saving first leaves the customer without a refund after steps one and two; acting first releases the plants twice and, after step two, refunds twice; saving with a list gives one release and one refund after every step](05-plug.svg)
<p align="center">Figure 14: where the power fails, and what happens to the plants and the money; orange marks a wrong result</p>

*Save, then act* loses deeds. If the power goes just after the save, the order says "refunding", nobody has asked for a refund, and no list anywhere says that somebody should. Version five's `chase` will ask in five days, which rescues the money. Nothing rescues the plants.

*Act, then save* repeats deeds. The refund has been requested, the save has not happened, and the order still says "paid". The customer presses "cancel" once more and gets her money twice. It can be worse than the table shows: if she does *not* press again, the order is still paid, and tomorrow somebody will pack it.

*Save with a list* writes the deeds into the database in the same transaction as the move. Either the order is refunding and the list says what is owed to the world, or neither is true. After that a worker goes through the list. If it is cut off, it starts again where it was. This is the idea that Chapter 6, Letting Others Know, builds into a sale log.

It has one weak spot, and the listing shows how to close it. The worker does a deed and then ticks it off, and between the two the power can fail as well. Then the deed is done a second time. Run the experiment without the `key`, and two of the five cuts come out wrong, one with a double release and one with a double refund. So every deed carries a name that is the same each time it is tried. For the refund it is "N-1002 refund", and the payment company, having seen that name before, does nothing.

What to put into the name takes a little thought. It must be the same for two attempts at one deed, and different for two deeds. The version would be a bad choice here, because a `chase` raises it, and the reminder would then count as a new refund. In version six an order can have several refunds, so there the name needs the box: "N-1006 peppers refund". And when a second box is packed for N-1005, the plants for it are a second deed, although the words are the same as on Monday. There the version does belong in the name. If you cannot say in words what makes two deeds the same, the program cannot know it either.

### When the answer comes before you have finished

There is an opposite trouble, and it needs no power cut. In `PlantOrder.cancel`, the order moves first and asks for the refund afterwards. Suppose that somebody tidies the method and puts the refund at the top, "so that we don't change anything if the bank is down".

```text
def cancel(self, now):
    if self.state == "paid":
        self._payments.refund(self.number, self.total)
    self._move("cancel", now)
    self._stock.release(self.number)
```

For a year nothing happens, since the bank takes a day to answer. Then the nursery changes to a payment company that is quick. It confirms the refund while the call to `refund` is still running, and its message goes straight to `refund_confirmed`. The order is still *paid* at that moment.

```text
cannot refunded order N-1002 while it is paid
```

The message is refused, logged and lost. A moment later the call returns, the order moves to *refunding*, and there it waits for a message that has already been. The money is with the customer, and the order will say for ever that it is on its way.

The rule is an old one: finish the move before you tell anybody about it. In the order of the lines in `PlantOrder` that is easy to get right and easy to spoil. With `step` it cannot be spoilt, because the deeds are returned when the move is over, and there is no place in the function from which somebody could call back. If a deed leads to an event at once, the event finds an order that knows where it is.

## A new state in a running system

The courier offers to report when a parcel has been delivered. In the table that is one row, *sent, delivered, delivered*. In the shop it is a week's work, because by now four programs read the state of an order, and they are not all replaced in the same second.

| Program | What it does with the state | What it does with *delivered*, unprepared |
| --- | --- | --- |
| the order page | shows words to the customer | `customer_status` raises, and the page is an error |
| the packing tablet | lists *paid* orders | nothing |
| the nightly report | counts orders in *sent* as sales | sales fall a little every day |
| the clock | wakes orders with a limit | nothing |

The order page fails loudly. Somebody will see it within a minute. The report is the dangerous one. It worked, because *sent* had been the end of the road, and "in the state sent" and "has been sold" were the same thing. Now orders move on, and one after another they drop out of a sum. Nobody notices a number that is eight per cent too low.

So before you add a state, search for everybody who treats a present state as the last one. Here are the questions that find them. Who counts orders in this state? Who takes them out of a list when they reach it, or deletes them ninety days later? Whose `else` branch means "sent"? The report should have asked the history, *was this order ever sent*, and not the present state. That answer never changes again, whatever is added behind it.

Then release in this order. First, every reader learns the word *delivered* and knows what to do with it, though no order has it yet. This release can be taken back at any time. When all four programs run in the new version, the courier's messages are switched on. From that moment there are rows with the new state in the database, and going back to an old version of the order page would break it for every delivered order. That is the step without a return, and it should be small, and not on a Friday.

A last question belongs to the owner. What about the nine thousand orders that were sent last year? They will never get the event. Leave them where they are. *Sent* now means "handed to the courier, and we have not heard anything since", which is true of them. Setting them all to *delivered*, so that the page looks nicer, would write nine thousand things into the history that nobody saw happen.

## Where do orders wait?

The history was added so that the owner could explain one order to one customer. All histories together answer a question that she had not thought of asking: where does the time go?

An order is always in some state, and it leaves one at the moment it enters the next. So the time between two lines of the history was spent in the state of the first. The season below is invented, 600 orders of one spring, made by driving `step` with random pauses. `waiting` is what you would run on real histories.

```python
from statistics import quantiles


def season(count=600, seed=3):
    """An invented spring: when each order entered each state, as lists of (minute, state)."""
    rng, histories = random.Random(seed), []
    for n in range(count):
        order = Snapshot(f"N-{2001 + n}", 1995, "placed", rng.randrange(60 * 24 * 60))
        story = [(order.since, order.state)]
        while (choices := {
            "placed": [("pay", 40, 0.93), ("cancel", 90, 0.03), ("expire", 1440, 0.04)],
            "paid": [("pack", 1100, 0.96), ("cancel", 700, 0.04)],
            "packed": [("send", 900, 0.97), ("spoil", 4320, 0.03)],
            "refunding": [("refunded", 2600, 1.0)],
        }.get(order.state)):
            event, typical, _ = rng.choices(choices, [share for *_, share in choices])[0]
            wait = typical if event in ("expire", "spoil") else round(rng.expovariate(1 / typical)) + 1
            order, _ = step(order, event, order.since + wait, {"pay": 1995, "send": "TRK"}.get(event))
            story.append((order.since, order.state))
        histories.append(story)
    return histories


def waiting(histories):
    """For each state: how many stays, the median stay, and the stay that one in ten exceeds."""
    stays = {}
    for story in histories:
        for (came, state), (left, _) in zip(story, story[1:]):
            stays.setdefault(state, []).append(left - came)
    return {state: (len(all_), quantiles(all_, n=10)[4], quantiles(all_, n=10)[8]) for state, all_ in stays.items()}
```

Look at the median and at the slowest tenth, and leave the average out. One order that was forgotten for six weeks moves an average, and it is not what a usual customer sees.

![Bars for the four states in which an order waits: the median and the ninth decile of the time spent there; placed is short, paid and packed take about half a day at the median and about 40 hours for the slowest tenth, refunding more than a day and almost six days](05-waiting.svg)
<p align="center">Figure 15: 600 invented orders; the dark bar is the median stay, the pale one is the stay that one order in ten exceeds</p>

| State | Stays | Median | One in ten waits longer than |
| --- | --- | --- | --- |
| placed | 600 | 32 minutes | 1 h 54 min |
| paid | 575 | 11 h 44 min | 40 h 14 min |
| packed | 559 | 9 h 14 min | 40 h 28 min |
| refunding | 16 | 30 h 32 min | 140 h 6 min |

If the nursery wants to be faster, it can see where. Paid and packed are the two long waits. The first is the greenhouse's, the second is the courier's, and a new greenhouse shift does nothing for the second.

These figures describe the stays that have *ended*. That is their blind spot. An order that has been stuck in *packed* since March has not left the state, so it is not in the table at all. The slower things get, the later the report hears about it. Watch the ones that are still inside, too: for each state, how many orders are in it now, and how long has the oldest been there? Two numbers for each state, on one screen, find most of what goes wrong in a system like this before a customer does. What follows is about eleven days in which nobody had that screen.

### The box that was packed four times

The incident is invented, and each step in it is correct.

| When | What happened |
| --- | --- |
| Mon 2 Mar | The courier stops accepting parcels for the islands from small senders. It writes this in a newsletter. |
| Mon 14:00 | Staff pack N-3310, which goes to an island. |
| Mon 16:00 | The courier's system rejects the label. `send` is never called. The box stays on the shelf. |
| Thu 14:00 | The box is three days old. The clock records `spoil`, new plants are set aside, and the order is *paid* again. |
| Thu 15:00 | N-3310 is on the packing list, like any other paid order. Somebody packs it. |
| Sun 8 to Thu 12 Mar | The same again, twice, by other people. |
| Fri 13 Mar | A customer on the mainland cannot order tomatoes. The web shop says that there are none. The greenhouse is surprised, since hardly any have been sold. |
| Fri 15:00 | Somebody counts. Thirty-one orders have been packed up to four times each. The compost heap has 64 boxes on it. |

What people *saw* was a shortage of tomatoes. What they *believed*, for a day, was that the stock count was wrong. What was *true* was that the table has a ring in it, *paid, packed, spoiled, paid*, and that two of its three events come from staff and clock, who never get tired. Nobody was asked whether something was wrong. The screen showed thirty-one paid orders and a few packed ones, as it did every day. All the numbers in it were normal.

A ring in a table is not a mistake. This one was asked for, and it is right for a box that somebody has dropped. But when a ring can go round without the customer, or anybody else, making a decision, it needs a count. The nursery made three changes.

First, *spoil* now leads to *paid* only twice. The third time, the order is kept back with the reason *spoiled three times*, which puts it on the list of a person. The history has the number already, so counting needs no new field.

Second, the courier's rejection became an event. Until then it was a line in a log file: the only fact in the whole story that could have stopped it on the first Monday, and no row in the table was waiting for it. *Packed, rejected* now keeps the order back with the courier's own words as the reason.

Third, the screen with the two numbers for each state got a third one: how many orders have been in this state more than once. On an ordinary day it is two or three.

Exercise 4 finds the rings of a table by program, and sorts out those that can turn on their own.

## Four machines with a fault

Each of these is short, looks right, and passes a first test. Find the smallest input that breaks it before you read on.

### The order that went too far

```text
def tidy_up(order):
    if order.state == "placed" and order.money_has_come:
        order.state = "paid"
    if order.state == "paid" and order.is_on_the_table:
        order.state = "packed"
    if order.state == "packed" and order.van_is_here:
        order.state = "sent"
```

One order does it: placed, with the money there, lying on the packing table, at a moment when the van is in the yard. The first `if` makes it *paid*, the second sees *paid* and makes it *packed*, the third sees *packed*. In a single call the order has gone from *placed* to *sent*, and nobody has packed anything. Each condition was meant to look at the state from the *beginning* of the call.

`elif` cures the symptom. The cause is that one variable is used both for the question and for the answer. Read the state once, look up one row, write the state once, as `step` does, and one event cannot cause two moves.

### The polite table

```text
def apply(self, event):
    self.state = NEXT.get((self.state, event), self.state)
```

"If there is no row, stay where you are." It never raises, and it never complains. Send it *pay*, then *canel*, then *pack*. The customer has cancelled, a letter was missing in the event, and her plants are packed.

A state machine meets three kinds of events that have no row: those that are harmless, those that come too late, and those that do not exist. This one treats all three alike. If some events should be ignored, list them, state by state, as rows that lead back to the same state, and refuse the rest. An event whose *name* is unknown is a fault in the program and never a matter for politeness.

### Two kilns, one soak

The music player keeps one shared object for each state, which is fine because its states hold no data. Somebody builds the pottery kiln in the same way.

```text
class Soaking:
    def __init__(self):
        self.minutes = 0

    def tick(self, kiln):
        self.minutes += 1
        return COOLING if self.minutes >= 20 else self

SOAKING = Soaking()
```

With one kiln it works, once. The second firing begins its soak with 20 minutes on the clock and is over in one. If the school buys a second kiln and both soak at the same time, each minute counts double, and they come out after ten minutes and eleven. The state object has become a place where facts about a *kiln* are kept, and there is one place for all kilns.

Either the state is shared and keeps nothing, and the minutes live in the kiln, or it keeps something, and then each visit makes a new one: `Soaking()` and not `SOAKING`. The parcels of this chapter do the second. A `Sent("TRK-88")` belongs to one parcel.

### The button that was not there

The order page shows the buttons from `allowed("customer")`. For a paid order that is *cancel*, and nothing else. The address behind the button looks like this:

```text
POST /orders/N-1001/events      {"event": "cancel"}

    order.apply(request.json["event"])
```

Somebody opens the developer tools of the browser and sends `{"event": "refunded"}` after cancelling, or `{"event": "pack"}`. The table has a row for each. `apply` checks whether the *order* may do this now. It does not check whether *this person* may ask for it, and it cannot, because nobody told it who is asking.

Hiding a button is a courtesy and not a rule. What comes in from outside must be compared with `allowed(who)` again, on the server, with a `who` that comes from the login and not from the request. In the nursery's program that is one line at the door. And it is a reason to have methods or addresses with names, such as `/orders/N-1001/cancel`, instead of one that takes any event. Then the customer's program has no way to say *refunded* at all.

## When not to bother

A table of states is cheap, which is why people put it in places where it does nothing. Here are four such places, each cut back.

### Two states and no rule

A newsletter has subscribers. Somebody has read a chapter like this one.

```text
SUBSCRIPTION_NEXT = {
    ("active", "unsubscribe"): "inactive",
    ("inactive", "subscribe"): "active",
}

class Subscription:
    def __init__(self):
        self.state = "inactive"
        self.history = []

    def apply(self, event):
        target = SUBSCRIPTION_NEXT.get((self.state, event))
        if target is None:
            raise ValueError(f"cannot {event} a subscription that is {self.state}")
        ...
```

What does the table forbid? Unsubscribing twice. And that should not be forbidden at all, because somebody who clicks the link in the letter a second time wants to be told "you are unsubscribed" and not "cannot unsubscribe a subscription that is inactive". Without the refusals, nothing is left that a table could do. Store the date:

```text
unsubscribed_on: date or empty
```

It answers the yes-or-no question and one more. When a third situation turns up, such as an address that has not been confirmed, look again: *unconfirmed, confirm, active* is a rule, since no letters may be sent before it.

### Labels are not states

A magazine marks its articles as *idea*, *commissioned*, *needs pictures* and *evergreen*. The editors move them about as they please, forwards and backwards, and they like it that way. If every move is allowed, the table would be full: with four labels, twelve rows that all say yes. That is not a machine. It is a field with a list of permitted values. Worse, two of the labels can be true of one article, so it should be a set of tags.

You can tell by asking somebody "what may *not* happen next?" If there is no answer, there is no table.

### A state for every shade of time

```text
unpaid -> reminder_due -> reminded -> second_reminder_due -> second_reminded -> overdue
```

A small club wrote this for its membership fees. Every night a job moved members from one state to the next, and on the night when the job did not run, three people were reminded a day late and one was reminded twice. Take out what can be computed. The fee has a due date. The club has sent letters, each with a date. Whether a reminder is due follows from those two and today's date:

```text
reminder_due = not paid and today >= due_on + 14 * (letters_sent + 1)
```

Two states are left, *unpaid* and *paid*. The rest was a calendar.

### Six classes for the nursery

The state pattern is what the books show, so the nursery's orders are sometimes written that way: an interface with `pay`, `pack`, `send`, `cancel`, `refunded` and `expire`, and one class for each of the six states. That makes thirty-six methods, of which twenty-nine throw an exception. The seven others contain the whole design, scattered over six files. When the owner asks whether a packed order can be cancelled, a programmer opens a file and reads code to her, where before he could show her a table.

Count the methods that do something. If most of them refuse, the states do not behave differently. They allow different things, and that is what the table is for.

## Alternatives rejected

| Alternative | Why it is tempting | Why it was rejected |
| --- | --- | --- |
| Yes-or-no flags | One field per step feels natural | Sixteen combinations for five states; contradictions such as sent and cancelled; some situations cannot be expressed |
| A state field, but `if` checks scattered through every method | No table to maintain | The rules are spread out, so nobody can read them in one place, and each new state touches every method |
| The state pattern for the nursery order | It is the textbook answer | The states differ only in which moves they allow; a table says that in six lines, and the owner can read it |
| A workflow engine or library | Drawn diagrams, built-in persistence | Heavy for six states; worth it when workflows are long-running, many and edited by non-programmers |
| Keeping only the event history and replaying it to find the state | Perfect history; nothing overwritten | Called *event sourcing*. Powerful, but it changes how every query is answered; overkill for a small shop |

## Extensions an interviewer might ask for

**"Hold suspicious orders for a fraud check."** Version four has the place for it: a reason to keep the order back. If the check can *end* the order, add a row as well, *paid, reject, refunding*, sent by whoever does the checking. The greenhouse's packing list shows orders that are paid and not kept back, so it hides them without knowing why.

**"Let customers change the delivery address until the order is packed."** That is not a move between states at all. It is an edit allowed only in some states, so it is a guard: `change_address` checks that the state is placed or paid, and changes no state. It does raise the version, or a label could be printed with the old address. Not everything that depends on state needs a row in the table.

**"Undo: I tapped the wrong order."** Do not delete the last line of the history. Add an event for the correction, with a row and a time limit. Exercise 5 looks at what happens to the packing list when somebody does.

**"Show the customer a timeline."** It is already there: the history, with the internal names translated by the same mapping as `customer_status`.

**"Payment after delivery, for schools."** The order of events is different, and that is a second table and not a list of exceptions in the first. Exercise 9 writes it.

## How to test the design

The table is small enough to test completely. For each of the six states and each of the six events, build an order in that state, apply the event, and compare the result with an independent list of the allowed moves: thirty-six cases, of which seven succeed. Put the expected table in the test as plain data, written separately, so a mistake in `PLANT_NEXT` cannot hide by being copied.

Then test the rules around the table. Guards: the wrong amount is refused and leaves the order placed; an empty tracking number is refused. Actions: a fake stock and a fake payment service record calls, and the tests check that cancelling a placed order releases plants without a refund, cancelling a paid order does both, and confirming the refund does neither. Time: an order is still placed at 1,439 minutes and cancelled at 1,440, and the second call to `expire_if_due` returns false.

Finally, random walks. Apply hundreds of random events to fresh orders, ignore the refusals, and check that the history is always a connected chain, each step's *from* being the previous step's *to*, and that plants are released at most once per order. Random sequences find the orders nobody thought to write a test for.


### Ask the table about its own shape

Some mistakes can be found without knowing anything about seedlings. A state that nothing leads to is a leftover, or a typing error. A state that no row leads out of, and that nobody has declared to be an end, is a trap. `explore` from the canal finds both.

### Python
```python
def audit(table, start, finals):
    """What is wrong with the shape of a table of (state, event) -> next state."""
    def moves(state):
        return [(event, to) for (at, event), to in table.items() if at == state]
    found, reachable = [], explore(start, moves)
    for state in sorted({state for state, _ in table} | set(table.values()) | {start, *finals}):
        if state not in reachable:
            found.append(f"nothing leads to {state}")
        elif state not in finals and shortest_way(state, moves, finals.__contains__) is None:
            found.append(f"no way out of {state}")
        elif state in finals and moves(state):
            found.append(f"{state} is said to be final and is not")
    return found
```

### TypeScript
```typescript
type Table = Readonly<Record<string, Readonly<Record<string, string>>>>;

function audit(table: Table, start: string, finals: ReadonlySet<string>): string[] {
  // What is wrong with the shape of a table of state -> event -> next state.
  const moves: Moves<string> = (state) => Object.entries(table[state] ?? {});
  const reachable = new Set(explore(start, moves).map(({ at }) => at));
  const targets = Object.values(table).flatMap((row) => Object.values(row));
  const states = new Set([start, ...Object.keys(table), ...targets, ...finals]);
  return [...states].sort().flatMap((state) => {
    if (!reachable.has(state)) return [`nothing leads to ${state}`];
    if (!finals.has(state) && shortestWay(state, moves, (at) => finals.has(at)) === null) return [`no way out of ${state}`];
    if (finals.has(state) && [...moves(state)].length > 0) return [`${state} is said to be final and is not`];
    return [];
  });
}
```

For `PLANT_NEXT` with the ends *sent* and *cancelled* it returns an empty list. Add the row *paid, hold, held*, and forget the way back, and it says "no way out of held". Misspell *cancelled* in one row, and there is no way out of the misspelt one. It costs a line in the tests, and it runs again whenever somebody edits the table.

### Check sentences, not rows

A test that compares the table with a copy of the table finds slips. It does not find a rule that was wrong when it was written, since then the copy is wrong as well. For that you need something the owner would say, in a form that does not mention states. She says things like "money that was paid for a cancelled order goes back".

Such a sentence is about a whole *story*, a sequence of events from the beginning. The table allows only so many stories of a given length, and a program can tell them all.

```python
def stories(moves, start, longest):
    """Every sequence of events that the table allows, shortest first, with the deeds that come of it."""
    layer = [((), (), start)]
    for _ in range(longest + 1):
        yield from layer
        layer = [((*events, event), (*done, *deeds), to)
                 for events, done, at in layer
                 for (state, event), (to, deeds) in moves.items() if state == at]


SENTENCES = {
    "money that was paid for a cancelled order goes back":
        lambda events, deeds, state: state != "cancelled" or "pay" not in events or "refund" in deeds,
    "nothing is sent unless the last box is still good":
        lambda events, deeds, state: "send" not in events or [e for e in events if e in ("pack", "spoil")][-1:] == ["pack"],
    "plants go back on sale once, and only if the order ends without them":
        lambda events, deeds, state: deeds.count("release") == (state in ("cancelled", "refunding")),
}


def broken_sentence(moves, longest=8):
    """The first sentence that some story breaks, with the shortest such story. None if all hold."""
    for events, deeds, state in stories(moves, "placed", longest):
        for sentence, holds in SENTENCES.items():
            if not holds(events, deeds, state):
                return sentence, events
    return None
```

`MOVES` allows 42 stories of up to eight events, and all three sentences hold in all of them. Now suppose that somebody gives the staff a way to cancel a packed order. She adds a row, she adds the same row to the expected table in the test, and she remembers that the plants must be released:

```text
("packed", "cancel"): ("cancelled", ("release",))

money that was paid for a cancelled order goes back
broken by: pay, pack, cancel
```

Every test that looks at rows passes, and the sentence fails with the shortest story that breaks it. With `("refunding", ("release", "refund"))` as the target, all sentences hold again. The sentences did not have to be changed for the new row, and that is their use. Rows are how the system works today. Sentences are what the owner would still insist on after a rewrite.

Should the plants of a packed order go back on sale, though? They have been watered and boxed, and they do not survive being unpacked. The sentence says that plants go back on sale once, and it was written before anybody thought of cancelling a packed order. So here the program finds nothing, and a person who knows seedlings must. Checks of this kind compare what you said with what you wrote. They do not know what you should have said.

## Python and TypeScript, where they differ

**Who finds the misspelt state.** In TypeScript, `"cancled"` in a table of type `Record<State, …>` does not compile. In Python, a string is a string. There are three ways to get closer: an `Enum` (or `StrEnum`, whose members are also strings and so go into a database unchanged), which turns a misspelt name into an `AttributeError` when the line runs; a `Literal["placed", "paid", …]` type and a type checker; or `audit` in the tests, which costs nothing in the code that reads the table.

**Whether every case is handled.** TypeScript notices a missing `case` when a function has to return something in each one. If the function returns nothing, it says nothing, and then you need `const rest: never = parcel` in the default branch. Python has the same trick: `case _: assert_never(parcel)` from `typing` is reported by a type checker, and raises an `AssertionError` when the program gets there.

**Frozen, and how deeply.** `@dataclass(frozen=True)` stops assignments when the program runs. It does not freeze what a field points to, so `holds` is a `frozenset` and not a `set`. TypeScript's `Readonly` exists only while compiling, and it is just as shallow, which is why the listing says `readonly string[]` as well. A value that came from `JSON.parse` has been through neither.

**Equality.** `explore` puts situations into a dictionary, and two equal frozen dataclasses are one key. In JavaScript two objects are equal only if they are the same object, so the TypeScript version makes a string of each. `JSON.stringify` writes properties in the order in which they were created. `{...lock, level}` keeps that order, and an object built by hand in another order would count as a new situation. Always start from the same shape, or sort the keys.

**Keys with two parts.** Python's `("placed", "pay")` is a perfectly good key. In TypeScript a table inside a table does the job, and `Partial` marks the inner one as having gaps. The washing machine in exercise 1 joins two words with a colon instead, and gives up the compiler's help for it.

**A pattern that matches everything.** In Python's `match`, a bare name does not compare, it catches. `case SENT:` accepts any value at all and calls it `SENT`. If other cases follow, that is a syntax error, and if it is the last one, there is no warning. Write the string itself, or a name with a dot in it, such as `State.SENT`.

**Same name, different class.** Two `Paid` classes from two copies of a module look the same and are not, and `isinstance` and `match` will say so. It happens in test runners and in notebooks. A field with a name in it, like TypeScript's `state: "paid"`, does not have the problem.

## Mock interview: a lot at the plant auction

This one goes well. The remarks in italics say what the interviewer is weighing.

**Interviewer:** A botanical society raises money once a year with an online auction. Members give rare plants, and each plant is a lot. Design the part that runs one lot, from the first bid to the sale.
**Candidate:** When does a lot end?
**Interviewer:** Each has a closing time, say 20:00. But if somebody bids in the last two minutes, the lot stays open for two minutes after that bid.
**Candidate:** So a lot has a closing time that moves. Can it move for ever?
**Interviewer:** In theory. In practice people go to bed.
**Candidate:** Is there a lowest price below which the plant isn't sold?
**Interviewer:** Some donors set one. It's secret.
**Candidate:** Can a donor withdraw a plant?
**Interviewer:** Until the first bid.
**Candidate:** And after the sale? What if the winner doesn't pay?
**Interviewer:** Three days to pay, then it is offered to the second-highest bidder. Once. Then the society keeps it.

*Five questions, and four of them were about how something ends. Beginners ask what a lot looks like. She asks when it stops.*

**Candidate:** I'd write the table first, with you.

```text
listed    first bid   bidding
listed    withdraw    withdrawn
listed    close       unsold
bidding   bid         bidding
bidding   close       awaiting payment   (guard: the highest bid reaches the secret price)
bidding   close       unsold             (otherwise)
awaiting payment  paid      sold
awaiting payment  timeout   awaiting payment   (the runner-up's turn, once)
awaiting payment  timeout   unsold             (second time)
```

**Candidate:** Two of these events have two answers, so there are guards. I don't love the row where *awaiting payment* leads to itself. I'd rather say *offered to winner* and *offered to runner-up*. Then "once" isn't a counter that somebody has to check. It's a table with no third offer in it.
**Interviewer:** Why is that better?
**Candidate:** You can see it. "How often do we offer it?" is answered by reading.

*She turned a counter into a state because the number was small and meant something. With "up to five times" she would have been wrong, and probably she knows.*

**Interviewer:** Tell me about the closing time.
**Candidate:** It's a field, `closes_at`. A bid at time `t` sets it to the later of `closes_at` and `t` plus two minutes. So a bid at 19:30 changes nothing, and a bid at 19:59 makes it 20:01. It never moves backwards.
**Interviewer:** And who closes the lot at 20:01?
**Candidate:** An alarm that was set for 20:00 rings, looks at the lot, sees `closes_at` is 20:01, and sets itself again. The alarm isn't allowed to close anything because it rang. It's only allowed to ask.

*This is the trap in the question. The alarm for the old closing time is still out there. Many candidates let it close the lot, and the society loses the best bid of the evening.*

**Interviewer:** A bid arrives, and the server reads the clock: 20:01 and 0.2 seconds. The bidder says he pressed at 20:00:59.
**Candidate:** Whose clock counts has to be in the rules that people read before they bid, and it has to be the server's. A bidder's clock can be wrong or can be set. So he's too late. But I'd store the time at which each bid arrived, also the refused ones, so you can show him.
**Interviewer:** Suppose the alarm is late. The machine is busy, and it's 20:01:05 when it gets to the lot. In between, at 20:01:03, a bid arrives. Nobody has closed the lot yet.
**Candidate:** Then the lot says *bidding* and the time says it's over. The bid's guard has to compare with `closes_at`, and not only look at the state. If `now` is past `closes_at`, the bid is refused, whether the alarm has come or not. The alarm just writes down what's already true.

*The best answer of the interview. The state is what has been recorded, and the clock may be ahead of the record. She does not let a slow alarm change who wins.*

**Interviewer:** Two bids in the same instant, both for 45 pounds, and the highest was 40.
**Candidate:** Both read version 12 of the lot, both decide they're fine, both save with "where version is 12". One wins. The other reloads, finds the highest is 45, and 45 isn't more than 45, so it's refused with "somebody was quicker". I'd refuse it, and not raise it for him. It's his money.
**Interviewer:** How do you know that your table is right?
**Candidate:** Three ways. I'd check its shape: every state can reach one of the ends, *sold*, *unsold* or *withdrawn*. I'd write down sentences that must hold for every sequence of events: nobody pays less than the secret price, a plant is never sold to two people, a lot with a good enough bid is not *unsold* unless two people failed to pay. The first of those finds a hole straight away, by the way. The winner's bid was above the secret price, and the runner-up's may be below it. So the move to *offered to runner-up* needs the guard as well. And I'd walk through all the sequences up to ten events or so, with times chosen right at the edges: a second before closing, at closing, a second after.
**Interviewer:** At closing. Is a bid at exactly 20:00:00 in or out?
**Candidate:** You tell me. I'd suggest out: "closes at 20:00" means that at 20:00 it's closed. Whatever we say, the bid and the alarm must use the same comparison, or there's one instant in which both are true, or neither.

*Overall: strong. She worked from the table outwards, kept time as a value, and never let "the alarm rang" stand for "the time has come". If there was something to add: she did not ask what the bidders see while a lot is being extended, and in an auction that matters.*

## Mock interview: bunks in a mountain hut

This one starts badly, in a way that is worth recognising from the inside.

**Interviewer:** A mountain hut has thirty bunks. Hikers reserve by telephone, arrive on foot, and leave early. The warden wants a board that shows what is going on. Design it.
**Candidate:** So we have bunks, and a bunk has a status. Free, reserved, occupied, dirty. I'll do a state machine. Free to reserved when somebody rings, reserved to occupied when they arrive, occupied to dirty when they leave, dirty to free when it's been cleaned. And reserved to free if they cancel.

*Clean, fast, and it covers what he was told. The interviewer has seen this board about twenty times. It is wrong in a way that no amount of adding rows will repair, and he wants to see whether the candidate can find that out.*

**Interviewer:** Good. Bunk 4 is occupied tonight. Somebody rings and wants to reserve bunk 4 for tomorrow.
**Candidate:** Then it goes from occupied to... it's occupied *and* reserved. OK, a state *occupied and reserved*.
**Interviewer:** She also wants the night after.
**Candidate:** That's the same reservation, so that's fine.
**Interviewer:** And a friend of hers rings for the night after that.
**Candidate:** *Occupied and reserved twice*... no.

*He heard himself. The interviewer says nothing. Silence is an offer.*

**Candidate:** This isn't getting better, is it? I'm putting into the bunk what belongs to different nights. Can I take the bunk away for a moment and ask who has a life here?
**Interviewer:** Go on.
**Candidate:** The bunk doesn't go through anything. It's a piece of wood. It's there every night. What has a beginning and an end is the *stay*. A stay is reserved, then the person arrives, then they leave. Or they cancel, or they don't turn up. That's a table, and it's about one party on certain nights.

```text
reserved  arrive      here
reserved  cancel      cancelled
reserved  not come    no-show      (sent by the clock, at 21:00 on the first night)
here      leave       left
```

![Board of four bunks and five nights: each stay is a bar across the nights it covers, with its own state, and a bunk can carry several stays; a line marks tonight, and the four words under it are read off the bars](05-hut-board.svg)
<p align="center">Figure 16: the bars have states; the word for each bunk is what you read where a bar crosses tonight's line</p>

*The interview has turned here. He did not repair the table. He asked whose table it was.*

**Interviewer:** And the board?
**Candidate:** The board is a question: bunk 4, tonight. Look for a stay on that bunk that covers tonight. None: free. Reserved: reserved. Here: occupied. So "occupied and reserved for tomorrow" is just two stays, and the board can show tomorrow in the next column.
**Interviewer:** You've lost *dirty*.
**Candidate:** Dirty is about the bunk. But it isn't in the same list. A bunk can need cleaning and be reserved for tonight. In fact that's every morning. So it's a second fact, with two values, and it belongs to the bunk. "Can I send somebody up now?" is then a question to both: there's a stay for tonight, and the bunk is clean.
**Interviewer:** How do you stop two people from getting bunk 4 on the same night?
**Candidate:** That was the one thing the status did for me, a reserved bunk couldn't be reserved again. Now it's a rule about two stays: same bunk, and the nights overlap, and neither is cancelled or a no-show. I'd check it when a stay is made, inside one transaction with the insert, because the warden and her husband both answer the telephone.
**Interviewer:** The reservation is for "four bunks, any four". They choose when they come.
**Candidate:** Oh. Then even a stay doesn't have a bunk at first. A stay has a *number* of bunks, and it gets particular ones on arrival. The overlap rule becomes a count: for each night, the reserved numbers add up to at most thirty. That's easier, actually. And I wouldn't have been able to say it at all with a status on the bunk.

*He is now faster than the interviewer. A model that fits makes the next question easy, and that is how you notice that it fits.*

**Interviewer:** Fog comes in, and at 21:00 a party of six has not turned up. The clock marks them as a no-show. At 21:40 they knock on the door.
**Candidate:** They get a bed, whatever the software thinks. So *no-show, arrive, here* is a row. If their bunks have been given away in the meantime, the count is over thirty, and the warden has to be able to say "yes, I know". The rule about thirty is one that a person may break, on purpose, with a mattress on the floor. I'd show it in red and not refuse it.
**Interviewer:** Would you do that for the nursery, too? Let staff break the rules?
**Candidate:** Depends on the rule. "Packed plants can't be unpacked" isn't mine to break. "At most thirty" is a number that somebody wrote down in good weather.

*Result: hire. The note reads: "First model was wrong. Noticed it from the inside, went back to the question of what has a life cycle. Second model carried every follow-up." The opening minutes were discussed for about ten seconds.*

## Interview questions

**When would you use the state pattern instead of a table?**
When states behave differently, not just allow different moves: the playing state advances the position on each tick, the paused state does not. If every state would just say yes or no to each event, a table is shorter and readable by people who do not program.

**What is the difference between the state and strategy patterns?**
Both hold an object and pass work to it. A strategy is chosen from outside and does not replace itself. A state returns the next state, so the object changes its own behaviour as it goes.

**Where do side effects belong: entering a state, leaving it, or the transition?**
Things that happen once belong to the transition. Releasing plants belongs to "cancel from placed" and "cancel from paid", not to entering cancelled, which would run days late on the refund path. Things that must stay true for as long as a state lasts, such as the kiln's locked door, belong to the state, in pairs, and must be safe to repeat, because after a restart you will have to.

**How do you handle the same event arriving twice?**
Decide per sender. Outside services retry, so their events carry a reference, and a reference that you have seen is done already. People double-click, so ignore repeated button presses. Do not decide by the state alone: two payments for one order look like a repeat and may be two payments.

**How do you stop two updates from overwriting each other?**
Save on the condition that nothing has changed since you read: `update … where version = 3`. A condition on the state is enough only if an order can never come back to a state that it has left. If no row changed, somebody else was first; reload and decide again, or ask the person who decided.

**Why pass the time in?**
So the order is a pure function of its events and the time it is told, which makes tests instant and exact, and lets a repair job replay what should have happened at a given time.

**Should the state be stored, or worked out from the facts each time?**
Store it when it records a decision, and when moves have consequences that must happen once. Work it out when it follows from other things, such as an order from its boxes, or lateness from a date. If you store something that could be worked out, for speed, treat the stored value as a copy and have a way to rebuild it.

**How many states are too many?**
Look at the names. *Held while paid* and *held while packed* share most of their words, which says that two facts are being multiplied: split them. *Warming*, *climbing* and *soaking* share most of their rows, which says that something surrounds them: nest them. Twenty states with twenty different names and different ways out may be exactly right.

**What is the difference between a command and an event?**
A command asks for something and can be refused: *shut the gate*. An event says that something has happened, and it is too late to refuse: *the gate is shut*. Wherever a command is carried out by somebody else, a motor or a bank, you need a state for the time between the two.

**An order has been in the wrong state since Tuesday. How do you repair it?**
With a new event, *corrected*, that has a reason and a person's name, goes through the same door as all others, and appears in the history. Do not edit the row. The next reader of the history will otherwise find an order that was paid and is suddenly placed, and will look for a bug. And find out how it got there, since there are probably others.

**You want to rename a state that is stored in forty thousand rows.**
Ask first whether only the words on a screen need to change. That is the mapping to customer words, and no row is touched. If the stored name must change, let the program read both names for a while, then write the new one, then convert the old rows in portions, then stop reading the old name. If it is really a *split*, one state becoming two, somebody has to say for each old row which of the two it is. Where the history cannot answer that, a third name such as *packed, unknown shelf* is more honest than a guess.

**Can the database check the moves for you?**
Partly. A `CHECK` constraint can refuse a state that is not in the list, which is worth having. It sees one row as it will be, not as it was, so it cannot refuse a *move*. A trigger can, and then the table of moves exists twice, in two languages. The condition in the update is the better tool: it lets the program decide, and the database only make sure that the decision was about the present order.

**Two machines must move together, an order and a payment. How?**
Prefer not to. Let one of them lead, and let the other follow by an event. The payment becomes *received*, and that is an event for the order. In between there is a short time in which they disagree, so name it if anybody can see it. If both really must change at once, they have to be in one database and one transaction, and then ask whether they are one machine after all.

**What would you put on the operations screen?**
For each state, the number of orders in it, the age of the oldest, and how many are there for the second time. Alert on age, with a limit for each state that comes from its own history: three times the ninth decile is a fair start. The number alone says little, since a good Saturday also fills the packing table.

## Try it

1. Draw the table for a washing machine. Which events should be ignored, and which should raise an error?
2. Add returns to the order table. Which new states do you need?
3. A cat flap has a dial with four settings: open, in only, out only, shut. It also knows whether the cat is in or out. How many states is that, and where does the table go?
4. Write a function that finds the rings in a table: ways to come back to the same state. Let it leave out events that need a decision by a person.
5. Staff sometimes tap "pack" on the wrong order. Give them five minutes to take it back. What happens to the packing list, which shows the orders that have waited longest at the top?
6. A seed supplier sends its price list as lines of text. Commas separate the fields. A field with a comma in it stands in double quotes, and a double quote inside such a field is written twice. Write the reader as a state machine.
7. Glaze firings need a pause: after soaking, the kiln should hold at 900 degrees for an hour before it cools. How many rows and which deeds have to change?
8. A gate of the canal lock is told to shut, and the switch never reports. Write down what the panel should do, in states, events and limits.
9. Schools order plants and pay by invoice, within thirty days of delivery. Write the table. Which rows can it share with the nursery's?
10. After the fire service and the roads have agreed, the residents of Mill Street move their party from Saturday to Sunday. What has to be stored so that the clerk is not misled?
11. Write a store for tests that keeps orders in memory and has the same two promises as `OrderStore`. Then use it to show that two callers cannot both win.
12. A road is down to one lane, with a light at each end. The engineer says: "A light may turn green when the other one is red." Model the lights and the cars in the lane, and use `explore` to find out whether she is right.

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


**3. The cat flap.** Four settings and two places for the cat are eight combinations, and all eight make sense. A cat can be in while the flap is on *out only*. So these are two facts, and by the grid test they get two fields. The dial has no table: people turn it from any setting to any other. The cat has a small one, *in, goes out, out* and *out, comes in, in*. The two meet in a guard, which is one line for each direction: the flap lets her out if the dial says *open* or *out only*. Then ask what happens if the cat slips through behind the dog and no sensor notices. *In* is what the flap *believes*, and a "comes in" from a cat that is already in should put it right and not be refused.

**4. Rings.** For each row, take its first step and ask for the shortest way back.

### Python
```python
def rings(table, without):
    """Where an order can go round and come back with none of the events in `without`: [(state, events)]."""
    def moves(state):
        return [(event, to) for (at, event), to in table.items() if at == state and event not in without]
    found = []
    for state in dict.fromkeys(state for state, _ in table):
        for event, to in moves(state):
            way = shortest_way(to, moves, lambda at: at == state)
            if way is not None:
                found.append((state, (event, *way)))
    return found
```

### TypeScript
```typescript
function rings(table: Table, without: ReadonlySet<string>): [state: string, events: string[]][] {
  // Where an order can go round and come back with none of the events in `without`.
  const moves: Moves<string> = (state) => Object.entries(table[state] ?? {}).filter(([event]) => !without.has(event));
  return Object.keys(table).flatMap((state) =>
    [...moves(state)].flatMap(([event, to]): [string, string[]][] => {
      const way = shortestWay(to, moves, (at) => at === state);
      return way === null ? [] : [[state, [event, ...way]]];
    }),
  );
}
```

With `MOVES` and without *pay* and *cancel*, it finds the ring from the incident twice, once from each side, *paid: pack, spoil* and *packed: spoil, pack*, and *refunding: chase*. All three can turn for as long as staff and clock keep working. Each needs a count, or a limit on how often. For `PLANT_NEXT` the list is empty, because version three had no way back.

**5. The wrong order.** Add an event *mistake* that leads from *packed* to *paid*, with the guard that no more than five minutes have passed since `since`. The history then says *pack* and *mistake*, which is what happened. The trap is in the list. It shows orders in the state *paid*, sorted by `since`, and `since` is now the minute of the correction. The order that had waited longest goes to the bottom, behind everything that came in today, and the customer pays for somebody else's slip. "How long has it waited?" is not "when did it enter this state?" Sort by the time of its payment, which is in the history. *Spoil* has the same effect, by the way, and there it hurts more.

**6. Reading quoted lines.** Here the events are characters. Unlike an order, this machine may not refuse something because nobody thought of it: every state needs an answer to every character. Four states and three kinds of character, a comma, a quote and anything else, make twelve cases.

### Python
```python
def cut_line(line):
    """The fields of one line. Commas separate; quotes protect commas; a doubled quote is a quote."""
    done, field, state = [], "", "start"
    for ch in line:
        match state, ch:
            case ("start" | "plain" | "closed"), ",":
                done.append(field)
                field, state = "", "start"
            case "start", '"':
                state = "quoted"
            case ("start" | "plain"), _ if ch != '"':
                field, state = field + ch, "plain"
            case "quoted", '"':
                state = "closed"
            case "closed", '"':
                field, state = field + ch, "quoted"
            case "quoted", _:
                field += ch
            case _:
                raise ValueError(f"{ch!r} cannot come here, after {field!r}")
    if state == "quoted":
        raise ValueError(f"the quote before {field!r} is never closed")
    return [*done, field]
```

### TypeScript
```typescript
function cutLine(line: string): string[] {
  // The fields of one line. Commas separate; quotes protect commas; a doubled quote is a quote.
  const done: string[] = [];
  let field = "";
  let state: "start" | "plain" | "quoted" | "closed" = "start";
  for (const ch of line) {
    if (state === "quoted") {
      if (ch === '"') state = "closed";
      else field += ch;
    } else if (ch === ",") {
      done.push(field);
      field = "";
      state = "start";
    } else if (ch === '"' && state !== "plain") {
      if (state === "closed") field += ch;
      state = "quoted";
    } else if (ch !== '"' && state !== "closed") {
      field += ch;
      state = "plain";
    } else {
      throw new Error(`${ch} cannot come here, after ${JSON.stringify(field)}`);
    }
  }
  if (state === "quoted") throw new Error(`the quote before ${JSON.stringify(field)} is never closed`);
  return [...done, field];
}
```

The state *closed* is the one that people forget. After a second quote inside a quoted field, the reader does not know yet whether the field is over or whether half of a doubled quote has gone by. The next character decides. So `"Pea ""Alderman""",240` has two fields, the first of them `Pea "Alderman"`. The end of the line is an event as well: in *quoted*, it means that a quote was never closed.

**7. The glaze kiln.** One state, one new row, one changed row.

### Python
```python
GLAZE_KILN = NestedMachine(
    inside={**KILN.inside, "holding": "firing"},
    rows={**KILN.rows, ("soaking", "time up"): "holding", ("holding", "held"): "cooling"},
    while_in=KILN.while_in,
)
```

### TypeScript
```typescript
const GLAZE_KILN = new NestedMachine(
  { ...KILN.inside, holding: "firing" },
  { ...KILN.rows, soaking: { "time up": "holding" }, holding: { held: "cooling" } },
  KILN.whileIn,
);
```

*Holding* lies inside *firing*, so it can be stopped, it goes to *fault* when the thermometer breaks, the power stays on and the door stays locked. Nobody had to say so. Written flat, the table grows from fourteen rows to seventeen, and two of the three new ones are those that are easily forgotten. The controller needs a new target temperature and a new event, *held*, after sixty minutes.

**8. The silent gate.** *Closing* gets a limit of ninety seconds, about twice the usual forty, and an event *stuck* that the clock sends. It leads to a new state of the gate, *jammed*. Nobody may treat *jammed* as shut, and thanks to `all_is_closed`, which asks for *shut*, nobody does: the other end stays closed without a new rule. The motor stops. The panel shows which gate it is, and offers one button, *try again*, which leads to *opening*, since a branch that is caught usually falls out when the gate opens. After a second failure it asks for a person. A switch that reports *shut* while the gate is *jammed* is believed: somebody has pulled the branch out.

**9. Schools.** Here the plants go first and the money comes last.

```text
placed      approve    accepted      staff checked the school
placed      cancel     cancelled
accepted    pack       packed
accepted    cancel     cancelled     nothing has been paid, so nothing goes back
packed      send       sent          the invoice goes out
sent        pay        settled
sent        remind     sent          the clock, after thirty days
```

*Paid* in the nursery's table meant two things, "we have the money" and "we may pack". They came at the same moment, so one word was enough. Schools take them apart. The rows from packing to sending are the same, and it is tempting to share them. Better share the *function* and give it the table as an argument: the two kinds of order will grow apart, and each of the two tables should be readable without the other.

**10. The party moves.** The fire service said yes to a question, and the question was about Saturday. So a reply has to say which question it answers. Give each version of the application a number, let each reply carry it, and let `standing` count only the replies to the present one. The old ones stay visible, so the clerk can telephone and ask "does that still hold for Sunday?" instead of starting again. Correcting a spelling mistake in the street's name should not make a new version, and only a person can tell the two kinds of change apart. So let her tick a box: *this needs to be asked again*.

**11. A shelf for tests.** `OrderStore` promises two things: `load` returns the order as it was last saved, and `save` goes through only if nobody has changed the order since. Keep both, and leave out the database.

### Python
```python
class Shelf:
    """The store's two promises, kept in memory, for tests."""

    def __init__(self, *orders):
        self._orders = {order.number: order for order in orders}

    def load(self, number):
        return self._orders[number]

    def save(self, after, event, now, deeds=()):
        if self._orders[after.number].version != after.version - 1:
            return False
        self._orders[after.number] = after
        return True
```

### TypeScript
```typescript
class Shelf {
  // The store's two promises, kept in memory, for tests.
  private readonly orders = new Map<string, Snapshot>();

  constructor(...orders: Snapshot[]) {
    for (const order of orders) this.orders.set(order.number, order);
  }

  load(number: string): Snapshot {
    const order = this.orders.get(number);
    if (order === undefined) throw new Error(`no order ${number}`);
    return order;
  }

  save(after: Snapshot): boolean {
    if (this.load(after.number).version !== after.version - 1) return false;
    this.orders.set(after.number, after);
    return true;
  }
}
```

Load the order twice, let one copy be paid and the other expire, and save both. The first save returns true and the second false, whichever comes first. Run the same test against `OrderStore`, because the shelf is only useful as long as the two behave alike.

**12. The single lane.** The situation is two lights and the number of cars from each side that are still in the lane.

### Python
```python
@dataclass(frozen=True)
class Roadworks:
    """One lane with a light at each end, and the cars that are in the lane now."""

    north: str = "red"
    south: str = "red"
    from_north: int = 0
    from_south: int = 0


def road_moves(may_turn_green, room=3):
    def moves(road):
        for end, other in (("north", "south"), ("south", "north")):
            light, cars = getattr(road, end), getattr(road, f"from_{end}")
            if light == "green":
                yield f"{end} turns red", replace(road, **{end: "red"})
                if road.from_north + road.from_south < room:
                    yield f"a car enters from the {end}", replace(road, **{f"from_{end}": cars + 1})
            elif may_turn_green(getattr(road, other), getattr(road, f"from_{other}")):
                yield f"{end} turns green", replace(road, **{end: "green"})
            if cars:
                yield f"a car from the {end} leaves", replace(road, **{f"from_{end}": cars - 1})
    return moves


def nose_to_nose(road):
    return road.from_north > 0 and road.from_south > 0


def other_is_red(light, cars):
    return light == "red"


def lane_is_clear(light, cars):
    return light == "red" and cars == 0
```

### TypeScript
```typescript
type Colour = "red" | "green";
type Roadworks = Readonly<{ north: Colour; south: Colour; fromNorth: number; fromSouth: number }>;

function roadMoves(mayTurnGreen: (light: Colour, cars: number) => boolean, room = 3): Moves<Roadworks> {
  return function* (road) {
    const ends = [["north", "fromNorth", "south", "fromSouth"], ["south", "fromSouth", "north", "fromNorth"]] as const;
    for (const [end, cars, other, otherCars] of ends) {
      if (road[end] === "green") {
        yield [`${end} turns red`, { ...road, [end]: "red" }];
        if (road.fromNorth + road.fromSouth < room) {
          yield [`a car enters from the ${end}`, { ...road, [cars]: road[cars] + 1 }];
        }
      } else if (mayTurnGreen(road[other], road[otherCars])) {
        yield [`${end} turns green`, { ...road, [end]: "green" }];
      }
      if (road[cars] > 0) yield [`a car from the ${end} leaves`, { ...road, [cars]: road[cars] - 1 }];
    }
  };
}

const noseToNose = (road: Roadworks): boolean => road.fromNorth > 0 && road.fromSouth > 0;
const otherIsRed = (light: Colour): boolean => light === "red";
const laneIsClear = (light: Colour, cars: number): boolean => light === "red" && cars === 0;
```

With `other_is_red`, the program finds thirty situations, nine of them with cars nose to nose, and shows how to get there:

```text
north turns green, a car enters from the north, north turns red,
south turns green, a car enters from the south
```

The engineer checked the light, and what matters is the lane. "Red" says that no more cars may enter, and not that those inside have left. With `lane_is_clear` there are fifteen situations and no danger. Real roadworks cannot always count cars, and they put a time in its place: both lights stay red for as long as the slowest car needs. That is a guess about a fact, where a sensor would report it. If you use one, be generous, and think of the cyclist going uphill.

## Summary

When what an object may do depends on what has already happened, give it one field with a named state instead of a flag per step. Write the states down as a table of *from, event, to* that the business can read, push every change through one function that consults it, and keep a history of every move. The gaps in the table are the questions to ask.

Tables leave out three things. Guards are extra conditions on a move. Deeds are work done because of a move. Time is an event too, passed in from outside. An alarm says where to look, and never what to do.

Before adding a state, draw the grid. If every combination with the present states makes sense, it is a second fact and gets its own field. If it can be worked out, work it out. If it is about a box or a stay and not about the order, it belongs there. States that share their rows want a state around them. And where things arrive in any order, store the facts and compute the standing, until somebody makes a promise.

Save on the condition that the version is the one you read, since an order can come back to a state that it has left. Save the deeds together with the move, give each a name, and the power may fail where it likes.

Let a program visit every situation. Ask it whether something bad can ever happen, and whether something good always still can. Then ask the owner which sentences must always hold, and check those as well. And measure how long orders have been where they are now: a state that nobody leaves, or that the same order enters four times, looks quite normal from every other side.
