import type { Quiz } from "../../types";

export const quiz: Quiz = {
  id: "objects-with-purpose",
  title: "Objects With Purpose: design choices",
  book: "objects-with-purpose",
  about: "Twenty questions, two per chapter, on giving behaviour to the right object, drawing boundaries, parts over parents, swappable rules, state, events, construction and the three worked designs.",
  questions: [
    {
      id: "q01",
      q: "In a bike-share scheme, the price of a hire depends on the minutes ridden and on the fee, rate and cap, which marketing changes often. Which object should work out the price?",
      options: [
        "`Tariff`, handed the minutes by the hire.",
        "`Ride`, because it knows the minutes.",
        "`Member`, because the price goes on their balance.",
        "A `PricingManager` that reads the ride and the tariff.",
      ],
      answer: 0,
      explain: "When a job needs facts from two objects, give it to the one whose facts change more often for business reasons and pass it the other fact. Putting pricing in `Ride` ties it to marketing changes it has nothing to do with, and a manager that reads both is where rules go to hide.",
      see: "01-start-from-behaviour",
    },
    {
      id: "q02",
      q: `What does this print?

\`\`\`python
class Locker:
    def __init__(self):
        self.contents = None
        self.log = []

    def store(self, item, paid):
        self.log.append(f"stored {item}")
        if self.contents is not None:
            raise ValueError("locker in use")
        if paid < 2:
            raise ValueError("pay 2 first")
        self.contents = item

locker = Locker()
try:
    locker.store("bag", paid=1)
except ValueError:
    pass
print(locker.contents, locker.log)
\`\`\``,
      options: ["`None []`", "`None ['stored bag']`", "`bag ['stored bag']`", "`bag []`"],
      answer: 1,
      explain: "The log is changed before the checks, so a refused call still records a bag that was never stored. Every step that might refuse should come before the first change: validate, then change.",
      see: "01-start-from-behaviour",
    },
    {
      id: "q03",
      q: "`format_cents` prints amounts on the invoice page, and `to_decimal_string` sends amounts to the accounting API. Today their code is identical. Should they be merged?",
      options: [
        "Yes: identical code always means a missing shared function.",
        "Yes, with a comment that says which callers rely on it and why.",
        "No: they serve different masters, so they will change for different reasons.",
        "No, because two classes should never share a helper function.",
      ],
      answer: 2,
      explain: "One answers to the page's designer and the other to the API, and code that looks the same but changes for different reasons should stay separate. Once merged, a small tweak to the page would quietly change what the API receives.",
      see: "02-drawing-the-lines",
    },
    {
      id: "q04",
      q: "`Billing` holds the invoice rules and must save each invoice. Which arrangement keeps the rules independent of the database?",
      options: [
        "`Billing` owns a small interface with `save`; an adapter implements it and is passed in at start-up.",
        "`Billing` imports the database store and calls it directly, since it is the only store.",
        "`Billing` reads the settings file and builds the right store itself when it is created.",
        "`Billing` depends on the store's full interface, with search and delete, so it is ready for later needs.",
      ],
      answer: 0,
      explain: "The arrows should point at the rules: they own a small port in their own words, adapters translate to real technology, and one composition root joins them. Building the store inside `Billing` draws the line on paper only, and a full interface makes every fake implement methods `Billing` never uses.",
      see: "02-drawing-the-lines",
    },
    {
      id: "q05",
      q: "A juice bar offers 3 sizes, 4 bases and an optional ginger shot, in any mix. How many classes does one subclass per combination need, and how many small values do parts need?",
      options: [
        "9 classes; 9 values.",
        "12 classes; 8 values.",
        "24 classes; 8 values.",
        "24 classes; 24 values.",
      ],
      answer: 2,
      explain: "Subclasses multiply: 3 × 4 × 2 = 24. Parts only add: 3 sizes, 4 bases and 1 shot make 8 values, and any combination is just a drink holding some of them.",
      see: "03-parts-instead-of-parents",
    },
    {
      id: "q06",
      q: `What does this print?

\`\`\`python
class Basket:
    def __init__(self):
        self.items = []

    def add(self, item):
        self.items.append(item)

    def add_all(self, items):
        for item in items:
            self.add(item)

class CountingBasket(Basket):
    def __init__(self):
        super().__init__()
        self.count = 0

    def add(self, item):
        self.count += 1
        super().add(item)

    def add_all(self, items):
        self.count += len(items)
        super().add_all(items)

b = CountingBasket()
b.add_all(["tea", "latte"])
print(b.count)
\`\`\``,
      options: ["`0`", "`2`", "`3`", "`4`"],
      answer: 3,
      explain: "The parent's `add_all` happens to call `self.add`, which is the overridden one, so each item is counted twice. The subclass depends on how its parent calls itself, which the parent never promised: the fragile base class. Holding a `Basket` as a part and delegating avoids it.",
      see: "03-parts-instead-of-parents",
    },
    {
      id: "q07",
      q: `Prices are in cents. What does this print?

\`\`\`python
def resident(cents):
    return cents * 9 // 10

def voucher(cents):
    return max(0, cents - 200)

price = 1500
for rule in [voucher, resident]:
    price = rule(price)
print(price)
\`\`\``,
      options: ["`1150`", "`1170`", "`1300`", "`1350`"],
      answer: 1,
      explain: "The voucher comes off first, leaving 1300, and 10% off that gives 1170; in the other order the answer is 1150. Neither is wrong, so the business must choose the order, and a test should pin it with an example they have agreed.",
      see: "04-rules-you-can-swap",
    },
    {
      id: "q08",
      q: "The council adds \"a flat 5.00 for anything over two hours\" to a car park where two hours already cost 6.00. Regulars learn to stay one extra minute. Which test would have caught this before the signs went up?",
      options: [
        "Price every minute of a day's stays and check the price never goes down.",
        "Test each band on its own with one typical stay in the middle of the band.",
        "Test a stay of exactly 24 hours to make sure the cap still applies.",
        "Compare today's prices with yesterday's for a random sample of stays.",
      ],
      answer: 0,
      explain: "Each band can be right on its own while the whole tariff is wrong at the edge between them. A property such as \"a longer stay never costs less\", checked for every minute, catches it in a moment; a typical value from the middle of a band never touches the boundary.",
      see: "04-rules-you-can-swap",
    },
    {
      id: "q09",
      q: "An order keeps five yes-or-no fields: `is_paid`, `is_packed`, `is_sent`, `is_cancelled` and `is_refunded`. How many combinations can it hold, and what is the trouble?",
      options: [
        "5, one per step, so the flags match the process exactly.",
        "10, one per pair of flags, which a few checks can cover.",
        "25: five steps, each with five possible next steps.",
        "32, most of them nonsense such as sent and cancelled at once.",
      ],
      answer: 3,
      explain: "Five independent flags give 2⁵ = 32 combinations, and only a handful make sense; nothing stops the contradictions, so sooner or later one happens. One state field, moved only through a table of allowed moves, cannot hold them.",
      see: "05-things-that-change-state",
    },
    {
      id: "q10",
      q: "Two staff members act on the same paid order at once: one cancels it, the other packs it. Both load it as *paid*, apply their move and save. How do you stop one save silently overwriting the other?",
      options: [
        "Save only `WHERE state = 'paid'`, and treat no row changed as a refusal.",
        "Load the order again and check its state in memory just before saving.",
        "Let the last save win, since the history table records both moves.",
        "Add an `is_locked` flag that each person sets while they work.",
      ],
      answer: 0,
      explain: "Saving with a condition on the state you read makes the database the referee: the second update finds the state already changed and matches nothing. A fresh check in memory still leaves a gap before the write, and another flag brings back the problem that named states were meant to solve.",
      see: "05-things-that-change-state",
    },
    {
      id: "q11",
      q: `The bulletin delivers each announcement to its listeners in order. What does this print?

\`\`\`python
class Bulletin:
    def __init__(self):
        self.listeners = {}

    def listen(self, topic, fn):
        self.listeners.setdefault(topic, []).append(fn)

    def announce(self, topic, event):
        for fn in list(self.listeners.get(topic, [])):
            fn(event)

log = []
b = Bulletin()
b.listen("sale", lambda e: log.append("log sale"))
b.listen("sale", lambda e: b.announce("low_stock", e))
b.listen("sale", lambda e: log.append("email receipt"))
b.listen("low_stock", lambda e: log.append("log low stock"))
b.announce("sale", "S1")
print(log)
\`\`\``,
      options: [
        "`['log sale', 'email receipt', 'log low stock']`",
        "`['log sale', 'log low stock', 'email receipt']`",
        "`['log low stock', 'log sale', 'email receipt']`",
        "`['log sale', 'email receipt']`",
      ],
      answer: 1,
      explain: "Delivery is depth-first: the second sale listener's announcement is delivered in full before the third sale listener runs. Queueing nested announcements until the current one finishes would give the first order, and also makes loops easier to catch.",
      see: "06-letting-others-know",
    },
    {
      id: "q12",
      q: "The till's computer restarts just after the card is approved and before the in-memory bulletin reaches the receipt mailer. No receipt is ever sent. What is the fix?",
      options: [
        "Make the bulletin retry each listener three times before giving up.",
        "Have the till call the mailer directly before it confirms the sale.",
        "Save a \"receipt due\" record with the sale; a follower sends from it.",
        "Catch the mailer's errors in `on_error` and log them with the sale number.",
      ],
      answer: 2,
      explain: "An announcement in memory dies with the program, and so do retries and logs. For work that must happen, write the fact down with the action, let a follower work through the record at least once, and make its handler safe to repeat.",
      see: "06-letting-others-know",
    },
    {
      id: "q13",
      q: `Times are minutes from midnight. What does this print?

\`\`\`python
class Slot:
    def __init__(self, start, end):
        if end <= start:
            raise ValueError("end must be after start")
        self.start, self.end = start, end

choir = Slot(1080, 1140)
yoga = choir
yoga.end = 1050
print(choir.start, choir.end)
\`\`\``,
      options: ["`1080 1140`", "A `ValueError` is raised.", "`1080 1050`", "`1050 1140`"],
      answer: 2,
      explain: "`yoga` is the same object as `choir`, so changing it changes the choir's slot too, and the constructor's check never runs on a field set later. Make slots unchangeable values and return a new, checked slot from a method such as `moved`.",
      see: "07-making-things-properly",
    },
    {
      id: "q14",
      q: "The booking system needs exactly one pool of database connections. What is the better way to provide it?",
      options: [
        "Keep it in a module-level global that any class can import.",
        "Give the pool class a method that creates it the first time anyone asks.",
        "Let each class open its own pool and close it when it is finished.",
        "Create the pool once when the program starts, and pass it to whatever needs it.",
      ],
      answer: 3,
      explain: "\"Exactly one\" is a decision about how the program is assembled, so make it at start-up and hand the object in. A global, or a class that hands out its one instance, is quicker to write but hides who depends on it, and tests begin to affect each other.",
      see: "07-making-things-properly",
    },
    {
      id: "q15",
      q: "Each flat may book at most two washes a day, on any of the three machines. Which object should enforce that limit?",
      options: [
        "The `LaundryRoom`, since only it sees all of a flat's bookings.",
        "Each `Machine`, since it holds the bookings.",
        "The resident's app, before it sends the request.",
        "A `Booking`, by refusing to be created a third time.",
      ],
      answer: 0,
      explain: "Machine A knows about flat 2A's booking on A but not about 2A's booking on C, so a promise that spans machines must live with the object that sees them all. The app may warn early, but a rule kept only in a client can be bypassed.",
      see: "08-a-shared-laundry-room",
    },
    {
      id: "q16",
      q: "Machine C is the only one free from 10 to 12. Two phones press \"book\" in the same second; both threads ask \"is C free?\", both hear yes, and both try to take it. In a single process, what closes the gap?",
      options: [
        "Check twice before taking, which makes the window much smaller.",
        "Return `None` from `book` whenever a machine looks busy.",
        "Wait a random few milliseconds before each booking starts.",
        "Hold one lock across both the check and the take.",
      ],
      answer: 3,
      explain: "It is a check-then-act race: the answer is out of date by the time the act happens, and checking more often only narrows the gap. A lock lets one request at a time into the room, so the second waits and then finds C taken; with a database, a transaction and constraints do the same job.",
      see: "08-a-shared-laundry-room",
    },
    {
      id: "q17",
      q: `Amounts are whole cents. What does this print?

\`\`\`python
def split(total, weights):
    whole = sum(weights.values())
    shares = {n: total * w // whole for n, w in weights.items()}
    left = total - sum(shares.values())
    order = sorted(weights,
                   key=lambda n: (-(total * weights[n] % whole), n))
    for n in order[:left]:
        shares[n] += 1
    return shares

print(split(500, {"Dev": 1, "Ema": 2}))
\`\`\``,
      options: [
        "`{'Dev': 166, 'Ema': 334}`",
        "`{'Dev': 167, 'Ema': 333}`",
        "`{'Dev': 166, 'Ema': 333}`",
        "`{'Dev': 166.67, 'Ema': 333.33}`",
      ],
      answer: 1,
      explain: "Rounded down, the shares are 166 and 333, leaving one cent, and it goes to the largest remainder: Dev's exact share, 166.67, lost more in rounding than Ema's 333.33. The shares always add up to the total, which the version without the extra cent fails to do.",
      see: "09-splitting-the-bill",
    },
    {
      id: "q18",
      q: "After a weekend the balances are Ana +70, Ben +30, Cass −30, Dev −40 and Ema −30. What is the fewest number of payments that settles everyone?",
      options: ["`2`", "`3`", "`4`", "`5`"],
      answer: 1,
      explain: "Ben and Cass cancel out on their own, and Ana, Dev and Ema form a second group that sums to zero; with 5 people in 2 such groups, the minimum is 5 − 2 = 3. A plan that ignores the groups can need 4, one fewer than the number of people.",
      see: "09-splitting-the-bill",
    },
    {
      id: "q19",
      q: "In an editor with undo and redo stacks, you type `Exit`, then ` Romeo`, press undo, type ` Juliet`, and press redo. What is the text?",
      options: [
        "`Exit Romeo Juliet`",
        "`Exit Juliet Romeo`",
        "`Exit Romeo`",
        "`Exit Juliet`",
      ],
      answer: 3,
      explain: "Typing ` Juliet` is a new action, so it empties the redo stack and the redo does nothing. The old ` Romeo` action was made for a document that no longer exists, so replaying it could put text in the wrong place.",
      see: "10-undo-and-redo",
    },
    {
      id: "q20",
      q: "The script editor gains a \"send to cast\" button that emails the current scene. How should undo deal with it?",
      options: [
        "Put the send on the history like any other action, and have its `reverse` email a retraction.",
        "Put the send on the history, and make redo send the email again.",
        "Keep it off the history: hold the email for a few seconds with a Cancel button.",
        "Turn undo off for the rest of the session once a scene has been sent.",
      ],
      answer: 2,
      explain: "Undo changes the document; it cannot recall an email, so actions on the history should only compute text. A short delay with a way to cancel handles second thoughts, and keeping a copy of what was sent answers \"which version did the cast get?\"; a retraction cannot unread the first email.",
      see: "10-undo-and-redo",
    },
  ],
};
