import type { Lab } from "../../types";

/* ------------------------------------------------------------ step 1: codes */

const codesStarter = `ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
BASE = len(ALPHABET)  # 62


def encode(n):
    """The base-62 code for a whole number n >= 0: 0 -> "0", 61 -> "Z", 62 -> "10"."""
    return ""


def decode(code):
    """The number a base-62 code stands for. Raises ValueError for anything encode would not make."""
    return 0
`;

const codesSolution = `ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
BASE = len(ALPHABET)  # 62


def encode(n):
    """The base-62 code for a whole number n >= 0: 0 -> "0", 61 -> "Z", 62 -> "10"."""
    if not isinstance(n, int) or isinstance(n, bool) or n < 0:
        raise ValueError(f"cannot encode {n!r}: it must be a whole number, 0 or more")
    if n == 0:
        return ALPHABET[0]
    digits = []
    while n > 0:
        n, digit = divmod(n, BASE)  # the last digit first
        digits.append(ALPHABET[digit])
    return "".join(reversed(digits))


def decode(code):
    """The number a base-62 code stands for. Raises ValueError for anything encode would not make."""
    if not code:
        raise ValueError("an empty code stands for nothing")
    if len(code) > 1 and code[0] == ALPHABET[0]:
        raise ValueError(f"{code!r} starts with a 0, which encode never does")
    n = 0
    for ch in code:
        digit = ALPHABET.find(ch)
        if digit < 0:
            raise ValueError(f"{ch!r} is not a base-62 digit")
        n = n * BASE + digit
    return n
`;

const demo1 = `from codes import encode, decode

for n in [0, 9, 10, 35, 36, 61, 62, 1000, 238_327, 56_800_235_583]:
    print(f"{n:>14,}  ->  {encode(n)}")

print()
print("decode('choir') =", decode("choir"))
for length in range(1, 8):
    print(f"codes of up to {length} character{'s' if length > 1 else ''} cover {62 ** length:,} links")
`;

/* ------------------------------------------------------------ step 2: the store */

const store2Starter = `from codes import ALPHABET, encode


class AliasTaken(Exception):
    """The alias asked for already points to a different link."""


ALIAS_CHARS = set(ALPHABET + "-")


class LinkStore:
    """Short codes for long links."""

    def __init__(self, first_id=1000):
        self._next_id = first_id  # the next number to turn into a code
        self._url_at = {}         # code -> url, for every code given out
        self._code_for = {}       # url -> the code shorten() made for it

    def shorten(self, url, alias=None):
        """A short code for url: the alias if one is given, otherwise the next number's code."""
        return ""

    def resolve(self, code):
        """The url a code stands for, or None."""
        return None

    def __len__(self):
        """How many codes have been given out."""
        return len(self._url_at)
`;

const store2Solution = `from codes import ALPHABET, encode


class AliasTaken(Exception):
    """The alias asked for already points to a different link."""


ALIAS_CHARS = set(ALPHABET + "-")


class LinkStore:
    """Short codes for long links."""

    def __init__(self, first_id=1000):
        self._next_id = first_id  # the next number to turn into a code
        self._url_at = {}         # code -> url, for every code given out
        self._code_for = {}       # url -> the code shorten() made for it

    def shorten(self, url, alias=None):
        """A short code for url: the alias if one is given, otherwise the next number's code."""
        if not url.startswith(("https://", "http://")):
            raise ValueError(f"{url!r} is not a web link")
        if alias is not None:
            return self._claim(alias, url)
        if url in self._code_for:
            return self._code_for[url]  # asked before: the same answer, and no number used up
        code = self._fresh_code()
        self._url_at[code] = url
        self._code_for[url] = code
        return code

    def _fresh_code(self):
        while True:
            code = encode(self._next_id)
            self._next_id += 1
            if code not in self._url_at:  # an alias may have taken it already
                return code

    def _claim(self, alias, url):
        if not 1 <= len(alias) <= 30 or not set(alias) <= ALIAS_CHARS:
            raise ValueError(f"{alias!r} is not a usable alias")
        current = self._url_at.get(alias)
        if current is not None and current != url:
            raise AliasTaken(alias)
        self._url_at[alias] = url
        return alias

    def resolve(self, code):
        """The url a code stands for, or None."""
        return self._url_at.get(code)

    def __len__(self):
        """How many codes have been given out."""
        return len(self._url_at)
`;

const demo2 = `from store import LinkStore, AliasTaken

links = LinkStore()
rota = links.shorten("https://example.org/choir/rota-spring.pdf")
print("rota:", rota)
print("rota again:", links.shorten("https://example.org/choir/rota-spring.pdf"))
print("concert:", links.shorten("https://example.org/choir/concert-tickets?seat=any"))
print("alias:", links.shorten("https://example.org/choir/carols", alias="carols"))
try:
    links.shorten("https://example.org/someone-else", alias="carols")
except AliasTaken:
    print("'carols' is taken")
print(rota, "->", links.resolve(rota))
print("codes given out:", len(links))
`;

