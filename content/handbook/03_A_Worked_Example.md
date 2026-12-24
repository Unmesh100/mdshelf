# 03. A Worked Example

This chapter is a short design discussion about the waiting list at a public library. It shows how transcripts, figures, code and tables sit together on a page.

## Agree on the problem

**Interviewer:** Readers want to reserve a book that is already on loan. How would you build that?
**Candidate:** Can a reader reserve one particular copy, or any copy of the title?
**Interviewer:** Any copy. They only care about the title.
**Candidate:** What happens when a copy comes back and the next reader never collects it?
**Interviewer:** Keep it at the desk for three days, then offer it to the next person.

So the list belongs to a title, not to a copy, and every offer has a deadline.

## Follow one reservation

![A reservation moves from waiting to ready, then to collected or expired](hold-states.svg)
<p align="center">Figure 1: The life of a reservation</p>

A reservation starts as *waiting*. When a copy is returned, the oldest waiting reservation becomes *ready*. It ends as *collected* or, after three days, as *expired*, which frees the copy for the next reader.

## Sketch the core

### Python
```python
from collections import deque
from datetime import timedelta

PICKUP_WINDOW = timedelta(days=3)

class WaitingList:
    def __init__(self):
        self.waiting = deque()
        self.ready = {}  # reader -> pickup deadline

    def reserve(self, reader):
        if reader not in self.waiting and reader not in self.ready:
            self.waiting.append(reader)

    def copy_returned(self, now):
        if self.waiting:
            self.ready[self.waiting.popleft()] = now + PICKUP_WINDOW

    def expire(self, now):
        late = [r for r, deadline in self.ready.items() if deadline <= now]
        for reader in late:
            del self.ready[reader]
            self.copy_returned(now)
```

### JavaScript
```javascript
const PICKUP_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

class WaitingList {
  waiting = [];
  ready = new Map(); // reader -> pickup deadline

  reserve(reader) {
    if (!this.waiting.includes(reader) && !this.ready.has(reader)) this.waiting.push(reader);
  }

  copyReturned(now) {
    if (this.waiting.length) this.ready.set(this.waiting.shift(), now + PICKUP_WINDOW_MS);
  }

  expire(now) {
    const late = [...this.ready].filter(([, deadline]) => deadline <= now);
    for (const [reader] of late) {
      this.ready.delete(reader);
      this.copyReturned(now);
    }
  }
}
```

## Weigh the choices

| Choice | Good for | Cost |
| --- | --- | --- |
| Check deadlines once a day | Very simple to run | A copy can sit idle for up to a day longer |
| Check deadlines when the desk opens a title | No scheduled job | Quiet titles are never checked |
| Schedule a check per reservation | Copies move on promptly | More moving parts |

If a title has $c$ copies, each loan lasts about $d$ days and a reader is number $p$ in the list, a rough estimate of the wait is:

$$w \approx \frac{p \cdot d}{c}$$

With 3 copies, 14 day loans and 6 people ahead of and including the reader, that is about 28 days.

## Sum up

A small library can start with the daily check. It is easy to explain to staff, and the cost is at most one extra day on the shelf.
