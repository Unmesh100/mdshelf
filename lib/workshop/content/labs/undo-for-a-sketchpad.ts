import type { Lab } from "../../types";

const sketch = `class Shape:
    """One thing on the plan: a bed, a path, the pond, the shed."""

    def __init__(self, kind, x, y, colour):
        self.kind = kind
        self.x = x
        self.y = y
        self.colour = colour

    def __repr__(self):
        return f"Shape({self.kind!r}, {self.x}, {self.y}, {self.colour!r})"


class Sketch:
    """The plan: shapes by name. In this model the order of the shapes does not matter."""

    def __init__(self):
        self.shapes = {}

    def snapshot(self):
        """Everything about the sketch as plain values, for comparing two moments."""
        return {name: (s.kind, s.x, s.y, s.colour) for name, s in self.shapes.items()}

    def show(self):
        if not self.shapes:
            print("  (empty)")
        for name in sorted(self.shapes):
            s = self.shapes[name]
            print(f"  {name}: {s.colour} {s.kind} at ({s.x}, {s.y})")
`;

/* ------------------------------------------------------------ step 1 */

const commandsStarter = `from sketch import Shape


class AddShape:
    """Put a new shape on the sketch, under a name of its own."""

    def __init__(self, name, kind, x, y, colour="green"):
        self.name = name
        self.shape = Shape(kind, x, y, colour)

    def do(self, sketch):
        pass

    def undo(self, sketch):
        pass


class Move:
    """Move a shape dx to the right and dy down."""

    def __init__(self, name, dx, dy):
        self.name = name
        self.dx = dx
        self.dy = dy

    def do(self, sketch):
        pass

    def undo(self, sketch):
        pass


class Paint:
    """Give a shape a new colour."""

    def __init__(self, name, colour):
        self.name = name
        self.colour = colour

    def do(self, sketch):
        pass

    def undo(self, sketch):
        pass


class Erase:
    """Take a shape off the sketch."""

    def __init__(self, name):
        self.name = name

    def do(self, sketch):
        pass

    def undo(self, sketch):
        pass
`;

const commandsSolution = `from sketch import Shape


class AddShape:
    """Put a new shape on the sketch, under a name of its own."""

    def __init__(self, name, kind, x, y, colour="green"):
        self.name = name
        self.shape = Shape(kind, x, y, colour)

    def do(self, sketch):
        if self.name in sketch.shapes:
            raise ValueError(f"there is already a shape called {self.name!r}")
        sketch.shapes[self.name] = self.shape

    def undo(self, sketch):
        del sketch.shapes[self.name]


class Move:
    """Move a shape dx to the right and dy down."""

    def __init__(self, name, dx, dy):
        self.name = name
        self.dx = dx
        self.dy = dy

    def do(self, sketch):
        shape = sketch.shapes[self.name]
        shape.x += self.dx
        shape.y += self.dy

    def undo(self, sketch):
        shape = sketch.shapes[self.name]
        shape.x -= self.dx
        shape.y -= self.dy


class Paint:
    """Give a shape a new colour."""

    def __init__(self, name, colour):
        self.name = name
        self.colour = colour
        self.old_colour = None  # learnt when the command is done

    def do(self, sketch):
        shape = sketch.shapes[self.name]
        self.old_colour = shape.colour
        shape.colour = self.colour

    def undo(self, sketch):
        sketch.shapes[self.name].colour = self.old_colour


class Erase:
    """Take a shape off the sketch."""

    def __init__(self, name):
        self.name = name
        self.erased = None  # the shape itself, kept so it can come back

    def do(self, sketch):
        self.erased = sketch.shapes.pop(self.name)

    def undo(self, sketch):
        sketch.shapes[self.name] = self.erased
`;

const demo1 = `from sketch import Sketch
from commands import AddShape, Move, Paint, Erase

plan = Sketch()
steps = [
    AddShape("bed-1", "bed", 0, 0),
    AddShape("shed", "shed", 8, 2, "brown"),
    Move("bed-1", 3, 1),
    Paint("bed-1", "yellow"),
    Erase("shed"),
]
for command in steps:
    command.do(plan)
print("after five commands:")
plan.show()

for command in reversed(steps):
    command.undo(plan)
print("after undoing them, newest first:")
plan.show()
`;

