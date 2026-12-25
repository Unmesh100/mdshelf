# 09. Selling the Last Seat

A theatre puts 2,000 seats on sale at noon, and 100,000 people are waiting. This is a small amount of data with a great deal of competition for it, which makes it a good lesson in correctness.

The whole house fits in a few hundred kilobytes. The difficulty is that thousands of people want the same rows in the same second, that the money moves through a service you do not control, and that 99 people in 100 will leave without a ticket and must be told so quickly and fairly.

This is the first of the book's four complete designs. Chapters 1 to 5 explained the tools one at a time. Here they are used together on one system, from the first question to the morning after.

## How to read this chapter

| Stretch | Sections | You will be able to |
| --- | --- | --- |
| The problem | Questions, promises, rough numbers, a simulated half hour | Say what the system must do, and find where a plausible estimate is wrong |
| The shape | The API, the data model, the high-level design | Write down the interface and the tables, with a reason for each index |
| Eight deep dives | From "One seat, many hands" to "Tickets that come back" | Close each race, order the steps of a payment, and run a fair line |
| Judgement | Three designs turned down, proof, abuse, privacy, access | Defend the design against good alternatives and unfriendly visitors |
| Running it | Failures, incidents, the day itself, moving, cost, growth | Rehearse the sale, recover from a failover, and say what changes at 100 times the size |
| Practice | A mock interview on another problem, questions, exercises | Explain it, and use the same tools somewhere else |

On a first reading, take "The first half hour, simulated", the data model, and deep dives 1, 2, 4 and 5. They hold the core of the design. On a second reading, add the experiments on seating and the designs that were turned down. The night before an interview, read "Rough numbers", the mock interview and the questions, and work exercises 1, 3, 6 and 8 with a pen.

The theatre, its figures and every incident here are invented. Output shown from code is real: it comes from running the listings printed in this chapter, or small variations that the text describes, on SQLite, which is built into Python. Where PostgreSQL or another product would behave differently, the text says so.

## Questions to ask first

Chapter 1, Asking Better Questions, turns a one-line prompt into numbers and rules. The prompt here was one line: "Last year the website fell over at noon. We want it not to." The box-office manager had an hour. Four of her answers changed the design.

*What went wrong last year?* "Two things. The site died at one minute past, and we expected that. What we didn't expect was that when it came back, eleven couples had tickets for the same seats as eleven other couples. I would take the site being down for an hour over making that phone call again."

*Who can sell a seat, apart from the website?* "The counter. Two people, all day, including at noon. And the phone line for wheelchair users." So the website is one of three doors into the same room, and whatever decides who has a seat must serve all three.

*When 100,000 people come for 2,000 seats, what do you want the others to feel?* She thought about it for a while. "That they had a chance. And that we didn't waste their lunch hour."

*What happens to somebody who pays and is one second too late?* "They get the seats if we still have them. If we don't, they must not be charged. Not charged and refunded. Not charged."

The rest came quickly:

| Question | Answer assumed | What it changes |
| --- | --- | --- |
| Numbered seats or standing? | Numbered, picked on a map or as "best available" | Competition is for individual seats |
| Tickets per buyer? | At most six per account | Bounds a hold and stops hoarding |
| Time to pay? | Five minutes from choosing | Sets the length of a hold |
| How do people pay? | By card, through a provider that can authorise and capture separately | Decides how a late payment is settled |
| What is fair? | Everyone present before noon has an equal chance; after noon, first come, first served; extra tabs gain nothing | Shapes the waiting room |
| Seats held back? | 40 house seats and 12 wheelchair spaces | The model needs a way to take seats off sale |

That leaves 1,948 seats on public sale. Giving a ticket back is possible until two days before the show, and is the last of the deep dives. Resale between customers is out of scope. Ticket emails are queued work, as in Chapter 5, Work That Can Wait. The house has 50 rows of 40 seats: 22 rows in the stalls at £85, 16 in the circle at £60 and 12 in the balcony at £35. Prices are illustrative, and a full house takes £130,000.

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
| Honesty | Within a minute of noon, everyone in line knows roughly how good their chance is |

This system trades availability for correctness: better to stop selling for 30 seconds than to sell one seat to two families. The manager said so herself, which is worth writing down with her name beside it, because at 12:03 on the day somebody will be tempted to decide otherwise.

The last row came from "we didn't waste their lunch hour". It looks like the softest line in the table, and it will turn out to change what the waiting page says.

## Rough numbers

The method is that of Chapter 2, Rough Numbers. The figures are illustrative; their shape is the point.

| Quantity | Working | Result |
| --- | --- | --- |
| Orders that can succeed | 1,948 seats ÷ 2.5 seats per order | 779, call it 800 |
| Share of the crowd served | 800 ÷ 100,000 | Under 1% |
| Page loads if everyone refreshes every 3 s | 100,000 ÷ 3, at 60 KB each | 33,000 a second, 2 GB a second |
| Admission rate | 1,000 people in checkout ÷ 4 minutes each | 250 a minute |
| Hold attempts | 250 a minute × 3 attempts ÷ 60 | About 13 a second |
| Seats sold | 250 a minute × 60% who buy × 2.5 seats | 375 a minute: sold out in 5 to 6 minutes |
| Signing in | Half the crowd in the last ten minutes: 50,000 ÷ 600 | 83 a second |
| All the seat rows | 2,000 × 100 bytes | 200 KB |

Three conclusions shape the design. The writes are tiny: thirteen conditional updates a second is nothing for any database, so splitting it would add risk for no gain. The reads are huge and come from people who will not buy, so the crowd must be kept away from anything that does real work. And the product is mostly a way of saying "no": the 99% need an honest place in line and a prompt "sold out" at the end.

The row about signing in is the one that teams forget. Checking a password is slow on purpose, to make guessing expensive. If one check costs 0.2 seconds of a processor core, 83 a second keep 17 cores busy, before anybody has looked at a seat. In this design it is the heaviest computation of the day. Ask people to sign in the evening before, let them stay signed in, and start the extra servers at half past eleven and not at noon.

The admission rate is Little's law from Chapter 2: people inside equal the arrival rate times how long each stays. Four minutes per buyer and 1,000 choosing at once gives 250 a minute. Admit 10,000 instead and ten people reach for every seat, so nearly every hold fails.

Even the hottest seats are fine. Suppose 150 people click the middle of row A in the first two seconds. One update wins, and keeps the row locked until its commit is safe on two machines, 2 or 3 ms. The other 149 wait for that, find that the row no longer matches, change nothing, and so have nothing to commit. All 150 have their answer within a small fraction of a second.

## The first half hour, simulated

"Sold out in 5 to 6 minutes" has a hidden assumption: that people arrive, buy and leave in a steady flow. An on-sale is anything but steady. It starts with an empty checkout and a full house and ends the other way round. Before building on the estimate, play the half hour in a simulation.

The rules come from the numbers above. Groups are 2.5 people on average. A person who is let in looks at the map for 30 to 90 seconds and then holds seats for the group. After that, 60% pay, one to four minutes later. Another 20% change their minds and press "give up" in the same time. The last 20% simply close the tab, and nobody knows until the five minutes are over. A person who cannot find enough free seats leaves. All of these are assumptions. The code takes the interesting ones as parameters.

```python
import heapq
import itertools
import random

PARTIES = {1: 12, 2: 56, 3: 10, 4: 17, 5: 2, 6: 3}      # group size: how many groups in 100, 2.5 people on average


def on_sale(let_in, seats=1948, hold=300, quiet=0.2, paying=(60, 240), seed=1, minutes=45):
    """One on-sale, second by second. `let_in(free, wanted, inside)` decides how many people to admit now.
    Returns ([(free, held, sold)] per second, [the second at which each person came in], people who found nothing)."""
    rng = random.Random(seed)
    free, held, sold = seats, 0, 0
    inside = wanted = nothing = 0                        # `wanted`: seats for people inside who are still choosing
    history, entered, events, tie = [], [], [], itertools.count()

    def later(when, what, party):
        heapq.heappush(events, (when, next(tie), what, party))

    for now in range(minutes * 60):
        while events and events[0][0] <= now:
            when, _, what, party = heapq.heappop(events)
            if what == "choose":
                wanted -= party
                if party > free:
                    nothing, inside = nothing + 1, inside - 1
                    continue
                free, held = free - party, held + party
                fate = rng.choices(("pay", "give up", "leave"), (0.6, 0.4 - quiet, quiet))[0]
                if fate == "pay":
                    later(when + rng.uniform(*paying), "pay", party)
                elif fate == "give up":
                    later(when + rng.uniform(60, 240), "give up", party)
                else:
                    later(when + hold, "lapse", party)   # the tab was closed; only the clock will tell us
            else:
                inside, held = inside - 1, held - party
                if what == "pay":
                    sold += party
                else:
                    free += party
        history.append((free, held, sold))
        for _ in range(let_in(free, wanted, inside)):
            party = rng.choices(list(PARTIES), PARTIES.values())[0]
            inside, wanted = inside + 1, wanted + party
            entered.append(now)
            later(now + rng.uniform(30, 90), "choose", party)
    return history, entered, nothing


def seconds_until_sold(history, share):
    """The first second at which this share of the house has been paid for, or None."""
    house = sum(history[0])
    return next((t for t, (_, _, sold) in enumerate(history) if sold >= share * house), None)
```

The simulation leaves the admission rule open, because that is what we want to compare. Here are three. The first is the estimate as it stands. The second looks sensible: also take account of the seats that are left, with half as many people again, since some will not buy.

```python
def up_to_target(free, wanted, inside):
    return max(0, 1000 - inside)


def by_free_seats(free, wanted, inside):
    return max(0, min(1000 - inside, int(free / 2.5 * 1.5)))


def by_unclaimed(free, wanted, inside):
    """A seat is spoken for as soon as somebody who will want it has been let in."""
    return max(0, min(1000 - inside, int((free - wanted) / 2.5)))
```

Medians of 21 runs, seeds 1 to 21:

| Rule | People let in | Of those, found nothing | Half sold | 90% sold | 99% sold |
| --- | --- | --- | --- | --- | --- |
| Up to 1,000 in checkout | 40,748 | 38,253 | 4:19 | 11:26 | 20:50 |
| The same, limited by free seats | 4,750 | 3,424 | 4:18 | 11:33 | 22:29 |
| Limited by seats nobody inside is choosing | 1,294 | 4 | 4:29 | 13:32 | 25:56 |

The first rule is a disaster that no dashboard would show. The seats sell perfectly well. But 38,000 people are told "it's your turn", rush to the map, and find it grey. The second rule was supposed to prevent this and only makes the disaster smaller. It is evaluated every second, and every second it sees the *same* free seats: with 40 free it lets in 24 people, and one second later, before anybody has chosen, another 24. A rule that acts on a measurement must allow for the effect of what it has already done. The third rule does, and only a handful of people are let in for nothing.

![Three bands over thirty minutes. The held band fills the whole house within 90 seconds of noon while nothing is yet sold; the sold band then climbs quickly to about half at 4 minutes and flattens, reaching 90 percent at 14 minutes, while free seats reappear in small waves](09-sale.svg)
<p align="center">Figure 1: One simulated on-sale with the third rule. At a minute and a half past noon, the house is full of holds and nothing is sold</p>

Look at the left edge of Figure 1. At 12:01:30, in this run, one seat is free, 1,947 are held and none has been sold. A site that says "sold out" at that moment is lying to 100,000 people, and one that shows a grey map without a word is hardly better. The true sentence is "every seat is being held; about four in ten will come back".

Those returning seats explain the long tail, too. The house does not sell once. It sells in rounds. Of the seats held in one round, 60% are paid for and 40% come back, and of those again 60% sell. After five rounds, $0.4^5 \approx 1\%$ are left. A round lasts between one and a half and six and a half minutes, which puts 99% somewhere around 26 minutes. The estimate of 5 to 6 was right about the first round and knew nothing of the others.

If you want to sell out faster, then, the number to change is the length of the longest part of a round, which is the hold of a person who has silently left.

| Hold | 90% sold | 99% sold |
| --- | --- | --- |
| 2 minutes | 10:20 | 19:04 |
| 3 minutes | 11:18 | 21:28 |
| 5 minutes | 13:32 | 25:56 |
| 10 minutes | 18:39 | 39:55 |

But a hold of two minutes is cruel to anybody who has to find a card. There is a better lever. Browsers can send a small last message when a page is being closed. If that reaches the server for three of every four people who leave silently, so that `quiet` falls from 0.2 to 0.05, a five-minute hold gives 11:33 and 21:55, as good as a three-minute one. The message will not always arrive, so it is a hint and the clock stays the rule. It costs one small endpoint.

Three things from this section are used in the rest of the chapter. The house itself limits the first wave to $1{,}948 / 2.5 = 779$ people, not the 1,000 we had planned, and they click within about a minute, which happens to give the same 13 holds a second as the estimate. About 1,300 people are let in during the whole sale. And the sale lasts half an hour, not six minutes, so everything that must hold "for the rush" must hold for that long.

## The API

Calls split into those the crowd may make as often as it likes, which are cached at the edge, and those only admitted buyers may make, which reach the database.

| Call | Who | What it does |
| --- | --- | --- |
| `GET /shows/{show}/layout` | Anyone | Seat positions and prices; cached for a day |
| `GET /shows/{show}/availability` | Anyone | Unavailable seats with a version number; rebuilt every second |
| `POST /shows/{show}/line` | Verified accounts | Join the waiting room; joining twice keeps the same place |
| `GET /shows/{show}/line` | People in the line | Position, and a signed pass once admitted |
| `POST /shows/{show}/holds` | Buyers with a pass | Hold given seats, or "best available, n together" |
| `DELETE /shows/{show}/holds` | Buyers with a pass | Give up held seats, also sent when the page closes |
| `POST /orders` | Buyers with a pass | Pay for held seats, with an idempotency key |
| `GET /orders/{key}` | The buyer | How far an order has got |
| `POST /payments/events` | The payment provider | Reports authorisations, captures and voids |

A hold and its two possible answers:

```text
POST /shows/S1/holds          Pass: S1|acct-4471|1767269700|9f2c41...
{"seats": [10412, 10413, 10414, 10415]}

200 OK        {"held": [10412, 10413, 10414, 10415], "held_until": "12:06:10", "total": 34000}
409 Conflict  {"taken": [10413], "availability_version": 1834}
```

The conflict names the lost seats, so the browser can grey them out, and a browser showing map version 1,829 learns it is five seconds behind. The total is in pence, worked out by the server from the seats' own rows.

Paying repeats that total. The browser says what the buyer saw, and the server refuses if it disagrees:

```text
POST /orders                  Pass: S1|acct-4471|1767269700|9f2c41...
Idempotency-Key: 7d0e...c2
{"show": "S1", "seats": [10412, 10413, 10414, 10415], "shown": 34000}

200 OK        {"state": "captured", "tickets": "by email"}
202 Accepted  {"state": "authorised"}                  not finished: ask GET /orders/7d0e...c2
200 OK        {"state": "declined"}                    the card was refused; the seats are still held
409 Conflict  {"reason": "these seats are no longer held"}
422           {"reason": "this key belongs to a different order"}
```

The *idempotency key* is a random identifier the browser makes once per attempt to pay and repeats on retries (Chapter 7, When Things Fail); it also becomes the order's id. A refused card is not an HTTP error here. The request was understood and carried out, and the outcome was "no". Reserve the error codes for requests that the server did not carry out, and the browser's rules become short:

| Answer | Meaning | What the browser does |
| --- | --- | --- |
| 200 | It is settled | Show the outcome |
| 202 | It is being settled | Ask for the order every few seconds |
| 401 | The pass is missing, forged or expired | Back to the line; held seats stay held |
| 409 | The world has changed | Refresh the map or the basket; the buyer decides |
| 422 | The request can never succeed | Show an apology and report it: this is a bug |
| 429 | Too many requests | Wait for the time in `Retry-After` |
| 503, a time-out or silence | Nobody knows | Repeat the *same* request with the same key |

### The browser's half

The last row is where money is lost. If nobody knows whether the first request worked, the repeat must be recognisable as a repeat, so the key has to outlive a failed request, a second press of the button and a reload of the page. This is code that runs in the browser, so here it is in TypeScript.

