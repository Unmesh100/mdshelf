# 09. Selling the Last Seat

A theatre puts 2,000 seats on sale at noon, and 100,000 people are waiting. This is a small amount of data with a great deal of competition for it, which makes it a good lesson in correctness.

The whole house fits in a few hundred kilobytes. The difficulty is that thousands of people want the same rows in the same second, that the money moves through a service you do not control, and that 99 people in 100 will leave without a ticket and must be told so quickly and fairly.

## Questions to ask first

Chapter 1, Asking Better Questions, turns a one-line prompt into numbers and rules. These are the answers the rest of this chapter assumes:

| Question | Answer assumed | What it changes |
| --- | --- | --- |
| Numbered seats or standing? | Numbered, picked on a map or as "best available" | Competition is for individual seats |
| Tickets per buyer? | At most six per account | Bounds a hold and stops hoarding |
| Time to pay? | Five minutes from choosing | Sets the length of a hold |
| How do people pay? | By card, through a provider that can authorise and capture separately | Decides how a late payment is settled |
| What is fair? | Everyone present before noon has an equal chance; after noon, first come, first served; extra tabs gain nothing | Shapes the waiting room |
| Seats held back? | 40 house seats and 12 wheelchair spaces | The model needs a way to take seats off sale |

Refunds and resale are out of scope, and ticket emails are queued work, as in Chapter 5, Work That Can Wait. The house has 50 rows of 40 seats across the stalls, circle and balcony. Prices, such as £85 in the stalls, are illustrative.

## What has to be true

- A seat is never sold twice.
- Someone choosing a seat has a few minutes to pay without losing it.
- Seats that are not paid for go back on sale.
- People are treated fairly, and the site stays up.

Two thousand rows would fit in a spreadsheet. All the difficulty is in the first requirement and the last. Attaching numbers to the qualities makes them testable:

| Quality | Target |
| --- | --- |
| Correctness | No seat sold twice; nobody charged without a seat; checked by an audit after every on-sale |
| Speed of a hold | A yes or no within 300 ms for 99% of attempts during the rush |
| Crowd | The waiting room copes with 300,000 people without touching the database |
| Durability | A confirmed sale survives the loss of any one machine |
| Recovery | If the database leader fails, selling resumes within 30 seconds and no hold is lost |

This system trades availability for correctness: better to stop selling for 30 seconds than to sell one seat to two families.

## Rough numbers

The method is that of Chapter 2, Rough Numbers. The figures are illustrative; their shape is the point.

| Quantity | Working | Result |
| --- | --- | --- |
| Orders that can succeed | 2,000 seats ÷ 2.5 seats per order | About 800 |
| Share of the crowd served | 800 ÷ 100,000 | Under 1% |
| Page loads if everyone refreshes every 3 s | 100,000 ÷ 3, at 60 KB each | 33,000 a second, 2 GB a second |
| Admission rate | 1,000 people in checkout ÷ 4 minutes each | 250 a minute |
| Hold attempts | 250 a minute × 3 attempts ÷ 60 | About 13 a second |
| Seats sold | 250 a minute × 60% who buy × 2.5 seats | 375 a minute: sold out in 5 to 6 minutes |
| All the seat rows | 2,000 × 100 bytes | 200 KB |

Three conclusions shape the design. The writes are tiny: thirteen conditional updates a second is nothing for any database, so splitting it would add risk for no gain. The reads are huge and come from people who will not buy, so the crowd must be kept away from anything that does real work. And the product is mostly a way of saying "no": the 99% need an honest place in line and a prompt "sold out" at the end.

The admission rate is Little's law from Chapter 2: people inside equal the arrival rate times how long each stays. Four minutes per buyer and 1,000 choosing at once gives 250 a minute. Admit 10,000 instead and ten people reach for every seat, so nearly every hold fails.

Even the hottest seats are fine. If 150 people click the middle of row A in the first two seconds, each conditional update holds a row lock for well under a millisecond, so all 150 finish within a fraction of a second.

## The API

Calls split into those the crowd may make as often as it likes, which are cached at the edge, and those only admitted buyers may make, which reach the database.

| Call | Who | What it does |
| --- | --- | --- |
| `GET /shows/{show}/layout` | Anyone | Seat positions and prices; cached for a day |
| `GET /shows/{show}/availability` | Anyone | Unavailable seats with a version number; rebuilt every second |
| `POST /shows/{show}/line` | Verified accounts | Join the waiting room; joining twice keeps the same place |
| `GET /shows/{show}/line` | People in the line | Position, and a signed pass once admitted |
| `POST /shows/{show}/holds` | Buyers with a pass | Hold given seats, or "best available, n together" |
| `POST /orders` | Buyers with a pass | Pay for held seats, with an idempotency key |
| `POST /payments/events` | The payment provider | Reports authorisations, captures and voids |

