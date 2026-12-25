"""The Nut Garden: two squirrels, one garden, and a program behind each of them.

play(code, rival, seeds) runs one garden for each seed and returns every turn, so
that the page can replay it. rival is the name of a house squirrel, or
{"code": "..."} for a program. The rules are on the page and in RULES below.
"""
import functools
import random
import sys
import traceback
import types
from collections import deque

W, H, TURNS, HOLD = 11, 9, 90, 3
WAYS = {"up": (0, -1), "down": (0, 1), "left": (-1, 0), "right": (1, 0), "stay": (0, 0)}

RULES = """Both squirrels move at the same time, one step or none. A hedge or the edge stops them.
Stepping on a nut picks it up, if there is room: a squirrel holds three. If both step on the same nut, a crow takes it.
Nuts count once they are in your own nest.
If the two meet on one square, or swap places, the one holding fewer nuts takes the best nut of the other."""


# ------------------------------------------------------------ helpers that learners may import

def step(at, way, state):
    """Where a squirrel at `at` ends up if it goes that way."""
    x, y = at[0] + WAYS[way][0], at[1] + WAYS[way][1]
    return (x, y) if 0 <= x < state["width"] and 0 <= y < state["height"] and (x, y) not in state["hedges"] else at


@functools.lru_cache(maxsize=4000)
def spread(start, hedges, width, height):
    seen, line = {start: 0}, deque([start])
    while line:
        x, y = at = line.popleft()
        for to in ((x, y - 1), (x, y + 1), (x - 1, y), (x + 1, y)):
            if to not in seen and to not in hedges and 0 <= to[0] < width and 0 <= to[1] < height:
                seen[to] = seen[at] + 1
                line.append(to)
    return seen


def distances(start, state):
    """How many steps each square is from start, as {(x, y): steps}. Squares that cannot be reached are missing."""
    return dict(spread(tuple(start), frozenset(state["hedges"]), state["width"], state["height"]))


def toward(target, state):
    """The first step of a shortest way from where you are to target."""
    far = distances(target, state)
    at = state["me"]["at"]
    if at == target or at not in far:
        return "stay"
    return next(w for w in ("up", "down", "left", "right") if far.get(step(at, w, state), 999) < far[at])


garden = types.ModuleType("garden")
garden.step, garden.distances, garden.toward, garden.WAYS = step, distances, toward, dict(WAYS)


# ------------------------------------------------------------ the garden