```typescript
type Reply = { status: number; state?: string };
type KeyStore = { get(): string | null; set(key: string): void; clear(): void };

/** The "Pay" button. However often it is pressed, one purchase has one key until its outcome is known. */
class PayButton {
  private running: Promise<Reply> | null = null;
  private send: (key: string) => Promise<Reply>;
  private store: KeyStore; // the browser's session storage: it survives a reload
  private newKey: () => string;
  private pause: (seconds: number) => Promise<void>;

  constructor(send: (key: string) => Promise<Reply>, store: KeyStore,
              newKey: () => string, pause: (seconds: number) => Promise<void>) {
    this.send = send;
    this.store = store;
    this.newKey = newKey;
    this.pause = pause;
  }

  press(): Promise<Reply> {
    this.running ??= this.attempt().finally(() => { this.running = null; });
    return this.running;
  }

  private async attempt(): Promise<Reply> {
    const key = this.store.get() ?? this.newKey();
    this.store.set(key);
    for (let tries = 1; ; tries++) {
      const reply = await this.send(key).catch((): Reply => ({ status: 0 }));
      if (reply.status !== 0 && reply.status !== 429 && reply.status < 500) {
        if (reply.state === "declined") this.store.clear(); // another card is another purchase
        return reply;
      }
      if (tries === 5) return reply; // still unknown: say so, but keep the key
      await this.pause(2 ** tries);
    }
  }
}

/** Seconds until a page should ask for its place again: soon near the front, rarely at the back. */
function nextPoll(ahead: number, letInPerMinute: number, rng: () => number = Math.random): number {
  const wait = letInPerMinute > 0 ? (ahead / letInPerMinute) * 6 : 60; // a tenth of the expected wait
  return Math.min(60, Math.max(5, wait)) * (0.8 + 0.4 * rng());
}
```

A second press while the first is running gets the same promise. A press after a reload finds the old key in the store. Only a definite refusal of the card clears it, because then the buyer's next press, with another card, really is a new purchase. After five tries without an answer the button gives up, says "we don't know yet, please don't pay again", and keeps the key.

`nextPoll` belongs to the waiting page. With everybody asking every 3 seconds, 100,000 pages make 33,000 requests a second. When people far from the front ask once a minute instead, the total falls to about 1,800. The random factor keeps pages that were opened together from asking together.

## The data model

### A seat has three states

![A seat goes from free to held to sold, and back to free if the hold runs out](seat-states.svg)
<p align="center">Figure 2: The life of one seat</p>

A seat is free, held by one account until a deadline, or sold. A hold whose deadline has passed is the same as free, so nothing needs to happen for it to become free again. The hold is written on the seat's own row, and orders get a table of their own:

```python
import sqlite3

BOX_OFFICE = """
create table if not exists seats (
    id         integer primary key,        -- in the theatre's order of preference, best row first
    show_id    text    not null,
    row_label  text    not null,
    number     integer not null,           -- position in the row, from 1
    price      integer not null default 0 check (price >= 0),  -- in pence; never changed while the seat is held
    sold       integer not null default 0, -- 1 once paid for, or taken off sale
    holder     text,                       -- the account holding, or owning, the seat
    held_until integer,                    -- unix seconds; from this second on, the seat is free
    order_id   text,
    unique (show_id, row_label, number)
);
create index if not exists seats_by_holder on seats (show_id, holder);
create index if not exists seats_by_order on seats (order_id);
create table if not exists orders (
    id      text    primary key,           -- the idempotency key the browser chose
    show_id text    not null,
    buyer   text    not null,
    seats   text    not null,              -- seat ids, comma separated
    amount  integer not null check (amount > 0),   -- in pence
    state   text    not null default 'started' check (state in
            ('started', 'authorised', 'sold', 'captured', 'declined', 'lost', 'voided',
             'returned', 'refunded')),     -- the last two are for tickets that come back
    auth    text,                          -- the payment provider's reference
    created integer not null
);
create index if not exists orders_by_state on orders (state, created);
"""

HOUSE = [("", 22, 8500), ("C", 16, 6000), ("B", 12, 3500)]     # stalls A to V, circle CA to CP, balcony BA to BL


def open_box_office(path=":memory:"):
    db = sqlite3.connect(path, timeout=10)
    db.executescript(BOX_OFFICE)
    return db


def load_house(db, show, first_id=10_000, width=40):
    """Fill in an empty house for one show: 50 rows of 40 seats, best row first."""
    seat = first_id
    with db:
        for prefix, rows, price in HOUSE:
            for letter in range(rows):
                for number in range(1, width + 1):
                    db.execute("INSERT INTO seats (id, show_id, row_label, number, price) VALUES (?, ?, ?, ?, ?)",
                               (seat, show, prefix + chr(ord("A") + letter), number, price))
                    seat += 1


def hold_back(db, show, seats, reason, now):
    """Take free seats off public sale, for the house or for wheelchair users. Returns how many were taken."""
    with db:
        return sum(db.execute(
            """UPDATE seats SET sold = 1, holder = ?, order_id = ?
               WHERE id = ? AND show_id = ? AND sold = 0 AND (holder IS NULL OR held_until <= ?)""",
            (reason, reason, seat, show, now)).rowcount for seat in seats)
```

The seat's row is the one place that answers "whose is this seat?": `holder` and `held_until` are the hold, `sold` and `order_id` the sale. The `unique` constraint stops a seat being loaded twice, which no code could protect against. House seats and wheelchair spaces are sold to the house before noon, with `order_id` set to `'house'`, so every check that refuses sold seats refuses them too. Seat 10412, from the example request, is number 13 in row K.

A separate `holds` table would keep a history, but deciding who wins would then need a unique constraint that ignores expired holds, or a clean-up before every insert. On the seat row, the decision is one conditional update.

The price sits on the seat's row for a reason that is easy to miss. If it were looked up from a price list at the moment of payment, then changing the list at 12:03 would change what people pay for seats they are already holding. As a column it is part of what was held. A change of price touches only seats that nobody holds:

```python
def set_price(db, show, row_labels, price, now):
    """A new price for the free seats of some rows. Seats that are held or sold keep the price their buyer saw."""
    with db:
        return sum(db.execute(
            """UPDATE seats SET price = ? WHERE show_id = ? AND row_label = ? AND sold = 0
                 AND (holder IS NULL OR held_until <= ?)""", (price, show, label, now)).rowcount for label in row_labels)
```

### Every index has a question

An index earns its place by naming the query it serves. SQLite will say which it uses if you put `explain query plan` in front, and these are its answers for the six queries that matter:

| Question | Asked | SQLite's plan |
| --- | --- | --- |
| May this seat be held? | 13 times a second × seats | By primary key |
| How many seats has this account? | Once per hold | `seats_by_holder (show_id=? AND holder=?)` |
| What does the whole house look like? | Once a second | `seats_by_holder (show_id=?)` |
| Which orders are unfinished? | Every 30 seconds | `orders_by_state (state=? AND created<?)` |
| Which seats belong to this order? | In the audit, once per order | `seats_by_order (order_id=?)` |
| Whose seat is row K, number 13? | At the door, or in a dispute | The index behind `unique` |

The fifth is there because of a small calculation. Without `seats_by_order`, the audit at the end of this chapter would read all 2,000 seats for each of 800 orders, 1.6 million rows. For one theatre that takes a moment, and you could leave the index out. With 500 shows in the same table it would be hundreds of times that, on every audit. An index costs a write for every sale; here that is 1,948 small writes a show, and it is cheap.

### Who had it before me?

At ten past twelve somebody telephones: "I had seats in row K and they vanished." The seat's row knows only the present. For questions about the past, let the database itself keep a log, with a *trigger*, a statement that it runs after every change of a row:

```python
SEAT_LOG = """
create table if not exists seat_log (
    n integer primary key, at integer not null default (unixepoch()),
    seat integer not null, holder text, held_until integer, sold integer not null, order_id text
);
create trigger if not exists seat_changed after update on seats begin
    insert into seat_log (seat, holder, held_until, sold, order_id)
    values (new.id, new.holder, new.held_until, new.sold, new.order_id);
end;
"""


def history_of(db, seat):
    """What has happened to a seat, oldest first: (holder, held until, sold, order)."""
    return db.execute("SELECT holder, held_until, sold, order_id FROM seat_log WHERE seat = ? ORDER BY n",
                      (seat,)).fetchall()
```

A log written by application code misses whatever the application forgets to log, such as a repair somebody makes by hand at 12:20. A trigger does not. And since it runs inside the same transaction as the change, a hold that is rolled back leaves no entry: the log contains exactly what happened. For the caller, `history_of(db, 10413)` might show that her hold ran out at 12:06:10 and that another account took the seat at 12:06:31. That is a conversation with an ending.

## The high-level design

![Browsers reach an edge cache for static pages and the seat map, a waiting room for their place, and checkout for holds and orders; checkout writes to the database leader, which copies to a standby and a read copy; a map builder turns the read copy into a snapshot every second; checkout and a recovery worker talk to the card provider](09-architecture.svg)
<p align="center">Figure 3: The crowd stays at the edge and in the waiting room; only admitted buyers reach checkout and the database</p>

Follow one buyer through Figure 3. At 11:40 she opens the event page, which, with the seat layout and availability map, comes from an *edge cache*: servers near her that keep copies of files and answer without asking the theatre. She joins the *waiting room*. At noon it shuffles everyone who came early, and she is 612th, among the 779 who are let in at once. She receives a *pass*, a short signed token naming the show, her account and an expiry time.

Her browser now calls *checkout*, a set of identical stateless servers, which checks the pass's signature and holds her four seats in one transaction on the *database leader*. The leader waits for a *standby* to confirm each change, so a confirmed hold survives losing either machine, and also feeds a *read copy*, from which a *map builder* makes a fresh availability snapshot every second.

She pays. Checkout asks the card provider to authorise the payment, marks her seats sold, then captures the money. If anything stops halfway, the order's state records how far it got, and a *recovery worker* finishes the job. Once the money is captured, her tickets are queued for email.

The counter and the phone line are not in the picture, because they are nothing special. A clerk's screen calls the same `POST /holds`, with a pass that does not expire and an account named after the till. The last seat in the house may go to the person standing at the counter, and the database neither knows nor cares.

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

Step 4 on the right is the important one. When an update meets a row locked by another transaction, PostgreSQL and MySQL wait, then evaluate the `WHERE` clause again on the row as the other transaction left it, so the conditional update is correct at PostgreSQL's usual level, *read committed*. SQLite gets there by admitting one writer at a time. In this chapter's tests, sixteen threads race for one seat through separate connections, twenty times over, and every round has exactly one winner.

| Approach | Good | Bad |
| --- | --- | --- |
| Conditional update | One round trip; no lock held while the buyer thinks | The condition must say everything |
| `SELECT ... FOR UPDATE`, then decide in code | Room for complicated rules | Lock held across round trips; fixed lock order needed |
| Optimistic version check | No locks | Most attempts fail and retry under heavy competition |
| Expiring lock in a key-value store | Takes load off the database | Two systems that can disagree |
| One process per show decides everything | No races at all | A single point of failure to rebuild after a crash |

The conditional update wins because the database already holds the answer. The last two are good enough to deserve a proper hearing, and get one in "Three designs turned down".

### What the condition must say

"The condition must say everything" is easy to agree with and easy to get wrong. Leave out one clause at a time and see who gets hurt:

| Left out | First sequence that goes wrong | Who suffers |
| --- | --- | --- |
| `sold = 0` | Ann buys; five minutes later her old deadline has passed; Ben holds the seat | Two people at the door |
| `held_until <= now` | Ann holds and leaves; nobody can ever hold the seat again | The theatre, one empty seat at a time |
| `holder = buyer` | Ann adds a third seat to her two, and the first two are refused: "already held", by herself | Every buyer who changes their mind |
| `holder IS NULL` | A seat never held has no deadline, and comparing with `NULL` is never true | Nobody can hold anything |

The last one would be found in a minute. The first would be found on the night of the show, because in testing few people wait five minutes between a sale and a second attempt.

### Whose clock?

Expired holds need no clean-up job. An old hold simply stops counting, because its time is compared with the clock whenever somebody asks. That makes the clock part of the design.

A checkout server with a clock two seconds fast lets Ben take A20 two seconds early. That is unfair but never a double sale: every statement checks the holder, so Ann's later purchase finds Ben's name and fails. A server two seconds *slow* does something subtler. It writes deadlines that are too early, so its own customers all get 298 seconds. Nobody complains, because nobody measures. The harmful case is a server that is five minutes fast, whose own holds last ten minutes and which can take any seat held by its neighbours at once. Take `now` from the database, so that one clock decides, and all three problems go away. The functions here receive `now` as an argument, so that tests can control it.

Show buyers a countdown about 30 seconds shorter than the real hold, so a last-second "Pay" still arrives in time. A sweep of lapsed holds can send "your seats were released" emails; if it stops, nothing breaks.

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


def release_seats(db, show, seats, buyer):
    """The buyer gives up some held seats. Returns how many were released; somebody else's are left alone."""
    with db:
        return sum(db.execute(
            """UPDATE seats SET holder = NULL, held_until = NULL
               WHERE id = ? AND show_id = ? AND sold = 0 AND holder = ?""", (seat, show, buyer)).rowcount
            for seat in set(seats))
```

Every seat gets the same conditional update as `hold_seat`, inside one transaction. If any changes nothing, `SeatsTaken` is raised, which rolls the transaction back, and the lost seats are returned. If Ann holds A12 and Ben asks for A12 to A14, A13 and A14 are held for microseconds inside a transaction nobody else can see, then undone, and Ben is told that A12 is taken.

The seats are sorted first. Two families locking overlapping seats in different orders could each wait for the other for ever, the *deadlock* of Chapter 3; in one shared order, one simply waits.

The six-seat limit is counted after the updates, so it includes seats just held and seats already bought.

### Two tabs, eight seats

SQLite's single writer makes that count exact. On a database with row locks it is not, and this is the one race in the chapter that the conditional update does not close. One account opens two tabs and asks for four seats in each, different seats, at the same moment. No row is wanted by both, so nobody waits for anybody. Each transaction counts what it can see: its own four, and whatever has been committed. Four is not more than six.

How often would that happen? Each tab does three things: it takes four seats, counts, and commits. Two such sequences can be interleaved in 20 orders, few enough to try them all.

```python
def two_tabs(lock_account, each=4):
    """Every order in which two tabs of one account can take `each` seats apiece, with row locks at read committed.
    Returns (orders in which both succeed, orders that are possible)."""
    plan = (["lock the account"] if lock_account else []) + ["take seats", "count", "commit"]
    both = possible = 0
    for first in itertools.combinations(range(2 * len(plan)), len(plan)):
        committed, lock, seats, left = 0, None, {"A": 0, "B": 0}, {"A": list(plan), "B": list(plan)}
        for turn in range(2 * len(plan)):
            tab = "A" if turn in first else "B"
            step = left[tab].pop(0)
            if seats[tab] is None:
                continue                             # this tab was refused: its transaction is over
            if step == "lock the account":
                if lock:
                    break                            # not a possible order: this tab would still be waiting
                lock = tab
            elif step == "take seats":
                seats[tab] = each
            elif step == "count" and committed + seats[tab] > MAX_SEATS:
                seats[tab], lock = None, None        # it saw its own seats, plus those committed
            elif step == "commit":
                committed, lock = committed + seats[tab], None
        else:
            possible += 1
            both += committed == 2 * each
    return both, possible
```

`two_tabs(False)` gives (12, 20). In 12 of the 20 orders, both tabs succeed and the account has eight seats. The other eight are those in which one tab has committed before the other counts. The steps take microseconds, so a person with two tabs will hardly ever manage it by accident. A script that sends both requests at once will manage it often, and it can try all afternoon.

The remedy is the one of Chapter 3: give the rule a row. Both tabs first lock the account's own row with `SELECT ... FOR UPDATE`. Then `two_tabs(True)` gives (0, 2). Only two orders are left, one tab entirely before the other, and in both the second is refused.

It is tempting to go further and store the number of held seats on the account's row, with a condition, like the stock of a shop. Then no count is needed. But holds lapse in silence, and nothing would ever lower that number again. Deep dive 7 meets the same trouble with standing places. Lock the row, and count the seats.

### When one of the four is lost

Ben asked for four and one was taken in the meantime. What should he see? Three choices were tried with real customers of an earlier system, in this invented account. Refusing outright sends him back to a map where he must find four seats again, while everyone else does the same. Offering the remaining three is quick and wrong for a family. The third choice won: refuse, and in the same answer *hold* the best other block of four for him for thirty seconds, shown as "K13 has just gone. Will L13 to L16 do?" He can say yes with one press. The seats cost the theatre half a minute, and he is not thrown back into the crowd at the moment he is most annoyed with it.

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

Starts 4 and 5 are equally central, but 5 strands seats 4 and 8, so 4 wins. Rows split by an aisle count as two rows.

### Does the clever rule sell more seats?

It was written to avoid lone seats. Whether it does is a question for an experiment, because a rule that looks one row and one group ahead can still do badly over 1,300 groups. The next listing fills a house. Groups of the sizes used before arrive one after another. Four in ten give their seats back later, as they do at noon, and leave holes behind.

```python
def first_fit(row, n):
    """The simplest rule: the first place from the left where n people fit."""
    return next((i for i in range(len(row) - n + 1) if all(row[i:i + n])), None)


def lone_seats(row, start, n):
    """How many single free seats would be left beside a group sitting at row[start:start + n]."""
    def free(i):
        return 0 <= i < len(row) and row[i]
    return (free(start - 1) and not free(start - 2)) + (free(start + n) and not free(start + n + 1))