A hold and its two possible answers:

```text
POST /shows/S1/holds          Pass: S1|acct-4471|1767269700|9f2c41...
{"seats": [10412, 10413, 10414, 10415]}

200 OK        {"held": [10412, 10413, 10414, 10415], "held_until": "12:06:10"}
409 Conflict  {"taken": [10413], "availability_version": 1834}
```

The conflict names the lost seats, so the browser can grey them out, and a browser showing map version 1,829 learns it is five seconds behind. The *idempotency key* is a random identifier the browser makes once per attempt to pay and repeats on retries (Chapter 7, When Things Fail); it also becomes the order's id.

## The data model

### A seat has three states

![A seat goes from free to held to sold, and back to free if the hold runs out](seat-states.svg)
<p align="center">Figure 1: The life of one seat</p>

A seat is free, held by one account until a deadline, or sold. A hold whose deadline has passed is the same as free, so nothing needs to happen for it to become free again. The hold is written on the seat's own row, and orders get a table of their own:

```python
import sqlite3

BOX_OFFICE = """
create table if not exists seats (
    id         integer primary key,
    show_id    text    not null,
    row_label  text    not null,
    number     integer not null,           -- position in the row, from 1
    sold       integer not null default 0, -- 1 once paid for, or taken off sale
    holder     text,                       -- the account holding, or owning, the seat
    held_until integer,                    -- unix seconds; the hold counts while now < held_until
    order_id   text,
    unique (show_id, row_label, number)
);
create index if not exists seats_by_holder on seats (show_id, holder);
create table if not exists orders (
    id      text    primary key,           -- the idempotency key the browser chose
    show_id text    not null,
    buyer   text    not null,
    seats   text    not null,              -- seat ids, comma separated
    amount  integer not null check (amount > 0),   -- in pence
    state   text    not null default 'started' check (state in
            ('started', 'authorised', 'sold', 'captured', 'declined', 'lost', 'voided')),
    auth    text,                          -- the payment provider's reference
    created integer not null
);
create index if not exists orders_by_state on orders (state, created);
"""


def open_box_office(path=":memory:"):
    db = sqlite3.connect(path, timeout=10)
    db.executescript(BOX_OFFICE)
    return db
```

The seat's row is the one place that answers "whose is this seat?": `holder` and `held_until` are the hold, `sold` and `order_id` the sale. The `unique` constraint stops a seat being loaded twice, which no code could protect against. House seats and wheelchair spaces are sold to the house before noon, with `order_id` set to `'house'`, so every check that refuses sold seats refuses them too.

A separate `holds` table would keep a history, but deciding who wins would then need a unique constraint that ignores expired holds, or a clean-up before every insert. On the seat row, the decision is one conditional update; a history, if wanted, can go to a log afterwards.

## The high-level design

![Browsers reach an edge cache for static pages and the seat map, a waiting room for their place, and checkout for holds and orders; checkout writes to the database leader, which copies to a standby and a read copy; a map builder turns the read copy into a snapshot every second; checkout and a recovery worker talk to the card provider](09-architecture.svg)
<p align="center">Figure 2: The crowd stays at the edge and in the waiting room; only admitted buyers reach checkout and the database</p>

Follow one buyer through Figure 2. At 11:40 she opens the event page, which, with the seat layout and availability map, comes from an *edge cache*: servers near her that keep copies of files and answer without asking the theatre. She joins the *waiting room*. At noon it shuffles everyone who came early; she is 31,207th. At 12:02 she is admitted with a *pass*, a short signed token naming the show, her account and an expiry time.

Her browser now calls *checkout*, a set of identical stateless servers, which checks the pass's signature and holds her four seats in one transaction on the *database leader*. The leader waits for a *standby* to confirm each change, so a confirmed hold survives losing either machine, and also feeds a *read copy*, from which a *map builder* makes a fresh availability snapshot every second.

She pays. Checkout asks the card provider to authorise the payment, marks her seats sold, then captures the money. If anything stops halfway, the order's state records how far it got, and a *recovery worker* finishes the job. Once the money is captured, her tickets are queued for email.

## Deep dive 1: one seat, many hands

The dangerous moment is moving from *free* to *held*. If the code reads the seat, sees that it is free and then writes, two buyers can both read before either one writes. Do the check and the change in one statement, and let the database decide who was first.