def plant(seed):
    """A garden that looks the same from both nests."""
    r = random.Random(seed)
    nests = ((0, H // 2), (W - 1, H // 2))
    while True:
        squares = [(x, y) for x in range(W) for y in range(H) if abs(x - nests[0][0]) + abs(y - nests[0][1]) > 1 and abs(x - nests[1][0]) + abs(y - nests[1][1]) > 1]
        half = [p for p in squares if p < turned(p)]
        r.shuffle(half)
        hedges = {q for p in half[:9] for q in (p, turned(p))}
        nuts = {}
        for p, worth in zip(half[9:], [5, 3, 3] + [1] * 8):
            nuts[p] = nuts[turned(p)] = worth
        middle = (W // 2, H // 2)
        if middle not in hedges:
            nuts[middle] = 5
        state = {"width": W, "height": H, "hedges": hedges}
        if len(distances(nests[0], state)) == W * H - len(hedges):
            return frozenset(hedges), nuts, nests


# ------------------------------------------------------------ house squirrels

def wanderer(state, memory):
    return memory.setdefault("dice", random.Random(state["seed"])).choice(["up", "down", "left", "right"])


def nibbler(state, memory):
    """The nearest nut, then the next. Home when its cheeks are full."""
    me = state["me"]
    if len(me["holding"]) == HOLD or (me["holding"] and not state["nuts"]):
        return toward(me["nest"], state)
    if not state["nuts"]:
        return "stay"
    far = distances(me["at"], state)
    return toward(min(state["nuts"], key=lambda n: (far[n], n)), state)


def reckoner(state, memory):
    """The nut with the most worth for each step there and home again. Leaves what the other will reach first."""
    me, other = state["me"], state["other"]
    return toward(pick(me["at"], me["nest"], me["holding"], other["at"], other["holding"], state["nuts"], state["turns"] - state["turn"], far_from(state)), state)


def far_from(state):
    return lambda p: spread(p, state["hedges"], state["width"], state["height"])


def pick(at, nest, holding, rival, held, nuts, left, far):
    """Where the reckoner goes next."""
    mine, theirs, home = far(at), far(rival), far(nest)
    load, best, go = sum(holding), 0, nest
    if holding:
        best = load / max(1, home[at])
    if len(holding) < HOLD:
        for n, worth in nuts.items():
            trip = mine[n] + home[n]
            if trip <= left and (len(held) == HOLD or theirs[n] >= mine[n]):
                value = (load + worth) / (trip + 1)
                if value > best:
                    best, go = value, n
    return go


def dreamer(state, memory):
    """Tries out each nut it could fetch next: plays the garden on in its head, with a reckoner on both sides."""
    me, other = state["me"], state["other"]
    if state["turn"] % 2 and memory.get("go") in (*state["nuts"], me["nest"]) and memory["go"] != me["at"]:
        return toward(memory["go"], state)
    far, left = far_from(state), state["turns"] - state["turn"]
    ideas = [me["nest"]] if me["holding"] else []
    if len(me["holding"]) < HOLD:
        ideas += sorted(state["nuts"], key=lambda n: ((far(me["at"])[n] + 2) / state["nuts"][n], n))[:7]
    best, go = -1e9, me["nest"]
    for idea in ideas:
        value = imagine(idea, me, other, dict(state["nuts"]), min(left, 26), left, far)
        if value > best:
            best, go = value, idea
    memory["go"] = go
    return toward(go, state)


def imagine(goal, me, other, nuts, turns, left, far):
    """How far ahead I would be after some turns if I went for goal first."""
    at, bag, won = [me["at"], other["at"]], [list(me["holding"]), list(other["holding"])], [0.0, 0.0]
    nest, goals = [me["nest"], other["nest"]], [goal, None]
    for t in range(turns):
        for i in (0, 1):
            if goals[i] is None or (goals[i] not in nuts and goals[i] != nest[i]):
                goals[i] = pick(at[i], nest[i], bag[i], at[1 - i], bag[1 - i], nuts, left - t, far)
            map_ = far(goals[i])
            x, y = at[i]
            at[i] = min(((x, y - 1), (x, y + 1), (x - 1, y), (x + 1, y)), key=lambda p: map_.get(p, 999)) if at[i] != goals[i] else at[i]
        if at[0] == at[1] and len(bag[0]) != len(bag[1]):
            low = 0 if len(bag[0]) < len(bag[1]) else 1
            nut = max(bag[1 - low])
            bag[1 - low].remove(nut)
            bag[low].append(nut)
        for i in (0, 1):
            if at[0] == at[1]:
                nuts.pop(at[i], None)
            elif at[i] in nuts and len(bag[i]) < HOLD:
                bag[i].append(nuts.pop(at[i]))
            if at[i] == nest[i]:
                won[i] += sum(bag[i]) * (1 - 0.01 * t)
                bag[i] = []
            if at[i] == goals[i]:
                goals[i] = None
    return won[0] - won[1] + 0.6 * (sum(bag[0]) - sum(bag[1]))


HOUSE = {"wanderer": wanderer, "nibbler": nibbler, "reckoner": reckoner, "dreamer": dreamer}


# ------------------------------------------------------------ playing

class Oops(Exception):
    pass


def explain(e, name):
    if isinstance(e, Oops):
        return str(e)
    if isinstance(e, SyntaxError):
        return f"SyntaxError: {e.msg} (line {e.lineno})"
    lines = [f.lineno for f in traceback.extract_tb(e.__traceback__) if f.filename == name]
    return f"{type(e).__name__}: {e}" + (f" (line {lines[-1]})" if lines else "")


def load(code, name):
    """A program's move function, wrapped so that both kinds of player are called alike."""
    space = {"__name__": name}
    exec(compile(code, name, "exec"), space)
    move = space.get("move")
    if not callable(move):
        raise Oops("No function called move was found.")
    return lambda state, memory: move(state)


def turned(p):
    """The same square, seen from the other nest."""
    return W - 1 - p[0], H - 1 - p[1]


BACK = {"up": "down", "down": "up", "left": "right", "right": "left"}


def view(me, other, hedges, nuts, turn, seed, far_side):
    """What one player gets to see. Everyone sees the garden with their own nest on the left."""
    p = turned if far_side else tuple
    one = lambda s: {"at": p(s["at"]), "nest": p(s["nest"]), "holding": list(s["holding"]), "stored": s["stored"]}
    return {"width": W, "height": H, "hedges": hedges, "nuts": {p(n): w for n, w in nuts.items()}, "me": one(me), "other": one(other), "turn": turn, "turns": TURNS, "seed": seed}


def game(players, seed):
    hedges, nuts, nests = plant(seed)
    two = [{"at": n, "nest": n, "holding": [], "stored": 0} for n in nests]
    start = [[x, y, w] for (x, y), w in nuts.items()]
    memory, frames = ({}, {}), []

    def note():
        frames.append([[*s["at"], list(s["holding"]), s["stored"]] for s in two] + [[[x, y] for x, y in nuts]])

    note()
    for turn in range(TURNS):
        if not nuts and not two[0]["holding"] and not two[1]["holding"]:
            break
        ways = []
        for i in (0, 1):
            way = players[i](view(two[i], two[1 - i], hedges, nuts, turn, seed * 2 + i, i == 1), memory[i])
            if way not in WAYS:
                raise Oops(f"move returned {way!r} in turn {turn}. It should be one of {', '.join(map(repr, WAYS))}.")
            ways.append(BACK.get(way, way) if i else way)
        size = {"width": W, "height": H, "hedges": hedges}
        old, new = [s["at"] for s in two], [step(s["at"], w, size) for s, w in zip(two, ways)]
        for s, to in zip(two, new):
            s["at"] = to
        if new[0] == new[1] or (new[0] == old[1] and new[1] == old[0]):
            a, b = sorted(two, key=lambda s: len(s["holding"]))
            if len(a["holding"]) < len(b["holding"]):
                best = max(b["holding"])
                b["holding"].remove(best)
                a["holding"].append(best)
        if new[0] == new[1]:
            nuts.pop(new[0], None)
        for s in two:
            if s["at"] in nuts and len(s["holding"]) < HOLD:
                s["holding"].append(nuts.pop(s["at"]))
        for s in two:
            if s["at"] == s["nest"]:
                s["stored"] += sum(s["holding"])
                s["holding"] = []
        note()
    return {"seed": seed, "hedges": [list(p) for p in sorted(hedges)], "nests": [list(n) for n in nests], "nuts": start, "frames": frames, "points": [s["stored"] for s in two]}


def play(code, rival, seeds):
    sys.modules["garden"] = garden
    try:
        mine = load(code, "squirrel.py")
        theirs = HOUSE[rival] if isinstance(rival, str) else load(rival["code"], "rival.py")
        return {"width": W, "height": H, "games": [game((mine, theirs), s) for s in seeds]}
    except Exception as e:
        return {"error": explain(e, "squirrel.py")}
