# 09. Selling the Last Seat

A theatre puts 2,000 seats on sale at noon, and 100,000 people are waiting. This is a small amount of data with a great deal of competition for it, which makes it a good lesson in correctness.

## What has to be true

- A seat is never sold twice.
- Someone choosing a seat has a few minutes to pay without losing it.
- Seats that are not paid for go back on sale.
- People are treated fairly, and the site stays up.

Two thousand rows would fit in a spreadsheet. All the difficulty is in the first requirement and the last.

## A seat has three states

![A seat goes from free to held to sold, and back to free if the hold runs out](seat-states.svg)
<p align="center">Figure 1: The life of one seat</p>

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

Expired holds need no clean-up job. An old hold simply stops counting, because its time is compared with the clock whenever somebody asks.

## The payment that arrives late

A buyer pays at 4 minutes and 59 seconds, and the confirmation arrives at 5 minutes and 2 seconds. By then the seat may belong to someone else.

One answer is to *authorise* the card first, then mark the seat as sold, and only then *capture* the money. If the seat has gone, cancel the authorisation and nothing has been charged. It also helps to extend the hold when payment begins.

## A hundred thousand people at noon

The database can settle a few thousand of these contests per second. It cannot serve a hundred thousand people who are refreshing a page. Keep the crowd away from it:

1. Send visitors to a waiting room, which is a light page that needs no database.
2. Give everyone who arrives before noon a random place, so that a fast connection is not an advantage.
3. Admit people at a rate the checkout can handle.
4. Give each admitted person a signed pass that expires.

The seat map can be a few seconds out of date. It is a hint, and the hold is the truth. When a hold fails, show the refreshed map with an apology.

## What about reading from copies?

Use copies for the map, the event details and the queue page. Use the leader for holds and sales. Mixing these up is the classic way to sell a seat twice.

## Try it

1. A family wants four seats together. How do you make sure they get all four or none?
2. One person opens 200 browser tabs. What do you count to stop them holding half of the theatre?