### Python
```python
HOLD_SECONDS = 300

def hold_seat(db, seat, buyer, now):
    with db:
        changed = db.execute(
            """UPDATE seats SET holder = ?, held_until = ?
               WHERE id = ? AND sold = 0
                 AND (holder IS NULL OR held_until <= ? OR holder = ?)""",
            (buyer, now + HOLD_SECONDS, seat, now, buyer),
        ).rowcount
    return changed == 1

def sell_seat(db, seat, buyer, now):
    with db:
        changed = db.execute(
            "UPDATE seats SET sold = 1 WHERE id = ? AND sold = 0 AND holder = ? AND held_until > ?",
            (seat, buyer, now),
        ).rowcount
    return changed == 1
```

The `WHERE` clause of `hold_seat` refuses sold seats, then allows three cases: nobody has held the seat, a previous hold has run out, or this buyer is renewing. `rowcount` then says whether the buyer won. `sell_seat` is the strict partner: it sells only to the current holder, inside their time.

Chapter 3, Choosing Where Data Lives, showed the *lost update* on a stock count. A seat is the same race with a name attached. Ann and Ben click seat A20 at 12:00:01:

| Step | Read, then write | One conditional update |
| --- | --- | --- |
| 1 | Ann reads A20: free | Ann's update locks the row and writes Ann |
| 2 | Ben reads A20: free | Ben's update waits for the lock |
| 3 | Ann writes Ann | Ann commits |
| 4 | Ben writes Ben over Ann | Ben's update re-checks its condition: Ann holds it, so no row matches |
| 5 | Both are told "held" | Only Ann is told "held" |

Step 4 on the right is the important one. When an update meets a row locked by another transaction, PostgreSQL and MySQL wait, then re-evaluate the `WHERE` clause against the row as the other transaction left it, so the conditional update is correct at the usual *read committed* isolation level. SQLite gets there by admitting one writer at a time. In this chapter's tests, sixteen threads race for one seat through separate connections, twenty times over, and every round has exactly one winner.

| Approach | Good | Bad |
| --- | --- | --- |
| Conditional update | One round trip; no lock held while the buyer thinks | The condition must say everything |
| `SELECT ... FOR UPDATE`, then decide in code | Room for complicated rules | Lock held across round trips; fixed lock order needed |
| Optimistic version check | No locks | Most attempts fail and retry under heavy competition |
| Expiring lock in a key-value store | Takes load off the database | Two systems that can disagree; a lock expiring mid-pause admits two writers |
| One process per show decides everything | No races at all | A single point of failure to rebuild after a crash |

The conditional update wins because the database already holds the answer. A separate lock store would protect 13 writes a second that need no protecting, and add a second place to be wrong.

### The clock

Expired holds need no clean-up job. An old hold simply stops counting, because its time is compared with the clock whenever somebody asks.

A checkout server with a fast clock may let Ben take A20 two seconds early. That is unfair but never a double sale: every statement checks the holder, so Ann's later purchase finds Ben's name and fails. Take `now` from the database to remove the unfairness, and show buyers a countdown about 30 seconds shorter than the real hold, so a last-second "Pay" still arrives in time. A sweep of lapsed holds can send "your seats were released" emails; if it stops, nothing breaks.

## Deep dive 2: a family of four

A family wants four seats together. If they hold them one at a time and the third fails, they are left with two seats they do not want, out of everyone else's reach for five minutes. They need all four or none.

```python
MAX_SEATS = 6


class SeatsTaken(Exception):
    """Raised inside a transaction to undo it. Carries the seats that were not free."""

    def __init__(self, seats):
        super().__init__(f"not free: {seats}")
        self.seats = seats


class TooManySeats(ValueError):
    pass


def hold_seats(db, show, seats, buyer, now):
    """Hold every seat in the list for the buyer, or none of them.
    Returns [] on success, or the seats that were not free."""
    seats = sorted(set(seats))                       # everyone takes seats in the same order
    if not seats:
        raise ValueError("no seats asked for")
    if len(seats) > MAX_SEATS:
        raise TooManySeats(f"at most {MAX_SEATS} seats per account")
    try:
        with db:                                     # one transaction: all the changes, or none
            taken = [seat for seat in seats if db.execute(
                """UPDATE seats SET holder = ?, held_until = ?
                   WHERE id = ? AND show_id = ? AND sold = 0
                     AND (holder IS NULL OR held_until <= ? OR holder = ?)""",
                (buyer, now + HOLD_SECONDS, seat, show, now, buyer)).rowcount != 1]
            if taken:
                raise SeatsTaken(taken)
            (mine,) = db.execute(
                """SELECT count(*) FROM seats WHERE show_id = ? AND holder = ?
                     AND (sold = 1 OR held_until > ?)""", (show, buyer, now)).fetchone()
            if mine > MAX_SEATS:
                raise TooManySeats(f"at most {MAX_SEATS} seats per account")
    except SeatsTaken as refused:
        return refused.seats
    return []
```

