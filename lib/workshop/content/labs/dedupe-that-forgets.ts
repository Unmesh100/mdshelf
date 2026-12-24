import type { Lab } from "../../types";

const buggy = `class Deduper:
    """Says whether an event is new, or a repeat of one seen recently.

    Kiosks stamp every event with their own clock, in milliseconds. An event is a
    repeat if its id was first seen at most \`window\` seconds before it, counting
    the edge: exactly \`window\` seconds later is still a repeat. Ids older than
    that are forgotten, so memory stays small.
    """

    def __init__(self, window=600, seen={}):
        self.window = window  # seconds
        self.seen = seen      # event id -> when it was first seen, in milliseconds

    def is_new(self, event_id, at_ms):
        """True the first time an id is seen within the window, False for a repeat."""
        self._forget_before(at_ms - self.window)
        if event_id in self.seen:
            return False
        self.seen[event_id] = at_ms
        return True

    def _forget_before(self, cutoff_ms):
        """Forget every id first seen before the window that ends now."""
        for event_id, first_ms in list(self.seen.items()):
            if first_ms <= cutoff_ms:
                del self.seen[event_id]

    def __len__(self):
        return len(self.seen)
`;

const fixed = `class Deduper:
    """Says whether an event is new, or a repeat of one seen recently.

    Kiosks stamp every event with their own clock, in milliseconds. An event is a
    repeat if its id was first seen at most \`window\` seconds before it, counting
    the edge: exactly \`window\` seconds later is still a repeat. Ids older than
    that are forgotten, so memory stays small.
    """

    def __init__(self, window=600, seen=None):
        self.window = window  # seconds
        # A default of {} would be made once and shared by every Deduper.
        self.seen = {} if seen is None else seen  # event id -> when first seen, in ms

    def is_new(self, event_id, at_ms):
        """True the first time an id is seen within the window, False for a repeat."""
        self._forget_before(at_ms - self.window * 1000)  # the window is in seconds
        if event_id in self.seen:
            return False
        self.seen[event_id] = at_ms
        return True

    def _forget_before(self, cutoff_ms):
        """Forget every id first seen before the window that ends now."""
        for event_id, first_ms in list(self.seen.items()):
            if first_ms < cutoff_ms:  # first seen exactly at the cutoff is still inside
                del self.seen[event_id]

    def __len__(self):
        return len(self.seen)
`;

const demo = `from dedupe import Deduper

MIN = 60_000  # milliseconds in a minute

print("1. A kiosk loses its connection and resends a return two minutes later")
kiosk = Deduper()
print("   first:  new?", kiosk.is_new("ret-501", 0))
print("   resent: new?", kiosk.is_new("ret-501", 2 * MIN), "   (should be False)")

print("2. A kiosk retries exactly ten minutes later")
kiosk = Deduper()
print("   first:  new?", kiosk.is_new("ret-502", 0))
print("   retry:  new?", kiosk.is_new("ret-502", 10 * MIN), "   (should be False)")
print("   a millisecond after the window: new?", kiosk.is_new("ret-502", 10 * MIN + 1), "   (should be True)")

print("3. Two branches, each numbering its events from 1")
riverside, hillside = Deduper(), Deduper()
print("   Riverside ev-1: new?", riverside.is_new("ev-1", 0))
print("   Hillside ev-1:  new?", hillside.is_new("ev-1", 0), "   (should be True)")
`;

/* ------------------------------------------------------------ test helpers */

// The rule written out plainly: forget anything first seen more than window_ms before now.
const model = `import random
class Model:
    def __init__(self, window_ms):
        self.window_ms, self.first = window_ms, {}
    def is_new(self, event_id, at_ms):
        self.first = {k: t for k, t in self.first.items() if at_ms - t <= self.window_ms}
        if event_id in self.first:
            return False
        self.first[event_id] = at_ms
        return True`;