def best_in_house(rows, n, place=best_block, look=3):
    """(row, start) for n people: among the first `look` rows with room, the first that strands the fewest seats."""
    best = None
    for r, row in enumerate(rows):
        start = place(row, n)
        if start is not None:
            cost = lone_seats(row, start, n)
            if best is None or cost < best[0]:
                best = cost, r, start
            look -= 1
            if cost == 0 or look == 0:
                break
    return best and best[1:]


def fill_house(place, look, groups=1400, rows=50, width=40, returns=0.4, after=250, seed=1):
    """Seat many groups, some of whom give their seats back. Returns (the house, seats free when a pair was first refused)."""
    rng = random.Random(seed)
    house, coming_back, refused = [[True] * width for _ in range(rows)], [], None
    for turn in range(groups):
        while coming_back and coming_back[0][0] == turn:
            _, r, start, n = coming_back.pop(0)
            house[r][start:start + n] = [True] * n
        n = rng.choices(list(PARTIES), PARTIES.values())[0]
        found = best_in_house(house, n, place, look)
        if found:
            r, start = found
            house[r][start:start + n] = [False] * n
            if rng.random() < returns:
                coming_back.append((turn + after, r, start, n))
        elif n == 2 and refused is None:
            refused = sum(map(sum, house))
    return house, refused


def singles(house):
    """Free seats with no free neighbour."""
    return sum(row[i] and not any(row[max(0, i - 1):i] + row[i + 1:i + 2]) for row in house for i in range(len(row)))
```

Here is the state of the house after 1,400 groups, as averages over ten runs. The first column of figures is the policy as described, which takes the best row with room. The second lets the search look at up to three rows with room, and prefer a row in which nobody is stranded.

| Rule inside the row | Lone seats, one row | Lone seats, three rows | Free when a pair is first refused: one row, three rows |
| --- | --- | --- | --- |
| First fit from the left | 9.6 | 1.3 | 11.7, 1.3 |
| Nearest the middle, strands ignored | 22.7 | 2.0 | 26.8, 2.9 |
| `best_block` | 14.6 | 1.7 | 18.3, 2.1 |

![Two maps of the same house after 1,400 groups. In the first, which always takes the best row with room, a scatter of lone free seats is marked across the rows; in the second, which may look at three rows, only two remain](09-lone-seats.svg)
<p align="center">Figure 4: The same groups in the same order. In this run, looking at three rows instead of one leaves 2 lone seats where there were 15</p>

The careful rule does better than plain centring, as intended, and worse than the simplest rule of all. Centring puts a group in the middle of an empty row and turns one long run into two shorter ones, and short runs are what lone seats are made of. But all of this is dwarfed by the difference between the columns. A row in which nobody fits well is usually followed by a row in which somebody does. Nobody at the box office had thought of the choice of row as part of the problem. The rule was "best row with room", and all the cleverness had gone into the row.

At an average price of £65, thirteen more seats sold are worth about £840 a night. There is a price: a few groups sit one or two rows further back than they strictly had to. Another finding was unexpected. Over the first 400 groups, the average distance from the middle of the row is the same for all three rules, about ten seats, because a policy that always takes the best row with room fills every row to its ends anyway. The centring that looks so considerate decides who sits in the middle, not how many do.

### Everybody's best is the same four seats

Where does `best_in_house` get its picture of the house? The map that the public sees is up to a second old, and it is tempting to use it here too, since it costs nothing. Ask what happens when several people press the button in the same second. All of them are shown the same picture, all compute the same best block, one gets it and the rest are refused. A second later the same thing happens again.

```python
def rush(per_second, source, seconds=60, tries=3, seed=1):
    """Requests for "best available" during one minute. `source` is where the choice is made from:
    "map" (a second old), "spread" (the map, but any of the ten best rows) or "live" (the house as it is now).
    Returns (groups seated, groups that gave up after `tries` refusals, requests in all)."""
    rng = random.Random(seed)
    house = [[True] * 40 for _ in range(50)]
    waiting, seated, gave_up, requests = [], 0, 0, 0
    for _ in range(seconds):
        old_map = [row[:] for row in house]
        now_asking = waiting + [(rng.choices(list(PARTIES), PARTIES.values())[0], 1) for _ in range(per_second)]
        waiting = []
        for n, attempt in now_asking:
            requests += 1
            if source == "spread":
                r, start = rng.choice([(r, best_block(row, n)) for r, row in enumerate(old_map)
                                       if best_block(row, n) is not None][:10])
            else:
                r, start = best_in_house(house if source == "live" else old_map, n)
            if all(house[r][start:start + n]):
                house[r][start:start + n] = [False] * n
                seated += 1
            elif attempt < tries:
                waiting.append((n, attempt + 1))
            else:
                gave_up += 1
    return seated, gave_up, requests
```

In a minute, starting from an empty house:

| Groups asking a second | Chosen from | Seated | Gave up | Requests |
| --- | --- | --- | --- | --- |
| 2 | Map, a second old | 77 | 40 | 323 |
| 2 | Same map, random among ten rows | 120 | 0 | 127 |
| 2 | The live rows | 120 | 0 | 120 |
| 6 | Map, a second old | 77 | 271 | 1,054 |
| 6 | Same map, random among ten rows | 357 | 0 | 474 |
| 6 | The live rows | 360 | 0 | 360 |
| 13 | Map, a second old | 82 | 673 | 2,287 |
| 13 | Same map, random among ten rows | 654 | 111 | 1,829 |
| 13 | The live rows | 780 | 0 | 780 |

The first line of each group hardly moves: 77, 77, 82. Working from an old map, "best available" can serve about 1.3 groups a second *whatever the demand*, and no server or database would make it faster. Each second there is one answer for couples, one for fours and so on, and one winner for each. The database is idle, the seats are free, and at six requests a second three groups in four go away with nothing. If you met this in production, you would look for a slow query for a long time.

Spreading the choice over ten rows helps greatly and then runs out in its turn. Reading the live rows removes the trouble, because each request then sees what the one before it has done. That means letting this one kind of request read the whole house on the leader, 2,000 rows, in the same transaction that takes the seats:

```python
def free_rows(db, show, now):
    """The house as a hold would see it: for each row, best first, its seat ids and whether each is free."""
    rows = {}
    for seat, label, free in db.execute(
            """SELECT id, row_label, sold = 0 AND (holder IS NULL OR held_until <= ?)
               FROM seats WHERE show_id = ? ORDER BY id""", (now, show)):
        ids, frees = rows.setdefault(label, ([], []))
        ids.append(seat)
        frees.append(bool(free))
    return list(rows.values())


def hold_best(db, show, n, buyer, now):
    """Hold the best n seats side by side. Returns their ids, or [] if no row has room."""
    if not 1 <= n <= MAX_SEATS:
        raise TooManySeats(f"between 1 and {MAX_SEATS} seats")
    db.execute("BEGIN IMMEDIATE")                    # nobody else can change a seat until this ends
    try:
        rows = free_rows(db, show, now)
        found = best_in_house([frees for _, frees in rows], n)
        if found is None:
            return []
        r, start = found
        seats = rows[r][0][start:start + n]
        return [] if hold_seats(db, show, seats, buyer, now) else seats
    finally:
        db.rollback()                                # does nothing if hold_seats has committed