Every seat gets the same conditional update as `hold_seat`, inside one transaction. If any changes nothing, `SeatsTaken` is raised, which rolls the transaction back, and the lost seats are returned. If Ann holds A12 and Ben asks for A12 to A14, A13 and A14 are held for microseconds inside a transaction nobody else can see, then undone, and Ben is told `[A12]`.

The seats are sorted first. Two families locking overlapping seats in different orders could each wait for the other for ever, a *deadlock*; in one shared order, one simply waits.

The six-seat limit is counted after the updates, so it includes seats just held and seats already bought. SQLite's single writer makes that count exact. With row locks, two tabs of one account could each hold four and each count only its own, so lock the account's row with `SELECT ... FOR UPDATE` first.

## Deep dive 3: best available, side by side

Many buyers press "best available, four together". A common policy is the best row with room, then the block nearest the middle of that row. The box office adds one rule: do not strand a single empty seat beside the group, because lone seats rarely sell.

```python
def best_block(row, n):
    """Where to seat n people side by side. row[i] is True if seat i is free.
    Returns the index of the first seat, or None. Prefers a block that leaves no
    single free seat stranded beside it, then the block nearest the middle."""
    centre = (len(row) - 1) / 2
    best, best_key = None, None
    i = 0
    while i < len(row):
        if not row[i]:
            i += 1
            continue
        run_start = i
        while i < len(row) and row[i]:
            i += 1
        run_end = i                                  # row[run_start:run_end] are all free
        for start in range(run_start, run_end - n + 1):
            stranded = (start - run_start == 1) + (run_end - (start + n) == 1)
            key = (stranded, abs(start + (n - 1) / 2 - centre), start)
            if best_key is None or key < best_key:
                best, best_key = start, key
    return best
```

The function walks the row once, finding each *run* of consecutive free seats. Every start inside a run that fits the group is scored by a tuple: stranded seats (one for each end of the run left with exactly one seat), distance from the middle, and position. Tuples compare element by element, so stranding is avoided first and the middle preferred next. Trace a twelve-seat row, X taken, for three people:

```text
index:  0  1  2  3  4  5  6  7  8  9  10 11
seat:   .  .  X  X  .  .  .  .  .  X  .  .
```

The middle is 5.5, and only the run 4–8 fits three:

| Start | Seats | Left over | Stranded | Distance | Key |
| --- | --- | --- | --- | --- | --- |
| 4 | 4–6 | 0 left, 2 right | 0 | 0.5 | (0, 0.5, 4) |
| 5 | 5–7 | 1 left, 1 right | 2 | 0.5 | (2, 0.5, 5) |
| 6 | 6–8 | 2 left, 0 right | 0 | 1.5 | (0, 1.5, 6) |

Starts 4 and 5 are equally central, but 5 strands seats 4 and 8, so 4 wins. Checkout runs this over each row of the one-second snapshot in the theatre's order of preference, holds the first block found with `hold_seats`, and if it loses the race, reads again, up to three times.

Because the policy is one tuple, its costs are visible. Centring can waste seats: in rows of ten, a group of four lands in seats 4 to 7, leaving three each side, where packing from one end would fit two groups. With rows of 40 and mixed group sizes the loss is small, and replaying a day of requests measures it. Rows split by an aisle count as two rows.

## Deep dive 4: the payment that arrives late

A buyer pays at 4 minutes and 59 seconds, and the confirmation arrives at 5 minutes and 2 seconds. By then the seat may belong to someone else.

One answer is to *authorise* the card first, then mark the seat as sold, and only then *capture* the money. If the seat has gone, cancel the authorisation and nothing has been charged. It also helps to extend the hold when payment begins.

An authorisation sets money aside without taking it; a capture takes it; a *void* cancels the authorisation. The irreversible step then happens only once the seat is certainly ours to sell.

![Two timelines. Above, the buyer starts paying at 4:50, the hold is stretched to 7:50, and authorise, sell and capture all finish inside it. Below, the hold ends at 5:00, another buyer takes the seat at 5:01, the late authorisation finds the seat gone and is voided](09-hold-timeline.svg)
<p align="center">Figure 3: Stretching the hold when payment starts turns most late payments into sales</p>

In Figure 3's upper timeline the hold is stretched when the buyer presses "Pay", so the sale completes. In the lower one, another buyer takes the seat at 5:01, and the authorisation at 5:02 is voided.

### An order is a small state machine

Each step can fail, be interrupted, or be reported twice, since the browser and the provider's notification often arrive together. So the order has an explicit state, recorded at every change, and running the code again from any state is safe.