/* ------------------------------------------------------------ step 2 */

const history2Starter = `class History:
    """Runs commands on a sketch and remembers them, so they can be undone and redone."""

    def __init__(self, sketch, limit=100):
        self.sketch = sketch
        self.limit = limit  # the most steps it remembers
        self._done = []     # commands that can be undone, newest last
        self._undone = []   # commands that can be redone, newest last

    def run(self, command):
        """Do the command and remember it."""
        command.do(self.sketch)

    def undo(self):
        """Undo the newest command. Returns False if there was nothing to undo."""
        return False

    def redo(self):
        """Do again the command undone most recently. Returns False if there was none."""
        return False
`;

const history2Solution = `class History:
    """Runs commands on a sketch and remembers them, so they can be undone and redone."""

    def __init__(self, sketch, limit=100):
        self.sketch = sketch
        self.limit = limit  # the most steps it remembers
        self._done = []     # commands that can be undone, newest last
        self._undone = []   # commands that can be redone, newest last

    def run(self, command):
        """Do the command and remember it."""
        command.do(self.sketch)  # if this raises, nothing below happens
        self._done.append(command)
        self._undone.clear()     # the old future no longer fits this sketch
        if len(self._done) > self.limit:
            self._done.pop(0)    # forget the oldest

    def undo(self):
        """Undo the newest command. Returns False if there was nothing to undo."""
        if not self._done:
            return False
        command = self._done.pop()
        command.undo(self.sketch)
        self._undone.append(command)
        return True

    def redo(self):
        """Do again the command undone most recently. Returns False if there was none."""
        if not self._undone:
            return False
        command = self._undone.pop()
        command.do(self.sketch)
        self._done.append(command)
        return True
`;

const demo2 = `from sketch import Sketch
from commands import AddShape, Move, Paint
from history import History

plan = Sketch()
history = History(plan)
history.run(AddShape("pond", "pond", 4, 4, "blue"))
history.run(Move("pond", 2, 0))
history.run(Paint("pond", "teal"))

history.undo()
history.undo()
print("after two undos:")
plan.show()

history.redo()
print("after one redo:")
plan.show()

history.run(Move("pond", 0, 5))
print("a new move, so nothing is left to redo:", history.redo())
plan.show()
`;

/* ------------------------------------------------------------ step 3 */

const history3Starter = `class Group:
    """Several commands, done and undone as one."""

    def __init__(self, commands):
        self.commands = list(commands)

    def do(self, sketch):
        pass

    def undo(self, sketch):
        pass


class History:
    """Runs commands on a sketch and remembers them, so they can be undone and redone."""

    def __init__(self, sketch, limit=100):
        self.sketch = sketch
        self.limit = limit  # the most steps it remembers
        self._done = []     # commands that can be undone, newest last
        self._undone = []   # commands that can be redone, newest last

    def run(self, command):
        """Do the command and remember it."""
        command.do(self.sketch)
        self._done.append(command)
        self._undone.clear()
        if len(self._done) > self.limit:
            self._done.pop(0)

    def undo(self):
        """Undo the newest step. Returns False if there was nothing to undo."""
        if not self._done:
            return False
        command = self._done.pop()
        command.undo(self.sketch)
        self._undone.append(command)
        return True

    def redo(self):
        """Do again the step undone most recently. Returns False if there was none."""
        if not self._undone:
            return False
        command = self._undone.pop()
        command.do(self.sketch)
        self._done.append(command)
        return True

    def begin(self):
        """Start a group: every command run until end() becomes part of one step."""
        pass

    def end(self):
        """Finish the group and remember it as one step. An empty group adds no step."""
        pass
`;