export const lab: Lab = {
  id: "dedupe-that-forgets",
  title: "The de-duplicator that forgets",
  kind: "bug",
  lang: "python",
  level: "Intermediate",
  summary: "A library's returns kiosks resend events when the network drops, and the de-duplicator meant to catch the repeats lets some through and swallows others. Three bugs, three reports.",
  about: `A town library has self-service kiosks at two branches. When someone returns a book, the kiosk sends a "returned" event to the server, which clears the loan and any fine. Networks drop, so a kiosk that gets no reply sends the event again, and sometimes the first one had arrived after all. The server must treat a repeat as a repeat: count a return twice and the stock figures go wrong; refund a fine twice and the library pays.

That is the job of \`Deduper\`: it remembers each event id for ten minutes and answers "new" or "repeat". It looks right, and three reports say it is not. Each comes from a different, very common kind of mistake: mixed-up units, an edge of a window, and a default value shared by accident.

Repeats are normal in any system that retries, as *Systems at Scale*, chapter 5, Work That Can Wait, explains: plan for every message to arrive twice, and make the second one harmless.`,
  chapters: ["systems-at-scale/05-work-that-can-wait", "systems-at-scale/07-when-things-fail"],
  steps: [
    {
      id: "three-reports",
      title: "Three reports",
      body: `\`dedupe.py\` holds \`Deduper\`. \`is_new(event_id, at_ms)\` takes the event's id and the kiosk's timestamp **in milliseconds**. The window is given **in seconds**, 600 by default. An id first seen at most \`window\` seconds before, edge included, is a repeat; anything older is forgotten, so memory stays small.

**Report 1, from the stock team.** "When the Riverside network dropped on Tuesday, the kiosk resent a batch of returns a couple of minutes later. Every one of those books was counted as returned twice."

**Report 2, from the kiosk supplier.** "Our kiosks retry an unacknowledged event exactly 600 seconds after sending it, to match your ten-minute window. We see those retries being processed as new returns."

**Report 3, from Hillside branch.** "Since our kiosk went live last week, some of our returns vanish: the book stays on the borrower's card. Both branches' kiosks number their events from \`ev-1\` each morning."

Press **Run**: \`demo.py\` acts out all three. Each report is one bug. Fix them in order; the second is easiest to see once the first is fixed.`,
      files: { "dedupe.py": buggy, "demo.py": demo },
      main: "demo.py",
      tasks: [
        {
          id: "units",
          title: "Report 1: resent two minutes later",
          body: "A repeat sent two minutes after the first should be caught by a ten-minute window, and it is not. Find where seconds and milliseconds meet, and make them agree.",
          hints: [
            "Read the line that works out where the window starts. What unit is `at_ms` in, and what unit is `self.window` in?",
            "600 seconds is 600,000 milliseconds.",
          ],
          tests: [
            {
              id: "two-minutes",
              name: "a repeat two minutes later is caught",
              code: `from dedupe import Deduper
d = Deduper(seen={})
assert d.is_new("ret-1", 1_000_000) is True, "the first sighting of an id should be new"
got = d.is_new("ret-1", 1_120_000)
assert got is False, f"the same id 120 seconds later is inside a 600-second window, so is_new should be False, got {got!r}"`,
            },
            {
              id: "eleven-minutes",
              name: "after the window, the id is new again",
              code: `from dedupe import Deduper
d = Deduper(seen={})
d.is_new("ret-1", 0)
got = d.is_new("ret-1", 660_000)
assert got is True, f"660 seconds is past a 600-second window, so the id should be new again, got {got!r}"`,
            },
            {
              id: "random",
              name: "matches the rule over 3,000 random events (never on the exact edge)",
              code: `from dedupe import Deduper
${model}
rng = random.Random(11)
for window in (600, 60, 5):
    d, m = Deduper(window=window, seen={}), Model(window * 1000)
    now = 0
    for step in range(1000):
        now += 7 * rng.randint(0, 3000)  # steps of 7 ms never land exactly on the edge
        eid = f"ev-{rng.randint(1, 25)}"
        want, got = m.is_new(eid, now), d.is_new(eid, now)
        assert got == want, f"window {window}s, step {step}: is_new({eid!r}, {now}) gave {got!r}, expected {want!r}"`,
            },
          ],
        },
        {
          id: "edge",
          title: "Report 2: retried exactly ten minutes later",
          body: "The rule says an id seen exactly `window` seconds earlier is still a repeat. The code forgets it one moment too soon. Fix the comparison so the edge is inside the window.",
          hints: [
            "Write out the case: first seen at 0, retried at 600,000 ms. What is the cutoff, and does `0 <= cutoff` forget it?",
            "Only ids first seen *before* the cutoff are outside the window.",
          ],
          tests: [
            {
              id: "exact",
              name: "a repeat exactly 600 seconds later is still a repeat",
              code: `from dedupe import Deduper
d = Deduper(seen={})
d.is_new("ret-2", 5_000)
got = d.is_new("ret-2", 605_000)
assert got is False, f"exactly 600 seconds later is on the edge of the window, which counts as inside, so is_new should be False, got {got!r}"`,
            },
            {
              id: "just-after",
              name: "a millisecond past the edge it is new",
              code: `from dedupe import Deduper
d = Deduper(seen={})
d.is_new("ret-2", 5_000)
got = d.is_new("ret-2", 605_001)
assert got is True, f"600.001 seconds later is outside the window, so is_new should be True, got {got!r}"`,
            },
            {
              id: "random",
              name: "matches the rule over 3,000 random events, many on the edge",
              code: `from dedupe import Deduper
${model}
rng = random.Random(5)
for window in (600, 60, 5):
    d, m = Deduper(window=window, seen={}), Model(window * 1000)
    now = 0
    for step in range(1000):
        now += 1000 * rng.choice([0, 1, window // 2, window, window, window + 1])
        eid = f"ev-{rng.randint(1, 6)}"
        want, got = m.is_new(eid, now), d.is_new(eid, now)
        assert got == want, f"window {window}s, step {step}: is_new({eid!r}, {now}) gave {got!r}, expected {want!r}"`,
            },
          ],
        },
        {
          id: "shared",
          title: "Report 3: two branches, one memory",
          body: "Each branch makes its own `Deduper()`, yet an `ev-1` from Riverside makes Hillside's `ev-1` look like a repeat. Find what the two share, and give every `Deduper` its own memory. Keep the `seen` argument: tests and callers may still pass their own dict.",
          hints: [
            "A default value in a `def` line is made **once**, when the function is defined, not each time it is called.",
            "The usual fix: default to `None`, and inside the function make a new `{}` when the argument is `None`.",
          ],
          tests: [
            {
              id: "two",
              name: "two dedupers do not share memory",
              code: `from dedupe import Deduper
riverside, hillside = Deduper(), Deduper()
assert riverside.is_new("ev-1", 0) is True
got = hillside.is_new("ev-1", 0)
assert got is True, "Hillside's own ev-1 was reported as a repeat because Riverside had seen an ev-1: the two Dedupers share one dict"`,
            },
            {
              id: "fresh",
              name: "a new deduper starts empty",
              code: `from dedupe import Deduper
first = Deduper()
for i in range(5):
    first.is_new(f"ev-{i}", i)
second = Deduper()
assert len(second) == 0, f"a brand-new Deduper should remember nothing, but it already holds {len(second)} ids"`,
            },
            {
              id: "own-dict",
              name: "a dict passed in is still used",
              code: `from dedupe import Deduper
mine = {}
d = Deduper(seen=mine)
d.is_new("ev-9", 42)
assert mine == {"ev-9": 42}, f"a Deduper given its own dict should record ids in it, the dict is {mine}"`,
            },
          ],
        },
      ],
      solution: { "dedupe.py": fixed },
    },
  ],
};