![Order states: started goes to authorised or declined; authorised goes to sold or lost; sold goes to captured; lost goes to voided. Captured, declined and voided are final](09-order-states.svg)
<p align="center">Figure 4: Every order ends captured, declined or voided, and each arrow is taken once</p>

A stand-in for the payment provider lets the code run and be tested:

```python
class ProviderError(Exception):
    pass


class FakeProvider:
    """Stands in for a card payment service with separate authorise, capture and void."""

    def __init__(self):
        self.by_key = {}       # idempotency key -> reference
        self.state = {}        # reference -> 'authorised', 'captured' or 'voided'
        self.amount = {}
        self.declined = set()  # keys whose card will be refused

    def authorise(self, key, amount):
        if key in self.declined:
            return None
        if key not in self.by_key:
            ref = f"auth-{len(self.by_key) + 1}"
            self.by_key[key], self.state[ref], self.amount[ref] = ref, "authorised", amount
        return self.by_key[key]

    def capture(self, ref):
        if self.state[ref] == "voided":
            raise ProviderError("cannot capture a voided payment")
        self.state[ref] = "captured"                 # capturing twice charges once

    def void(self, ref):
        if self.state[ref] == "captured":
            raise ProviderError("cannot void a captured payment")
        self.state[ref] = "voided"
```

Like a good real provider, it treats repeated requests as one. The tests also wrap it in a version that fails, or loses replies, at random.

```python
PAYMENT_SECONDS = 180


def start_order(db, key, show, seats, buyer, amount, now):
    """Record the buyer's intent to pay, once per key, and stretch their hold
    so that a payment begun in time can finish in time."""
    seats = sorted(set(seats))
    with db:
        new = db.execute(
            """INSERT OR IGNORE INTO orders (id, show_id, buyer, seats, amount, created)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (key, show, buyer, ",".join(map(str, seats)), amount, now)).rowcount
        if new:
            db.executemany(
                """UPDATE seats SET held_until = max(held_until, ?)
                   WHERE id = ? AND holder = ? AND sold = 0 AND held_until > ?""",
                [(now + PAYMENT_SECONDS, seat, buyer, now) for seat in seats])


def settle_seats(db, key, now):
    """For an authorised order, decide once: it gets all its seats ('sold') or none ('lost')."""
    with db:
        if db.execute("UPDATE orders SET state = 'sold' WHERE id = ? AND state = 'authorised'",
                      (key,)).rowcount != 1:
            return                                   # someone else has already decided
        buyer, seat_list = db.execute(
            "SELECT buyer, seats FROM orders WHERE id = ?", (key,)).fetchone()
        seats = [int(seat) for seat in seat_list.split(",")]
        db.execute("SAVEPOINT seats")
        got = sum(db.execute(
            """UPDATE seats SET sold = 1, holder = ?, order_id = ?
               WHERE id = ? AND sold = 0
                 AND (holder IS NULL OR held_until <= ? OR holder = ?)""",
            (buyer, key, seat, now, buyer)).rowcount for seat in seats)
        if got != len(seats):
            db.execute("ROLLBACK TO seats")          # undo the seats, keep the order row locked
            db.execute("UPDATE orders SET state = 'lost' WHERE id = ?", (key,))
        db.execute("RELEASE seats")


def advance(db, provider, key, now):
    """Move one order as far forward as it can go. Safe to call again, from anywhere."""
    while True:
        state, amount, auth = db.execute(
            "SELECT state, amount, auth FROM orders WHERE id = ?", (key,)).fetchone()
        if state == "started":
            auth = provider.authorise(key, amount)   # a repeated key is the same request
            with db:
                db.execute("UPDATE orders SET state = ?, auth = ? WHERE id = ? AND state = 'started'",
                           ("authorised" if auth else "declined", auth, key))
        elif state == "authorised":
            settle_seats(db, key, now)
        elif state == "sold":
            provider.capture(auth)
            with db:
                db.execute("UPDATE orders SET state = 'captured' WHERE id = ? AND state = 'sold'", (key,))
        elif state == "lost":
            provider.void(auth)
            with db:
                db.execute("UPDATE orders SET state = 'voided' WHERE id = ? AND state = 'lost'", (key,))
        else:
            return state                             # captured, declined or voided: finished


def recover(db, provider, now, older_than=60):
    """Push on every order left unfinished by a crash, a timeout or a lost message."""
    keys = [key for (key,) in db.execute(
        """SELECT id FROM orders WHERE state IN ('started', 'authorised', 'sold', 'lost')
             AND created <= ?""", (now - older_than,))]
    for key in keys:
        try:
            advance(db, provider, key, now)
        except ProviderError:
            pass                                     # still failing: try again next round
    return len(keys)
```