const history3Solution = `class Group:
    """Several commands, done and undone as one."""

    def __init__(self, commands):
        self.commands = list(commands)

    def do(self, sketch):
        done = []
        try:
            for command in self.commands:
                command.do(sketch)
                done.append(command)
        except Exception:
            for command in reversed(done):  # all or nothing: put back what was done
                command.undo(sketch)
            raise

    def undo(self, sketch):
        for command in reversed(self.commands):  # last done is first undone
            command.undo(sketch)


class History:
    """Runs commands on a sketch and remembers them, so they can be undone and redone."""

    def __init__(self, sketch, limit=100):
        self.sketch = sketch
        self.limit = limit  # the most steps it remembers
        self._done = []     # steps that can be undone, newest last
        self._undone = []   # steps that can be redone, newest last
        self._group = None  # commands of the open group, or None when none is open

    def run(self, command):
        """Do the command and remember it."""
        command.do(self.sketch)
        if self._group is not None:
            self._group.append(command)  # it becomes part of the step at end()
        else:
            self._remember(command)

    def _remember(self, step):
        self._done.append(step)
        self._undone.clear()
        if len(self._done) > self.limit:
            self._done.pop(0)

    def undo(self):
        """Undo the newest step. Returns False if there was nothing to undo."""
        if self._group is not None:
            raise RuntimeError("end the group before undoing")
        if not self._done:
            return False
        step = self._done.pop()
        step.undo(self.sketch)
        self._undone.append(step)
        return True

    def redo(self):
        """Do again the step undone most recently. Returns False if there was none."""
        if self._group is not None:
            raise RuntimeError("end the group before redoing")
        if not self._undone:
            return False
        step = self._undone.pop()
        step.do(self.sketch)
        self._done.append(step)
        return True

    def begin(self):
        """Start a group: every command run until end() becomes part of one step."""
        if self._group is not None:
            raise RuntimeError("a group is already open")
        self._group = []

    def end(self):
        """Finish the group and remember it as one step. An empty group adds no step."""
        if self._group is None:
            raise RuntimeError("no group is open")
        commands, self._group = self._group, None
        if commands:
            self._remember(Group(commands))  # already done, so only remembered
`;

const demo3 = `from sketch import Sketch
from commands import AddShape, Move
from history import History

plan = Sketch()
history = History(plan)
history.run(AddShape("path", "path", 0, 0, "grey"))

# Dragging the path across the plan sends a small move for every pixel.
history.begin()
for _ in range(30):
    history.run(Move("path", 1, 0))
history.end()
print("after dragging:")
plan.show()

history.undo()
print("one undo takes back the whole drag:")
plan.show()
`;

/* ------------------------------------------------------------ test helpers */

// Builds random commands that suit the sketch as it is now.
const randomCommands = `import random
from commands import AddShape, Move, Paint, Erase
rng = random.Random(4)
made = [0]
def random_command(sketch):
    names = sorted(sketch.shapes)
    roll = rng.random()
    if not names or roll < 0.3:
        made[0] += 1
        return AddShape(f"s{made[0]}", rng.choice(["bed", "path", "pond"]), rng.randint(0, 9), rng.randint(0, 9), rng.choice(["green", "red"]))
    name = rng.choice(names)
    if roll < 0.6:
        return Move(name, rng.randint(-3, 3), rng.randint(-3, 3))
    if roll < 0.85:
        return Paint(name, rng.choice(["blue", "yellow", "green", "white"]))
    return Erase(name)`;