/* ------------------------------------------------------------ step 3: expiry */

const store3Starter = store2Solution
  .replace("    def __init__(self, first_id=1000):\n", "    def __init__(self, clock, first_id=1000):\n        self.clock = clock        # the time now, in seconds since 1970 (UTC)\n")
  .replace(
    '    def shorten(self, url, alias=None):\n        """A short code for url: the alias if one is given, otherwise the next number\'s code."""\n',
    '    def shorten(self, url, alias=None, ttl=None):\n        """A short code for url: the alias if one is given, otherwise the next number\'s code.\n        With ttl, the link stops working ttl seconds from now."""\n        # ttl is not used yet.\n',
  );

const store3Solution = `from codes import ALPHABET, encode


class AliasTaken(Exception):
    """The alias asked for already points to a different link."""


ALIAS_CHARS = set(ALPHABET + "-")


def later(a, b):
    """The later of two expiry times, where None means never."""
    return None if a is None or b is None else max(a, b)


class LinkStore:
    """Short codes for long links. A code, once given out, means the same link for ever."""

    def __init__(self, clock, first_id=1000):
        self.clock = clock        # the time now, in seconds since 1970 (UTC)
        self._next_id = first_id  # the next number to turn into a code
        self._links = {}          # code -> [url, expires_at]; expires_at None means never
        self._code_for = {}       # url -> the code shorten() made for it

    def shorten(self, url, alias=None, ttl=None):
        """A short code for url: the alias if one is given, otherwise the next number's code.
        With ttl, the link stops working ttl seconds from now."""
        if not url.startswith(("https://", "http://")):
            raise ValueError(f"{url!r} is not a web link")
        expires_at = None if ttl is None else self.clock() + ttl
        if alias is not None:
            if not 1 <= len(alias) <= 30 or not set(alias) <= ALIAS_CHARS:
                raise ValueError(f"{alias!r} is not a usable alias")
            link = self._links.get(alias)
            if link is not None and link[0] != url:
                raise AliasTaken(alias)
            return self._keep(alias, url, expires_at)
        code = self._code_for.get(url)
        if code is None:
            code = self._fresh_code()
            self._code_for[url] = code
        return self._keep(code, url, expires_at)

    def _keep(self, code, url, expires_at):
        """Store the link, or renew it: a live link only ever lives longer; an expired one comes back."""
        link = self._links.get(code)
        if link is None or not self._live(code):
            self._links[code] = [url, expires_at]
        else:
            link[1] = later(link[1], expires_at)
        return code

    def _fresh_code(self):
        while True:
            code = encode(self._next_id)
            self._next_id += 1
            if code not in self._links:  # an alias may have taken it already
                return code

    def _live(self, code):
        link = self._links.get(code)
        return link is not None and (link[1] is None or self.clock() < link[1])

    def resolve(self, code):
        """The url a code stands for, or None if it is unknown or has expired."""
        return self._links[code][0] if self._live(code) else None

    def __len__(self):
        """How many codes have been given out."""
        return len(self._links)
`;

const demo3 = `from store import LinkStore

now = [1_772_000_000]  # seconds since 1970; tests move this on instead of waiting
links = LinkStore(clock=lambda: now[0])
raffle = links.shorten("https://example.org/choir/raffle", ttl=3600)  # one hour
print("raffle code:", raffle)

now[0] += 3599
print("59:59 later:", links.resolve(raffle))
now[0] += 1
print("one hour later:", links.resolve(raffle))

print("shorten it again for a day:", links.shorten("https://example.org/choir/raffle", ttl=86_400))
print("now it works again:", links.resolve(raffle))
`;

/* ------------------------------------------------------------ step 4: clicks */

const store4Starter = store3Solution
  .replace(
    "        self._code_for = {}       # url -> the code shorten() made for it\n",
    "        self._code_for = {}       # url -> the code shorten() made for it\n        self._clicks = {}         # code -> {day: clicks}\n",
  )
  .replace(
    '    def __len__(self):',
    `    def visit(self, code):
        """Follow a short link: the url, with the click counted; None, and nothing counted, if
        the code is unknown or expired."""
        return None

    def clicks(self, code):
        """How many times this code has been visited."""
        return 0

    def daily(self, code):
        """Clicks per day for this code, {"YYYY-MM-DD": clicks}, by UTC day, earliest first."""
        return {}

    def top(self, n):
        """The n most visited codes, [(code, clicks)], most first; ties by code."""
        return []

    def __len__(self):`,
  );