`start_order` uses the idempotency key as the order's id, so `INSERT OR IGNORE` turns a retry into a no-op. Only a new order stretches the hold, and only where the buyer's hold is still live.

`settle_seats` must decide exactly once, even when two workers run it together. Its first statement moves the order from authorised to sold only if it is still authorised, which also locks the order's row; a second worker finds nothing to change and returns. The winner then tries every seat. A *savepoint* marks a point inside a transaction that can be rolled back to without abandoning it: if any seat fails, `ROLLBACK TO seats` undoes the seats and the order becomes lost instead. Its seat condition is kinder than `sell_seat`'s: a buyer whose hold lapsed at 5:00 but whose money arrived at 5:02 still gets the seat if nobody took it meanwhile.

`advance` loops: read the state, do what it needs, record the next state only if nothing changed meanwhile, until a final state. The browser, the provider's notification and `recover`, run every 30 seconds, can all call it, in any order. Where can a crash land?

| Crash after | Left in | Recovery | Customer sees |
| --- | --- | --- | --- |
| The provider authorised, before we recorded it | started | Authorises again: same key, same reference | Nothing |
| Seats sold | sold | Captures, then queues the tickets | Tickets a minute late |
| The provider captured, before we recorded it | sold | Captures again: no second charge | Nothing |
| Seats lost | lost | Voids | The pending amount disappears |

Capture happens only from sold, which is committed with the seats, so nobody pays for a missing seat. The tests run 150 random on-sales with a provider that fails or loses replies up to 30% of the time; afterwards every order is final, every captured order owns exactly its seats, and the money taken equals the money owed.

## Deep dive 5: a hundred thousand people at noon

The database can settle a few thousand of these contests per second. It cannot serve a hundred thousand people who are refreshing a page. Keep the crowd away from it:

1. Send visitors to a waiting room, which is a light page that needs no database.
2. Give everyone who arrives before noon a random place, so that a fast connection is not an advantage.
3. Admit people at a rate the checkout can handle.
4. Give each admitted person a signed pass that expires.

![People who join before noon wait unordered; at noon they are shuffled into the line; people who join after noon go to the end in arrival order; the front of the line is admitted at 250 a minute](09-waiting-room.svg)
<p align="center">Figure 5: Arriving at 11:02 is no better than arriving at 11:59, but arriving at 12:01 puts you behind both</p>

Why random? Rewarding arrival at 11:02 makes the queue start earlier every year, and ordering by arrival at the stroke of noon rewards the fastest connection or a script. After noon the line is real, so latecomers join the end in order.

```python
import hashlib
import hmac
import random


class WaitingRoom:
    """The line for one on-sale. Everyone who joins before opening gets a random place;
    after that, it is first come, first served. Joining twice changes nothing."""

    def __init__(self, opens_at, seed=None):
        self.opens_at = opens_at
        self.rng = random.Random(seed)
        self.joined = set()
        self.early = []          # joined before opening, not yet placed
        self.line = []           # accounts in the order they will be let in
        self.place = {}          # account -> index in line
        self.admitted = 0        # line[:admitted] may buy now

    def _open_if_due(self, now):
        if now >= self.opens_at and self.early:
            self.rng.shuffle(self.early)             # arriving at 11:02 beats nobody who came by noon
            for account in self.early:
                self.place[account] = len(self.line)
                self.line.append(account)
            self.early = []

    def join(self, account, now):
        self._open_if_due(now)
        if account in self.joined:
            return
        self.joined.add(account)
        if now < self.opens_at:
            self.early.append(account)
        else:
            self.place[account] = len(self.line)
            self.line.append(account)

    def admit(self, count, now):
        """Let the next `count` people through. Returns how many were let in."""
        self._open_if_due(now)
        before = self.admitted
        self.admitted = min(len(self.line), self.admitted + count)
        return self.admitted - before

    def position(self, account, now):
        """0 if the account may buy now, k if it is k-th in the line, None if it has no place yet."""
        self._open_if_due(now)
        if account not in self.place:
            return None
        return max(0, self.place[account] - self.admitted + 1)


def make_pass(secret, show, account, expires):
    """A pass the checkout can check without asking anyone: show, account, expiry, signature."""
    if "|" in show or "|" in account:
        raise ValueError("'|' is not allowed in a show or account id")
    body = f"{show}|{account}|{expires}"
    return body + "|" + hmac.new(secret, body.encode(), hashlib.sha256).hexdigest()[:32]


def check_pass(secret, token, show, now):
    """The account the pass belongs to, or None if it is forged, for another show, or expired."""
    parts = token.split("|")
    if len(parts) != 4:
        return None
    pass_show, account, expires, signature = parts
    expected = hmac.new(secret, f"{pass_show}|{account}|{expires}".encode(),
                        hashlib.sha256).hexdigest()[:32]
    if not hmac.compare_digest(signature, expected):
        return None
    if pass_show != show or not expires.isdigit() or int(expires) <= now:
        return None
    return account
```