export const lab: Lab = {
  id: "undo-for-a-sketchpad",
  title: "Undo for a sketchpad",
  kind: "lab",
  lang: "python",
  level: "Beginner",
  summary: "Give a garden-planning sketchpad undo and redo: commands that know how to reverse themselves, a history of them, and groups that undo as one step.",
  about: `A community garden plans its plot on a simple sketchpad: beds, paths, a pond and the shed, each a shape with a position and a colour. People try out ideas on it, and trying out ideas needs a dependable **undo**.

In three steps you build undo and redo in Python, the classic way:

1. **Commands that can go back.** Every change is an object with \`do\` and \`undo\`. A command that destroys something must remember what it destroyed.
2. **A history.** Two lists of commands, one to undo and one to redo, and the rule that a new change empties the redo list.
3. **One step for many changes.** Dragging a shape sends thirty small moves; one undo should take back the whole drag.

The drawing itself, \`sketch.py\`, is given. This is the design from *Objects with Purpose*, chapter 10, Undo and Redo, in a new setting.`,
  chapters: ["objects-with-purpose/10-undo-and-redo"],
  steps: [
    {
      id: "commands-that-go-back",
      title: "Commands that can go back",
      body: `The idea behind undo is to stop changing the sketch directly. Instead, every change is an object, a **command**, with two methods: \`do(sketch)\` makes the change and \`undo(sketch)\` reverses it. Once changes are objects, you can keep them in a list, and undo becomes "call \`undo\` on the newest one".

Some commands are easy to reverse: moving right by 3 is undone by moving left by 3. Others destroy information. Painting a bed red forgets that it was green, and erasing the shed forgets where it stood. Those commands must **remember what they are about to destroy**, and they must learn it in \`do\`, not when they are made: by the time the command runs, someone else may have changed the shape.

\`sketch.py\` holds the drawing: \`Sketch.shapes\` is a dict from a name to a \`Shape\` with \`kind\`, \`x\`, \`y\` and \`colour\`. Write the four commands in \`commands.py\`. A command on a name that is not there may simply raise \`KeyError\`.`,
      files: { "commands.py": commandsStarter, "sketch.py": sketch, "demo.py": demo1 },
      readOnly: ["sketch.py"],
      main: "demo.py",
      tasks: [
        {
          id: "add-move",
          title: "Add and move",
          body: "`AddShape(name, kind, x, y, colour)` puts its shape on the sketch under `name`, and its `undo` takes it off again. If the name is already used, `do` raises `ValueError` and changes nothing. `Move(name, dx, dy)` adds `dx` to the shape's `x` and `dy` to its `y`; `undo` takes them away.",
          hints: [
            "`AddShape` already made its `Shape` in `__init__`: in `do`, store `self.shape` in `sketch.shapes[self.name]`.",
            "Check `self.name in sketch.shapes` before storing anything.",
            "`Move.undo` does the opposite sums: `shape.x -= self.dx`.",
          ],
          tests: [
            {
              id: "add",
              name: "add puts the shape on, undo takes it off",
              code: `from sketch import Sketch
from commands import AddShape
s = Sketch()
c = AddShape("bed-1", "bed", 2, 3, "green")
c.do(s)
assert s.snapshot() == {"bed-1": ("bed", 2, 3, "green")}, f"after AddShape.do the sketch should hold bed-1, it holds {s.snapshot()}"
c.undo(s)
assert s.snapshot() == {}, f"after undo the sketch should be empty, it holds {s.snapshot()}"`,
            },
            {
              id: "move",
              name: "move and undo",
              code: `from sketch import Sketch, Shape
from commands import Move
s = Sketch()
s.shapes["shed"] = Shape("shed", 5, 5, "brown")
m = Move("shed", 3, -2)
m.do(s)
assert (s.shapes["shed"].x, s.shapes["shed"].y) == (8, 3), f"moving (5, 5) by (3, -2) should give (8, 3), got ({s.shapes['shed'].x}, {s.shapes['shed'].y})"
m.undo(s)
assert (s.shapes["shed"].x, s.shapes["shed"].y) == (5, 5), f"undo should put the shed back at (5, 5), got ({s.shapes['shed'].x}, {s.shapes['shed'].y})"`,
            },
            {
              id: "taken",
              name: "adding a name already used raises ValueError and changes nothing",
              code: `from sketch import Sketch, Shape
from commands import AddShape
s = Sketch()
s.shapes["pond"] = Shape("pond", 1, 1, "blue")
try:
    AddShape("pond", "bed", 9, 9, "red").do(s)
except ValueError:
    pass
else:
    raise AssertionError("adding a second shape called 'pond' should raise ValueError")
assert s.snapshot() == {"pond": ("pond", 1, 1, "blue")}, f"the existing pond must be left alone, the sketch holds {s.snapshot()}"`,
            },
          ],
        },
        {
          id: "paint-erase",
          title: "Commands that must remember",
          body: "`Paint(name, colour)` gives the shape a new colour, and its `undo` brings back the colour the shape had **when the paint was done**. `Erase(name)` takes the shape off the sketch, and its `undo` puts back the same shape, in the same place and colour.",
          hints: [
            "In `Paint.do`, save `shape.colour` in `self.old_colour` before changing it.",
            "`sketch.shapes.pop(self.name)` removes the shape and gives it to you, so `Erase.do` can keep it in `self.erased`.",
          ],
          tests: [
            {
              id: "paint",
              name: "paint remembers the colour it replaced, when it was done",
              code: `from sketch import Sketch, Shape
from commands import Paint
s = Sketch()
s.shapes["bed"] = Shape("bed", 0, 0, "green")
red = Paint("bed", "red")      # made while the bed is green...
Paint("bed", "blue").do(s)     # ...but someone paints it blue first
red.do(s)
assert s.shapes["bed"].colour == "red", f"after Paint red the bed should be red, it is {s.shapes['bed'].colour!r}"
red.undo(s)
assert s.shapes["bed"].colour == "blue", f"the bed was blue when red was painted, so undo should give blue, not {s.shapes['bed'].colour!r}"`,
            },
            {
              id: "erase",
              name: "erase and undo bring back the same shape",
              code: `from sketch import Sketch, Shape
from commands import Erase
s = Sketch()
s.shapes["shed"] = Shape("shed", 7, 4, "brown")
s.shapes["pond"] = Shape("pond", 1, 1, "blue")
e = Erase("shed")
e.do(s)
assert s.snapshot() == {"pond": ("pond", 1, 1, "blue")}, f"after Erase the shed should be gone, the sketch holds {s.snapshot()}"
e.undo(s)
assert s.snapshot() == {"shed": ("shed", 7, 4, "brown"), "pond": ("pond", 1, 1, "blue")}, f"undo should bring the shed back at (7, 4) in brown, the sketch holds {s.snapshot()}"`,
            },
            {
              id: "random",
              name: "undoing 300 random commands, newest first, passes back through every state",
              code: `from sketch import Sketch
${randomCommands}
s = Sketch()
done, states = [], [s.snapshot()]
for _ in range(300):
    c = random_command(s)
    c.do(s)
    done.append(c)
    states.append(s.snapshot())
for i in range(len(done) - 1, -1, -1):
    done[i].undo(s)
    assert s.snapshot() == states[i], f"undoing command {i + 1} ({type(done[i]).__name__}) should give {states[i]}, got {s.snapshot()}"`,
            },
          ],
        },
      ],
      solution: { "commands.py": commandsSolution },
    },
    {
      id: "a-history",
      title: "A history",
      body: `With commands as objects, undo and redo need only two lists. \`run(command)\` does the command and puts it on the **done** list. \`undo()\` takes the newest command off the done list, undoes it, and puts it on the **undone** list. \`redo()\` does the reverse.

One rule is easy to miss: **running a new command empties the undone list**. Suppose you move a bed, undo the move, then erase the bed. Redoing the move now would try to move a bed that is no longer there. Each command fits only the sketch it was made for, and a new change starts a different future in which the old redo list makes no sense.

A history cannot grow for ever either. \`History\` keeps at most \`limit\` steps and forgets the oldest. And a command that fails, raising an error in \`do\`, changed nothing, so it must not be remembered at all.

The finished commands from step 1 are in \`commands.py\`. Write \`History\` in \`history.py\`.`,
      files: { "history.py": history2Starter, "commands.py": commandsSolution, "sketch.py": sketch, "demo.py": demo2 },
      readOnly: ["commands.py", "sketch.py"],
      main: "demo.py",
      tasks: [
        {
          id: "undo-redo",
          title: "Undo and redo",
          body: "`run(command)` does the command and remembers it. `undo()` undoes the newest command and returns `True`, or returns `False` and changes nothing if there is nothing to undo. `redo()` does again the command undone most recently, with the same `True` or `False`.",
          hints: [
            "Append to `self._done` in `run`, after `command.do(...)`.",
            "`undo` pops from `self._done`, calls `undo`, and appends to `self._undone`; `redo` is the mirror image and calls `do`.",
          ],
          tests: [
            {
              id: "basic",
              name: "undo, then redo",
              code: `from sketch import Sketch
from commands import AddShape, Move
from history import History
s = Sketch()
h = History(s)
h.run(AddShape("bed", "bed", 0, 0))
h.run(Move("bed", 4, 0))
assert h.undo() is True, "undo() should return True when it undid something"
assert s.snapshot() == {"bed": ("bed", 0, 0, "green")}, f"undoing the move should put the bed back at (0, 0), sketch is {s.snapshot()}"
assert h.redo() is True, "redo() should return True when it redid something"
assert s.snapshot() == {"bed": ("bed", 4, 0, "green")}, f"redoing the move should put the bed at (4, 0), sketch is {s.snapshot()}"`,
            },
            {
              id: "nothing",
              name: "with nothing to undo or redo, return False and change nothing",
              code: `from sketch import Sketch
from commands import AddShape
from history import History
s = Sketch()
h = History(s)
assert h.undo() is False and h.redo() is False, "a new history has nothing to undo or redo"
h.run(AddShape("bed", "bed", 1, 1))
assert h.undo() is True
assert h.undo() is False, "after undoing the only command, undo() should return False"
assert s.snapshot() == {}, f"the sketch should be empty, it holds {s.snapshot()}"
assert h.redo() is True and h.redo() is False, "one redo should work, the next should return False"
assert s.snapshot() == {"bed": ("bed", 1, 1, "green")}, f"after redo the bed should be back, sketch is {s.snapshot()}"`,
            },
          ],
        },
        {
          id: "new-future",
          title: "A new change, a new future",
          body: "Running a new command empties the redo list. A command whose `do` raises an error is not remembered, and the redo list is left as it was.",
          hints: [
            "Clear `self._undone` in `run`, after the command has been done.",
            "If `command.do(...)` raises, the lines after it in `run` never run; make sure nothing is appended or cleared before it.",
          ],
          tests: [
            {
              id: "clears",
              name: "a new command empties the redo list",
              code: `from sketch import Sketch
from commands import AddShape, Move, Erase
from history import History
s = Sketch()
h = History(s)
h.run(AddShape("bed", "bed", 0, 0))
h.run(Move("bed", 2, 2))
h.undo()
h.run(Erase("bed"))
assert h.redo() is False, "after a new command there should be nothing to redo; redoing the old move would move a bed that is gone"
assert s.snapshot() == {}, f"the bed should be erased, sketch is {s.snapshot()}"
assert h.undo() is True and s.snapshot() == {"bed": ("bed", 0, 0, "green")}, f"undoing the erase should bring the bed back at (0, 0), sketch is {s.snapshot()}"`,
            },
            {
              id: "failed",
              name: "a command that fails is not remembered",
              code: `from sketch import Sketch
from commands import AddShape, Move
from history import History
s = Sketch()
h = History(s)
h.run(AddShape("bed", "bed", 0, 0))
h.run(Move("bed", 1, 0))
h.undo()
try:
    h.run(Move("no-such-shape", 1, 1))
except KeyError:
    pass
assert h.redo() is True, "a failed command changed nothing, so the redo list should still hold the move"
assert s.snapshot() == {"bed": ("bed", 1, 0, "green")}, f"redo should move the bed to (1, 0), sketch is {s.snapshot()}"
assert h.undo() and h.undo() and not h.undo(), "only the two real commands should be in the history"`,
            },
          ],
        },
        {
          id: "limit",
          title: "A history with a limit",
          body: "`History(sketch, limit)` remembers at most `limit` steps. When a new command would make it `limit + 1`, the **oldest** is forgotten, and can no longer be undone.",
          hints: [
            "After appending in `run`, if `len(self._done) > self.limit`, remove the first item with `self._done.pop(0)`.",
          ],
          tests: [
            {
              id: "oldest",
              name: "keeps only the newest steps",
              code: `from sketch import Sketch
from commands import AddShape, Move
from history import History
s = Sketch()
h = History(s, limit=3)
h.run(AddShape("bed", "bed", 0, 0))
for _ in range(4):
    h.run(Move("bed", 1, 0))
undone = 0
while h.undo():
    undone += 1
assert undone == 3, f"with a limit of 3, only 3 steps can be undone, but {undone} were"
assert s.snapshot() == {"bed": ("bed", 1, 0, "green")}, f"undoing the 3 newest moves should leave the bed at (1, 0), sketch is {s.snapshot()}"`,
            },
            {
              id: "random",
              name: "matches a list of saved states over 2,000 random actions",
              code: `from sketch import Sketch
from history import History
${randomCommands}
for limit in (2, 5, 1000):
    s = Sketch()
    h = History(s, limit=limit)
    states, at = [s.snapshot()], 0  # states[at] is now; states after it can be redone
    for step in range(700):
        roll = rng.random()
        if roll < 0.5:
            if rng.random() < 0.05:
                c = Move("no-such-shape", 1, 1)
                try:
                    h.run(c)
                except KeyError:
                    pass
            else:
                h.run(random_command(s))
                states = states[:at + 1] + [s.snapshot()]
                at += 1
                if at > limit:
                    states.pop(0)
                    at -= 1
        elif roll < 0.8:
            want = at > 0
            got = h.undo()
            assert got is want, f"limit {limit}, step {step}: undo() returned {got!r}, expected {want!r}"
            at -= 1 if want else 0
        else:
            want = at < len(states) - 1
            got = h.redo()
            assert got is want, f"limit {limit}, step {step}: redo() returned {got!r}, expected {want!r}"
            at += 1 if want else 0
        assert s.snapshot() == states[at], f"limit {limit}, step {step}: the sketch is {s.snapshot()}, expected {states[at]}"`,
            },
          ],
        },
      ],
      solution: { "history.py": history2Solution },
    },
    {
      id: "one-step-for-many",
      title: "One step for many changes",
      body: `Drag a bed across the plan and the sketchpad sends a small \`Move\` for every few pixels: thirty commands for one drag. Nobody wants to press undo thirty times. One undo should take back what a person thinks of as one change.

The neat answer is a command made of commands. A \`Group\` holds a list of commands; doing it does each in order, and undoing it undoes each **in reverse order**, because later commands may depend on earlier ones. Undo "add the pond, then move it" in the wrong order and you try to move a pond that is already gone. The history does not need to know a \`Group\` is special: it is just another command with \`do\` and \`undo\`.

The history gets \`begin()\` and \`end()\`. Between them, \`run\` still does each command at once, so the person sees the bed move, but keeps the commands aside; \`end()\` remembers them as one \`Group\`. Finally, a group should be **all or nothing**: if one of its commands fails, the ones already done are undone before the error goes on.

\`history.py\` holds the history from step 2, with a \`Group\` to write and \`begin\` and \`end\` to fill in.`,
      files: { "history.py": history3Starter, "commands.py": commandsSolution, "sketch.py": sketch, "demo.py": demo3 },
      readOnly: ["commands.py", "sketch.py"],
      main: "demo.py",
      tasks: [
        {
          id: "group",
          title: "A command made of commands",
          body: "`Group(commands)` is a command. `do(sketch)` does each command in order; `undo(sketch)` undoes each in **reverse** order.",
          hints: ["`for command in reversed(self.commands):` walks the list from the end."],
          tests: [
            {
              id: "order",
              name: "done in order, undone in reverse",
              code: `from sketch import Sketch
from commands import AddShape, Move, Paint
from history import Group
s = Sketch()
g = Group([AddShape("pond", "pond", 2, 2, "blue"), Move("pond", 5, 0), Paint("pond", "teal")])
g.do(s)
assert s.snapshot() == {"pond": ("pond", 7, 2, "teal")}, f"after the group the pond should be teal at (7, 2), sketch is {s.snapshot()}"
try:
    g.undo(s)
except KeyError:
    raise AssertionError("undo raised KeyError: undo the commands newest first, or the pond is removed before it is moved back")
assert s.snapshot() == {}, f"undoing the group should leave the sketch empty, it holds {s.snapshot()}"`,
            },
          ],
        },
        {
          id: "begin-end",
          title: "One step for a drag",
          body: "`begin()` opens a group. Until `end()`, `run(command)` does each command at once but keeps it aside; `end()` then remembers them all as one `Group` step, and empties the redo list as any new step does. A group with no commands adds no step. While a group is open, `undo()` and `redo()` raise `RuntimeError`, and so does a second `begin()`.",
          hints: [
            "Keep `self._group = None` in `__init__`; `begin()` sets it to `[]`.",
            "In `run`, after `command.do(...)`, append to `self._group` if a group is open, otherwise remember the command as before.",
            "Move the \"remember a step\" lines of `run` into a helper, so `end()` can use them for the `Group` without doing its commands a second time.",
          ],
          tests: [
            {
              id: "drag",
              name: "one undo takes back a whole drag, and one redo does it again",
              code: `from sketch import Sketch
from commands import AddShape, Move
from history import History
s = Sketch()
h = History(s)
h.run(AddShape("bed", "bed", 0, 0))
h.begin()
for _ in range(10):
    h.run(Move("bed", 1, 0))
assert s.shapes["bed"].x == 10, f"commands in a group are done at once: the bed should already be at x = 10, it is at {s.shapes['bed'].x}"
h.end()
assert h.undo() is True
assert s.snapshot() == {"bed": ("bed", 0, 0, "green")}, f"one undo should take back all ten moves, sketch is {s.snapshot()}"
assert h.redo() is True
assert s.snapshot() == {"bed": ("bed", 10, 0, "green")}, f"one redo should do all ten moves again, sketch is {s.snapshot()}"
assert h.undo() and h.undo() and not h.undo(), "there should be exactly two steps: the add and the drag"`,
            },
            {
              id: "empty",
              name: "an empty group adds no step and keeps the redo list",
              code: `from sketch import Sketch
from commands import AddShape, Move
from history import History
s = Sketch()
h = History(s)
h.run(AddShape("bed", "bed", 0, 0))
h.run(Move("bed", 3, 0))
h.undo()
h.begin()
h.end()
assert h.redo() is True, "an empty group changed nothing, so the move should still be there to redo"
assert h.undo() and h.undo() and not h.undo(), "an empty group should not add a step"`,
            },
            {
              id: "open",
              name: "undo, redo and a second begin raise RuntimeError while a group is open",
              code: `from sketch import Sketch
from commands import AddShape
from history import History
h = History(Sketch())
h.run(AddShape("bed", "bed", 0, 0))
h.begin()
for name, call in [("undo()", h.undo), ("redo()", h.redo), ("begin()", h.begin)]:
    try:
        call()
    except RuntimeError:
        pass
    else:
        raise AssertionError(f"{name} while a group is open should raise RuntimeError")`,
            },
          ],
        },
        {
          id: "all-or-nothing",
          title: "All or nothing",
          body: "If a command inside `Group.do` raises, the commands of the group that were already done are undone, newest first, and then the same error is raised again. So a group either happens completely or not at all, and `History.run` of a failing group remembers nothing.",
          hints: [
            "Keep a list of the commands done so far inside `do`, and wrap the loop in `try`/`except Exception:`.",
            "In the `except` block, undo the done ones in reverse, then write a bare `raise` to send the same error on.",
          ],
          tests: [
            {
              id: "rollback",
              name: "a failing group leaves the sketch as it was",
              code: `from sketch import Sketch, Shape
from commands import Move, Paint
from history import Group
s = Sketch()
s.shapes["bed"] = Shape("bed", 0, 0, "green")
g = Group([Move("bed", 2, 2), Paint("bed", "red"), Move("ghost", 1, 1)])
try:
    g.do(s)
except KeyError:
    pass
else:
    raise AssertionError("moving 'ghost', which is not on the sketch, should raise KeyError out of Group.do")
assert s.snapshot() == {"bed": ("bed", 0, 0, "green")}, f"the bed's move and paint should have been undone, sketch is {s.snapshot()}"`,
            },
            {
              id: "history",
              name: "the history does not remember a failed group",
              code: `from sketch import Sketch
from commands import AddShape, Move
from history import History, Group
s = Sketch()
h = History(s)
h.run(AddShape("bed", "bed", 0, 0))
try:
    h.run(Group([Move("bed", 5, 5), Move("ghost", 1, 1)]))
except KeyError:
    pass
assert s.snapshot() == {"bed": ("bed", 0, 0, "green")}, f"the failed group should have changed nothing, sketch is {s.snapshot()}"
assert h.undo() is True and not h.undo(), "only the add should be remembered, not the failed group"`,
            },
          ],
        },
      ],
      solution: { "history.py": history3Solution },
    },
  ],
};
