# 05. Things That Change State

An order is placed, paid, packed and sent. A door is open, closed or locked. When the actions allowed depend on what has happened so far, make the states visible in the design.

## The trouble with flags

It is tempting to add a yes-or-no field for each step: `is_paid`, `is_packed`, `is_sent`, `is_cancelled`. Four flags allow sixteen combinations, and perhaps five make sense. Nothing prevents an order from being sent and cancelled at once, and sooner or later one will be.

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

## When states behave differently

Sometimes the states differ in more than which moves they allow. A music player that is *playing* responds to every button differently from one that is *paused*. Then it can pay to give each state its own class with the same methods, and let the player pass each button press to its current state. Use this when the table has grown full of special cases, and not before.

## Time is an event too

"Cancel unpaid orders after a day" is another row in the table: *placed, expire, cancelled*. Pass the current time in from outside instead of reading the clock inside the class, so that a test does not have to wait a day.

## Try it

1. Draw the table for a washing machine. Which events should be ignored, and which should raise an error?
2. Add returns to the order table. Which new states do you need?