The first call at or after opening shuffles the early joiners to the front; later joiners are appended. `joined` is a set of accounts, so a refresh or a second tab changes nothing. `admit` moves one counter, and `position` returns 0 for "go ahead". Across 20,000 shuffles of five early arrivals in the tests, each comes first between 18.5% and 21.5% of the time.

The pass lets checkout trust an admission without a network call. Its *signature* is an HMAC, a keyed hash only a holder of the secret can produce, so changing one character of the account or expiry breaks it. `hmac.compare_digest` takes the same time wherever the first difference is, so timing replies reveals nothing.

### How fast to admit

A better rule than a fixed 250 a minute watches checkout and the seats:

$$\text{admit now} = \min\big(\text{target in checkout} - \text{in checkout now},\ \tfrac{\text{free seats}}{2.5} \times 1.5\big)$$

The first term means slow payments slow admission, instead of piling buyers onto a struggling provider. The second stops admitting when little is left: 40 free seats need about 24 more people, not 1,000. While holds are live, seats may return, so say so; once nothing is free or held, tell everyone still waiting at once.

### Bots, tabs and fairness

One person opens 200 browser tabs. What do you count to stop them holding half of the theatre? Count accounts: one place, one pass and six seats per account, however many tabs. Network addresses are a poor key, since an office shares one (Chapter 8, Fair Use Limits). Verified phone numbers and a per-card limit make extra accounts expensive. Because `hold_seat` lets a buyer renew, a script could renew for ever; requiring a pass, which lasts 15 minutes, for every hold caps that.

The line itself is a few megabytes, and each poll a dictionary lookup, so one process answers 6,700 polls a second; keep a copy in a key-value store for restarts.

## Deep dive 6: the seat map is a hint

The seat map can be a few seconds out of date. It is a hint, and the hold is the truth. When a hold fails, show the refreshed map with an apology.

An exact map would send 33,000 views a second to the leader. A stale one costs at most a failed click, which the conflict response repairs. And the snapshot is cheap: one bit per seat is 250 bytes, rebuilt each second and served from the edge.

Use copies for the map, the event details and the queue page. Use the leader for holds and sales. Mixing these up is the classic way to sell a seat twice: checking availability on a read copy and then writing the hold to the leader is read-then-write again, with a read that may be a second old.

## Proving nothing was sold twice

After every on-sale, and nightly, audit for the impossible:

```python
def audit(db):
    """Things that must never be true. An empty list means every seat is accounted for."""
    problems = [f"seat {seat} is sold to no order" for (seat,) in db.execute(
        "SELECT id FROM seats WHERE sold = 1 AND order_id IS NULL")]
    for key, state, seat_list in db.execute("SELECT id, state, seats FROM orders"):
        owned = {seat for (seat,) in db.execute("SELECT id FROM seats WHERE order_id = ?", (key,))}
        due = {int(seat) for seat in seat_list.split(",")} if state in ("sold", "captured") else set()
        if owned != due:
            problems.append(f"order {key} ({state}) owns {sorted(owned)}, should own {sorted(due)}")
    return problems
```

A paid order must own exactly the seats it paid for, and any other order must own none. A double sale shows up as a paid order missing a seat, since each seat's single `order_id` can name only one order; a seat given away shows up as a voided order owning it. House seats pass, because their `order_id` is `'house'`. The database cannot see the provider, so also match the provider's daily report of captured payments against captured orders, by reference and amount. Test the audit by damaging a copy of the data on purpose, as this chapter's tests do; an audit that has never found anything is easy to stop trusting.

## When things go wrong at noon

| Failure | How you notice | What to do |
| --- | --- | --- |
| Database leader fails | Health checks; checkout errors | Fail over to the standby, which has every confirmed change; pause admission; afterwards extend every live hold by the outage's length in one update |
| Payment provider slow | Authorisation latency climbs | Time limits on every call (Chapter 7); stretched holds cover a few minutes; admission slows by itself as checkout fills |
| Payment provider down | Error rate | Stop admitting, keep holds for their full time, tell buyers plainly |
| Provider notification lost | Orders unfinished after a minute | The recovery worker advances them; nothing relies on notifications |
| Bot surge joins the line | Joins far above verified accounts | Only verified accounts join; limit joins per address and account |
| A bug sells outside the order flow | The audit | Fix it, contact the second buyer, add the case to the audit's tests |