```

### Is that still a yes or no within 300 ms?

On one laptop a call takes two to three milliseconds, most of it spent carrying 2,000 rows into Python. Add 3 ms for a commit that is safe on two machines, and the lock is held for about 6 ms. Everybody who presses "best available" now stands in one line behind it. The requirements promised an answer within 300 ms for 99% of attempts, so the length of that line matters. Requests come at random moments and not evenly spaced, which is what makes lines form at all.

```python
def times_in_line(per_second, busy, seconds=600, seed=1):
    """Requests arrive at random moments and are served one at a time, `busy` seconds each.
    Returns the seconds within which half of them are finished, then the same for 99 in 100."""
    rng, now, free_at, took = random.Random(seed), 0.0, 0.0, []
    while now < seconds:
        now += rng.expovariate(per_second)
        free_at = max(now, free_at) + busy           # starts when it arrives, or when the one before it is done
        took.append(free_at - now)
    took.sort()
    return took[len(took) // 2], took[len(took) * 99 // 100]
```

| Requests a second | Lock held for | Share of the time in use | Half done within | 99% done within |
| --- | --- | --- | --- | --- |
| 13 | 6 ms | 8% | 6 ms | 12 ms |
| 60 | 6 ms | 36% | 6 ms | 20 ms |
| 60 | 12 ms | 72% | 21 ms | 95 ms |
| 60 | 15 ms | 90% | 58 ms | 281 ms |
| 60 | 16 ms | 96% | 134 ms | 609 ms |
| 60 | 20 ms | 120% | 60 s | 116 s |

One theatre is in the first line, with a margin of 25 against the promise. The lines below are a warning about growth. At 90% use the line still keeps the promise, just; a single millisecond more on each call and it is broken; and a little beyond that there is no answer at all, only a line that grows for as long as the rush lasts. A larger house pushes *both* numbers up, because it brings more requests and more rows to read in each. A stadium of 60,000 seats would be far beyond the end of the table. There the search belongs in one stand at a time, with a lock for each.

With PostgreSQL, where writers do not queue behind one lock, reading and then taking are two steps, and another buyer can come between them. The conditional update in `hold_seats` still refuses the loser, so nothing is ever sold twice; a retry with a fresh read costs a few milliseconds. The alternative there is `SELECT ... FOR UPDATE SKIP LOCKED`, which passes over rows that somebody else has locked at that moment.

One more result of these experiments went into the API. A buyer who asks for "best available" at 12:01:30, when everything is held, gets the honest answer from Figure 1: nothing now, and probably something in a minute.

## Deep dive 4: the payment that arrives late

A buyer pays at 4 minutes and 59 seconds, and the confirmation arrives at 5 minutes and 2 seconds. By then the seat may belong to someone else.

One answer is to *authorise* the card first, then mark the seat as sold, and only then *capture* the money. If the seat has gone, cancel the authorisation and nothing has been charged. It also helps to extend the hold when payment begins.

An authorisation sets money aside without taking it; a capture takes it; a *void* cancels the authorisation. The irreversible step then happens only once the seat is certainly ours to sell.

### In which order should the money move?

"Authorise, sell, capture" is three steps where two would seem to do. What does the third buy? List every way a purchase can end if the program may die between any two steps, the card may be refused, and a rival may take the seat at any moment. Each design is a generator that pauses where a crash or a rival could come in.

```python
class Purchase:
    def __init__(self, card_ok):
        self.card_ok, self.seat, self.money = card_ok, "free", "untouched"


def charge_then_sell(p):
    if p.card_ok:
        p.money = "taken"
        yield
        if p.seat == "free":
            p.seat = "ours"
        else:
            yield
            p.money = "refunded"


def sell_then_charge(p):
    if p.seat == "free":
        p.seat = "ours"
        yield
        if p.card_ok:
            p.money = "taken"
        else:
            p.seat = "free"


def authorise_sell_capture(p):
    if p.card_ok:
        p.money = "set aside"
        yield
        if p.seat == "free":
            p.seat = "ours"
            yield
            p.money = "taken"
        else:
            yield
            p.money = "untouched"


def endings(design):
    """Every (seat, money) in which a purchase can stop, whenever the program dies and whenever a rival acts."""
    found = set()
    for card_ok, rival_at, dies_at in itertools.product((True, False), (0, 1, 2, None), (1, 2, None)):
        p = Purchase(card_ok)
        steps, step = design(p), 0
        while True:
            if step == rival_at and p.seat == "free":
                p.seat = "rival's"
            if step == dies_at:
                break
            step += 1
            if next(steps, "finished") == "finished":
                break
        found.add((p.seat, p.money))
    return found
```

The endings in which seat and money do not match:

| Design | Seat and money disagree | What the customer lives through |
| --- | --- | --- |
| Charge, then sell | Seat free or the rival's, money taken | Paid, and has nothing, until somebody notices |
| Charge, then sell, with no crash at all | Seat the rival's, money refunded | "Not charged and refunded": days without the money |
| Sell, then charge | Seat ours, money untouched | Nothing. The theatre has given a seat away, or blocked it for a card that was refused |
| Authorise, sell, capture | Seat free or the rival's, money set aside | A pending amount that disappears, by our void or by itself |
| Authorise, sell, capture | Seat ours, money set aside | Nothing, as long as somebody captures in time |

The program can die in all three designs, and a recovery worker will put all three right. The difference is what the world looks like *until* it does, and what remains if it never does. With the third design, the worst case for the customer mends itself, because an authorisation lapses. How long that takes depends on the card network and the kind of payment; for online card payments, one large provider's documentation says seven days in most cases. That is also the deadline for the last row: an order that sits in "sold" for more than a few days can no longer be captured, so the recovery worker's silence must raise an alarm long before.

![Two timelines. Above, the buyer starts paying at 4:50, the hold is stretched to 7:50, and authorise, sell and capture all finish inside it. Below, the hold ends at 5:00, another buyer takes the seat at 5:01, the late authorisation finds the seat gone and is voided](09-hold-timeline.svg)
<p align="center">Figure 5: Stretching the hold when payment starts turns most late payments into sales</p>

In Figure 5's upper timeline the hold is stretched when the buyer presses "Pay", so the sale completes. In the lower one, another buyer takes the seat at 5:01, and the authorisation at 5:02 is voided.

### How far to stretch it

Long enough for a payment, and no longer, since stretched seats are lost to everyone else if the payment fails. Most card payments finish in seconds. Some do not, because the buyer's bank wants a word: it opens a page or sends a message to a phone and waits for the buyer to approve. In Europe and the United Kingdom, rules on *strong customer authentication* require such a check for many online payments. So the time to pay has a long tail, and the size of the tail decides the stretch.

The next listing uses an assumed mixture: three payments in four take 2 to 8 seconds, most of the rest take around 40 seconds with a wide spread, and 3 in 100 take between two and ten minutes, for somebody whose phone is upstairs. People press "Pay" at any time between one and five minutes after the hold.

```python
import math


def late_payments(stretch, n=200_000, seed=1):
    """The share of payments, all begun inside a five-minute hold, that finish after the stretched hold has ended."""
    rng, late = random.Random(seed), 0
    for _ in range(n):
        pressed, kind = rng.uniform(60, 300), rng.choices(("quick", "usual", "slow"), (75, 22, 3))[0]
        if kind == "quick":
            took = rng.uniform(2, 8)
        elif kind == "usual":
            took = rng.lognormvariate(math.log(40), 0.6)
        else:
            took = rng.uniform(120, 600)
        late += pressed + took > max(300, pressed + stretch)
    return late / n
```

| Stretch | None | 30 s | 1 min | 2 min | 3 min | 5 min |
| --- | --- | --- | --- | --- | --- | --- |
| Payments that finish too late | 8.8% | 6.5% | 4.8% | 3.2% | 2.7% | 1.9% |

Past two or three minutes the curve is nearly flat, and the theatre chose three. Replace the mixture by your own payment log before you choose. The late 2.7% are not lost sales: as the next listing shows, a late payment still gets the seats if nobody has taken them.

### Check the order before you record it

The browser sends a list of seats and the total it showed. Neither may be believed. A short function stands between the request and the order book:

```python
class Refused(Exception):
    """The request was not carried out. `status` is the HTTP code to answer with."""

    def __init__(self, status, reason):
        super().__init__(reason)
        self.status, self.reason = status, reason


def place_order(db, key, show, seats, buyer, shown, now):
    """Record an order for seats that this buyer holds, at the price they were shown. Safe to repeat."""
    seats = sorted(set(seats))
    wanted = (show, buyer, ",".join(map(str, seats)), shown)
    earlier = db.execute("SELECT show_id, buyer, seats, amount FROM orders WHERE id = ?", (key,)).fetchone()
    if earlier == wanted:
        return                                       # a repeat of a request we already have
    if earlier:
        raise Refused(422, "this key belongs to a different order")
    marks = ",".join("?" * len(seats))
    count, total = db.execute(
        f"""SELECT count(*), coalesce(sum(price), 0) FROM seats
            WHERE show_id = ? AND holder = ? AND sold = 0 AND held_until > ? AND id IN ({marks})""",
        (show, buyer, now, *seats)).fetchone()
    if not seats or count != len(seats):
        raise Refused(409, "these seats are no longer held")
    if total != shown:
        raise Refused(409, "the total has changed")
    start_order(db, key, show, seats, buyer, shown, now)
```

Everything the client could lie about is compared with a row: that the seats belong to this show, that this account holds them now, and what they cost. The six-seat limit needs no second check, since nobody can hold more than six. And a key that comes back with *different* contents is refused loudly, because it means that some program is reusing keys, and quietly answering with the old order would hide it.

### An order is a small state machine

Each step can fail, be interrupted, or be reported twice, since the browser and the provider's notification often arrive together. So the order has an explicit state, recorded at every change, and running the code again from any state is safe.

![Order states: started goes to authorised or declined; authorised goes to sold or lost; sold goes to captured; lost goes to voided. Captured, declined and voided are final](09-order-states.svg)
<p align="center">Figure 6: Every order ends captured, declined or voided, and each arrow is taken once</p>

A stand-in for the payment provider lets the code run and be tested:

```python
class ProviderError(Exception):
    pass


class FakeProvider:
    """Stands in for a card payment service with separate authorise, capture, void and refund."""

    def __init__(self):
        self.by_key = {}       # idempotency key -> reference
        self.state = {}        # reference -> 'authorised', 'captured', 'voided' or 'refunded'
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
        if self.state[ref] == "authorised":
            self.state[ref] = "captured"             # capturing twice charges once

    def void(self, ref):
        if self.state[ref] in ("captured", "refunded"):
            raise ProviderError("cannot void a captured payment")
        self.state[ref] = "voided"

    def refund(self, ref):
        if self.state[ref] not in ("captured", "refunded"):
            raise ProviderError("only a captured payment can be refunded")
        self.state[ref] = "refunded"                 # refunding twice pays back once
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

One row of that table leans on a promise with a date on it. "Same key, same reference" holds for as long as the provider remembers the key. Many forget after a while; the large provider mentioned above says that it removes keys once they are at least 24 hours old, after which the same key starts a *new* payment. A recovery worker that was switched off over a weekend and started again on Monday could charge people a second time. So `recover` should leave alone anything older than the provider's limit and put it on a list for a person, who can look the payment up by the order's number.

## Deep dive 5: a hundred thousand people at noon

The database can settle a few thousand of these contests per second. It cannot serve a hundred thousand people who are refreshing a page. Keep the crowd away from it:

1. Send visitors to a waiting room, which is a light page that needs no database.
2. Give everyone who arrives before noon a random place, so that a fast connection is not an advantage.
3. Admit people at a rate the checkout can handle.
4. Give each admitted person a signed pass that expires.

![People who join before noon wait unordered; at noon they are shuffled into the line; people who join after noon go to the end in arrival order; the front of the line is admitted as seats allow](09-waiting-room.svg)
<p align="center">Figure 7: Arriving at 11:02 is no better than arriving at 11:59, but arriving at 12:01 puts you behind both</p>

Why random? Rewarding arrival at 11:02 makes the queue start earlier every year, and ordering by arrival at the stroke of noon rewards the fastest connection or a script. After noon the line is real, so latecomers join the end in order.

```python
import hashlib
import hmac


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


def sign(secret, text):
    """A keyed fingerprint: easy to check with the secret, impossible to make without it."""
    return hmac.new(secret, text.encode(), hashlib.sha256).hexdigest()[:32]


def make_pass(secret, show, account, expires):
    """A pass the checkout can check without asking anyone: show, account, expiry, signature."""
    if "|" in show or "|" in account:
        raise ValueError("'|' is not allowed in a show or account id")
    body = f"{show}|{account}|{expires}"
    return body + "|" + sign(secret, body)


def check_pass(secret, token, show, now):
    """The account the pass belongs to, or None if it is forged, for another show, or expired."""
    parts = token.split("|")
    if len(parts) != 4:
        return None
    pass_show, account, expires, signature = parts
    expected = sign(secret, f"{pass_show}|{account}|{expires}")
    if not hmac.compare_digest(signature.encode(), expected.encode()):
        return None
    if pass_show != show or not expires.isdigit() or int(expires) <= now:
        return None
    return account
```

The first call at or after opening shuffles the early joiners to the front; later joiners are appended. `joined` is a set of accounts, so a refresh or a second tab changes nothing. `admit` moves one counter, and `position` returns 0 for "go ahead". Across 20,000 shuffles of five early arrivals in the tests, each comes first between 18.5% and 21.5% of the time.

The pass lets checkout trust an admission without a network call. Its *signature* is an HMAC, a keyed hash only a holder of the secret can produce, so changing one character of the account or expiry breaks it. `hmac.compare_digest` is written so that the time it takes does not reveal how many characters were right. Notice the order of the checks: the expiry is turned into a number only after the signature has proved that we wrote it ourselves.

A single process can run this line. A hundred thousand accounts take about twelve megabytes, and if every page asks every 15 seconds, 6,700 dictionary lookups a second are little work. Keep a copy of the line in a key-value store, so that a restart does not lose anybody's place.

### Telling people their chance

At one second past noon, somebody is told: "You are number 31,207." What should she do with that? She does not know how many people buy, how many change their minds or how long it takes. We do.

People buy 1.5 seats each on average, if those who buy nothing are counted: 60% of 2.5. When it is number $k$'s turn, the $k-1$ people before her have used up about $1.5\,(k-1)$ of the 1,948 seats, give or take. How much give or take follows from the spread of the group sizes. For one person it is 1.51 seats, and it grows with the square root of the number of people.

```python
from statistics import NormalDist


def chance_of_seats(place, need=2, seats=1948, buys=0.6):
    """The chance that `need` seats are left when it is this person's turn, if everybody before them had theirs."""
    share = {size: of_100 / 100 for size, of_100 in PARTIES.items()}
    mean = buys * sum(size * p for size, p in share.items())
    spread = math.sqrt(buys * sum(size ** 2 * p for size, p in share.items()) - mean ** 2)
    before = place - 1
    if before == 0:
        return 1.0 if need <= seats else 0.0
    return NormalDist(mean * before, spread * math.sqrt(before)).cdf(seats - need + 0.5)
```

![A curve of the chance of finding two seats against the place in line. It stays at 100 percent until about 1,200, falls steeply through 50 percent near 1,298 and reaches zero before 1,400; a mark far to the right shows place 31,207](09-chance.svg)
<p align="center">Figure 8: The chance of two seats, by place in line. The line holds 100,000 people, and the curve is over before 1,400</p>

| Place | 1,200 | 1,240 | 1,280 | 1,300 | 1,320 | 1,360 | 1,400 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Chance of two seats | 99.8% | 95% | 70% | 49% | 28% | 5% | 0.4% |

There is hardly any middle ground. Up to 1,200 you are practically certain, beyond 1,400 practically hopeless, and only 200 people in between have a reason to be nervous. Number 31,207 could go for lunch. She should be told so at a minute past twelve, in words: "About 1,300 people will be served before the seats run out. You are number 31,207. We will email you if tickets come back." That is the honesty row of the requirements table, and it costs one formula.

It also takes most of the load away. When 98,000 people know that they need not wait, most of them can be expected to close the page.

Some organisations hesitate to say this. The usual reason is that the line looks impressive, or that a visitor who stays might buy something else. The manager answered it herself, before anyone had asked: "we didn't waste their lunch hour".

The formula takes the group sizes and the 60% from last year. If this year's buyers are more determined, the cliff moves. At 75% it stands near 1,040. So publish a cautious sentence for the uncertain region, and recompute it from this year's own first five minutes.

### How fast to admit

The simulation settled this. Every second, let in

$$\min\Big(\text{target} - \text{inside},\ \frac{\text{free seats} - \text{seats wanted by people still choosing}}{2.5}\Big)$$

The first term protects checkout. If payments slow down, people stay inside longer, the difference shrinks and admission slows by itself, instead of piling buyers onto a struggling provider. The second keeps us from inviting people to an empty shelf. A person's wish is counted from the moment of admission until they hold something or leave, and a person who has done neither after three minutes is counted as gone.

While holds are live, seats may return, so say so. Once nothing is free or held, tell everyone still waiting at once.

### A line without a list

One thing about this waiting room should bother you. At noon, 100,000 open pages all want to know their place, and each has to ask the one process that knows. Spreading the questions over ten seconds helps. But the list, and the need to ask it, are still there, and with 2 million people it would hurt.

Look at what the shuffle does. It gives each person a random position. A random *number* would do as well, if everybody's were compared with the same mark:

```python
def draw_number(secret, show, account):
    """This account's number for this show, from 0 up to but not including 1. The same however often it is asked."""
    digest = hmac.new(secret, f"{show}|{account}".encode(), hashlib.sha256).digest()
    return int.from_bytes(digest[:6]) / 2 ** 48


def mark_for(let_in, early):
    """Everyone whose number is below the mark may buy. On average that is `let_in` of the `early` people."""
    return min(1.0, let_in / early) if early else 1.0
```

The account's number is computed from its name and a secret, so nobody has to store it, joining twice gives the same number, and it cannot be guessed beforehand. The person is told the number once, when she joins. At noon the theatre publishes one small file, the same for everybody: `{"mark": 0.00779}`. An edge cache can hand it to two million people. Each page compares two numbers and knows whether to go in.

![Above, a line from 0 to 1 with latecomers numbered beyond 1. Below, its first 0.015 enlarged, with draw numbers as ticks. A mark at 0.0078 at noon moves right to 0.0094 at 12:05, 0.0117 at 12:10 and 0.0129 at 12:30; people left of the mark may buy](09-mark.svg)
<p align="center">Figure 9: Everybody knows their own number. One public mark, moving to the right, does the rest</p>

What is given up is exactness. With 100,000 early joiners and a mark of 0.00779, the number of people let in is 779 on average, but the draw decides. The spread is $\sqrt{100{,}000 \times 0.00779 \times 0.99221} \approx 28$, so between 700 and 860 nearly always. The rule for the next mark counts who has actually come in, so the error does not add up. People who arrive after noon get numbers beyond 1, in order of arrival, and the mark reaches them if the seats last.

When she goes in, checkout has to be sure of three things: that the number is hers, that it is below the mark, and that she joined before noon and did not merely compute a number later. The first two it can recompute. The third is what a signed ticket from the join service is for, made by `make_pass`, with the joining time in the place of the expiry.

### A draw that can be checked

"The computer shuffled everybody" is a claim, and people who came away with nothing have reason to doubt it. Did friends of the theatre get good places? With draw numbers the theatre can prove that it did not cheat. Before the sale opens for joining, it publishes the fingerprint of the secret, `sha256(secret)`. A fingerprint gives away nothing useful about a long random secret, but it fixes it: nobody knows a way to find a second secret with the same one. After the sale, it publishes the secret itself. Now anybody can check that the secret matches the fingerprint and compute their own number, and the numbers of a thousand invented accounts to see that they are spread evenly. The theatre could not have picked a convenient secret afterwards.

It could still have picked one *before*, if it had known the account names of its friends and tried many secrets. To close that as well, mix in something that nobody controls and that is only known later, such as the winning numbers of a public lottery drawn that morning. Two rules make this safe to use: the secret for the draw is never used for anything else, since it will be published, and it is made fresh for each show.

This is more proof than most theatres need. The same few lines, though, settle a real question about any draw: could I show, to somebody who does not trust me, how it was done?

## Deep dive 6: the seat map is a hint

The seat map can be a few seconds out of date. It is a hint, and the hold is the truth. When a hold fails, show the refreshed map with an apology.

An exact map would send 33,000 views a second to the leader. A stale one costs at most a failed click, which the conflict response repairs. And the snapshot is cheap: one bit per seat is 250 bytes, rebuilt each second and served from the edge.

```python
def pack_map(free):
    """One bit per seat, 1 for free, in seat order. Two thousand seats make 250 bytes."""
    packed = bytearray((len(free) + 7) // 8)
    for i, is_free in enumerate(free):
        packed[i // 8] |= bool(is_free) << (i % 8)
    return bytes(packed)


def changed_seats(old, new):
    """Positions of the seats that differ between two packed maps of the same house."""
    return [i * 8 + bit for i, (a, b) in enumerate(zip(old, new)) for bit in range(8) if (a ^ b) >> bit & 1]
```

At 250 bytes there is nothing to gain from sending only the changes: the headers of the response are larger than the map. `changed_seats` is for the page, which fades the seats that have just gone, so that a buyer sees the house filling and is less surprised by a refusal.

How stale may it be? The simulated on-sale can answer. Take the busiest minute, from 30 to 90 seconds past noon, and ask what share of the seats shown as free have in fact been taken since the map was made.

| Age of the map | 1 s | 2 s | 5 s | 10 s |
| --- | --- | --- | --- | --- |
| Clicks on a seat that has gone, on average | 7% | 14% | 25% | 38% |

These are averages over all seats; for the front stalls it is worse. A second old costs one click in fourteen, ten seconds would cost more than one in three, and that is the argument for rebuilding every second and not every ten. It is not worth going further. The person needs several seconds to look, so even a perfect map would be old by the time of the click.

Use copies for the map, the event details and the queue page. Use the leader for holds and sales. Mixing these up is the classic way to sell a seat twice: checking availability on a read copy and then writing the hold to the leader is read-then-write again, with a read that may be a second old.

## Deep dive 7: no seats, only a number

The theatre's second stage has no seats. It has room for 600 people standing. That sounds simpler, and one part of it is harder.

A seat has a row of its own, on which a hold can lapse by itself. In a standing area there is just a number left, and every buyer competes for it with `remaining = remaining - 2`. When a hold lapses, nothing happens to that number. No row says "this counts until 12:06". The convenient trick of deep dive 1, that an expired hold *is* a free seat, has gone, and somebody has to put the places back.

The obvious somebody is a job that runs every minute. If it stops, the area sells out with places empty. A better place for the work is in the next request. Whoever wants places first returns the ones that have lapsed, in the same transaction:

```python
STANDING = """
create table if not exists areas (id text primary key, remaining integer not null check (remaining >= 0));
create table if not exists area_holds (
    id integer primary key, area text not null, buyer text not null, places integer not null, held_until integer not null
);
create index if not exists area_holds_by_end on area_holds (area, held_until);
"""


def hold_places(db, area, n, buyer, now):
    """Hold n places in a standing area. Returns the number of the hold, or None if too few places are left."""
    if not 1 <= n <= MAX_SEATS:
        raise TooManySeats(f"between 1 and {MAX_SEATS} places")
    with db:
        lapsed = db.execute("DELETE FROM area_holds WHERE area = ? AND held_until <= ? RETURNING places",
                            (area, now)).fetchall()
        db.execute("UPDATE areas SET remaining = remaining + ? WHERE id = ?", (sum(p for (p,) in lapsed), area))
        if db.execute("UPDATE areas SET remaining = remaining - ? WHERE id = ? AND remaining >= ?",
                      (n, area, n)).rowcount != 1:
            return None                              # the lapsed places have been returned all the same
        return db.execute("INSERT INTO area_holds (area, buyer, places, held_until) VALUES (?, ?, ?, ?)",
                          (area, buyer, n, now + HOLD_SECONDS)).lastrowid


def sell_places(db, hold, buyer, now):
    """Turn a live hold into a sale. The places have already been subtracted, so only the hold's row goes."""
    with db:
        return db.execute("DELETE FROM area_holds WHERE id = ? AND buyer = ? AND held_until > ?",
                          (hold, buyer, now)).rowcount == 1
```

Because the return and the new hold are one transaction, a place is always in exactly one of three spots: in `remaining`, in a live or lapsed hold, or sold. The tests add the three up after every step of a few thousand random ones, in areas of 7, 20 and 600 places, and the sum never changes. An audit should do the same.

Now all buyers of one area want the same row, and its lock is held until each commit is safe on two machines. At 2 to 3 ms a commit, that is 300 to 500 holds a second. The studio needs a handful. A field with 60,000 standing would need about 400 a second in the first minute, which is on the limit. Chapter 6, Splitting and Copying, splits hot counters into several, and the same works here with eight rows of 7,500 places, until the last few. Then one counter holds 3 places, another 1, a third 2, and a group of four is refused although six are left. The remedy is in the slow path: when no single counter has enough, open one transaction, take the counters in a fixed order and collect from several. Only the last buyers ever need it.

## Deep dive 8: tickets that come back

Until two days before the show, a buyer may return tickets for a refund. The law does not require it. In the United Kingdom, for instance, the usual fourteen days for changing your mind do not apply to leisure events on a fixed date. The theatre offers it because empty paid seats look bad and returned ones sell again within the hour.

The order machine grows two states. A captured order becomes *returned* in the same transaction that frees its seats, and *refunded* when the provider has paid the money back:

```python
def give_back(db, key):
    """Return a captured order's tickets. The seats are free again at once; the money follows. True if it was done."""
    with db:
        if db.execute("UPDATE orders SET state = 'returned' WHERE id = ? AND state = 'captured'",
                      (key,)).rowcount != 1:
            return False
        db.execute("""UPDATE seats SET sold = 0, holder = NULL, held_until = NULL, order_id = NULL
                      WHERE order_id = ?""", (key,))
        return True


def refund_returned(db, provider):
    """Pay back every returned order that has not been paid back yet. Returns how many are finished."""
    done = 0
    for key, auth in db.execute("SELECT id, auth FROM orders WHERE state = 'returned'").fetchall():
        try:
            provider.refund(auth)
        except ProviderError:
            continue                                 # stays 'returned': tried again next time
        with db:
            done += db.execute("UPDATE orders SET state = 'refunded' WHERE id = ? AND state = 'returned'",
                               (key,)).rowcount
    return done
```

![The order states of Figure 6 in one row, continued: captured goes to returned, which frees the seats in the same transaction, and returned goes to refunded, when the provider has paid the money back](09-returned.svg)
<p align="center">Figure 10: Two states more. In "returned", the seats are already on sale again and the theatre still owes the money</p>

Compare the direction with a sale. There the seat had to be certain before the money moved. Here the seats go first, too: if the refund came first and the program died, a customer would have the money *and* the tickets. In both cases the step that is recorded in our own database comes before the step that is done by somebody else, and the state in between says what is still owed.

The ticket itself must die at the same moment. The code on it is checked at the door against the seat's row, so a returned ticket opens nothing, and a copy of a ticket that is still valid opens the door once.

### A seat falls from the sky

At 15:12 on a Tuesday two seats in row K are returned. Who gets them? If they simply turn free on the map, they go to a program that looks at the map every second. The manager wanted them to go to the people of the lunch hour. So returned seats are taken by the house, with `hold_back`, and offered by email to the next few names in the old line. Each offer is a hold that lasts an hour instead of five minutes, with a pass to match. If nobody wants them, they go to the map. The line from noon is still in order, which makes it the fairest waiting list there is, provided that it was kept. That is a reason for keeping it which has to be weighed against the reasons for deleting it, below.

### When the show is cancelled

Then all 780 orders are returned at once, and one thing must be different: the seats must not go back on sale. Taking the show off sale comes first, by holding back every free seat, then every order is returned, and every freed seat is held back in turn. The refunds go through `refund_returned` at the pace the provider allows; at five a second they take under three minutes. The emails go out *after* the refunds have been accepted and not before, because the first question of every reader will be "when do I get my money", and the letter can then say that it is on its way.

## Three designs turned down

A design is only as convincing as the alternatives it was compared with. These three were argued for by sensible people, and each would be right somewhere.

### A lock for every seat

*The proposal.* Keep holds out of the database. Put them in an in-memory key-value store, one key per seat, with a command that sets the key only if it does not exist and gives it a lifetime of 300 seconds. Expiry comes free, a hold costs half a millisecond, and the database only hears about sales.

In Redis, the command is `SET seat:10413 acct-4471 NX EX 300`, and on one healthy server it does what it says. The trouble starts with the second server, which you need if one is not to be a single point of failure. By default its copies are asynchronous: the main server answers "yes" first and tells the copy afterwards. Redis's own documentation on locks describes the result.

![Four lanes: Ann, Ben, the main lock server and its copy. Ann sets a lock and is told yes; the main server dies before the copy hears of it; the copy takes over; Ben sets the same lock and is told yes. Both now believe that they hold the seat](09-lost-lock.svg)
<p align="center">Figure 11: The lock server fails between saying yes and passing it on. Two people hold one seat</p>

In Figure 11 the seat is not yet sold twice, because the final sale is still a conditional update in the database, and that will refuse one of them. But look at where that puts the design. The lock server's promise cannot be relied on, so the database must check everything again, and then what was the lock server for? It gives a customer five calm minutes to type in a card number and then says that the seat was never theirs.

It was meant to take load off the database. How much? Thirteen small updates a second, out of the several thousand that the machine can do. The rest of the cost arrives later: a hold of four seats is now four keys, which are not taken together; "how many seats does this account hold?" has no answer without a second structure; and every report needs two sources that can disagree.

*When it would be right.* When the thing you protect is not in a database at all, such as a printer or a call to somebody else's system, when being wrong occasionally is acceptable, and the lock saves duplicate work and not money.

### One desk

*The proposal.* Races exist because many programs decide at once. Let one decide. A single process for each show keeps the house in memory, takes requests one after another, and writes each decision to a log before it answers. That is how a box office worked when it had one window.

This one is attractive, and it is short enough to build:

```python
class SeatDesk:
    """One process that decides every hold of one show, in memory. A decision counts once it is in the log."""

    def __init__(self, seats, log=()):
        self.held = {seat: (None, 0) for seat in seats}        # seat -> (buyer, held until)
        self.log = []
        for entry in log:
            self._record(entry)                      # rebuilding after a crash: decide nothing, repeat everything

    def _record(self, entry):
        self.log.append(entry)                       # in production: safe on two machines before going on
        buyer, until, seats = entry
        for seat in seats:
            self.held[seat] = buyer, until

    def hold(self, seats, buyer, now):
        """[] on success, or the seats that were not free, as hold_seats would answer. The limit per account is left out."""
        seats = sorted(set(seats))
        taken = [seat for seat in seats if self.held[seat][0] not in (None, buyer) and self.held[seat][1] > now]
        if not taken:
            self._record((buyer, now + HOLD_SECONDS, seats))
        return taken
```

There is not a lock in it, and no race either. The tests send the same few thousand random requests to `SeatDesk` and to `hold_seats`, and the answers never differ. On one laptop it decides several hundred thousand holds a second, and rebuilds itself from the log of a whole on-sale in a few milliseconds. Notice that the log holds *decisions* and not requests. "Ann got these seats until 12:06:10" can be replayed at any time, under any clock and by a later version of the code.

Why turn it down? The speed is real and we have no use for it. The log must be safe on two machines before each answer, so a hold still takes 2 or 3 ms, as in the database. Orders, payments, refunds and the audit want a database in any case, so the sale would have to be made certain in two places. And "one process" is a claim that somebody must enforce: when the desk stops answering, a second is started, and if the first was only slow, there are two desks for one house. Preventing that needs an election and a number that rises with each new desk, checked by the log. The database's standby has all this built in, tested by thousands of others.

*When it would be right.* When one show really is too hot for rows in a database. A stadium taking 400 holds a second, with several seats each, through one leader and with a synchronous standby, is close to that point. Many trading systems are built this way.

### A draw instead of a race

*The proposal.* Nobody has to be there at noon. For three days people apply: this show, this many seats, this price band or better. Then applications are put in order by `draw_number` and served one after another by a program that nobody is waiting for. Winners have a day to pay. What they do not take goes to the next in the order.

Count what disappears. The waiting room, since a form can be filled in at any time. The holds, the countdown and the map. The noon peak, signing in included. A hundred thousand applications at 200 bytes each are 20 megabytes. Serving the first 1,300 with `hold_best` takes about three seconds on a laptop. It is by far the cheapest design in this chapter.

It is also fairer. The waiting room's shuffle is already a draw, but one with a condition: you must be free, awake and online at ten to twelve on a Friday. Nurses on shift, teachers in class and anybody whose phone is on the last 3% are not in it.

What it costs is time and feeling. Those who do not pay are replaced in rounds of a day each, and as Figure 1 showed, 40% come back in every round. The house needs five or six days to fill where the race needs half an hour. People cannot choose their seats. And nobody has the pleasure of getting tickets; they are informed of them. The theatre decided to keep the race for the main sale, chiefly because its audience wants to choose seats together on the phone, and to use a draw for the studio on its most popular evenings, when a hundred people want each place.

*When it would be right.* When there are fifty or more people for each place, when the place is a need and not a treat (a school, an allotment, a medical appointment), or when you have two weeks and no engineers. If I could give only one piece of advice about systems like this one, it would be to ask about a draw before designing a race.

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


def reconcile(db, report):
    """Compare the provider's own list of captures, {reference: pence}, with the orders we think were paid."""
    ours = dict(db.execute("SELECT auth, amount FROM orders WHERE state IN ('captured', 'returned', 'refunded')"))
    return {"charged, no order": sorted(report.keys() - ours.keys()),
            "order, not charged": sorted(ours.keys() - report.keys()),
            "different amount": sorted(ref for ref in ours.keys() & report.keys() if ours[ref] != report[ref])}
```

A paid order must own exactly the seats it paid for, and any other order must own none. A double sale shows up as a paid order missing a seat, since each seat's single `order_id` can name only one order; a seat given away shows up as a voided order owning it. House seats pass, because their `order_id` is `'house'`. Run it inside one read transaction, or a sale that commits between two of its queries will look like a fault.

The database cannot see the provider, so `reconcile` compares its orders with the provider's daily report of captured payments, by reference and amount. "Charged, no order" is the list that the manager is afraid of. Each entry is a person who has paid for nothing, and should be telephoned.

Test both by damaging a copy of the data on purpose, as this chapter's tests do. An audit that has never found anything is easy to stop trusting.

### Kill it at every step

An audit finds what went wrong. Better to have looked beforehand, and there is a direct way. Take the real functions, not a model of them, and cut the power after every single step.

```python
class PowerCut(Exception):
    pass


class Fuse:
    """Counts steps, and blows at the given one."""

    def __init__(self, blows_at):
        self.left = blows_at

    def step(self):
        self.left -= 1
        if self.left == 0:
            raise PowerCut


class FusedBoxOffice(sqlite3.Connection):
    fuse = Fuse(0)                                   # already burnt: it can never blow

    def execute(self, *args):
        self.fuse.step()                             # the power may fail before a statement
        rows = super().execute(*args)
        self.fuse.step()                             # or after it, with the transaction still open
        return rows


class FusedProvider(FakeProvider):
    """Can be cut off before it hears a request, or after acting on it and before we hear the answer."""

    def __init__(self, fuse, meanwhile):
        super().__init__()
        self.fuse, self.meanwhile = fuse, meanwhile

    def _call(self, what, *args):
        self.fuse.step()
        answer = getattr(FakeProvider, what)(self, *args)
        self.meanwhile(what)                         # the world does not stop while we wait for the provider
        self.fuse.step()
        return answer

    def authorise(self, key, amount):
        return self._call("authorise", key, amount)

    def capture(self, ref):
        return self._call("capture", ref)

    def void(self, ref):
        return self._call("void", ref)


def kill_everywhere(rival_acts=None):
    """One late payment, killed at every step in turn and then recovered. If `rival_acts` is "authorise" or "capture",
    another buyer asks for one of the seats during that call. Returns {(state when killed, state in the end): cases}."""
    seen = {}
    for blows_at in itertools.count(1):
        db = sqlite3.connect(":memory:", factory=FusedBoxOffice)
        db.executescript(BOX_OFFICE)
        load_house(db, "S1")
        hold_seats(db, "S1", [10412, 10413], "ann", now=0)
        start_order(db, "ann-1", "S1", [10412, 10413], "ann", 17_000, now=200)          # held until 380
        rival = lambda what: what == rival_acts and hold_seats(db, "S1", [10413], "ben", now=400)
        provider = FusedProvider(Fuse(blows_at), rival)
        killed = False
        try:
            db.fuse = provider.fuse
            advance(db, provider, "ann-1", now=400)
        except PowerCut:
            killed = True
        db.fuse = provider.fuse = Fuse(0)            # the power is back
        (before,) = db.execute("SELECT state FROM orders").fetchone()
        recover(db, provider, now=500)
        (after,) = db.execute("SELECT state FROM orders").fetchone()
        money = list(provider.state.values())
        if audit(db) or money != [after]:
            raise AssertionError(f"killed at step {blows_at}: order {after}, money {money}, {audit(db)}")
        seen[before, after] = seen.get((before, after), 0) + 1
        if not killed:
            return seen                              # it ran to the end before the fuse blew
        db.close()
```

Every statement and every message to the provider is a possible moment of death. For each of them, the function restarts the world, runs one late payment into the cut, brings the power back, lets `recover` run once, and then insists on two things: that the audit is clean, and that the provider's state of the money equals the order's.

| Another buyer wants a seat | Runs | Killed in state | Ended |
| --- | --- | --- | --- |
| Never | 29 | started 6, authorised 14, sold 6, captured 3 | All captured |
| While the card is being authorised | 37 | started 10, authorised 18, lost 6, voided 3 | All voided |
| While the money is being captured | 31 | started 6, authorised 14, sold 8, captured 3 | All captured |

Ninety-seven runs take about a second. The middle row is the late payment of this chapter's title: the rival gets the seat, and in none of the 37 places does the buyer lose money. To see that the harness is worth anything, change one line. If `settle_seats` leaves out `ROLLBACK TO seats`, the audit complains in the second row at once, because an order that lost keeps the seat it did get. If `advance` captures before it settles, the provider refuses to void, and the money no longer matches.

The method carries over to any program that changes two systems. List the calls that leave a trace somewhere, put a fuse before and after each, and let a loop find the gap that you did not think of.

## Bots, tabs and touts

One person opens 200 browser tabs. What do you count to stop them holding half of the theatre? Count accounts: one place, one pass and six seats per account, however many tabs. Network addresses are a poor key, since an office shares one (Chapter 8, Fair Use Limits). Verified phone numbers and a per-card limit make extra accounts expensive.

How long can one account keep six seats without paying? `hold_seat` lets a buyer renew, and a script could renew for ever. The pass ends that. It lasts 15 minutes, and holds and orders both require one. The last hold can be made at 14:59 and runs for five minutes, so 20 minutes after admission everything is free again, whatever the script does.

The arithmetic of a tout is more instructive than a list of defences. A tout wants places in the line, and the draw gives every account the same chance. With 100,000 people and 1,300 served, one account has a chance of 1.3%, so to be served 20 times he needs about 1,500 accounts. If an account needs a verified phone number, and a number costs him 50 pence, that is £750 for 20 orders, or 120 tickets. He pays it gladly if he can resell each for £60 more than he paid. Now add the limit per payment card, names printed on the tickets, and return only through the theatre at the original price. The seats are worth no more to him than he paid. The defence that works best is not in the waiting room at all. It is the rule that a ticket cannot be sold for more than it cost.

The law is moving the same way, and differs between countries. In Great Britain it has been an offence since 2018 to use software to buy more tickets than the seller's limit allows, with a view to financial gain, and the government has announced that resale above the original cost will be made illegal. In the United States, the Better Online Ticket Sales Act of 2016 forbids getting round the controls that enforce a purchase limit. Such laws are only useful to a theatre that has *posted* a limit and *kept the evidence*, which is one more use for the seat log. Look up the rules where you are; this is an area in which last year's summary may be wrong.

What remains is detection, and here a modest approach is best. Look for groups: many accounts created on one day, paying with a few cards, sending tickets to one address. Do it after the sale and before the tickets go out, when there is time to look and a person can decide. A rule that fires at 12:01 will refuse some families, with nobody free to answer the telephone.

Fairness can be checked as well as promised. Among people who joined before noon, the time of joining should make no difference. Take the 780 orders and count how many went to people in the earlier half of the early joiners. Expect 390, with a spread of $\sqrt{780 \times 0.25} \approx 14$. A count of 380 is ordinary. If it is 340, more than three spreads away, the shuffle is broken or somebody has found a way round it.

## Security and privacy

**The card number never reaches the theatre.** The payment form is the provider's, shown in a frame or on the provider's page, and the theatre's servers see a reference. This is the cheapest security decision in the design. A business whose systems never store, process or transmit card data has a far shorter list of duties under the card industry's security standard, though not an empty one: the page around the frame must still be protected, since a hostile script there could show a form of its own.

**The provider's notifications are not to be believed.** `POST /payments/events` can be called by anybody who knows the address. Check the provider's signature, and even then use the message only as a nudge: it names an order, and `advance` asks the provider what is true. A forged or repeated message then costs one wasted question. That also removes any worry about messages that arrive in the wrong order, which providers do not rule out.

**A pass is worth money for fifteen minutes.** It should travel in a header or a protected cookie, never in the address of a page, because addresses are copied, logged and shared. It names the account, so a stolen pass can only hold seats for its owner. And the secret that signs passes needs a way to be changed on the day, without shutting out the people who are inside. Exercise 9 is about that.

**The secret of the draw is different.** It will be published. Using one secret for both would hand out free passes for the next show.

The system learns things about 100,000 people of whom 800 become customers. For each kind of data, decide what it is for and when it goes:

| Data | Needed for | Kept |
| --- | --- | --- |
| Line: account and place | Returned tickets, checking the draw | Until the show, then deleted |
| Seat log | Complaints, evidence against touts | 90 days, with accounts replaced by codes after the show |
| Orders | Tickets, refunds, the books | As long as the tax rules require |
| Network addresses | Finding attacks | 14 days |
| Phone number | Proof of a real account | A keyed fingerprint only, enough to spot a second use |

Two kinds are more delicate than they look. A list of those who asked for a wheelchair space is a list of people with a disability, which data-protection law in many countries treats as sensitive, so it belongs in the order and in no report. And a printed ticket with a name and seat tells a stranger where somebody will be, and when their house will be empty. Do not show orders to anybody who merely types an order number.

## A door wide enough for everybody

At last year's sale, a woman who uses a screen reader was admitted, was told about the countdown once a second, and gave up. Nobody had meant to shut her out. Four decisions came from her letter, which is part of the invented story, and each of them is small if it is made early.

**The countdown speaks rarely.** The number on the screen changes every second. The text that a screen reader announces changes at three minutes, one minute and thirty seconds.

**More time for those who ask.** The web accessibility guidelines, WCAG 2.2, say that a time limit should be possible to turn off, adjust or extend, with exceptions where the limit is essential. Their explanation takes ticket sales as an example, and accepts that a short hold may be essential when tickets sell out quickly, provided as much as possible has been moved out of the timed part. So name, address and card are asked for *before* noon, in the waiting room, where there is plenty of time. A setting on the account gives a hold of ten minutes to people who need it, without having to say why. With one buyer in fifty using it, and taking twice as long to pay, the simulated sale is 90% sold about 40 seconds later.

**The line does not require watching.** Place 612 is called at once, but place 1,250 may be called at a quarter past, and a person who has gone to the kitchen must not miss it. The page plays a sound if allowed to, sends a message to the phone, and keeps the turn open for three minutes. Someone who misses it goes back to the head of the line once, and not to the end.

**Wheelchair spaces are not a telephone matter.** Twelve spaces, seats for companions among them, were held back for the phone line, which was engaged all day. The spaces are now ordinary rows with `hold_back` under the reason `access`, offered in a list that is shown on request. Choosing one releases it and holds it for the buyer in the same transaction. Anyone may choose them, without a form or a proof, and the text says who they are for. They are released to general sale on the day before the show and not at half past twelve, when somebody notices that they are "still free".

The manager asked what all this would cost. Two weeks of work, of which the largest part was the form before noon, and that part helps everybody. With names and cards already entered, suppose that paying takes 20 to 90 seconds instead of 60 to 240, which is `paying=(20, 90)` in the simulation. Half the house is then sold at 2:23 instead of 4:29. The end hardly moves, 90% at 12:07 instead of 13:32, because the end belongs to the people who left without saying so.

## When things go wrong at noon

| Failure | How you notice | What to do |
| --- | --- | --- |
| Database leader fails | Health checks; checkout errors | Fail over to the standby, which has every confirmed change; pause admission; extend every live hold by the outage's length |
| Payment provider slow | Authorisation latency climbs | Time limits on every call (Chapter 7); stretched holds cover a few minutes; admission slows by itself as checkout fills |
| Payment provider down | Error rate | Stop admitting, keep holds for their full time, tell buyers plainly |
| Provider notification lost | Orders unfinished after a minute | The recovery worker advances them; nothing relies on notifications |
| Bot surge joins the line | Joins far above verified accounts | Only verified accounts join; limit joins per address and account |
| A bug sells outside the order flow | The audit | Fix it, contact the second buyer, add the case to the audit's tests |

The standby must be *synchronous*, confirming each change before the leader replies (Chapter 6, Splitting and Copying). A confirmed hold lost in a failover would let a second buyer take a promised seat, so a few milliseconds per write is worth paying.

### The failover, rehearsed

"Fail over to the standby" is four words in a table and half a minute that somebody has to live through. The team rehearsed it a week before the sale, by pulling the leader's network cable at four minutes into a simulated noon. These are the notes, tidied up.

| Time | What happened | What was learned |
| --- | --- | --- |
| 12:04:00 | The cable is pulled. 1,033 seats are held, 749 sold | |
| 12:04:03 | First "503" answers from checkout. The pay buttons begin to repeat with their old keys | Nobody pressed "Pay" twice to any effect |
| 12:04:12 | Three missed health checks: the leader is declared dead | The threshold had been ten. That alone would have used up the 30 seconds |
| 12:04:19 | The standby is promoted | |
| 12:04:25 | Checkout has reconnected. Admission is still paused | |
| 12:04:26 | One update is sent to extend the holds; after it, admission is to resume | The order of these two matters |
| 12:04:40 | The update has still not come back, and nobody can hold or buy | See below |

The extension is one statement:

```python
def extend_holds(db, show, stopped, resumed):
    """After an outage, give every hold that was live when selling stopped the time it lost. Returns how many seats."""
    with db:
        return db.execute(
            "UPDATE seats SET held_until = held_until + ? WHERE show_id = ? AND sold = 0 AND held_until > ?",
            (resumed - stopped, show, stopped)).rowcount
```

It must run before anybody can hold a seat again. Otherwise a hold that ran out at 12:04:20, while its owner was staring at an error, is taken by somebody else at 12:04:25, and is no longer there to be extended. It must run once. In a later rehearsal two people each ran it, and everybody had two outages' worth of extra time, which is harmless. In the one after that, somebody typed the times the wrong way round, and every hold *shrank*. It is now a button that records the outage under a number and refuses to handle the same number twice.

![A time axis from 12:03:30 to 12:09:30. Selling stops from 12:04:00 to 12:04:26. Hold A would have ended at 12:04:20, inside the gap, and now ends at 12:04:46; hold B moves from 12:08:10 to 12:08:36; hold C had ended at 12:03:50, before the gap, and is not extended](09-failover.svg)
<p align="center">Figure 12: Holds that were live when selling stopped are moved by the length of the gap. A hold that had already ended stays ended</p>

The surprise was the update that did not come back. The new leader had been told to confirm each change on a standby, as the old one did, and there was no standby any more. So its commits waited, politely and without an error, for a machine that did not exist. PostgreSQL's manual says as much: with synchronous copies required, commits may never complete if a standby is lost. Someone has to choose in advance. The theatre could let the new leader carry on alone, and accept that a second failure in the same half hour would lose confirmed sales. Or it could rent a third machine for the day. It rented the machine, and the rule is "at least one of the two others". In the second rehearsal, selling resumed after 26 seconds and stayed up.

Then they plugged the old leader back in. It woke up believing that it was still the leader, with checkout servers that had kept their connections to it. This is the failure that sells seats twice. Synchronous copies protect against it only in part: an old leader that reaches no other machine cannot confirm anything, but of three machines, one may still be following it. The old machine must be prevented from accepting writes *before* the new one is promoted: by taking away its address, by a rule in the network, or by switching it off. If you rehearse one thing, rehearse this.

## Four incidents

All four are invented. Each is assembled from ordinary mistakes, and in each the first explanation was wrong.

### Held until the year 57972

A puppet festival sells 30 shows on one evening. At 19:00 everything is quick. At 19:20 the box office notices that a show with 240 places has stopped at 190. The map is grey, the order list has not moved for ten minutes, and the line is 400 people long.

*Believed:* bots. Somebody is holding seats and renewing them. The team blocks a range of addresses, then a second one. Sales in the other shows begin to stall in the same way, and now some honest buyers are blocked as well.

*True:* that afternoon, three of four checkout servers had been moved to a new version, in which a library returned the time in milliseconds. A hold written by one of them ran until about second 1,767,269,000,000 of the usual count, which is in the year 57972. If the buyer paid, or pressed "give up", all was well. If they left without saying so, the seat was gone for good. Three in four of the lapsing holds became permanent, and since the sale works in rounds, each round added some more.

![Seats of one show over 45 minutes. In the healthy run held seats melt away and sold reaches the full 240. In the faulty run sales stop at 190 after eleven minutes, and a band of 48 held seats stays for ever](09-stuck-holds.svg)
<p align="center">Figure 13: A simulated show with healthy holds, and the same with three in four of the lapsing holds never ending. In the second, sales stop with 48 seats held by nobody</p>

What gave it away was somebody sorting the seats by `held_until`. *Fixed* by setting the deadline of every hold that lay more than ten minutes ahead to the present moment. *Changed afterwards:* the time comes from the database in every statement; the monitoring asks once a minute for holds that end later than any honest hold could; and a check on the table refuses such a value. The column's comment said "unix seconds". A comment does not stop anything.

### Two pairs of tickets

A folk club switches to a new site in October. In November the treasurer finds 31 pairs of twins among 900 orders: the same account, the same concert, two pairs of seats, a few seconds apart.

*Believed:* people are buying for friends. The audit is clean, every order owns exactly its seats, and the money agrees to the penny. *True:* on slow evenings the "Pay" button showed no reaction for four seconds, and people pressed it again. The page made a new idempotency key *for each press*. The first press had sold them the pair they had chosen. The second, with a new key and the option "best available if mine are gone" left on, had politely sold them another.

The server did everything right. Two different keys are two different purchases; that is what a key means. An audit of seats and money cannot see that a person did not want something. *Fixed* by refunding 31 orders and making one key per purchase, as `PayButton` does. *Changed afterwards:* a daily list of accounts with two orders for one show within ten minutes, read by a human being. It is the only alarm in the system that is about intentions.

### The helpful number

It is five to twelve at a city marathon's entry sale, with 60,000 people on the waiting page. The page has a new line, added on Thursday at the organisers' request: "Places left: 8,000". At noon checkout becomes slow. At one minute past, holds take eight seconds. At two minutes past, the database refuses connections.

*Believed:* the crowd has broken through; the waiting room must be leaking. The team halves admission, and halves it again. Nothing changes, since the number of buyers inside was never the problem.

*True:* the new line was filled by a small service that ran `select count(*)` on the places table, for each page, every ten seconds. That was 6,000 queries a second, each reading 8,000 rows. The waiting room, whose whole purpose is to need no database, had been given one. It had been tested with 50 people. It was reviewed, too: by somebody who looked at the query, which was correct, and not at how often it would run.

*Fixed* at 12:09 by removing the line. *Changed afterwards:* the number is written into the public file once a second by the map builder, where it costs one query a second for any number of readers. And the waiting room's servers no longer have a password for the database. That is a stronger rule than "please don't", because it makes the mistake impossible on a Thursday afternoon.

### The price that moved

An opera house raises the price of its last circle rows during the sale, as agreed with the promoter: from £60 to £75, at 12:20. Next morning there are 38 emails. "Your page said £120 and my bank says £150."

*Believed:* the page was cached. *True:* the page was right when it was drawn. The order worked out its amount from the table of prices when "Pay" was pressed, and in between the table had changed. All 38 had been holding their seats at 12:20. It would have been worse in the other direction: nobody writes to complain about having paid less.

Nothing was charged that the code had not calculated correctly. The mistake was in the model. A price is not a property of a row of seats at the time of payment. It is part of an offer, made to one person for five minutes, and holding the seat was accepting the offer. *Fixed* by refunding £15 a seat, with an apology. *Changed afterwards:* what this chapter's schema does. The price is on the seat, a change of price leaves held seats alone, and the order says what the buyer was shown, so that a disagreement is refused before any money moves. That last check has fired twice since. Both times it was a coupon.

### What they share

In none of these did two people get the same seat. The conditional update did its work every evening. The holes were around it: a unit, a key, a query, a price. Teams that build such systems think hardest about the race for the seat, because it is famous. Give the same hour to the plain facts that travel past it.

## Running the day

![A line of days and hours before and after noon: 14 days before, load test; 7 days, failover rehearsal; 3 days, no more releases; 1 day, people sign in and enter their details; 11:00, extra servers and the line opens; noon; 12:30, tail; 13:00, audit and reconcile; next day, provider's report](09-day-plan.svg)
<p align="center">Figure 14: The sale lasts half an hour. The work around it lasts two weeks</p>

A sale that happens once a year is run by people who have done it at most once. So the plan is written down, and each line has a name beside it. Two decisions are made in advance, because at noon nobody will make them well: who may stop the sale, and what the page says if they do.

### What to watch

| Measure | Healthy (illustrative) | Worry when |
| --- | --- | --- |
| Hold success rate | Over 80% in the first minute, from a one-second map | Under 50%: map stale, or people admitted to an empty shelf |
| Hold latency, 99th percentile | Under 50 ms | Over 300 ms: lock waits or a struggling database |
| People in checkout | 779 at noon, about 320 at 12:05, about 150 at 12:10 | Not falling: payments slow. Zero with seats free: admission stuck |
| Free, held and sold | The curves of Figure 1 | Held flat for ten minutes: holds are not lapsing |
| Latest `held_until` | Within five minutes from now; ten for the longer setting | Anything later |
| Orders unfinished after a minute | A handful | Dozens: provider slow or recovery stopped |
| Audit problems | 0 | Any: wake someone up |

Every row but the last says "something needs attention"; the last says "a promise has been broken", an incident even for one seat.

The healthy values for people in checkout and for the three curves come from the simulation. That is a second use for it, and a good one: it says what noon *should* look like, so that at 12:04 somebody can lay the real curve over the expected one. If the real sale leaves the band of the 21 simulated runs, something is different from what we assumed. It may be harmless, such as people being keener this year. It is always worth a question.

Alarms need thought about the calendar, too. Zero holds a minute is an emergency at 12:03 and perfectly normal at 03:00 or at 12:45, when the house is sold. Tie the alarm to the state of the sale: "fewer than ten holds a minute *while seats are free and people are waiting*".

### A rehearsal that proves something

Three tests, each with its expected result written down first:

1. *The crowd.* 100,000 simulated visitors open the page, join, and ask for their place as real pages would. Expected at the servers: about 1,800 requests a second from the line. If it is 33,000, the pages are not obeying `nextPoll`.
2. *The sale.* 1,300 simulated buyers behave like those in `on_sale`, against the real database with its synchronous standby and the provider's test system. Expected: the house is 90% sold after 12 to 15 minutes, and the audit is clean.
3. *The people.* The staff and forty friends buy tickets for a show that does not exist, on their own phones. Expected: nothing in particular. It was in this test that somebody's bank asked for a code and the page behind it had forgotten the order.

A provider's test system is usually fast and never asks for a code, so the second test does not tell you how the money will behave at noon. Ask the provider, weeks before, how many payments a second your account may make, and tell them the date.

### At 12:01

The runbook for the first minutes is one page. What the person at the keyboard may do without asking, from the mildest to the most drastic:

1. *Pause admission.* Nobody new comes in; everyone inside carries on. It is reversible, and nobody outside notices for a minute.
2. *Lengthen the live holds* by two minutes, if the provider is slow.
3. *Turn off "best available"*, if the leader is struggling. The map still works.
4. *Stop the sale.* Every hold is frozen, the page says when the sale will go on, and the line keeps its order.

Not on the list are restarting checkout, clearing anything and changing a price. "Stop the sale" is on it with the manager's name, and with the sentence for the page already written: "We have paused the sale because of a technical problem. Your place is safe. We will tell you at 12:30 when it goes on." At last year's sale the page said "Error 500".

## Moving from the old box office

The theatre already has a system, eleven years old, in which the counter sells every day. It cannot be switched off for a week, and it cannot be trusted at noon. The move takes a season.

One rule makes it manageable: **a show belongs to exactly one system.** Selling the same house from both, with a program that copies sales back and forth, is the read-then-write race of deep dive 1 stretched over a network and a minute of delay. A column on the show says which system owns it, and the counter's screen opens the right one.

| Step | What happens | Move on when | Way back |
| --- | --- | --- | --- |
| 1. Copy | Every night, all shows are loaded from the old system into the new, and `audit` runs on the copy | A week without surprises. The first run found 14 seats that exist twice in the old system | Delete the copy |
| 2. Shadow | Each sale in the old system is replayed in the new as a hold and an order. Nobody sees it | Both agree, seat by seat, for a month | Stop the replay |
| 3. One small show | A studio evening with 90 seats is sold only by the new system, counter included | The evening is over and the books agree | Load its sales into the old system by hand: 90 rows |
| 4. All new shows | Every show announced from now on belongs to the new system. The old one sells out what it has | A month of daily business | New shows go back to the old system |
| 5. A medium sale | 600 seats at noon with the waiting room switched on, though nobody needs it | The rehearsed numbers and the real ones agree | Announce a new time |
| 6. The big day | | | The plan above |

The way back is widest at the start and narrows with each step. After step 4 a show does not change its owner any more, since moving a half-sold house is the most dangerous operation in the whole table, and there is never a good reason for it. The step that people want to skip is the fifth. It is there because a waiting room which is used once a year has never been used.

## What it costs

The prices are invented. Put in your own.

| Item | In a normal month | In the month of the big sale |
| --- | --- | --- |
| Database leader and standby | £1,240 | £1,240, and £90 for a third machine for a week |
| Checkout, waiting room, map builder | £180 | £180, and £60 for 20 extra servers for a day |
| Edge delivery | £20 | £140 |
| Verified phone numbers, at 4 pence | £10 | £4,000 for 100,000 messages |
| An engineer, at £400 a day | 1 day | 12 days: two weeks of tests and rehearsal |
| Together | about £1,850 | about £10,500 |

Divide the extra £8,650 by the 1,948 tickets, and the big sale costs £4.44 a ticket. The surprise is in the middle. All the machines together cost less than the text messages, and the messages less than the people. A design that saves a server is not worth a day of an engineer's time.

Two rows are worth attacking. Asking only the 5,000 people nearest to the front for a verified number, and at the moment of admission, would cut £4,000 to £200, but it would also let anybody join with a thousand accounts, which spoils the draw. Asking for it once, when the account is made, spreads the cost over years. That is what the theatre does.

The other is the twelve days. A hosted ticketing service sells all of this for a fee, here taken as £1.20 a ticket. The theatre sells about 90,000 tickets a year, so that would be £108,000, against $12 \times £1{,}850 + £8{,}650 \approx £31{,}000$ for its own. At 20,000 tickets a year the comparison turns round: £24,000 against £31,000, before anybody has asked who will repair the thing in August. A middle way is popular for good reason: your own box office, and a hosted *waiting room* for the few days a year that need one. It works because the two parts touch in one place only, the signed pass.

## From one theatre to a ticketing platform

| Stage | Numbers | What changes |
| --- | --- | --- |
| One theatre | 2,000 seats; one big on-sale a year | One database with a synchronous standby; waiting room switched on for the big day |
| A group of 30 venues | A few on-sales at once | Same database; a waiting room per show, admission tuned per venue |
| A national platform | 500 on-sales a week; stadiums of 60,000; 2 million queued | Split the database by show, giving the biggest on-sales a machine each; waiting room as an edge service with draw numbers |

Two rules hold at every stage. One show's seats stay on one machine, so a group's hold remains one ordinary transaction; even a stadium's writes fit. And the crowd never reaches the database.

### Ten times the size

Take an arena: 20,000 seats, a million people. Multiply everything by ten and see what breaks.

The holds do not. The first wave is 8,000 people instead of 779, and they make about 133 holds a second. Each is a few row changes. The map does not either: 2.5 KB instead of 250 bytes.

The *payments* may. Of 8,000 people, 60% pay within the next four minutes, about 20 payments a second, and at the busiest moment perhaps 40. A provider's standard account may allow fewer, and then the bottleneck of the whole sale is a number in a contract. Admission will slow down by itself, as designed, but the remedy is a telephone call a month earlier.

*Signing in* certainly does. Half a million people in ten minutes are 833 a second, and at 0.2 seconds each that is 167 cores. The sale must not depend on it. People sign in days before and receive their draw number then.

And "best available" is over the edge of the table in deep dive 3. Reading 20,000 rows took between 40 and 100 ms on the same laptop, which is at most 25 answers a second under one lock. If half of the 133 holds are of this kind, 66 are wanted. So the search is divided: each stand has its own lock, and a request goes to the best stand that shows more than a few free seats on the map.

### A hundred times

At 500 on-sales a week, the interesting problem is no longer any one of them. The database is split by show, and Chapter 6 describes how. Most shows are small and share a machine by the hundred. The few giants are known in advance, because somebody has booked a stadium, and are moved to a machine of their own the day before. The stadium itself, with 400 holds a second and perhaps 1,000 row changes, still fits on one good leader. If it did not, this is where `SeatDesk` would come back.

What grows faster than the load is the number of *people who decide things*. A venue sets prices, a promoter wants a pre-sale for fans, a sponsor owns 300 seats, a touring manager asks at 11:50 for two more rows to be held back. In a single theatre these are phone calls to one manager. On a platform each is a feature with permissions and a record of who did what. My guess is that such a platform spends ten times as much code on "seats held back" as on the race for the last seat.

And an incident is no longer local. One faulty release can stop 40 sales on a Friday morning. So the platform releases by show: new code serves the quiet shows first, and a show that is on sale today keeps the version it was rehearsed with.

## Three requests that arrived later

The first sale went well, so people wanted more. Each of these came to the team as one sentence. What they cost says something about the design.

**"The friends of the theatre should be able to buy on Thursday."** Four hundred seats, a day early, for 3,000 members. The first idea was to run a second show with its own 400 rows, and it was wrong within a minute: on Friday the unsold ones must join the rest, side by side with them. What the design lacked was a word for *whom a seat is for*. So the seat got a column `pool`, with the value `friends` or `public`, the pass got a field with the same meaning, and the conditional update got one more clause: `AND pool = ?`. At noon on Friday one statement turns the remaining `friends` rows into `public`. The house seats and the wheelchair spaces, which had been treated as sold to somebody called "house", were moved to pools as well, and the trick could be retired. It took three days, two of them for testing.

**"A season ticket: the same seat on five evenings."** To the hold this is nothing new, only more seats: five shows times two people are ten rows in one transaction, taken in order of their ids. The limit of six had to become six *per show*. But one line of this chapter has to be read again. "Split the database by show" is no longer free, because a season ticket would then be a transaction across five machines. If season tickets are common, the thing to split by is the *venue*, or the season, so that everything one person buys together lives together. Nothing about the present system had to change. The answer to a question that nobody had asked yet did.

**"Can the price follow the demand?"** Technically it is one call to `set_price`, and the schema is ready for it, as the opera house's was after its 38 emails. The manager withdrew the request herself, after looking at Figure 1. All seats are held within 90 seconds. A price that follows demand would jump at 12:01, for people who had been told the prices at 11:40 and had waited in line on the strength of them. "I can explain a high price," she said. "I can't explain a moving one to somebody who queued."

The first request changed the schema, the second an assumption, and the third nothing. It is useful to ask of a design which kinds of request it finds easy. This one is good at rules about single seats and at anything that fits into one transaction. It would be bad at anything that needs to look at the whole house for every hold.

## A neighbour of this problem: a run of nights

Many things are sold like theatre seats and are not quite the same. A short list, with the point at which each departs from this chapter:

| What is sold | What stays the same | What changes |
| --- | --- | --- |
| Entry to a road race | The crowd, the line, the payment | No seat, one number: deep dive 7 |
| Garden allotments | One plot, one holder | Nobody is in a hurry: a draw, or a waiting list that runs for years |
| Places at a school | All or nothing for siblings | A need and not a treat: rules decide, never speed |
| A print in an edition of 200 | The rush at the hour of release | No hold is needed if payment is taken from a stored card |
| A pitch on a campsite | Holds, payments, returns | A stay covers several nights in a row |

The last deserves a closer look, because the natural extension of our seat map turns out to be the wrong one.

A lakeside campsite has 40 pitches and a season of 98 nights, which makes 3,920 pitch-nights. Following this chapter, one would make a row for each, and let a guest hold pitch 17 for seven nights in one transaction. That works, and no pitch is ever given twice. It also turns guests away while there is room. Suppose that only two pitches are left with any space: pitch 17 is free on Monday and Tuesday, and pitch 18 on Wednesday and Thursday. A family wants all four nights. There is a pitch free on each of them, and the family is refused.

![Two pitches over four nights. Pitch 17 is free on Monday and Tuesday, pitch 18 on Wednesday and Thursday. Below, the count of free pitches is one on every night, and a stay of four nights fits into the count but into neither pitch](09-nights.svg)
<p align="center">Figure 15: Room on every night, and no pitch for the whole stay</p>

These are lone seats again, in time instead of space. The first remedy that comes to mind is a cleverer choice of pitch. But there is a better question. Why does the booking name a pitch at all? Most guests want "a pitch", and are told which one at the gate.

```python
def stays_wanted(count, nights=98, seed=1):
    """Requests in order of arrival: (first night, number of nights)."""
    rng, wanted = random.Random(seed), []
    for _ in range(count):
        length = rng.choice([2, 2, 3, 3, 5, 7, 7, 14])
        wanted.append((rng.randrange(nights - length + 1), length))
    return wanted


def book_a_pitch(wanted, pitches=40, nights=98):
    """Each stay gets a particular pitch when it is booked: the first one free on all its nights."""
    taken, accepted = [[False] * nights for _ in range(pitches)], []
    for first, length in wanted:
        for pitch in taken:
            if not any(pitch[first:first + length]):
                pitch[first:first + length] = [True] * length
                accepted.append((first, length))
                break
    return accepted


def book_by_count(wanted, pitches=40, nights=98):
    """A stay is accepted if fewer than all the pitches are booked on each of its nights. No pitch is named."""
    booked, accepted = [0] * nights, []
    for first, length in wanted:
        if max(booked[first:first + length]) < pitches:
            for night in range(first, first + length):
                booked[night] += 1
            accepted.append((first, length))
    return accepted


def name_pitches(accepted, pitches=40):
    """Give every accepted stay a pitch, in order of arrival. Never fails if no night is booked beyond `pitches`."""
    free_from, plan = [0] * pitches, []
    for first, length in sorted(accepted):
        pitch = next(i for i, night in enumerate(free_from) if night <= first)
        free_from[pitch] = first + length
        plan.append((first, length, pitch))
    return plan
```

Averages over ten seasons, for a season in which many ask and some must be refused:

| Requests | Nights wanted, as a share of all | Sold with a named pitch | Sold by count |
| --- | --- | --- | --- |
| 600 | 82% | 76.2% | 77.7% |
| 900 | 122% | 86.2% | 89.7% |
| 1,200 | 164% | 89.3% | 93.2% |

For the busy season of 900 requests that is 3.5% of 3,920, or 137 more pitch-nights sold, by *storing less*. Behind it stands a small theorem. If no night has more than 40 stays, then all stays can be given pitches without moving anybody in the middle. Go through them in order of arrival. When a stay begins, at most 39 others are present on that night, so at least one pitch is empty, and it takes that. `name_pitches` is this proof written as a program.

The hold becomes simpler as well. There is one row per night with the number of pitches free, and one statement for the whole stay:

```text
UPDATE nights SET free = free - 1 WHERE night BETWEEN 12 AND 18 AND free > 0
```

If it changes seven rows, the stay is held. If fewer, roll back. All or nothing for a run of nights needs no loop. Lapsed holds must be put back by hand, as in deep dive 7, since these are counters.

Some guests do want pitch 17, because they were there last year. Sell them that, for a little extra, and take it out of the count for those nights. What must not happen is that everyone gets a named pitch because the first design had a map.

The question to carry away: **what exactly did we promise?** The theatre promised K13, and must keep a row for it. The campsite promised a place, and each unnecessary detail in the promise costs it a guest.

## A mock interview: the mammoth

Forty-five minutes, shortened. The indented comments say what the interviewer is weighing.

**Interviewer:** A museum has borrowed a frozen mammoth for ten weeks. They'll sell tickets for a day and a time. Last time they had something like this, there was a queue around the building and the website crashed. Design the ticketing.

**Candidate:** Can I ask about the times first? Does a ticket say "eleven o'clock" and you're out again by noon, or do you just go in at eleven?

**Interviewer:** You go in at your time and stay as long as you like. Slots every quarter of an hour, ten till six, six days a week.

**Candidate:** And why slots at all? To avoid the queue, or because of some limit inside?

**Interviewer:** Both. The fire officer allows 500 people in the exhibition at once. The museum plans 100 tickets a slot.

**Candidate:** How long do people stay?

**Interviewer:** About eighty minutes, last time.

**Candidate:** Then let me check something. A hundred per quarter of an hour is 6.7 a minute, and each stays 80 minutes. That's Little's law: about 530 people inside. More than the fire officer allows. It should be 90 a slot, which gives 480.

> Four minutes in, and the candidate has found a mistake in the brief with one multiplication. The questions looked like small talk and were aimed at exactly this.

**Interviewer:** All right, 90. Go on.

**Candidate:** Thirty-two slots a day, 60 days, so 1,920 slots and about 173,000 tickets. How many people will want them?

**Interviewer:** They expect 60,000 people on the site when sales open, on a Monday at ten.

**Candidate:** If a group is two and a half on average, 60,000 orders are 150,000 tickets. So nearly everybody can be served. That's not like a concert. I don't need to tell 99% of them no. I need to serve them all, without the site falling over, and the fight is only about the weekends. Ten Saturdays and ten Sundays are, let me see, 640 slots, 58,000 tickets.

> The comparison of supply and demand comes before any design, and it changes the character of the problem. A candidate who has memorised "selling concert tickets" would now be building a lottery for people who can all have a ticket.

**Candidate:** The data is small: a row per slot, with the number of places left. Buying means "take three from Saturday the 14th at eleven, if three are left". One conditional update. If it changes a row, you have them.

**Interviewer:** Isn't that row a bottleneck? Everyone wants the first Saturday at eleven.

**Candidate:** The row is locked until the commit is safe, say 3 milliseconds with a standby. That's 300 a second for a single slot. It has 90 places, so about 36 groups get something and then everyone else gets a quick no, which doesn't take the lock for long. I'm not worried about that row.

**Interviewer:** You take the places off when they press "buy"?

**Candidate:** When they choose, and hold them for some minutes. Since it's a counter and not a seat, a hold that runs out has to be given back explicitly. I'd keep a holds table, and each new request for a slot first returns the lapsed ones for that slot, in the same transaction.

**Interviewer:** How long is the hold? And what do you do when the payment arrives a second too late?

**Candidate:** Normally I'd authorise, then take the places, then capture, so that nobody pays for nothing. But let me ask a different question. What happens if you sell 92 tickets for a slot?

**Interviewer:** What do you think happens?

**Candidate:** Nothing. Ten per cent don't turn up on time anyway, I'd guess. There's no chair with two people on it. The hard limit is 500 inside, and that's guarded by somebody counting at the door, not by my database. So a late payment is simply accepted, and the slot goes to 91 or 92. I don't need to stretch the hold, I don't need the lost state, and the payment can be one step, charge, and not two.

> The key moment. The candidate knows the standard answer, says it, and then sees that this problem does not need it. The requirement "never sell twice" was never stated; it was brought along from another problem, and is now put down.

**Interviewer:** So you're saying correctness doesn't matter.

**Candidate:** The money must be exact: nobody charged without a ticket. The count may be off by a few. But I'd write down how many. Say a slot may go to 95, only through late payments, and an alarm if more than one slot in a hundred is above 90. Otherwise "a few" grows.

**Interviewer:** Fine. It's Monday, ten o'clock.

**Candidate:** Sixty thousand people. If they each load a few pages in the first minute that's a few thousand requests a second. The calendar with "plenty, few, none" per slot is the same for everybody, so it goes to the edge, a few seconds old. What reaches us is choosing and paying. If all orders came in the first hour, that's 17 a second on average, maybe 50 at the peak.

**Interviewer:** Do you need a waiting room?

**Candidate:** To be fair, or to protect something?

**Interviewer:** You tell me.

**Candidate:** For fairness, hardly, because almost everyone gets a ticket. But the first Saturday is wanted by everybody, and people who arrive at ten sharp would take it. To protect checkout, yes: if 60,000 press "choose" within a minute, that's a thousand a second. So a simple line, with a random order for those who are there before ten, and I'd let them in at the speed the payment provider allows. If that's 50 orders a second, everyone is through in twenty minutes. I'd show that: "about eight minutes". Here a waiting time is an honest promise, because there's something left at the end.

> Compare this with telling number 31,207 to go for lunch. The same component, a line, with the opposite message, and the candidate derived it from the numbers.

**Interviewer:** Members of the museum come in free. Forty thousand of them.

**Candidate:** Free... So no payment, and there's nothing to stop a member from booking every Saturday, just in case. Then the slots are full on paper and empty in reality. I'd limit the bookings a member may have *open* at one time, say two. When a visit is over they can book another. And if they don't come twice without cancelling, they lose the right to book ahead for a while. Hm, is that too harsh?

**Interviewer:** It's the museum's problem. What does your system need in order to do either?

**Candidate:** To know who came. So the ticket is scanned at the door and that goes back to the booking. The limit is a rule about one member, so I'd keep a row per member with the number of open bookings and change it in the same transaction, with a condition, the same as the slot.

**Interviewer:** A school wants to bring 30 children at eleven on a Tuesday.

**Candidate:** Thirty is a third of a slot. I could let them take 30 places in three slots next to each other, ten each, all or nothing in one transaction, slots in order of time. But they arrive in one bus. I'd rather ask what the museum does now.

**Interviewer:** They ring up.

**Candidate:** Then let them ring up. Somebody holds back places for schools on weekday mornings, when it's quiet, and releases what's left a week before. It's a column on the slot, "kept for schools". I wouldn't build a form for something that happens six times a day and needs a conversation about lunch.

> Good judgement about what not to build. The candidate also avoided the trap of putting groups of 30 into the public flow, with its short holds and its button for "best available".

**Interviewer:** The payment provider goes down at ten past ten.

**Candidate:** Holds are running, and nobody can pay. I stop letting people in, and I tell the ones inside. Then there are two choices. Wait, with the holds extended. Or, for this museum, let people *book* now and pay at the door. That loses a few who don't come, but there are ten weeks. I'd have that switch ready, and the museum decides whether to use it.

**Interviewer:** You wouldn't do that for a theatre.

**Candidate:** No. There the unpaid seat is one that somebody else wanted, and the show is tomorrow. Here, if the slot isn't used, I've lost a ninetieth of a quarter of an hour.

**Interviewer:** Last question. After a week, how does the museum know that it's working?

**Candidate:** From the door. How many people are inside, against 500, through the day. How many of the tickets for a slot came, and when: if a third arrive half an hour early, my slots are decoration. The stay may be longer than 80 minutes, in which case 90 a slot is too many, and I'd want to see that on the second day and not in the seventh week. For the website: orders without tickets, zero. Slots above 90, very few. And I'd look at how many people gave up in the line.

> The answer starts from the building and not from the servers. The stay of 80 minutes was the shakiest number in the whole interview, and the candidate has kept it in mind for forty minutes.

What made this strong was not any single technique. The candidate knew the machinery of holds and payments and used less of it than expected, because each part was tested against the question "what happens if we don't?" One thing was missing. Nobody asked what happens to 173,000 tickets if the mammoth goes home early. Refunds in bulk, the letter, and who decides: a sentence would have been enough.

## What to say in an interview

Lead with the shape: tiny data, intense contention, and a crowd that mostly cannot be served. Then give three decisions, each with its number. Seats are decided by conditional updates on the leader, at about 13 a second. Money moves as authorise, sell, capture, through an order state machine that is safe to rerun. The crowd of 33,000 page views a second waits at the edge, shuffled fairly and admitted, about 1,300 of them in all, as seats become free, with signed passes. Say early what you would ask, and which answer would make you throw this design away for a draw.

## Questions an interviewer may ask you

**Why not a distributed lock per seat?**
The database already holds the answer, and a conditional update protects it in one step. A separate lock is a second system that can disagree, and one that expires during a pause, or is forgotten in a failover, lets two buyers in. At 13 holds a second it would take no load worth taking.

**What if the payment provider is down at noon?**
Stop admitting, keep holds for their full time, and say so plainly; the recovery worker finishes started orders later. If the outage is long, announce a new time: a fair restart beats an unfair scramble. A second provider sounds like the obvious insurance. It is a good one only if a part of the ordinary payments goes through it all year, since a connection that has never been used will not work on the day.

**Why not split one show's seats across machines?**
The throughput is not needed, and a group's all-or-nothing hold would become a transaction across machines. Split by show instead, or by venue if season tickets tie several shows together.

**How do you know nothing was sold twice?**
By construction, because seats are sold only by a conditional update in the same transaction that marks the order sold, and each seat has one `order_id`. By checking, because the audit and the payment reconciliation run after every on-sale. And by trying to break it, because the real code has been killed after each of its steps, with a rival at the worst moment.

**How would you choose the length of the hold?**
From two curves. How long do people take to pay, measured from last year's log, and how does the sale slow down as the hold grows? In this chapter's simulation, going from five minutes to ten moves "99% sold" from 26 minutes to 40. Five minutes covers most payments, and a stretch when payment starts covers the slow ones. If you have no data, start at five and look at how many holds end in a sale during their last minute.

**Which isolation level does this need?**
Read committed is enough for the holds, because each decision is one statement that checks and changes the same row, and the database evaluates the condition again on the newest version. It is *not* enough for the limit of six seats per account, which reads several rows and changes others. Two tabs can both count four. Either lock a row that stands for the account, or run that transaction as serialisable and repeat it when it is refused.

**Why not push the seat map to the browsers over an open connection?**
You can, and for a few thousand buyers it looks lovely. Count first. The map is the same for everyone, 250 bytes, and changes every second. As a file at the edge, it costs the theatre one request a second per edge site, whatever the size of the crowd. As open connections, it is 100,000 connections to keep alive and 100,000 messages a second to send, at the one moment when many of them will drop and reconnect together. Push is worth it when each person must hear something different, or when a second is too long.

**The buyer closes the tab. What happens?**
The browser tries to send a last message that releases the seats. If it arrives, they are free at once. If not, the hold lapses after five minutes. If the payment had already begun, neither matters: the order is on the server, the recovery worker finishes it, and the tickets arrive by email. The person may be surprised, but has what they paid for.

**A customer says: "I was charged and have no ticket." What do you do?**
Ask for the time, the amount and the last four digits, and look for the order, not for the payment. If it is captured, the tickets exist, and it was the email that was lost. If it is voided, the bank is showing an authorisation that will disappear; say when. If there is no order at all, the reconciliation report will have the payment under "charged, no order", and it is refunded today. The three cases take a clerk two minutes with one screen, so build the screen.

**Is it fair to shuffle people who came early?**
It feels unfair to somebody who came at nine. But a place that depends on arriving early goes to those who can sit at a computer all morning, and to scripts, which never sleep. The honest way is to say it beforehand, in large letters: *it makes no difference when you join before noon.* Then nobody has given up a morning for nothing. Without this sentence the shuffle really is unfair.

**How do you stop the staff from buying first?**
Partly you do not need to. House seats are held back openly, and staff may have an allotment. For the rest, staff accounts draw a number like everybody else's, and changes by hand, such as a seat given to an account outside the order flow, appear in the seat log with a name. The audit lists every sold seat that belongs to no order. What defeats abuse here is that someone reads the list.

**Should a theatre oversell, as airlines do?**
Airlines sell more seats than there are because a known share of passengers do not come, and because the next flight is a remedy. A theatre could count its empty paid seats too. But the person turned away has a ticket that says K13, on an evening that will not be repeated, and there is no next flight. The gain is a few seats, and the harm is exactly what the manager asked us to prevent. A museum with timed entry, as in the mock interview, can do it without harm.

**How does the counter sell during the rush?**
Through the same `POST /holds`, with a pass of its own that does not expire. The clerk competes for each seat like anybody else, and has no waiting line, because the people at the counter are already standing in one. If the counter should keep a share, give it a pool of its own rows. Do not give it a way round the conditional update.

**What if two orders arrive for the same seats from the same buyer?**
Two tabs, two keys. Both orders are recorded and both cards are authorised. `settle_seats` lets the first take the seats. The second finds them sold, is marked lost and is voided. The buyer briefly sees two pending amounts and pays one. It would be kinder to notice the open order in `place_order` and to answer with it, and that is a good second version.

**Could you run this on a store that is only eventually consistent?**
The map, the line and the event page, yes: they already are. The hold, no, unless the store offers a conditional write on a single item that every reader and writer agrees about. Many such stores do offer one. Then a single seat is safe, but a family of four needs a transaction over several items, and you should check whether it exists, what it costs and how many items it may touch. By then you have rebuilt what a small relational database does without being asked.

**How do the tickets stop being copied?**
They do not. A picture of a code can be sent to anybody. So the code is only a name for a seat and an order, signed so that nobody can invent one, and the door decides: the first scan opens it, the second is told when and where the first took place. With several doors, the scanners must share that knowledge, or each door must admit only its own rows, which also works when the network in the foyer fails.

**You have two weeks instead of six months. What do you leave out?**
The map, first. "Best available" with a choice of price band sells the same seats, and removes half of the interface. Then draw numbers, returns and pools. What stays is the conditional update, the order states with recovery, the audit, and a plain waiting page with a shuffled list. If even that is too much, hire the waiting room, or propose a draw.

**What is the weakest point of this design?**
The payment provider. Everything else has a spare or a way to slow down. If it answers slowly for ten minutes at noon, holds are stretched, admission stops, and there is nothing to do but wait. You can only make the waiting decent: keep every hold, tell everybody the same thing, and be able to stop and resume without losing the line.

## Exercises

1. A family wants four seats together. How do you make sure they get all four or none?
2. One person opens 200 browser tabs. What do you count to stop them holding half of the theatre?
3. Buyers spend 3 minutes in checkout and you want at most 600 there at once. How many should you admit per minute? If 70% buy 2 seats each, how long does an 1,800-seat house take to sell out? What does the estimate leave out?
4. In a sale, 70% of held seats are paid for and the others come back. How many rounds are needed until less than 1% of the house is unsold? If a round takes 5 minutes, how long is that?
5. A row of ten seats is `. . . X . . . . . .`, where `X` is taken. Which seats does `best_block` give to a pair? Work out the keys of the starts 4 to 8.
6. You are number 1,350 in a line where 1,300 people are likely to be served. Using a mean of 1.5 seats a person and a spread of 1.51, work out your chance of two seats. What should the page say to you?
7. A colleague simplifies the last line of `hold_seat`'s condition to `AND (holder IS NULL OR held_until < ? OR holder = ?)`, "it's the same thing". When is it not? Does it matter?
8. A buyer pays with a £50 gift card and a bank card for the rest. The gift card is a balance in your own database. In which order do you take the gift card, authorise the bank card, sell the seats and capture? Where does each failure leave the customer?
9. The secret that signs passes must be changed at 12:10, while hundreds of people are inside with passes made with the old one. Write a function that accepts both for a while. When may the old one be forgotten?
10. Write a query, as a function, that finds holds which no honest program can have written: those that end later than any hold could, counted from now. Explain the limit you choose.
11. A platform has 2 million people waiting for one show. Compare the requests a second at the theatre's own servers when (a) each page asks for its place every 30 seconds, (b) the mark is a file that 200 edge sites each keep for 2 seconds.
12. Show that `hold_best` can return `[]` although three seats side by side are free in the house and three were asked for. Is this a fault?
13. The nightly audit reports: "order 5f3 (captured) owns [10412], should own [10412, 10413]". The seat log shows that seat 10413 was sold by order 5f3 at 12:04 and by order 77a at 12:05. What are the possible causes, and what do you do in the first hour?
14. A returned order is refunded at the provider, and the program dies before it records this. What happens next, and which property of the provider does that rely on?
15. The limit is six seats per account, and `hold_seats` enforces it. Find a sequence of ordinary calls, with one slow payment and no two things happening at the same moment, after which one account owns twelve seats. Would you close the gap?

### Answers

**1.** `hold_seats` runs the conditional update for all four seats in one transaction and rolls back if any changes no row, so the family holds four or none. Sorting the ids first stops two overlapping families deadlocking. For "best available", `hold_best` chooses the block from the live rows and takes it in the same transaction.

**2.** Accounts. One account gets one place, one pass and six seats, however many tabs it opens. Verified phone numbers and a per-card limit make extra accounts expensive.

**3.** 600 ÷ 3 = 200 a minute. Of those, 140 buy 2 seats: 280 seats a minute, so 1,800 seats take about 6.4 minutes. That is the time for a steady flow. The other 30% hold seats too, and if they leave silently those come back only when the hold lapses, so the last seats sell much later. Expect the tail to be several times as long as the 6.4 minutes.

**4.** After $n$ rounds $0.3^n$ of the house is left. $0.3^3 = 2.7\%$ and $0.3^4 = 0.8\%$, so four rounds, about 20 minutes. At 60% it takes five or six rounds: $0.4^5 = 1.02\%$. A little more determination among the buyers shortens the tail noticeably.

**5.** Seats 4 and 5, counting from 0. The middle of the row is 4.5, and a pair starting at $s$ has its centre at $s + 0.5$.

| Start | Left over in the run 4–9 | Stranded | Distance | Key |
| --- | --- | --- | --- | --- |
| 4 | 0 left, 4 right | 0 | 0 | (0, 0, 4) |
| 5 | 1 left, 3 right | 1 | 1 | (1, 1, 5) |
| 6 | 2 left, 2 right | 0 | 2 | (0, 2, 6) |
| 7 | 3 left, 1 right | 1 | 3 | (1, 3, 7) |
| 8 | 4 left, 0 right | 0 | 4 | (0, 4, 8) |

The run of three on the left offers starts 0 and 1, both of which strand one seat, so start 4 wins.

**6.** The 1,349 people before you use $1.5 \times 1{,}349 \approx 2{,}024$ seats on average, with a spread of $1.51 \times \sqrt{1{,}349} \approx 55$. You need them to use at most 1,946, which is 1.4 spreads below the average. The chance is about 8%, and `chance_of_seats(1350)` agrees. The page should not say "8%", which many people read as a promise that somebody broke. It might say: "It is unlikely that seats will be left when it is your turn. If you stay, we will know in about fifteen minutes."

**7.** At the exact second at which the hold ends. A hold until 12:06:10 stops counting *at* 12:06:10, since `sell_seat` asks for `held_until > now`. With `<`, there is one second in which the old holder can no longer buy and nobody else can hold. No seat is sold twice and nobody will ever notice, yet the two conditions should be exact opposites, so that every moment belongs to exactly one side. The same slip in the other direction, `held_until >= now` in `sell_seat`, gives a second that belongs to two people. That one matters.

**8.** Authorise the bank card, then, in one transaction, take the £50 from the balance and sell the seats, then capture. The gift card belongs to our own database, so it can move together with the seats, and that removes one state. If the card is refused, nothing has happened. If the seats have gone, the transaction is rolled back with the £50 in it and the authorisation is voided. If the program dies after the transaction, the order is "sold" and recovery captures. Taking the gift card first, by itself, would create a new way to be charged for nothing.

**9.** Try each secret in turn:

```python
def check_any(secrets, token, show, now):
    """Accept a pass signed with any of the secrets, the newest first. For the minutes after a change of secret."""
    for secret in secrets:
        account = check_pass(secret, token, show, now)
        if account is not None:
            return account
    return None
```

New passes are signed with the new secret only. The old one may be forgotten when the last pass made with it has expired, 15 minutes after the change. If the secret was changed because it has *leaked*, this is no help, since every forged pass would be accepted too. Then the old secret must go at once, and the people inside get new passes in exchange for their account and a place that the line remembers.

**10.** An ordinary hold ends 300 seconds after it is written, and a stretched one 180 seconds after payment starts, so nothing honest lies more than 300 seconds ahead, plus a little for clocks. An outage extension adds its own length.

```python
def overlong_holds(db, now, allowance=60):
    """Unsold seats whose hold ends later than any honest hold could. Should always be empty."""
    limit = now + max(HOLD_SECONDS, PAYMENT_SECONDS) + allowance
    return db.execute("SELECT id, holder, held_until FROM seats WHERE sold = 0 AND held_until > ? ORDER BY id",
                      (limit,)).fetchall()
```

People with the ten-minute setting from "A door wide enough for everybody" need a larger allowance, or a column that says so, and so do the hour-long offers of returned tickets. In the puppet festival, this query would have fired within a minute of the first bad hold.

**11.** (a) $2{,}000{,}000 / 30 \approx 67{,}000$ a second. (b) Each edge site asks once every 2 seconds, so 200 sites make 100 a second, and the number of people does not appear in the sum. The price is that a person learns of the new mark up to 2 seconds late.

**12.** Seats 39 and 40 of one row and seat 1 of the next are neighbours in number and not in the room, so `free_rows` never joins them. More interestingly, three free seats side by side may exist at 12:01:30 and be held a moment later, before the request gets the lock. And a third way: three seats that a buyer holds *himself* do not count as free for him. The first two are right. The last can surprise a buyer who presses "best available" again hoping for something better, so offer to release his seats first.

**13.** Since each seat names one order, the later sale has overwritten the earlier. No published path does that, because `sold = 0` is part of every condition. So somebody or something wrote to the table directly: a repair by hand, an import, an old leader that came back after a failover, or a new release with a changed statement. In the first hour: stop that show's sales; find out from the log whether more seats were affected and what wrote at 12:05; hold two good house seats; and telephone the *second* buyer, before either of them learns of it at the door. The cause can wait until the afternoon. The call cannot.

**14.** The order stays "returned", and the next run of `refund_returned` asks for the refund again. This relies on the provider treating a repeated refund of the same payment as the same refund, as `FakeProvider` does. With a real provider, send an idempotency key made from the order's number, and check first whether the payment is already refunded if the earlier attempt is older than the time for which keys are remembered.

**15.** The gap is the kindness in `settle_seats`. Ann holds six seats at 12:01, presses "Pay" for them, and her bank takes ten minutes. After her stretched hold has run out, those seats no longer count as hers, so she may hold six others, and buys them. Then the first payment arrives, nobody has taken the first six, and `settle_seats` gives them to her:

```python
def twelve_seats():
    """One account, two orders of six seats, and a bank that takes ten minutes over the first."""
    db, provider = open_box_office(), FakeProvider()
    load_house(db, "S1")
    first, second = list(range(10_000, 10_006)), list(range(10_006, 10_012))
    hold_seats(db, "S1", first, "ann", now=0)
    place_order(db, "slow", "S1", first, "ann", 51_000, now=60)
    hold_seats(db, "S1", second, "ann", now=400)               # the first hold ended at 300
    place_order(db, "quick", "S1", second, "ann", 51_000, now=420)
    advance(db, provider, "quick", now=425)
    advance(db, provider, "slow", now=660)
    return db.execute("SELECT count(*) FROM seats WHERE holder = 'ann' AND sold = 1").fetchone()[0]
```

It returns 12. To close the gap, count the account's seats in `settle_seats` as well, after the updates, and let the order be lost if there are more than six. Should you? A person who does this has paid for twelve seats at the full price, and needs a slow bank to do it. For a tout it is hardly a method. The theatre left it open and put a line in the daily report. Finding the gap mattered more than closing it, since the next one might be cheaper to use.

## Summary

Selling the last seat is a correctness problem dressed as a scale problem. Decide each seat with one conditional update on the leader, and let holds lapse by comparing a deadline with the clock. Hold a group's seats in one transaction, in a fixed order, with the per-account limit checked inside it, and keep the price on the seat so that it is part of what was held.

Take money in three steps and drive each order through explicit states, so crashes, timeouts and repeated messages never charge anyone for a seat they lack. One purchase has one key, from the button to the provider. Kill the real code at every step to see whether this is true.

An estimate of a steady flow misleads about a sale. The house sells in rounds, as holds lapse, and the last tenth takes most of the time. Admit people against the seats that nobody inside is already choosing, and tell the others within a minute how good their chance is.

Choose "best available" from the live rows and look at more than one row. Where there are no seats but only a number, returning lapsed holds becomes work that somebody must do. Where nobody needs a particular place, do not promise one.

Keep the crowd at the edge, with a fair waiting room, signed passes and a seat map that is a cheap hint rather than the truth. Before building a race, ask whether a draw would do.

Then check the promise: audit every on-sale, reconcile every payment, rehearse the failover with the old leader coming back, and look hardest at the plain things around the race, such as units, keys, queries and prices.
