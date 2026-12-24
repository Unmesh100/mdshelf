import type { Lab } from "../../types";

const demo1 = `from cache import RecentCache

shelf = RecentCache(2)
shelf.put("tide-times", "08:14 high")
shelf.put("ferry", "on time")
print(shelf.get("tide-times"))   # 08:14 high, and now the most recent
shelf.put("weather", "showers")  # full: the least recent, "ferry", goes
print(shelf.get("ferry"))        # None
print(len(shelf))                # 2
`;

const solution1 = `class RecentCache:
    """Keeps at most \`capacity\` entries and forgets the least recently used one first."""

    def __init__(self, capacity):
        if capacity < 1:
            raise ValueError("capacity must be at least 1")
        self.capacity = capacity
        self._items = {}  # dicts keep insertion order: the first key is the least recent

    def get(self, key):
        if key not in self._items:
            return None
        value = self._items.pop(key)  # move it to the most recent end
        self._items[key] = value
        return value

    def put(self, key, value):
        if key in self._items:
            self._items.pop(key)
        elif len(self._items) >= self.capacity:
            oldest = next(iter(self._items))
            del self._items[oldest]
        self._items[key] = value

    def __len__(self):
        return len(self._items)
`;

const starter1 = `class RecentCache:
    """Keeps at most \`capacity\` entries and forgets the least recently used one first."""

    def __init__(self, capacity):
        self.capacity = capacity
        self._items = {}

    def get(self, key):
        # Return the value, or None if the key is not here.
        pass

    def put(self, key, value):
        # Store the value. If the cache is full, first forget the least recently used entry.
        pass

    def __len__(self):
        return len(self._items)
`;

const demo2 = `from cache import ExpiringCache

now = [0]
shelf = ExpiringCache(3, ttl=60, clock=lambda: now[0])
shelf.put("ferry", "on time")
now[0] = 59
print(shelf.get("ferry"))   # on time
now[0] = 61
print(shelf.get("ferry"))   # None: it is 61 seconds old
`;

const solution2 = `class ExpiringCache:
    """Like RecentCache, but every entry also expires \`ttl\` seconds after it was stored."""

    def __init__(self, capacity, ttl, clock):
        self.capacity = capacity
        self.ttl = ttl
        self.clock = clock
        self._items = {}  # key -> (value, expires_at), least recently used first

    def _alive(self, key):
        value, expires_at = self._items[key]
        if self.clock() >= expires_at:
            del self._items[key]
            return False
        return True

    def get(self, key):
        if key not in self._items or not self._alive(key):
            return None
        entry = self._items.pop(key)
        self._items[key] = entry
        return entry[0]

    def put(self, key, value):
        self._items.pop(key, None)
        if len(self._items) >= self.capacity:
            # Stale entries go first; only then the least recently used live one.
            for k in list(self._items):
                self._alive(k)  # drops it if it has expired
            if len(self._items) >= self.capacity:
                del self._items[next(iter(self._items))]
        self._items[key] = (value, self.clock() + self.ttl)

    def __len__(self):
        return sum(1 for k in list(self._items) if self._alive(k))
`;

const starter2 = `class ExpiringCache:
    """Like RecentCache, but every entry also expires \`ttl\` seconds after it was stored."""

    def __init__(self, capacity, ttl, clock):
        self.capacity = capacity
        self.ttl = ttl
        self.clock = clock      # a function that returns the time now, in seconds
        self._items = {}

    def get(self, key):
        pass

    def put(self, key, value):
        pass

    def __len__(self):
        return len(self._items)
`;