The standby must be *synchronous*, confirming each change before the leader replies (Chapter 6, Splitting and Copying). A confirmed hold lost in a failover would let a second buyer take a promised seat, so a few milliseconds per write is worth paying.

## From one theatre to a ticketing platform

| Stage | Numbers | What changes |
| --- | --- | --- |
| One theatre | 2,000 seats; one big on-sale a year | One database with a synchronous standby; waiting room switched on for the big day |
| A group of 30 venues | A few on-sales at once | Same database; a waiting room per show, admission tuned per venue |
| A national platform | 500 on-sales a week; stadiums of 60,000; 2 million queued | Split the database by show, giving the biggest on-sales a machine each; waiting room as an edge service with signed places |

Two rules hold at every stage. One show's seats stay on one machine, so a group's hold remains one ordinary transaction; even a stadium's writes fit. And the crowd never reaches the database.

Standing areas have no seat ids, just a number left, so every buyer competes for one row: `UPDATE areas SET remaining = remaining - ? WHERE id = ? AND remaining >= ?`. That copes with a few thousand updates a second; beyond it, split the allowance into sub-counters, as Chapter 6 does for hot counters.

## Monitoring

| Measure | Healthy (illustrative) | Worry when |
| --- | --- | --- |
| Hold success rate | 30% to 60% in the first minute | Near 0%: map stale or too many admitted |
| Hold latency, 99th percentile | Under 50 ms | Over 300 ms: lock waits or a struggling database |
| People in checkout | Near 1,000 | Climbing: payments slow. Zero with seats free: admission stuck |
| Orders unfinished after a minute | A handful | Dozens: provider slow or recovery stopped |
| Audit problems | 0 | Any: wake someone up |

Every row but the last says "something is slow"; the last says "a promise has been broken", an incident even for one seat. Check fairness too: for people who joined before noon, the chance of buying should not depend on when they came.

## Questions an interviewer may ask you

**Why not a distributed lock per seat?**
The database already holds the answer, and a conditional update protects it in one step. A separate lock is a second system that can disagree, and one that expires during a pause lets two writers in. At 13 holds a second it would take no load worth taking.

**What if the payment provider is down at noon?**
Stop admitting, keep holds for their full time, and say so plainly; the recovery worker finishes started orders later. If the outage is long, announce a new time: a fair restart beats an unfair scramble.

**Why not split one show's seats across machines?**
The throughput is not needed, and a group's all-or-nothing hold would become a transaction across machines. Split by show instead.

**How do you know nothing was sold twice?**
By construction, because seats are sold only by a conditional update in the same transaction that marks the order sold, and each seat has one `order_id`. By checking, because the audit and the payment reconciliation run after every on-sale.

## Exercises

1. A family wants four seats together. How do you make sure they get all four or none?
2. One person opens 200 browser tabs. What do you count to stop them holding half of the theatre?
3. Buyers spend 3 minutes in checkout and you want at most 600 there at once. How many should you admit per minute? If 70% buy 2 seats each, how long does an 1,800-seat house take to sell out?

### Answers

**1.** `hold_seats` runs the conditional update for all four seats in one transaction and rolls back if any changes no row, so the family holds four or none. Sorting the ids first stops two overlapping families deadlocking. For "best available", choose the block with `best_block`, hold it the same way, and retry with a fresh map if the race is lost.

**2.** Accounts. One account gets one place, one pass and six seats, however many tabs it opens. Verified phone numbers and a per-card limit make extra accounts expensive.

**3.** 600 ÷ 3 = 200 a minute. Of those, 140 buy 2 seats: 280 seats a minute, so 1,800 seats take about 6.4 minutes, plus a tail as unpaid holds lapse.

## What to say in an interview

Lead with the shape: tiny data, intense contention, and a crowd that mostly cannot be served. Then give three decisions, each with its number. Seats are decided by conditional updates on the leader, at about 13 a second. Money moves as authorise, sell, capture, through an order state machine that is safe to rerun. The crowd of 33,000 page views a second waits at the edge, shuffled fairly and admitted at checkout's pace with signed passes.

## Summary

Selling the last seat is a correctness problem dressed as a scale problem. Decide each seat with one conditional update on the leader, and let holds lapse by comparing a deadline with the clock. Hold a group's seats in one transaction, in a fixed order, with the per-account limit checked inside it. Take money in three steps and drive each order through explicit states, so crashes, timeouts and repeated messages never charge anyone for a seat they lack. Keep the crowd at the edge, with a fair waiting room, signed passes and a seat map that is a cheap hint rather than the truth. Then check the promise: audit every on-sale, and reconcile every payment.