const store4Solution = `from datetime import datetime, timezone

from codes import ALPHABET, encode


class AliasTaken(Exception):
    """The alias asked for already points to a different link."""


ALIAS_CHARS = set(ALPHABET + "-")


def later(a, b):
    """The later of two expiry times, where None means never."""
    return None if a is None or b is None else max(a, b)


class LinkStore:
    """Short codes for long links. A code, once given out, means the same link for ever."""

    def __init__(self, clock, first_id=1000):
        self.clock = clock        # the time now, in seconds since 1970 (UTC)
        self._next_id = first_id  # the next number to turn into a code
        self._links = {}          # code -> [url, expires_at]; expires_at None means never
        self._code_for = {}       # url -> the code shorten() made for it
        self._clicks = {}         # code -> {day: clicks}

    def shorten(self, url, alias=None, ttl=None):
        """A short code for url: the alias if one is given, otherwise the next number's code.
        With ttl, the link stops working ttl seconds from now."""
        if not url.startswith(("https://", "http://")):
            raise ValueError(f"{url!r} is not a web link")
        expires_at = None if ttl is None else self.clock() + ttl
        if alias is not None:
            if not 1 <= len(alias) <= 30 or not set(alias) <= ALIAS_CHARS:
                raise ValueError(f"{alias!r} is not a usable alias")
            link = self._links.get(alias)
            if link is not None and link[0] != url:
                raise AliasTaken(alias)
            return self._keep(alias, url, expires_at)
        code = self._code_for.get(url)
        if code is None:
            code = self._fresh_code()
            self._code_for[url] = code
        return self._keep(code, url, expires_at)

    def _keep(self, code, url, expires_at):
        """Store the link, or renew it: a live link only ever lives longer; an expired one comes back."""
        link = self._links.get(code)
        if link is None or not self._live(code):
            self._links[code] = [url, expires_at]
        else:
            link[1] = later(link[1], expires_at)
        return code

    def _fresh_code(self):
        while True:
            code = encode(self._next_id)
            self._next_id += 1
            if code not in self._links:  # an alias may have taken it already
                return code

    def _live(self, code):
        link = self._links.get(code)
        return link is not None and (link[1] is None or self.clock() < link[1])

    def resolve(self, code):
        """The url a code stands for, or None if it is unknown or has expired."""
        return self._links[code][0] if self._live(code) else None

    def visit(self, code):
        """Follow a short link: the url, with the click counted; None, and nothing counted, if
        the code is unknown or expired."""
        url = self.resolve(code)
        if url is None:
            return None
        # The day in UTC, so every server agrees which day a click belongs to.
        day = datetime.fromtimestamp(self.clock(), timezone.utc).date().isoformat()
        per_day = self._clicks.setdefault(code, {})
        per_day[day] = per_day.get(day, 0) + 1
        return url

    def clicks(self, code):
        """How many times this code has been visited."""
        return sum(self._clicks.get(code, {}).values())

    def daily(self, code):
        """Clicks per day for this code, {"YYYY-MM-DD": clicks}, by UTC day, earliest first."""
        return dict(sorted(self._clicks.get(code, {}).items()))

    def top(self, n):
        """The n most visited codes, [(code, clicks)], most first; ties by code."""
        totals = [(code, sum(days.values())) for code, days in self._clicks.items()]
        totals.sort(key=lambda pair: (-pair[1], pair[0]))
        return totals[:n]

    def __len__(self):
        """How many codes have been given out."""
        return len(self._links)
`;

const demo4 = `from datetime import datetime, timezone

from store import LinkStore

now = [datetime(2026, 3, 13, 23, 58, tzinfo=timezone.utc).timestamp()]
links = LinkStore(clock=lambda: now[0])
tickets = links.shorten("https://example.org/choir/concert-tickets")
rota = links.shorten("https://example.org/choir/rota-spring.pdf")

for minutes in [0, 1, 1, 1, 30, 600, 1, 1]:  # the newsletter went out just before midnight
    now[0] += 60 * minutes
    links.visit(tickets)
links.visit(rota)
links.visit("nope")  # unknown codes are not counted

print("tickets:", links.clicks(tickets), "clicks", links.daily(tickets))
print("top:", links.top(5))
`;

/* ------------------------------------------------------------ test helpers */

const clock = `now = [1_772_000_000]
tick = lambda: now[0]`;