export const lab: Lab = {
  id: "cache-that-forgets",
  title: "A cache that forgets",
  kind: "lab",
  lang: "python",
  level: "Beginner",
  summary: "Build the small in-memory cache that sits in front of a slow service: bounded in size, and never serving anything too old.",
  about: `A harbour office answers the same questions all day: tide times, ferry status, the weather. Each answer comes from a slow service, so the office keeps recent answers to hand.

In two steps you build that cache in Python:

1. **Remember the last few.** Keep at most *n* answers and forget the one used least recently.
2. **Forget stale answers.** Every answer also expires after a set time, measured by a clock you are given, so tests can move time on.

It is the cache from *Systems at Scale*, chapter 4, in about forty lines.`,
  chapters: ["systems-at-scale/04-caching-with-care"],
  steps: [
    {
      id: "remember-the-last-few",
      title: "Remember the last few",
      body: `Write \`RecentCache\` in \`cache.py\`. It keeps at most \`capacity\` entries. When it is full and a new key arrives, it forgets the **least recently used** entry, where both \`get\` and \`put\` count as use.

A Python \`dict\` remembers the order keys were added. If you move a key to the end each time it is used, the first key is always the least recently used one, and \`next(iter(d))\` gives it to you. Both moves are $O(1)$.

\`demo.py\` shows the behaviour. Press **Run** to try it, and **Check** to run the hidden tests.`,
      files: { "cache.py": starter1, "demo.py": demo1 },
      main: "demo.py",
      tasks: [
        {
          id: "get-put",
          title: "Store and fetch",
          body: "`put(key, value)` stores a value; `get(key)` returns it, or `None` for a key it has never seen. Storing a key again replaces its value.",
          hints: ["Keep the entries in `self._items`, a dict.", "`dict.get(key)` returns `None` for a missing key, but you will soon need to do more than that in `get`."],
          tests: [
            { id: "basic", name: "get returns what put stored", code: `from cache import RecentCache\nc = RecentCache(3)\nc.put("a", 1)\nc.put("b", 2)\nassert c.get("a") == 1, f"get('a') gave {c.get('a')!r}, expected 1"\nassert c.get("b") == 2` },
            { id: "missing", name: "a missing key gives None", code: `from cache import RecentCache\nc = RecentCache(2)\nassert c.get("nothing") is None, "get of a key never stored should give None"` },
            { id: "replace", name: "putting a key again replaces it", code: `from cache import RecentCache\nc = RecentCache(2)\nc.put("a", 1)\nc.put("a", 9)\nassert c.get("a") == 9, f"expected 9, got {c.get('a')!r}"\nassert len(c) == 1, f"one key stored twice is one entry, got len {len(c)}"` },
          ],
        },
        {
          id: "evict",
          title: "Forget the least recently used",
          body: "When the cache is full, `put` of a **new** key first forgets the entry used least recently. Replacing an existing key never forgets anything.",
          hints: ["Before adding a new key, check `len(self._items) >= self.capacity`.", "The first key of the dict is the least recently used, if every use moves its key to the end."],
          tests: [
            { id: "size", name: "never holds more than capacity", code: `from cache import RecentCache\nc = RecentCache(2)\nfor k in "abcde":\n    c.put(k, k.upper())\nassert len(c) == 2, f"capacity 2 but len is {len(c)}"\nassert c.get("e") == "E" and c.get("d") == "D"\nassert c.get("a") is None` },
            { id: "oldest", name: "the oldest entry goes first", code: `from cache import RecentCache\nc = RecentCache(2)\nc.put("a", 1)\nc.put("b", 2)\nc.put("c", 3)\nassert c.get("a") is None, "a was the least recently used and should be gone"\nassert c.get("b") == 2 and c.get("c") == 3` },
            { id: "replace-full", name: "replacing a key when full keeps the others", code: `from cache import RecentCache\nc = RecentCache(2)\nc.put("a", 1)\nc.put("b", 2)\nc.put("a", 10)\nassert c.get("b") == 2, "replacing a must not push b out"\nassert c.get("a") == 10` },
          ],
        },
        {
          id: "recency",
          title: "Reading counts as use",
          body: "A `get` that finds its key makes that entry the most recently used, so it is not the next to go.",
          hints: ["In `get`, take the value out with `pop` and put it back: that moves the key to the end."],
          tests: [
            { id: "get-refreshes", name: "get protects an entry", code: `from cache import RecentCache\nc = RecentCache(2)\nc.put("a", 1)\nc.put("b", 2)\nc.get("a")\nc.put("c", 3)\nassert c.get("b") is None, "after reading a, b was the least recently used and should go"\nassert c.get("a") == 1` },
            {
              id: "random",
              name: "matches a simple model over 2,000 random operations",
              code: `import random\nfrom cache import RecentCache\nrng = random.Random(7)\nfor cap in (1, 2, 3, 5):\n    c = RecentCache(cap)\n    order = []  # least recent first\n    model = {}\n    for step in range(500):\n        k = rng.choice("abcdefg")\n        if rng.random() < 0.5:\n            v = rng.randint(0, 99)\n            c.put(k, v)\n            if k in model:\n                order.remove(k)\n            elif len(model) >= cap:\n                del model[order.pop(0)]\n            model[k] = v\n            order.append(k)\n        else:\n            got = c.get(k)\n            want = model.get(k)\n            if k in model:\n                order.remove(k)\n                order.append(k)\n            assert got == want, f"capacity {cap}, step {step}: get({k!r}) gave {got!r}, expected {want!r}"\n        assert len(c) == len(model)`,
            },
          ],
        },
      ],
      solution: { "cache.py": solution1 },
    },
    {
      id: "forget-stale-answers",
      title: "Forget stale answers",
      body: `Ferry status from an hour ago is worse than no answer. Write \`ExpiringCache\`: the same size limit as before, but every entry also **expires** \`ttl\` seconds after it was stored.

Do not call \`time.time()\`. The cache is given \`clock\`, a function that returns the time now, so the tests can move time forward without waiting. An entry stored at time *t* is still good at *t + ttl − 1* and gone at *t + ttl*.

Stale entries should be thrown away lazily, when you notice them, rather than by a timer.`,
      files: { "cache.py": starter2, "demo.py": demo2 },
      main: "demo.py",
      tasks: [
        {
          id: "expire",
          title: "Entries expire",
          body: "`get` returns `None` once an entry is `ttl` seconds old or more, and forgets it. `put` of an existing key restarts its clock.",
          hints: ["Store `(value, expires_at)` with `expires_at = self.clock() + self.ttl`.", "In `get`, compare `self.clock()` with `expires_at` before returning."],
          tests: [
            { id: "fresh", name: "a fresh entry is served", code: `from cache import ExpiringCache\nnow = [100]\nc = ExpiringCache(3, ttl=10, clock=lambda: now[0])\nc.put("a", 1)\nnow[0] = 109\nassert c.get("a") == 1, "9 seconds old with a ttl of 10 is still fresh"` },
            { id: "stale", name: "an entry ttl seconds old is gone", code: `from cache import ExpiringCache\nnow = [100]\nc = ExpiringCache(3, ttl=10, clock=lambda: now[0])\nc.put("a", 1)\nnow[0] = 110\nassert c.get("a") is None, "10 seconds old with a ttl of 10 has expired"\nassert len(c) == 0, "an expired entry should not be counted"` },
            { id: "restart", name: "putting again restarts the clock", code: `from cache import ExpiringCache\nnow = [0]\nc = ExpiringCache(3, ttl=10, clock=lambda: now[0])\nc.put("a", 1)\nnow[0] = 8\nc.put("a", 2)\nnow[0] = 15\nassert c.get("a") == 2, "stored again at 8, so good until 18"` },
          ],
        },
        {
          id: "limit",
          title: "Still bounded, stale first",
          body: "The size limit still holds. When the cache is full, expired entries are dropped before any live one, and only then does the least recently used live entry go.",
          hints: ["When full, first remove every expired entry; if it is still full, remove the least recently used one.", "`len` should count only live entries."],
          tests: [
            { id: "lru", name: "least recently used goes when nothing is stale", code: `from cache import ExpiringCache\nnow = [0]\nc = ExpiringCache(2, ttl=100, clock=lambda: now[0])\nc.put("a", 1)\nc.put("b", 2)\nc.get("a")\nc.put("c", 3)\nassert c.get("b") is None and c.get("a") == 1 and c.get("c") == 3` },
            { id: "stale-first", name: "a stale entry goes before a live one", code: `from cache import ExpiringCache\nnow = [0]\nc = ExpiringCache(2, ttl=10, clock=lambda: now[0])\nc.put("old", 1)\nnow[0] = 5\nc.put("live", 2)\nnow[0] = 12\nc.get("old")  # touching it must not save it\nc.put("new", 3)\nassert c.get("live") == 2, "old had expired, so it should have gone instead of live"\nassert c.get("new") == 3` },
          ],
        },
      ],
      solution: { "cache.py": solution2 },
    },
  ],
};