export const lab: Lab = {
  id: "link-shortener-core",
  title: "The core of a link shortener",
  kind: "project",
  lang: "python",
  level: "Intermediate",
  summary: "Build the heart of a link shortener for a choir's posters and newsletters: base-62 codes, a store that gives the same answer twice, links that expire, and clicks counted per day.",
  about: `A community choir prints short links on its posters and in its newsletter: \`/rota\`, \`/tickets\`, \`/g8\`. Each one leads to a long address that nobody would type. Once a link is on a poster it cannot be taken back, so the rules behind it have to be careful: a code must never start pointing somewhere else, asking twice must not make two codes, and temporary links must stop working on time.

You build the core of it in plain Python, in four steps that build on each other:

1. **Short codes.** Turn numbers into base-62 codes and back, rejecting anything that is not a code.
2. **A store that answers the same twice.** Shortening the same link again gives the same code; custom aliases never clash with generated codes.
3. **Links that expire.** A link can be given a time to live, measured on a clock you are given.
4. **Clicks per day.** Count visits per code and per UTC day, and list the most visited.

Each step starts from the previous step's finished code. It draws on *Systems at Scale*: chapter 7, When Things Fail, for operations that are safe to repeat, and chapter 3, Choosing Where Data Lives, for keeping a key-value record that must stay right.`,
  chapters: ["systems-at-scale/07-when-things-fail", "systems-at-scale/03-choosing-where-data-lives"],
  steps: [
    {
      id: "short-codes",
      title: "Short codes",
      body: `Every link gets a number: the first is 1000, the next 1001, and so on. Numbers make poor codes, though: \`1000000\` is seven characters. Written in **base 62**, using the digits \`0-9\`, then \`a-z\`, then \`A-Z\`, the same number is \`4c92\`, and six characters cover over 56 billion links.

Base 62 works like base 10. To write \`n\`, take the remainder \`n % 62\` as the **last** digit, divide \`n\` by 62, and repeat until nothing is left; then reverse the digits. To read a code back, start at 0 and for each character, left to right, multiply by 62 and add that character's value.

A code is part of an address that anyone can type, so \`decode\` must reject what \`encode\` would never make: an empty code, a character outside the 62, and a leading \`0\` (\`"0a"\` would be a second spelling of \`"a"\`, and one link should have one code). Write both functions in \`codes.py\`.`,
      files: { "codes.py": codesStarter, "demo.py": demo1 },
      main: "demo.py",
      tasks: [
        {
          id: "encode",
          title: "Numbers to codes",
          body: "`encode(n)` returns the base-62 code for a whole number `n` of 0 or more, using the digits in `ALPHABET`: `encode(0)` is `\"0\"`, `encode(61)` is `\"Z\"`, `encode(62)` is `\"10\"`. A negative number, or anything that is not a whole number, raises `ValueError`.",
          hints: [
            "`n, digit = divmod(n, 62)` gives the next number to work on and the last digit, as an index into `ALPHABET`.",
            "Collect the digits in a list, then `\"\".join(reversed(digits))`. Treat 0 on its own, since the loop would not run for it.",
          ],
          tests: [
            {
              id: "known",
              name: "known numbers give known codes",
              code: `from codes import encode
for n, want in [(0, "0"), (9, "9"), (10, "a"), (35, "z"), (36, "A"), (61, "Z"), (62, "10"), (1000, "g8"), (3843, "ZZ"), (3844, "100")]:
    got = encode(n)
    assert got == want, f"encode({n}) should be {want!r}, got {got!r}"`,
            },
            {
              id: "bad",
              name: "a negative number or a fraction raises ValueError",
              code: `from codes import encode
for bad in (-1, 2.5):
    try:
        encode(bad)
    except ValueError:
        pass
    else:
        raise AssertionError(f"encode({bad!r}) should raise ValueError")`,
            },
          ],
        },
        {
          id: "decode",
          title: "Codes back to numbers",
          body: "`decode(code)` returns the number a code stands for, so `decode(encode(n)) == n` for every `n`. It raises `ValueError` for an empty code, a character that is not in `ALPHABET`, or a code longer than one character that starts with `\"0\"`.",
          hints: [
            "`ALPHABET.find(ch)` gives a character's value, or −1 if it is not a digit.",
            "Check the empty and leading-zero cases before the loop.",
          ],
          tests: [
            {
              id: "known",
              name: "known codes give known numbers",
              code: `from codes import decode
for code, want in [("0", 0), ("Z", 61), ("10", 62), ("g8", 1000), ("ZZ", 3843), ("100", 3844)]:
    got = decode(code)
    assert got == want, f"decode({code!r}) should be {want}, got {got!r}"`,
            },
            {
              id: "bad",
              name: "anything encode would not make raises ValueError",
              code: `from codes import decode
for bad in ["", "ab-c", "a b", "café", "007", "0a"]:
    try:
        decode(bad)
    except ValueError:
        pass
    else:
        raise AssertionError(f"decode({bad!r}) should raise ValueError")`,
            },
            {
              id: "round-trip",
              name: "decode undoes encode for 3,000 random numbers, large and small",
              code: `import random
from codes import encode, decode
rng = random.Random(62)
for _ in range(3000):
    n = rng.choice([rng.randint(0, 100), rng.randint(0, 10 ** 6), rng.randint(0, 2 ** 64)])
    code = encode(n)
    assert decode(code) == n, f"decode(encode({n})) gave {decode(code)}, code was {code!r}"
    assert len(code) == 1 or code[0] != "0", f"encode({n}) gave {code!r}, which starts with 0"`,
            },
          ],
        },
      ],
      solution: { "codes.py": codesSolution },
    },
    {
      id: "same-answer-twice",
      title: "The same answer twice",
      body: `\`LinkStore\` hands out codes. \`shorten(url)\` takes the next number, turns it into a code, and remembers which link the code stands for; \`resolve(code)\` looks it up.

Requests get repeated. The choir's secretary clicks "shorten" twice; a newsletter tool retries after a timeout that was not really a failure. If each request made a new code, one link would end up with several, and numbers would be used up for nothing. So shortening is made **idempotent**: shortening a link that already has a code returns that code, changes nothing, and uses up no number.

People also want readable codes, such as \`carols\`. An **alias** is a code chosen by hand. It belongs to the first link that claims it; asking for it again for the same link is fine, but for another link it raises \`AliasTaken\`. One trap: an alias such as \`g9\` looks like a generated code, so when the counter reaches \`g9\` it must skip it rather than hand out a code that is already taken.

\`codes.py\` is your finished step 1. Write \`LinkStore\` in \`store.py\`.`,
      files: { "codes.py": codesSolution, "store.py": store2Starter, "demo.py": demo2 },
      main: "demo.py",
      tasks: [
        {
          id: "shorten",
          title: "Shorten and resolve",
          body: "`LinkStore(first_id=1000)`. `shorten(url)` returns `encode` of the next number, starting at `first_id`, and `resolve(code)` returns the link, or `None` for a code never given out. A url that does not start with `https://` or `http://` raises `ValueError`. `len(store)` counts the codes given out.",
          hints: [
            "Keep `self._url_at`, a dict from code to url, and `self._next_id`.",
            "`url.startswith((\"https://\", \"http://\"))` checks both at once.",
          ],
          tests: [
            {
              id: "basic",
              name: "codes come from the counter, and resolve finds the link",
              code: `from store import LinkStore
s = LinkStore()
a = s.shorten("https://example.org/a")
b = s.shorten("https://example.org/b")
assert (a, b) == ("g8", "g9"), f"the first two codes should be encode(1000) and encode(1001), 'g8' and 'g9', got {a!r} and {b!r}"
assert s.resolve("g8") == "https://example.org/a", f"resolve('g8') gave {s.resolve('g8')!r}"
assert s.resolve("nope") is None, "a code never given out should resolve to None"
assert len(s) == 2, f"two codes given out, len is {len(s)}"
assert LinkStore(first_id=62).shorten("https://example.org/x") == "10", "with first_id 62 the first code should be '10'"`,
            },
            {
              id: "not-a-link",
              name: "something that is not a web link raises ValueError",
              code: `from store import LinkStore
s = LinkStore()
for bad in ["example.org", "ftp://example.org/file", "javascript:alert(1)", ""]:
    try:
        s.shorten(bad)
    except ValueError:
        pass
    else:
        raise AssertionError(f"shorten({bad!r}) should raise ValueError")
assert len(s) == 0, "refused links must not use up codes"`,
            },
          ],
        },
        {
          id: "idempotent",
          title: "Asking twice",
          body: "Shortening a url that already has a code returns that same code, and uses up no number: the next new url gets the very next code.",
          hints: ["Keep a second dict, `self._code_for`, from url to code, and look there first."],
          tests: [
            {
              id: "same",
              name: "the same url gives the same code, and no number is wasted",
              code: `from store import LinkStore
s = LinkStore()
a = s.shorten("https://example.org/rota")
again = s.shorten("https://example.org/rota")
assert again == a, f"shortening the same url twice should give the same code, got {a!r} then {again!r}"
b = s.shorten("https://example.org/tickets")
assert b == "g9", f"the repeat must not use up a number: the next new url should get 'g9', got {b!r}"
assert len(s) == 2, f"two different urls make two codes, len is {len(s)}"`,
            },
            {
              id: "random",
              name: "matches a simple model over 2,000 random requests",
              code: `import random
from store import LinkStore
from codes import encode
rng = random.Random(3)
s = LinkStore(first_id=5)
codes, next_id = {}, 5
for step in range(2000):
    url = f"https://example.org/p/{rng.randint(1, 300)}"
    if url not in codes:
        codes[url] = encode(next_id)
        next_id += 1
    got = s.shorten(url)
    assert got == codes[url], f"step {step}: shorten({url!r}) gave {got!r}, expected {codes[url]!r}"
for url, code in codes.items():
    assert s.resolve(code) == url, f"resolve({code!r}) gave {s.resolve(code)!r}, expected {url!r}"`,
            },
          ],
        },
        {
          id: "aliases",
          title: "Aliases",
          body: "`shorten(url, alias=\"carols\")` gives the link that code instead of a generated one. An alias is 1 to 30 characters from `ALPHABET` or `-`, or `ValueError`. Claiming an alias again for the same url returns it; for a different url it raises `AliasTaken`. The counter skips any code an alias already holds. An alias is extra: shortening the url without one still gives it a generated code.",
          hints: [
            "Aliases and generated codes live in the same `_url_at` dict, so a clash is just a code already in it.",
            "When making a code, loop: `encode` the next number, move the counter on, and stop when the code is not already in `_url_at`.",
            "`set(alias) <= ALIAS_CHARS` checks every character at once.",
          ],
          tests: [
            {
              id: "claim",
              name: "an alias belongs to the first link that claims it",
              code: `from store import LinkStore, AliasTaken
s = LinkStore()
assert s.shorten("https://example.org/carols", alias="carols") == "carols"
assert s.resolve("carols") == "https://example.org/carols"
assert s.shorten("https://example.org/carols", alias="carols") == "carols", "claiming the same alias for the same url again should just return it"
try:
    s.shorten("https://example.org/other", alias="carols")
except AliasTaken:
    pass
else:
    raise AssertionError("claiming 'carols' for a different url should raise AliasTaken")
assert s.resolve("carols") == "https://example.org/carols", "a refused claim must not change the alias"
assert s.shorten("https://example.org/carols") == "g8", "the url still gets its own generated code"`,
            },
            {
              id: "skip",
              name: "the counter skips codes an alias holds",
              code: `from store import LinkStore
s = LinkStore()
s.shorten("https://example.org/hand-picked", alias="g9")
a = s.shorten("https://example.org/a")
b = s.shorten("https://example.org/b")
assert (a, b) == ("g8", "ga"), f"'g9' is taken by an alias, so the codes should be 'g8' then 'ga', got {a!r} and {b!r}"
assert s.resolve("g9") == "https://example.org/hand-picked", "the alias must still point to its own link"`,
            },
            {
              id: "bad-alias",
              name: "an alias with other characters, or too long, raises ValueError",
              code: `from store import LinkStore
s = LinkStore()
for bad in ["", "spring concert", "tickets!", "x" * 31, "carols/2026"]:
    try:
        s.shorten("https://example.org/x", alias=bad)
    except ValueError:
        pass
    else:
        raise AssertionError(f"alias {bad!r} should raise ValueError")
assert s.shorten("https://example.org/x", alias="spring-concert-2026") == "spring-concert-2026"`,
            },
          ],
        },
      ],
      solution: { "store.py": store2Solution },
    },
    {
      id: "links-that-expire",
      title: "Links that expire",
      body: `Some links are temporary: the raffle page, a form that closes on Friday. \`shorten(url, ttl=3600)\` makes a link that works for an hour; without \`ttl\` it works for ever. Time comes from \`clock()\`, the seconds since 1970, which the store is now given, so the tests can move time on without waiting. A link made at \`t\` with \`ttl\` works up to \`t + ttl − 1\` and stops at \`t + ttl\`.

Expiry has to fit the promises from step 2. A code is printed on posters, so **a code always means the same link**, expired or not; it is never handed to another link. Shortening the same link again gives the same code, and:

- if the code is still live, its expiry can only move **later**, never earlier: a request for a week-long link must not cut short a link someone else made to last for ever;
- if the code has expired, it **comes back to life** with the new request's expiry.

Aliases follow the same rules, and an expired alias still cannot be claimed by a different link. \`store.py\` holds your step 2 store, now given a clock; the expiry is yours to add.`,
      files: { "codes.py": codesSolution, "store.py": store3Starter, "demo.py": demo3 },
      main: "demo.py",
      tasks: [
        {
          id: "expire",
          title: "Links stop working on time",
          body: "`LinkStore(clock)`. `shorten(url, ttl=None)` with a `ttl` in seconds makes a link that `resolve` returns until `clock()` reaches the time it was made plus `ttl`, and `None` from then on. Without `ttl` a link never expires.",
          hints: [
            "Store `[url, expires_at]` for each code, with `expires_at = self.clock() + ttl`, or `None` for never.",
            "A link is live when `expires_at is None or self.clock() < expires_at`.",
          ],
          tests: [
            {
              id: "ttl",
              name: "a link works until its time is up, and not a second longer",
              code: `from store import LinkStore
${clock}
s = LinkStore(clock=tick)
code = s.shorten("https://example.org/raffle", ttl=3600)
now[0] += 3599
assert s.resolve(code) == "https://example.org/raffle", "with a ttl of 3600 the link should still work 3599 seconds later"
now[0] += 1
assert s.resolve(code) is None, f"exactly 3600 seconds later the link should have expired, but resolve gave {s.resolve(code)!r}"`,
            },
            {
              id: "never",
              name: "without a ttl a link never expires",
              code: `from store import LinkStore
${clock}
s = LinkStore(clock=tick)
code = s.shorten("https://example.org/rota")
now[0] += 10 ** 9
assert s.resolve(code) == "https://example.org/rota", "a link made without a ttl should work for ever"`,
            },
            {
              id: "clock",
              name: "the time comes from the clock it was given",
              code: `from store import LinkStore
now = [500]
s = LinkStore(clock=lambda: now[0])
code = s.shorten("https://example.org/form", ttl=100)
now[0] = 599
assert s.resolve(code) is not None, "made at 500 with ttl 100, the link should work at 599 by the store's clock"
now[0] = 600
assert s.resolve(code) is None, "at 600 by the store's clock the link should have expired; is the store using its clock?"`,
            },
          ],
        },
        {
          id: "again",
          title: "Asking again, before and after expiry",
          body: "Shortening a url that already has a code returns that code. If the code is live, its expiry becomes the **later** of the two (with no expiry counting as latest). If it has expired, it works again with the new request's expiry. Aliases behave the same, and a different url still cannot take an alias, live or expired.",
          hints: [
            "Write a small helper `later(a, b)` that returns `None` if either is `None`, else `max(a, b)`.",
            "Keep the url-to-code dict even after a link expires, so the same url gets its old code back.",
          ],
          tests: [
            {
              id: "extend",
              name: "a live link's expiry only moves later",
              code: `from store import LinkStore
${clock}
s = LinkStore(clock=tick)
code = s.shorten("https://example.org/form", ttl=100)
assert s.shorten("https://example.org/form", ttl=50) == code, "the same url should give the same code"
now[0] += 99
assert s.resolve(code) is not None, "asking again with a shorter ttl must not cut the link short"
assert s.shorten("https://example.org/form", ttl=1000) == code
now[0] += 900
assert s.resolve(code) is not None, "asking again with a longer ttl should make the link last longer"
assert s.shorten("https://example.org/form") == code
now[0] += 10 ** 9
assert s.resolve(code) is not None, "asking again with no ttl should make the link last for ever"`,
            },
            {
              id: "revive",
              name: "an expired code comes back for the same link, never for another",
              code: `from store import LinkStore, AliasTaken
${clock}
s = LinkStore(clock=tick)
code = s.shorten("https://example.org/raffle", ttl=60)
alias = s.shorten("https://example.org/raffle", alias="raffle", ttl=60)
now[0] += 61
assert s.resolve(code) is None and s.resolve(alias) is None, "both should have expired"
other = s.shorten("https://example.org/somewhere-else")
assert other != code, "an expired code must never be given to a different link"
try:
    s.shorten("https://example.org/somewhere-else", alias="raffle")
except AliasTaken:
    pass
else:
    raise AssertionError("an expired alias still belongs to its link: claiming it for another url should raise AliasTaken")
assert s.shorten("https://example.org/raffle", ttl=60) == code, "the same url should get its old code back"
assert s.resolve(code) == "https://example.org/raffle", "the old code should work again"
now[0] += 60
assert s.resolve(code) is None, "brought back with ttl 60, it should expire again 60 seconds later"`,
            },
            {
              id: "random",
              name: "matches a simple model over 2,000 random requests",
              code: `import random
from store import LinkStore
from codes import encode
rng = random.Random(9)
now = [1000]
s = LinkStore(clock=lambda: now[0], first_id=0)
model, code_of, next_id = {}, {}, 0  # model: code -> [url, expires_at]
for step in range(2000):
    roll = rng.random()
    if roll < 0.4:
        url = f"https://example.org/{rng.randint(1, 40)}"
        ttl = rng.choice([None, 5, 20, 60])
        exp = None if ttl is None else now[0] + ttl
        if url not in code_of:
            code_of[url] = encode(next_id)
            next_id += 1
        code = code_of[url]
        link = model.get(code)
        if link is None or (link[1] is not None and now[0] >= link[1]):
            model[code] = [url, exp]
        elif link[1] is not None:
            link[1] = None if exp is None else max(link[1], exp)
        got = s.shorten(url, ttl=ttl)
        assert got == code, f"step {step}: shorten({url!r}, ttl={ttl}) gave {got!r}, expected {code!r}"
    elif roll < 0.8 and model:
        code = rng.choice(sorted(model))
        url, exp = model[code]
        want = url if exp is None or now[0] < exp else None
        got = s.resolve(code)
        assert got == want, f"step {step} at {now[0]}: resolve({code!r}) gave {got!r}, expected {want!r}"
    else:
        now[0] += rng.randint(0, 15)`,
            },
          ],
        },
      ],
      solution: { "store.py": store3Solution },
    },
    {
      id: "clicks-per-day",
      title: "Clicks per day",
      body: `The choir wants to know whether the posters work: how many people followed each link, and on which days. \`visit(code)\` is what runs when someone follows a short link. It returns the url to send them to, and counts the click; an unknown or expired code returns \`None\` and counts nothing. \`resolve\` stays a plain lookup that counts nothing.

Two decisions matter. First, **what to keep**: a popular link may be followed thousands of times a day, and nobody needs the exact second of each click, so keep one count per code per day, not a list of every click. Second, **which day**: a click at 23:30 in one place is the next day somewhere else. Use the UTC date of \`clock()\`, so every server agrees which day a click belongs to. In Python that is \`datetime.fromtimestamp(t, timezone.utc).date()\`; without \`timezone.utc\` you get the date on whatever computer runs the code.

\`store.py\` is your step 3 store, with four new methods to fill in.`,
      files: { "codes.py": codesSolution, "store.py": store4Starter, "demo.py": demo4 },
      main: "demo.py",
      tasks: [
        {
          id: "visits",
          title: "Count the visits",
          body: "`visit(code)` returns the url and counts one click for the code, or returns `None` and counts nothing if the code is unknown or expired. `clicks(code)` returns how many clicks the code has had, 0 if none. `resolve` counts nothing.",
          hints: [
            "Use `self.resolve(code)` inside `visit` to decide whether the code is live.",
            "Keep `self._clicks`, a dict from code to a dict from day to count.",
          ],
          tests: [
            {
              id: "count",
              name: "visits are counted; resolve and dead codes are not",
              code: `from store import LinkStore
${clock}
s = LinkStore(clock=tick)
code = s.shorten("https://example.org/tickets", ttl=100)
assert s.visit(code) == "https://example.org/tickets", "visit should return the url"
s.visit(code)
s.resolve(code)
assert s.clicks(code) == 2, f"two visits (and a resolve, which does not count) should give 2 clicks, got {s.clicks(code)}"
assert s.visit("nope") is None and s.clicks("nope") == 0, "an unknown code should give None and count nothing"
now[0] += 100
assert s.visit(code) is None, "an expired code should give None"
assert s.clicks(code) == 2, f"a visit to an expired link must not be counted, clicks is {s.clicks(code)}"`,
            },
          ],
        },
        {
          id: "per-day",
          title: "By day, in UTC",
          body: "`daily(code)` returns `{\"YYYY-MM-DD\": clicks}` for that code, one entry per UTC day that had clicks, earliest day first, or `{}`.",
          hints: [
            "`datetime.fromtimestamp(self.clock(), timezone.utc).date().isoformat()` gives the day as text.",
            "`dict(sorted(per_day.items()))` puts the days in order, since `\"YYYY-MM-DD\"` sorts as dates.",
          ],
          tests: [
            {
              id: "midnight",
              name: "a click at 23:59:59 and one at 00:00:00 UTC fall on different days",
              code: `from datetime import datetime, timezone
from store import LinkStore
t = datetime(2026, 3, 13, 23, 59, 59, tzinfo=timezone.utc).timestamp()
now = [t]
s = LinkStore(clock=lambda: now[0])
code = s.shorten("https://example.org/tickets")
s.visit(code)
s.visit(code)
now[0] = t + 1
s.visit(code)
now[0] = t + 86_400 * 3
s.visit(code)
want = {"2026-03-13": 2, "2026-03-14": 1, "2026-03-16": 1}
assert s.daily(code) == want, f"daily() should be {want}, got {s.daily(code)}"
assert list(s.daily(code)) == sorted(want), "days should be listed earliest first"
assert s.daily("nope") == {}, "a code with no clicks should give {}"`,
            },
          ],
        },
        {
          id: "top",
          title: "The most visited",
          body: "`top(n)` returns up to `n` pairs `(code, clicks)`, most clicks first, and codes with equal clicks in order of code. Codes nobody has visited are left out.",
          hints: ["Sort `(code, total)` pairs with `key=lambda pair: (-pair[1], pair[0])`, then take the first `n`."],
          tests: [
            {
              id: "ranked",
              name: "most clicks first, ties by code",
              code: `from store import LinkStore
${clock}
s = LinkStore(clock=tick)
codes = {name: s.shorten(f"https://example.org/{name}", alias=name) for name in ["rota", "tickets", "carols", "raffle"]}
for name, n in [("rota", 2), ("tickets", 5), ("carols", 2)]:
    for _ in range(n):
        s.visit(codes[name])
got = s.top(10)
assert got == [("tickets", 5), ("carols", 2), ("rota", 2)], f"top(10) should be tickets 5, then carols and rota with 2 each in code order; raffle has no clicks. Got {got}"
assert s.top(1) == [("tickets", 5)], f"top(1) should give only the most visited, got {s.top(1)}"`,
            },
          ],
        },
      ],
      solution: { "store.py": store4Solution },
    },
  ],
};
