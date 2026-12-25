# 10. Undo and Redo

Undo is the feature that lets people experiment. It is painful to add at the end of a project and straightforward if you plan for it, because it depends on one idea: treat each change as a thing you can hold on to.

This chapter designs undo and redo for the script editor of a small theatre company, and follows that editor for several years. It starts with the classic design, two stacks of actions that know how to reverse themselves. Then come the people who use it. They want a word back and not a letter, a history that is still there tomorrow, cues that return to the right line, a way to call back an email, and, in the end, two people typing in one script, each undoing only their own work. Two other designs and a repair show the same idea under different pressure.

## How to read this chapter

| Part | Sections | What you get |
| --- | --- | --- |
| The classic design | from the script editor to "Walking through a rehearsal" | versions one and two: actions, steps, limits, the unsaved dot |
| Growth | from "Or keep every version" to "What each version cost" | snapshots measured, then versions three to nine |
| Other pressures | from the chapel window to "Five ways to go back" | undo where people branch, texts that share their parts, and records that others are changing |
| Repair | the crossword grid, the clinic, "When undo is too much" | getting undo out of a tangle; six bugs and the smallest input that shows each |
| Judgement | from "What the person sees" to the end | the screen, libraries, tests, two mock interviews, questions, exercises |

The classic design is a chapter of its own and is enough for a first reading. On a second, take versions three to seven in order, since each leans on the one before, and leave the two people for another evening. The night before an interview, read "Five ways to go back", either mock interview, and the questions. The listings form one program, so later ones use names from earlier ones. All names, incidents and sizes in the examples are invented. The counts come from running the listings, and the few timings from one laptop.

## The script editor

**Interviewer:** A theatre company writes its scripts in a small editor of its own. Design undo and redo for it.
**Candidate:** What can people do to the text?
**Interviewer:** Type, delete, paste, and replace every occurrence of a word, for instance when a character is renamed.
**Candidate:** How much should one undo take back?
**Interviewer:** About a word of typing. A replace should come back in one go, even if it changed forty lines.
**Candidate:** How far back can people go?
**Interviewer:** The editor runs in a browser on old laptops in the rehearsal room. Say five hundred steps.
**Candidate:** Does the history survive closing the script?
**Interviewer:** Not for now.
**Candidate:** Does the editor show unsaved changes?
**Interviewer:** A dot next to the title. If someone undoes back to what they saved, the dot should go.
**Candidate:** Is there anything that cannot be undone?
**Interviewer:** "Send to cast" emails the script to forty actors. Once it has gone, it has gone.
**Candidate:** Can two people edit one script at once?
**Interviewer:** Not yet. Perhaps next year.

Two answers change the classic design. "About a word" means one undo step is not one action: several small actions must be grouped into one step. And "the dot should go" means the history must know where the last save happened, even after old steps have been dropped to stay within five hundred. "Send to cast" is a reminder that undo is a promise about the document only. Anything that leaves the program needs a different answer.

The last answer deserves a note in the margin. "Perhaps next year" is how large changes announce themselves, and this one arrives in version eight.

### The promises to keep

1. Undo followed by redo gives back exactly the same text, and undoing every step gives back the script as it was opened.
2. One step is what a person thinks of as one change: a word, a deletion, a paste, a replace.
3. After a new change, there is nothing to redo.
4. The unsaved dot is off exactly when the history stands where it stood at the last save.
5. The history holds at most 500 steps.

### Use cases

| Use case | Normal path | What can go wrong |
| --- | --- | --- |
| Type | Letters join the current word's step | A pause, a move elsewhere or a new word starts a new step |
| Delete or paste | One step each | Deleting past the end removes only what is there |
| Replace all | Every occurrence changes, as one step | The word does not occur, so there is no step; the search text is empty |
| Undo, redo | The newest step is reversed, or the newest undone step done again | Nothing to undo or redo, so nothing happens |
| Save | The dot goes off | Undoing past the save, or typing after it, turns it back on |
| Send to cast | The script is emailed | It cannot be undone, so it must be delayed instead |

## An action that knows how to reverse itself

Take a small text editor. Inserting text can be reversed by deleting it. Deleting can be reversed only if you remember *what* was deleted. So each action carries whatever it needs to go back.

### Python
```python
class Insert:
    def __init__(self, at, text):
        self.at, self.text = at, text

    def apply(self, document):
        return document[:self.at] + self.text + document[self.at:]

    def reverse(self, document):
        return document[:self.at] + document[self.at + len(self.text):]

class Delete:
    def __init__(self, at, length):
        self.at, self.length = at, length
        self.removed = ""

    def apply(self, document):
        self.removed = document[self.at:self.at + self.length]
        return document[:self.at] + document[self.at + self.length:]

    def reverse(self, document):
        return document[:self.at] + self.removed + document[self.at:]

class Editor:
    def __init__(self, text=""):
        self.text = text
        self._done, self._undone = [], []

    def do(self, action):
        self.text = action.apply(self.text)
        self._done.append(action)
        self._undone.clear()

    def undo(self):
        if self._done:
            action = self._done.pop()
            self.text = action.reverse(self.text)
            self._undone.append(action)

    def redo(self):
        if self._undone:
            action = self._undone.pop()
            self.text = action.apply(self.text)
            self._done.append(action)
```

### TypeScript
```typescript
interface EditAction<D = string> {
  apply(document: D): D;
  reverse(document: D): D;
}

const insert = (at: number, added: string): EditAction => ({
  apply: (text) => text.slice(0, at) + added + text.slice(at),
  reverse: (text) => text.slice(0, at) + text.slice(at + added.length),
});

const remove = (at: number, length: number): EditAction => {
  let removed = "";
  return {
    apply: (text) => {
      removed = text.slice(at, at + length);
      return text.slice(0, at) + text.slice(at + length);
    },
    reverse: (text) => text.slice(0, at) + removed + text.slice(at),
  };
};

class Editor {
  text: string;
  private done: EditAction[] = [];
  private undone: EditAction[] = [];

  constructor(text = "") {
    this.text = text;
  }

  do(action: EditAction): void {
    this.text = action.apply(this.text);
    this.done.push(action);
    this.undone = [];
  }

  undo(): void {
    const action = this.done.pop();
    if (!action) return;
    this.text = action.reverse(this.text);
    this.undone.push(action);
  }

  redo(): void {
    const action = this.undone.pop();
    if (!action) return;
    this.text = action.apply(this.text);
    this.done.push(action);
  }
}
```

The editor knows nothing about inserting or deleting. A new kind of action, such as changing to capitals, needs no change to it.

Read it from the actions up. An action has two methods: `apply` turns a document into its changed version, and `reverse` turns it back. Both return a new string, because strings in Python and JavaScript cannot be changed in place. `Insert` needs only its position and its text, because reversing it means removing exactly that many characters at that position. `Delete` cannot know what it will remove until it is applied, so `apply` records the removed text and `reverse` puts it back. The TypeScript `remove` does the same with a *closure*, a function that keeps access to the `removed` variable after `remove` has returned.

The editor keeps two stacks. `do` applies an action, pushes it onto the done stack, and empties the undone stack. `undo` pops the newest done action, reverses it and pushes it onto the undone stack; `redo` does the opposite. When a stack is empty the call does nothing, just as a greyed-out menu item does nothing.

This shape is the *command* pattern: a request turned into an object, so that it can be stored, passed around, done later or undone. The editor is the *invoker*. It runs commands without knowing what they do.

| Call | Text afterwards | Done (newest last) | Undone (newest last) |
| --- | --- | --- | --- |
| start | `To be.` | | |
| `do(Insert(5, ", or not to be"))` | `To be, or not to be.` | Insert | |
| `do(Delete(0, 3))`, removes `To ` | `be, or not to be.` | Insert, Delete | |
| `undo()` | `To be, or not to be.` | Insert | Delete |
| `undo()` | `To be.` | | Delete, Insert |
| `redo()` | `To be, or not to be.` | Insert | Delete |

### Why a new action clears the redo list

Type a word, undo it, then type a different one. Redoing the first word now would apply it to a document it was never meant for, and its position might not even exist. Clearing the list keeps every remaining action valid.

In the trace above, suppose that after the last row you insert `Hamlet: ` at the start. The undone `Delete(0, 3)` still waits on its stack. Redone now, it would remove `Ham` instead of `To `, because position 0 no longer holds what it held when the action was made. Each action is only valid for the exact document it was created against, and a new change creates a different future in which the old redo list has no meaning. Figure 1 shows the two stacks through the rehearsal you will meet later in this chapter.

![Two stacks of steps over five moments: undo moves a step from done to undone, redo moves it back, and a new step empties undone](10-two-stacks.svg)
<p align="center">Figure 1: undo and redo move steps between two stacks; a new change empties the redo stack</p>

## Finding the objects

`Editor` does two jobs: it holds the text, and it remembers the history. The new requirements add three more, and all three are about history: grouping actions into steps, keeping within 500 steps, and knowing where the last save happened. Put them in `Editor` and it becomes the class with five reasons to change that Chapter 2, Drawing the Lines, warns about. So split it, and give each verb to whoever has the information.

| Verb | Information needed | Owner |
| --- | --- | --- |
| change the text, and change it back | position, text, and what was removed | each action |
| make several actions one | the list of actions | `Batch`, itself an action |
| decide that typing continues a word | the text before the cursor; where typing last ended | `ScriptEditor` |
| decide that the person paused | when the newest step last grew | `History` |
| keep within 500 steps | the steps | `History` |
| know whether there are unsaved changes | which step was newest at the save | `History` |
| hold the text and offer the commands | the text | `ScriptEditor` |

Two things stand out. First, `History` never needs to look at the text. It holds steps, each a list of actions, and calls `apply` and `reverse`. So the same class could undo changes to the cast list or the stage plan, given actions for those. Second, the decision to join a new action to the newest step needs two facts that live in different places. Whether a letter continues a word is a fact about the text, which the editor has. Whether the person paused is a fact about time and steps, which the history has. So the editor asks to join, and the history agrees only if the timing and the save mark allow it. Each object decides what it knows; that is the *information expert* rule from Chapter 1.

The old `Editor` stays as it is, a complete design for a smaller problem. In the TypeScript listing, `EditAction<D = string>` says the same thing about the text that the paragraph above says about `History`: `D` is whatever kind of document the actions work on, and a string unless you say otherwise.

![Class diagram: ScriptEditor holds the text and a History; History holds steps, each a list of EditActions; Insert, Delete and Batch are EditActions, and a Batch holds EditActions](10-undo-classes.svg)
<p align="center">Figure 2: the editor knows about words, the history knows about steps, and actions know how to change text</p>

## Bigger actions from smaller ones

A replace must undo as one step. Rather than write an action that knows about replacing, build it from the two that exist.

### Python
```python
class Batch:
    """Several actions, done in order and undone in reverse order, as one."""

    def __init__(self, actions):
        self.actions = list(actions)

    def apply(self, document):
        for action in self.actions:
            document = action.apply(document)
        return document

    def reverse(self, document):
        for action in reversed(self.actions):
            document = action.reverse(document)
        return document


def replace(at, length, text):
    return Batch([Delete(at, length), Insert(at, text)])


def places(document, word):
    """Where `word` begins, from left to right and without overlaps."""
    if not word:
        raise ValueError("nothing to look for")
    found, start = [], document.find(word)
    while start != -1:
        found.append(start)
        start = document.find(word, start + len(word))
    return found


def replace_every(document, old, new):
    """One action replacing every `old`, last first, so earlier positions stay valid."""
    return Batch(replace(at, len(old), new) for at in reversed(places(document, old)))
```

### TypeScript
```typescript
/** Several actions, done in order and undone in reverse order, as one. */
class Batch<D = string> implements EditAction<D> {
  readonly actions: readonly EditAction<D>[];

  constructor(actions: Iterable<EditAction<D>>) {
    this.actions = [...actions];
  }

  apply(document: D): D {
    return this.actions.reduce((current, action) => action.apply(current), document);
  }

  reverse(document: D): D {
    return this.actions.reduceRight((current, action) => action.reverse(current), document);
  }
}

const replace = (at: number, length: number, added: string): Batch => new Batch([remove(at, length), insert(at, added)]);

/** Where `word` begins, from left to right and without overlaps. */
function places(text: string, word: string): number[] {
  if (word === "") throw new Error("nothing to look for");
  const found: number[] = [];
  for (let start = text.indexOf(word); start !== -1; start = text.indexOf(word, start + word.length)) found.push(start);
  return found;
}

/** One action replacing every `old`, last first, so earlier positions stay valid. */
const replaceEvery = (text: string, old: string, added: string): Batch =>
  new Batch(places(text, old).reverse().map((at) => replace(at, old.length, added)));
```

`Batch` is a group of actions that is itself an action, so the history and the editor treat it like any other. This is the *composite* pattern from Chapter 3, Parts Instead of Parents. It applies its actions in order and reverses them in the opposite order, the way you take off your shoes before your socks: the last thing done is the first undone. `replace` is a `Batch` of a `Delete` and an `Insert`.

`replace_every` first finds the places, left to right and without overlaps, which are exactly the places Python's `str.replace` would change. Then it builds the replacements from the last place to the first. Figure 3 shows why the order matters. In `Enter Nurse. Nurse waves.` the name starts at positions 6 and 13. Replace the first one first, and `Maid` is one character shorter than `Nurse`, so the second name moves to position 12. The stored position 13 is now wrong, and replacing five characters there gives `Enter Maid. NMaidwaves.` Working from the end, each replacement changes only text after the places still to be done, so their positions stay true.

![The same text with two occurrences; replacing the first one first shifts the second and corrupts the text, replacing the last one first keeps both positions valid](10-replace-from-end.svg)
<p align="center">Figure 3: replace from the end, and every position found at the start stays valid</p>

Three edges are worth a sentence each. An empty search text is refused, because it would match between every pair of characters. In `aaa`, replacing `aa` changes only the first two letters, as `str.replace` does. And a replacement that contains the search text, such as `Nurse` to `Nurses`, is safe, because every position is found before anything changes.

## The history

### Python
```python
class History:
    """Undo and redo for any actions that can apply and reverse. Knows nothing about text."""

    def __init__(self, limit=500, pause=1.0):
        if limit < 1:
            raise ValueError("keep at least one step")
        self._done, self._undone = [], []  # each step is a list of actions
        self._limit, self._pause = limit, pause
        self._last_time = None  # when the newest step last grew; None after undo or redo
        self._floor = None  # the last step dropped to stay within the limit
        self._saved = None  # the newest step when the document was saved

    @property
    def can_undo(self):
        return bool(self._done)

    @property
    def can_redo(self):
        return bool(self._undone)

    @property
    def unsaved(self):
        return self._state() is not self._saved

    def record(self, action, now, join=False):
        """Keep an action that has just been applied, joining it to the newest step if asked."""
        top = self._done[-1] if self._done else None
        if (join and top is not None and top is not self._saved
                and self._last_time is not None and now - self._last_time <= self._pause):
            top.append(action)
        else:
            self._done.append([action])
            if len(self._done) > self._limit:
                self._floor = self._done.pop(0)
        self._undone.clear()
        self._last_time = now

    def undo(self, document):
        if not self._done:
            return document
        for action in reversed(self._done[-1]):
            document = action.reverse(document)
        self._undone.append(self._done.pop())
        self._last_time = None
        return document

    def redo(self, document):
        if not self._undone:
            return document
        for action in self._undone[-1]:
            document = action.apply(document)
        self._done.append(self._undone.pop())
        self._last_time = None
        return document

    def mark_saved(self):
        self._saved = self._state()

    def _state(self):
        return self._done[-1] if self._done else self._floor
```

### TypeScript
```typescript
/** Undo and redo for any actions that can apply and reverse. Knows nothing about text. */
class History<D = string> {
  private readonly done: EditAction<D>[][] = []; // each step is a list of actions
  private undone: EditAction<D>[][] = [];
  private readonly limit: number;
  private readonly pause: number;
  private lastTime: number | null = null; // when the newest step last grew; null after undo or redo
  private floor: EditAction<D>[] | null = null; // the last step dropped to stay within the limit
  private saved: EditAction<D>[] | null = null; // the newest step when the document was saved

  constructor(limit = 500, pause = 1.0) {
    if (limit < 1) throw new Error("keep at least one step");
    this.limit = limit;
    this.pause = pause;
  }

  get canUndo(): boolean {
    return this.done.length > 0;
  }

  get canRedo(): boolean {
    return this.undone.length > 0;
  }

  get unsaved(): boolean {
    return this.state() !== this.saved;
  }

  /** Keep an action that has just been applied, joining it to the newest step if asked. */
  record(action: EditAction<D>, now: number, join = false): void {
    const top = this.done.at(-1);
    if (join && top !== undefined && top !== this.saved && this.lastTime !== null && now - this.lastTime <= this.pause) {
      top.push(action);
    } else {
      this.done.push([action]);
      if (this.done.length > this.limit) this.floor = this.done.shift() ?? null;
    }
    this.undone = [];
    this.lastTime = now;
  }

  undo(document: D): D {
    const step = this.done.at(-1);
    if (step === undefined) return document;
    const result = step.reduceRight((current, action) => action.reverse(current), document);
    this.undone.push(step);
    this.done.pop();
    this.lastTime = null;
    return result;
  }

  redo(document: D): D {
    const step = this.undone.at(-1);
    if (step === undefined) return document;
    const result = step.reduce((current, action) => action.apply(current), document);
    this.done.push(step);
    this.undone.pop();
    this.lastTime = null;
    return result;
  }

  markSaved(): void {
    this.saved = this.state();
  }

  private state(): EditAction<D>[] | null {
    return this.done.at(-1) ?? this.floor;
  }
}
```

A *step* is a list of one or more actions that are undone and redone together. Walk through each method.

`record` is called after an action has been applied. It either adds the action to the newest step or starts a new step. Joining needs five things at once: the caller asked for it, there is a newest step, that step is not the one marked as saved, the history has not undone or redone since it last grew, and no more than `pause` seconds have passed. Taking `now` as an argument, rather than reading the clock inside, means tests can pass in exact times. When a new step pushes the count above the limit, the oldest step is dropped and remembered as the *floor*. Any new action also empties the undone stack, for the reason Figure 1 shows.

`undo` and `redo` work out the new text first, and only then move the step between stacks. If an action's `reverse` fails part-way, the exception leaves both stacks and the editor's text as they were. This is the order of checking before changing that Chapter 1 used for returning a bike.

### The saved mark, and its two traps

The obvious way to show the unsaved dot is to compare the text with the saved text after every keystroke. It works, but it compares a whole script, perhaps 120,000 characters, on every letter typed. `History` does something cheaper: at a save it remembers *which step was newest*, and the dot is off whenever the same step is newest again. Undo back to the save and the dot goes off; redo past it and it comes back. The comparison is by identity (`is` in Python, `===` in TypeScript), because two different steps can hold equal actions. Typing a letter and deleting it leaves the dot on even though the text is the same again; nearly every editor accepts that.

There are two traps. The first is joining. Suppose you save after typing ` Nurse` and carry on typing `s` within a second. If `s` joined the saved step, that step would still be the newest, so the dot would stay off although the text has changed. That is why `record` never joins the saved step.

The second is the limit. Open a script, which counts as saved before any step, and make three changes with a limit of two. The first step is dropped. Undo twice and there are no steps left, so a careless design would say "no steps, same as at the save" and turn the dot off, while the text still contains the first change. The floor prevents this: with no steps left, the state is the floor, the last step dropped, not "nothing", so it does not match the save.

## The editor

### Python
```python
class ScriptEditor:
    """The text of one script, with undo by words and by whole commands."""

    def __init__(self, text="", history=None):
        self.text = text
        self.history = history or History()
        self._typing_end = None  # where the last typed text ended

    def type_text(self, at, text, now):
        new_word = text[:1].isspace() and not self.text[at - 1:at].isspace()
        self._do(Insert(at, text), now, join=at == self._typing_end and not new_word)
        self._typing_end = at + len(text)

    def paste(self, at, text, now):
        self._do(Insert(at, text), now)

    def delete(self, at, length, now):
        self._do(Delete(at, length), now)

    def replace_all(self, old, new, now):
        action = replace_every(self.text, old, new)
        if action.actions:
            self._do(action, now)
        return len(action.actions)

    def undo(self):
        self.text = self.history.undo(self.text)
        self._typing_end = None

    def redo(self):
        self.text = self.history.redo(self.text)
        self._typing_end = None

    def save(self):
        self.history.mark_saved()
        return self.text

    def _do(self, action, now, join=False):
        self.text = action.apply(self.text)
        self.history.record(action, now, join)
        self._typing_end = None
```

### TypeScript
```typescript
/** The text of one script, with undo by words and by whole commands. */
class ScriptEditor {
  text: string;
  readonly history: History;
  private typingEnd: number | null = null; // where the last typed text ended

  constructor(text = "", history = new History()) {
    this.text = text;
    this.history = history;
  }

  typeText(at: number, added: string, now: number): void {
    const newWord = /^\s/.test(added) && !/\s/.test(this.text.slice(Math.max(0, at - 1), at));
    this.run(insert(at, added), now, at === this.typingEnd && !newWord);
    this.typingEnd = at + added.length;
  }

  paste(at: number, added: string, now: number): void {
    this.run(insert(at, added), now);
  }

  delete(at: number, length: number, now: number): void {
    this.run(remove(at, length), now);
  }

  replaceAll(old: string, added: string, now: number): number {
    const action = replaceEvery(this.text, old, added);
    if (action.actions.length > 0) this.run(action, now);
    return action.actions.length;
  }

  undo(): void {
    this.text = this.history.undo(this.text);
    this.typingEnd = null;
  }

  redo(): void {
    this.text = this.history.redo(this.text);
    this.typingEnd = null;
  }

  save(): string {
    this.history.markSaved();
    return this.text;
  }

  private run(action: EditAction, now: number, join = false): void {
    this.text = action.apply(this.text);
    this.history.record(action, now, join);
    this.typingEnd = null;
  }
}
```

`type_text` asks to join when the new text starts where the last typing ended, unless it begins a new word. A new word begins when a space is typed after a character that is not a space, so each word carries the space in front of it: typing ` Nurse waves.` makes the steps ` Nurse` and ` waves.`. A pause of more than a second also starts a new step, because the history refuses to join; that matches how people think, since a pause usually means a new thought. Pasting, deleting and replacing never join, and any of them, or an undo or a redo, resets `_typing_end`, so typing afterwards starts afresh.

`replace_all` returns how many places it changed, so the screen can say "2 replaced", and records nothing when there were none. An undo step that changes nothing is worse than useless: the person presses undo, sees nothing happen, presses again and loses a change they wanted to keep.

`save` marks the history and returns the text to be written. Writing the file is not the editor's job.

## Walking through a rehearsal

The stage manager opens a script that reads `Enter Nurse.` and types ` Nurse waves.`, one character every 0.2 seconds. Then the director renames the Nurse.

| Time | Call | Text afterwards | Steps, newest last | Redo, newest last | Dot |
| --- | --- | --- | --- | --- | --- |
| | open | `Enter Nurse.` | | | off |
| 0.0 to 2.4 | type 13 characters | `Enter Nurse. Nurse waves.` | ` Nurse`, ` waves.` | | on |
| 5.0 | `replace_all("Nurse", "Maid")` returns 2 | `Enter Maid. Maid waves.` | ` Nurse`, ` waves.`, replace | | on |
| | `save()` | same | same | | off |
| | `undo()` | `Enter Nurse. Nurse waves.` | ` Nurse`, ` waves.` | replace | on |
| | `undo()` | `Enter Nurse. Nurse` | ` Nurse` | replace, ` waves.` | on |
| | `redo()` | `Enter Nurse. Nurse waves.` | ` Nurse`, ` waves.` | replace | on |
| | `redo()` | `Enter Maid. Maid waves.` | ` Nurse`, ` waves.`, replace | | off |
| | `undo()` | `Enter Nurse. Nurse waves.` | ` Nurse`, ` waves.` | replace | on |
| 9.0 to 10.5 | type ` Exit.` | `Enter Nurse. Nurse waves. Exit.` | ` Nurse`, ` waves.`, ` Exit.` | | on |

Thirteen typed characters became two steps, and a replace in two places became one. The dot followed the history exactly: off at the save, on when the history moved away, off again when redo returned to the saved step. In the last row, typing emptied the redo stack, so the replace is gone for good, and the dot stays on, because the saved step can no longer become the newest. If the stage manager had paused for two seconds in the middle of `waves`, the word would have become two steps, ` wa` and `ves.`.

## Or keep every version

There is a far simpler way to build undo. Before each change, put a copy of the whole script aside. Undo is "show the copy before this one". No action needs a reverse, so no reverse can be wrong, and a new command costs nothing. A saved copy of a whole state is called a *snapshot*, or a *memento* in the books on design patterns.

What does it cost? That depends on the size of the document, so work it out for this one. A 60-page script is perhaps 120,000 characters. Five hundred copies are 60 million characters, for an evening's work that added fewer than three thousand.

Between "every change" and "every copy" lies a mixture: keep the changes, and a copy after every hundredth. The text at any moment is then the nearest earlier copy with at most ninety-nine changes applied again.

### Python
```python
class Checkpoints:
    """Every change, and a full copy of the text after every `gap` changes. Never reverses anything."""

    def __init__(self, text="", gap=100):
        if gap < 1:
            raise ValueError("a gap of at least one change")
        self._gap, self._copies, self._actions = gap, [text], []

    def record(self, action, text):
        self._actions.append(action)
        if len(self._actions) % self._gap == 0:
            self._copies.append(text)

    def text_after(self, changes):
        """The text as it was after the first `changes` changes."""
        if not 0 <= changes <= len(self._actions):
            raise ValueError(f"there have been {len(self._actions)} changes")
        copy = changes // self._gap
        text = self._copies[copy]
        for action in self._actions[copy * self._gap:changes]:
            text = action.apply(text)
        return text
```

### TypeScript
```typescript
/** Every change, and a full copy of the text after every `gap` changes. Never reverses anything. */
class Checkpoints {
  private readonly gap: number;
  private readonly copies: string[];
  private readonly actions: EditAction[] = [];

  constructor(text = "", gap = 100) {
    if (gap < 1) throw new Error("a gap of at least one change");
    this.gap = gap;
    this.copies = [text];
  }

  record(action: EditAction, text: string): void {
    this.actions.push(action);
    if (this.actions.length % this.gap === 0) this.copies.push(text);
  }

  /** The text as it was after the first `changes` changes. */
  textAfter(changes: number): string {
    if (changes < 0 || changes > this.actions.length) throw new Error(`there have been ${this.actions.length} changes`);
    const copy = Math.floor(changes / this.gap);
    return this.actions.slice(copy * this.gap, changes).reduce((text, action) => action.apply(text), this.copies[copy]);
  }
}
```

Look at which method of the action is never called: `reverse`. This class goes back by going *forwards*, from a copy, and stopping earlier. If you have commands that are easy to perform and hard to reverse, replaying from a checkpoint gives you undo all the same. It asks for one other thing in exchange. Performing an action twice must give the same result twice, so an action that looks at the clock or rolls a die has to write down what it saw.

Here are the three designs after an evening of 500 changes, each putting one word somewhere into a script of 120,000 characters. The figures count characters kept, and come from running the class with a gap of 1, of 100, and of a thousand million.

| After | A copy for every change | A copy for every hundred | Changes only |
| --- | --- | --- | --- |
| 1 change | 240,012 | 120,006 | 120,006 |
| 100 changes | 12,148,299 | 241,124 | 120,562 |
| 500 changes | 60,825,726 | 731,278 | 122,838 |
| changes performed for one undo | none | at most 99 | up to 499, or one reverse |

![Characters kept against the number of changes, on a logarithmic scale: a copy for every change climbs to 61 million, a copy for every hundred climbs in steps to 0.7 million, changes only stays flat at 0.12 million](10-kept.svg)
<p align="center">Figure 4: what each design holds in memory during one evening; each line on the scale is ten times the one below</p>

How much memory is a character? Less evenly than most people think. Python stores a string with one, two or four bytes for every character, and the *widest character in the string* decides for all of them. The script in plain letters takes 120,041 bytes. Put one curly apostrophe in it, and it takes 240,058. One emoji of a theatre mask in the margin makes it 480,060. V8, the JavaScript engine in Chrome and Node, also keeps strings of simple letters in one byte each and uses two when it must. It can represent a joined or cut string by pointing at the old pieces, so snapshots there may share a good deal without any help from you. That is a kindness of one engine. A design for old laptops should not depend on it.

So the script gets reversible actions. That is a decision about *this* document. Later in the chapter a stained-glass window of 192 panes gets the opposite answer, for equally good reasons.

## Version three: a change you can look at

**Interviewer:** The stage manager pressed undo twice and thought that nothing had happened. It had, on page 12, and he was looking at page 40.
**Candidate:** So undo should take him there.
**Interviewer:** And the menu just says "Undo". Undo what?
**Candidate:** It could say "Undo rename". Anything else?
**Interviewer:** Sometimes the letters after an undo are in the wrong place. We can't make it happen twice.

The last remark is the alarming one. Here is a way to make it happen every time:

```text
editor = Editor("abc")
editor.do(Insert(9, "x"))      text: abcx      there is no position 9, so x went to the end
editor.undo()                  text: abcx      undo took one letter away at position 9, where there is none
```

A position past the end does not fail in Python or in JavaScript. A slice quietly gives you less. `Insert` believes that it put its text at 9, and `reverse` believes it too. In the same way, an action made for one text and applied to another will calmly cut out the wrong letters. The classes of version one trust their caller completely.

There is a second weakness in them. `Delete` learns what it removed only when it is applied, and keeps that in a field which the next `apply` overwrites. An object with a memory cannot safely be used twice. And in the TypeScript version the memory is inside a closure, where nobody can look: not the menu, not a test, not a file.

All of this goes away with one small value that says everything about a change to a text: *at this position, this text was taken out and that text was put in.*

### Python
```python
import dataclasses
from dataclasses import dataclass


@dataclass(frozen=True)
class Edit:
    """At `at`, the text `out` was taken out and `into` was put in."""
    at: int
    out: str = ""
    into: str = ""

    @property
    def end(self):
        return self.at + len(self.out)

    def apply(self, document):
        if not 0 <= self.at <= len(document) or document[self.at:self.end] != self.out:
            raise ValueError(f"expected {self.out!r} at {self.at}")
        return document[:self.at] + self.into + document[self.end:]

    def inverse(self):
        return Edit(self.at, out=self.into, into=self.out)

    def reverse(self, document):
        return self.inverse().apply(document)


def joined(first, second):
    """One edit that does what the two do in turn, or None when they do not touch."""
    stop = first.at + len(first.into)  # where the text put in by the first one ends
    if second.at > stop or second.end < first.at:
        return None
    ahead, behind = max(0, first.at - second.at), max(0, second.end - stop)
    return Edit(min(first.at, second.at),
                out=second.out[:ahead] + first.out + second.out[len(second.out) - behind:],
                into=first.into[:max(0, second.at - first.at)] + second.into + first.into[max(0, second.end - first.at):])


def tighten(edits):
    """The same change in fewer edits: neighbours that touch become one, and those that change nothing go."""
    short = []
    for edit in edits:
        both = joined(short[-1], edit) if short else None
        if both is None:
            short.append(edit)
        else:
            short[-1] = both
    return tuple(edit for edit in short if edit.out != edit.into)
```

### TypeScript
```typescript
/** At `at`, the text `out` was taken out and `into` was put in. */
class Edit implements EditAction {
  readonly at: number;
  readonly out: string;
  readonly into: string;

  constructor(at: number, out = "", into = "") {
    this.at = at;
    this.out = out;
    this.into = into;
  }

  get end(): number {
    return this.at + this.out.length;
  }

  apply(text: string): string {
    if (this.at < 0 || this.at > text.length || text.slice(this.at, this.end) !== this.out) {
      throw new Error(`expected ${JSON.stringify(this.out)} at ${this.at}`);
    }
    return text.slice(0, this.at) + this.into + text.slice(this.end);
  }

  inverse(): Edit {
    return new Edit(this.at, this.into, this.out);
  }

  reverse(text: string): string {
    return this.inverse().apply(text);
  }
}

/** One edit that does what the two do in turn, or null when they do not touch. */
function joined(first: Edit, second: Edit): Edit | null {
  const stop = first.at + first.into.length; // where the text put in by the first one ends
  if (second.at > stop || second.end < first.at) return null;
  const ahead = Math.max(0, first.at - second.at), behind = Math.max(0, second.end - stop);
  return new Edit(
    Math.min(first.at, second.at),
    second.out.slice(0, ahead) + first.out + second.out.slice(second.out.length - behind),
    first.into.slice(0, Math.max(0, second.at - first.at)) + second.into + first.into.slice(Math.max(0, second.end - first.at)),
  );
}

/** The same change in fewer edits: neighbours that touch become one, and those that change nothing go. */
function tighten(edits: readonly Edit[]): Edit[] {
  const short: Edit[] = [];
  for (const edit of edits) {
    const last = short.at(-1);
    const both = last === undefined ? null : joined(last, edit);
    if (both === null) short.push(edit);
    else short[short.length - 1] = both;
  }
  return short.filter((edit) => edit.out !== edit.into);
}
```

An insertion has nothing in `out`, a deletion has nothing in `into`, and a replacement has both. The reverse is the same edit with the two swapped, so there is nothing to compute, remember or get wrong. And because `out` says what *should* be there, `apply` can check. The position past the end is refused, and so is an edit that was meant for another text.

`Edit` has `apply` and `reverse`, so the `History` of version two accepts it as it is. The two older classes do not have to go; an edit does the work of both.

### Two edits as one

Typing ` Nurse` one letter at a time makes six edits, and the step then holds a list of six objects that say less than one would. `joined` puts two edits together when they touch. It is worth following once with a pencil, because the second edit speaks about the text *after* the first.

![Four lines of text: the original, the same after Nurse became Maid, the same after "aid waves" was cut out, and the single edit that does both; the pieces that go into the joined edit are marked](10-joined.svg)
<p align="center">Figure 5: the second edit reaches into the first one's new text and beyond it; the joined edit takes from each what the other cannot know</p>

The figure shows the awkward case. The first edit turns `Nurse` into `Maid`. The second takes out `aid waves`, of which three letters were written by the first edit and six stood in the original. The joined edit takes out `Nurse waves` and puts in `M`. The letters that the first edit wrote and the second removed do not appear in it at all: nobody who looks at the text before and after could know that they ever existed.

Does the function get every case right? There are few enough on a small text to try them all. On a text of five letters there are 36 edits that change something, taking nothing or one letter in. Follow each of them by every possible second edit, and there are 869 pairs. In 559 of them the two edits touch or overlap, and each time the joined edit gives the same text as the two in turn. In the others `joined` returns nothing, as it should.

### Where was I?

Where should the cursor be after an undo? You could calculate it from the edits. It is simpler to *remember*: when a step is recorded, put the position of the cursor beside it, before and after. This is a snapshot, the design that was too expensive a page ago, and here it costs one number. The large part of the state is kept as changes, the small part as copies. Version six will lean on that.

### Python
```python
def shifted(position, edit):
    """Where a pin goes. It hangs on the letter behind it, or on the gap once that letter is gone."""
    if position < edit.at:
        return position
    if position >= edit.end:
        return position + len(edit.into) - len(edit.out)
    return edit.at


@dataclass(frozen=True)
class Pins:
    """What is small and pinned to a place in the text: the cursor and, from version six on, the cues."""
    cursor: int = 0
    cues: tuple = ()  # (name, position) pairs

    def after(self, edits):
        cursor, cues = self.cursor, self.cues
        for edit in edits:
            cursor = shifted(cursor, edit)
            cues = tuple((name, shifted(at, edit)) for name, at in cues)
        return Pins(cursor, cues)


@dataclass(frozen=True)
class Step:
    """What one press of undo takes back: edits to the text, and the pins before and after them."""
    number: int
    label: str  # for the menu: "typing", "rename"
    edits: tuple
    before: Pins
    after: Pins

    def size(self):
        return sum(len(edit.out) + len(edit.into) for edit in self.edits)


class Timeline:
    """Undo and redo as numbered steps of plain data. Number 0 is the script as it was opened."""

    def __init__(self, limit=500, room=2_000_000, pause=1.0):
        if limit < 1:
            raise ValueError("keep at least one step")
        self.limit, self.room, self.pause = limit, room, pause
        self.done, self.undone = [], []
        self.saved = self.floor = 0  # step numbers: newest at the last save, and the last one dropped
        self.next = 1
        self._last_time = None  # when the newest step last grew

    @property
    def here(self):
        return self.done[-1].number if self.done else self.floor

    @property
    def unsaved(self):
        return self.here != self.saved

    def mark_saved(self):
        self.saved = self.here

    def held(self):
        """How many characters the steps keep."""
        return sum(step.size() for step in self.done)

    def may_join(self, label, now):
        return (bool(self.done) and self.done[-1].label == label and self.here != self.saved
                and self._last_time is not None and 0 <= now - self._last_time <= self.pause)

    def grew(self, now):
        """The newest step grew just now. None: whatever comes next starts a new step."""
        self._last_time = now

    def add(self, label, edits, before, after, join=False):
        if join:
            top = self.done.pop()
            edits, before = (*top.edits, *edits), top.before
        edits = tighten(edits)
        if not edits and before.cues == after.cues:
            return  # nothing changed, so there is nothing to take back
        self.done.append(Step(self.next, label, edits, before, after))
        self.next += 1
        self.undone.clear()
        while len(self.done) > self.limit or (len(self.done) > 1 and self.held() > self.room):
            self.floor = self.done.pop(0).number

    def undo(self, text):
        """The text and the pins as they were before the newest step, or None if there is none."""
        if not self.done:
            return None
        step = self.done[-1]
        for edit in reversed(step.edits):
            text = edit.reverse(text)
        self.undone.append(self.done.pop())
        self.grew(None)
        return text, step.before

    def redo(self, text):
        if not self.undone:
            return None
        step = self.undone[-1]
        for edit in step.edits:
            text = edit.apply(text)
        self.done.append(self.undone.pop())
        self.grew(None)
        return text, step.after
```

### TypeScript
```typescript
/** Where a pin goes. It hangs on the letter behind it, or on the gap once that letter is gone. */
function shifted(position: number, edit: Edit): number {
  if (position < edit.at) return position;
  if (position >= edit.end) return position + edit.into.length - edit.out.length;
  return edit.at;
}

type Cue = readonly [name: string, position: number];

/** What is small and pinned to a place in the text: the cursor and, from version six on, the cues. */
class Pins {
  readonly cursor: number;
  readonly cues: readonly Cue[];

  constructor(cursor = 0, cues: readonly Cue[] = []) {
    this.cursor = cursor;
    this.cues = cues;
  }

  after(edits: readonly Edit[]): Pins {
    return edits.reduce((pins, edit) => new Pins(
      shifted(pins.cursor, edit),
      pins.cues.map(([name, at]): Cue => [name, shifted(at, edit)]),
    ), this as Pins);
  }
}

/** What one press of undo takes back: edits to the text, and the pins before and after them. */
type Step = Readonly<{ number: number; label: string; edits: readonly Edit[]; before: Pins; after: Pins }>;

const sizeOf = (step: Step): number => step.edits.reduce((sum, edit) => sum + edit.out.length + edit.into.length, 0);

/** Undo and redo as numbered steps of plain data. Number 0 is the script as it was opened. */
class Timeline {
  readonly limit: number;
  readonly room: number;
  readonly pause: number;
  done: Step[] = [];
  undone: Step[] = [];
  saved = 0; // the number of the newest step at the last save
  floor = 0; // the number of the last step dropped
  next = 1;
  private lastTime: number | null = null; // when the newest step last grew

  constructor(limit = 500, room = 2_000_000, pause = 1.0) {
    if (limit < 1) throw new Error("keep at least one step");
    this.limit = limit;
    this.room = room;
    this.pause = pause;
  }

  get here(): number {
    return this.done.at(-1)?.number ?? this.floor;
  }

  get unsaved(): boolean {
    return this.here !== this.saved;
  }

  markSaved(): void {
    this.saved = this.here;
  }

  /** How many characters the steps keep. */
  held(): number {
    return this.done.reduce((sum, step) => sum + sizeOf(step), 0);
  }

  mayJoin(label: string, now: number): boolean {
    const since = this.lastTime === null ? Infinity : now - this.lastTime;
    return this.done.at(-1)?.label === label && this.here !== this.saved && since >= 0 && since <= this.pause;
  }

  /** The newest step grew just now. Null: whatever comes next starts a new step. */
  grew(now: number | null): void {
    this.lastTime = now;
  }

  add(label: string, added: readonly Edit[], start: Pins, after: Pins, join = false): void {
    const top = join ? this.done.pop() : undefined;
    const edits = tighten([...(top?.edits ?? []), ...added]);
    const before = top?.before ?? start;
    if (edits.length === 0 && JSON.stringify(before.cues) === JSON.stringify(after.cues)) return; // nothing changed
    this.done.push({ number: this.next++, label, edits, before, after });
    this.undone = [];
    while (this.done.length > this.limit || (this.done.length > 1 && this.held() > this.room)) {
      this.floor = this.done.shift()?.number ?? this.floor;
    }
  }

  /** The text and the pins as they were before the newest step, or null if there is none. */
  undo(text: string): { text: string; pins: Pins } | null {
    const step = this.done.at(-1);
    if (step === undefined) return null;
    const result = step.edits.reduceRight((current, edit) => edit.reverse(current), text);
    this.undone.push(step);
    this.done.pop();
    this.grew(null);
    return { text: result, pins: step.before };
  }

  redo(text: string): { text: string; pins: Pins } | null {
    const step = this.undone.at(-1);
    if (step === undefined) return null;
    const result = step.edits.reduce((current, edit) => edit.apply(current), text);
    this.done.push(step);
    this.undone.pop();
    this.grew(null);
    return { text: result, pins: step.after };
  }
}
```

`Timeline` does what `History` did and is no longer indifferent to the text: its steps are made of edits. What it gained by knowing more is that a step is now plain data, which can be read, named, measured and stored. A few differences from `History` matter.

**Steps have numbers.** `History` remembered the saved step by identity, "is it this very list?". A number does the same and will survive being written to a file. A step that grows gets a *new* number, so a number always stands for one text and no other. That sentence turns out to be worth a great deal when it is time to test.

**Joining is asked in advance.** `may_join` answers with the label and the clock, `add` does the work, and `add` never sees a clock. The next version needs exactly that split.

**The pause works backwards too.** The test is `0 <= now - last`. If the computer corrects its clock while somebody types, time can run backwards, and a negative pause would otherwise count as a short one. Better still, give the editor a clock that only goes forwards: `time.monotonic()` in Python, `performance.now()` in a browser.

The editor above it shrinks to commands that describe what they do.

### Python
```python
class PromptBook:
    """A script with its cursor and its cues. Each change is described as plain data, then performed."""

    def __init__(self, text="", timeline=None):
        self.text, self.pins = text, Pins()
        self.timeline = timeline if timeline is not None else Timeline()
        self.note = lambda event: None  # version four listens here

    def click(self, at):
        self.pins = dataclasses.replace(self.pins, cursor=min(max(at, 0), len(self.text)))
        self.timeline.grew(None)

    def type_text(self, text, now):
        at = self.pins.cursor
        new_word = text[:1].isspace() and not self.text[max(0, at - 1):at].isspace()
        self.change("typing", [Edit(at, into=text)], now, join=not new_word)

    def backspace(self, now):
        at = self.pins.cursor
        if at > 0:
            self.change("deleting", [Edit(at - 1, out=self.text[at - 1])], now, join=True)

    def cut(self, at, length, now):
        self.click(at + length)
        out = self.text[at:at + length]
        if out:
            self.change("cut", [Edit(at, out)], now)

    def paste(self, text, now):
        self.change("paste", [Edit(self.pins.cursor, into=text)], now)

    def rename(self, old, new, now):
        found = places(self.text, old)
        self.change("rename", [Edit(at, old, new) for at in reversed(found)], now)
        return len(found)

    def add_cue(self, name, now):
        self.change("cue", [], now, cues=(*self.pins.cues, (name, self.pins.cursor)))

    def undo(self):
        return self._do({"do": "undo"})

    def redo(self):
        return self._do({"do": "redo"})

    def menu(self):
        done, undone = self.timeline.done, self.timeline.undone
        return (f"Undo {done[-1].label}" if done else "", f"Redo {undone[-1].label}" if undone else "")

    def save(self):
        self.timeline.mark_saved()
        return self.text

    def change(self, label, edits, now, join=False, cues=None):
        self._do({"do": "step", "label": label, "edits": [[edit.at, edit.out, edit.into] for edit in edits],
                  "cursor": self.pins.cursor, "cues": cues, "join": join and self.timeline.may_join(label, now)})
        self.timeline.grew(now)

    def _do(self, event):
        done = self.perform(event)
        if done:
            self.note(event)
        return done

    def perform(self, event):
        """Carry out one event. An event is plain data, so it can be written down and performed again."""
        if event["do"] == "step":
            edits, text = [Edit(*parts) for parts in event["edits"]], self.text
            for edit in edits:
                text = edit.apply(text)
            before = dataclasses.replace(self.pins, cursor=event["cursor"])
            after = before.after(edits)
            if event["cues"] is not None:
                after = dataclasses.replace(after, cues=tuple(map(tuple, event["cues"])))
            self.timeline.add(event["label"], edits, before, after, event["join"])
        else:
            result = self.timeline.undo(self.text) if event["do"] == "undo" else self.timeline.redo(self.text)
            if result is None:
                return False
            text, after = result
        self.text, self.pins = text, after
        return True
```

### TypeScript
```typescript
type BookEvent =
  | Readonly<{ do: "undo" | "redo" }>
  | Readonly<{
      do: "step"; label: string; edits: readonly (readonly [at: number, out: string, into: string])[];
      cursor: number; cues: readonly Cue[] | null; join: boolean;
    }>;

/** A script with its cursor and its cues. Each change is described as plain data, then performed. */
class PromptBook {
  text: string;
  pins = new Pins();
  readonly timeline: Timeline;
  note: (event: BookEvent) => void = () => {}; // version four listens here

  constructor(text = "", timeline = new Timeline()) {
    this.text = text;
    this.timeline = timeline;
  }

  click(at: number): void {
    this.pins = new Pins(Math.min(Math.max(at, 0), this.text.length), this.pins.cues);
    this.timeline.grew(null);
  }

  typeText(added: string, now: number): void {
    const at = this.pins.cursor;
    const newWord = /^\s/.test(added) && !/\s/.test(this.text.slice(Math.max(0, at - 1), at));
    this.change("typing", [new Edit(at, "", added)], now, !newWord);
  }

  backspace(now: number): void {
    const at = this.pins.cursor;
    if (at > 0) this.change("deleting", [new Edit(at - 1, this.text[at - 1])], now, true);
  }

  cut(at: number, length: number, now: number): void {
    this.click(at + length);
    const out = this.text.slice(at, at + length);
    if (out !== "") this.change("cut", [new Edit(at, out)], now);
  }

  paste(added: string, now: number): void {
    this.change("paste", [new Edit(this.pins.cursor, "", added)], now);
  }

  rename(old: string, added: string, now: number): number {
    const found = places(this.text, old);
    this.change("rename", found.toReversed().map((at) => new Edit(at, old, added)), now);
    return found.length;
  }

  addCue(name: string, now: number): void {
    this.change("cue", [], now, false, [...this.pins.cues, [name, this.pins.cursor]]);
  }

  undo(): boolean {
    return this.do({ do: "undo" });
  }

  redo(): boolean {
    return this.do({ do: "redo" });
  }

  menu(): [undo: string, redo: string] {
    const done = this.timeline.done.at(-1), undone = this.timeline.undone.at(-1);
    return [done ? `Undo ${done.label}` : "", undone ? `Redo ${undone.label}` : ""];
  }

  save(): string {
    this.timeline.markSaved();
    return this.text;
  }

  change(label: string, edits: readonly Edit[], now: number, join = false, cues: readonly Cue[] | null = null): void {
    this.do({
      do: "step", label, edits: edits.map((edit) => [edit.at, edit.out, edit.into]),
      cursor: this.pins.cursor, cues, join: join && this.timeline.mayJoin(label, now),
    });
    this.timeline.grew(now);
  }

  private do(event: BookEvent): boolean {
    const done = this.perform(event);
    if (done) this.note(event);
    return done;
  }

  /** Carry out one event. An event is plain data, so it can be written down and performed again. */
  perform(event: BookEvent): boolean {
    if (event.do === "step") {
      const edits = event.edits.map(([at, out, into]) => new Edit(at, out, into));
      const text = edits.reduce((current, edit) => edit.apply(current), this.text);
      const before = new Pins(event.cursor, this.pins.cues);
      const moved = before.after(edits);
      const after = event.cues === null ? moved : new Pins(moved.cursor, event.cues);
      this.timeline.add(event.label, edits, before, after, event.join);
      this.text = text;
      this.pins = after;
      return true;
    }
    const result = event.do === "undo" ? this.timeline.undo(this.text) : this.timeline.redo(this.text);
    if (result === null) return false;
    this.text = result.text;
    this.pins = result.pins;
    return true;
  }
}
```

Every command ends in `change`, and `change` does something that looks like a detour. It writes the change down as a small record of plain values, an *event*, and then hands the record to `perform`. So the editor never does anything that it has not first put into words. For now, `note` throws the words away.

`click` tells the timeline that the newest step is finished. The rule "typing somewhere else starts a new step" needed a field of its own in version two; now moving the cursor is what ends a step, and the field is gone. The stage manager's evening looks like this:

```text
types " Nurse waves."     2 steps, each a single edit: (12, "", " Nurse") and (18, "", " waves.")
renames Nurse to Maid     Enter Maid. Maid waves.           menu: Undo rename
clicks at the beginning   cursor 0
undo                      Enter Nurse. Nurse waves.         cursor 25     menu: Undo typing, Redo rename
undo                      Enter Nurse. Nurse                cursor 18     menu: Undo typing, Redo typing
```

After each undo the cursor stands where it stood just before that change was made. The screen scrolls to the cursor, as it does anyway, and the stage manager sees page 12.

### What one press should take back

The program decides where one step ends, and people notice only when the decision is bad. A useful question for each command: what would somebody say they had *just done*? The answers for the script editor, some of them for commands that it does not have yet:

| What happens | One step is | Why |
| --- | --- | --- |
| Typing | a word with the blank before it | a letter is too little, a paragraph too much |
| Holding down backspace | everything until the pause | nobody counts the letters |
| Pasting | the paste, never joined to typing before it | it came from somewhere else and is the first thing to be regretted |
| Moving a table with the arrow keys | all presses until the pause | as with the mouse, only the place where it ends up matters |
| Correction of a typing error by the program | the correction *alone* | the person typed one thing and got another, and wants back what they typed |
| Dictation | one sentence | that is how it was spoken |
| Letters that are composed from several keys, as in Japanese | the finished word | the states in between were never meant to be read |

The fifth row is easy to get wrong. If somebody types `teh` and the program makes it `the`, then the first undo must give `teh` back, and only the second one takes the word away. A correction that was joined to the typing would remove both, and the person would type `teh` again and be corrected again, with no way out. So the program's own changes always get a step of their own, with a label such as "correction".

## Version four: the script that was open yesterday

**Interviewer:** The laptops in the rehearsal room are old. Yesterday a battery died, and twenty minutes of the director's changes were gone.
**Candidate:** The text only, or the undo history as well?
**Interviewer:** The text. But since you ask: she'd like to undo on Tuesday what she did on Monday.
**Candidate:** Can the script file itself change, so that it holds more than the text?
**Interviewer:** No. The printer reads it, and the lighting people open it in their own program.
**Candidate:** They change it there?
**Interviewer:** They're not supposed to.

Two wishes, and one mechanism serves both. Beside the script lies a second file, the *journal*. Its first line holds everything about one moment: text, cursor, all steps. After that, each event is added as a line of its own as it happens. To open a script, read the first line and perform the events again. That is `Checkpoints` once more, with one copy and the changes since, and it is why `perform` takes plain data and `add` takes no clock.

### Python
```python
import hashlib
import json

UNIT = "code points"  # what a position counts in this language


def mark_of(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]


def opening_line(book, file_before):
    """All that is needed to begin again: the text, the pins, the steps, and a mark of what the file held before."""
    line = book.timeline
    return json.dumps({
        "format": 1, "unit": UNIT, "file_before": mark_of(file_before), "text": book.text, "pins": dataclasses.astuple(book.pins),
        "limit": line.limit, "room": line.room, "saved": line.saved, "floor": line.floor, "next": line.next,
        "done": [dataclasses.astuple(step) for step in line.done],
        "undone": [dataclasses.astuple(step) for step in line.undone],
    }) + "\n"


def event_line(event):
    return json.dumps(event) + "\n"


def pins_from(stored):
    cursor, cues = stored
    return Pins(cursor, tuple(map(tuple, cues)))


def step_from(stored):
    number, label, edits, before, after = stored
    return Step(number, label, tuple(Edit(*parts) for parts in edits), pins_from(before), pins_from(after))


def reopen(journal, file_text):
    """The book as the journal knows it, and what the person should be told. The file wins if it is a stranger."""
    lines = journal.split("\n")[:-1]  # after the last line end comes nothing, or a line that was cut off
    if not lines:
        return PromptBook(file_text), "no history yet"
    first = json.loads(lines[0])
    if first["format"] != 1 or first["unit"] != UNIT:
        return PromptBook(file_text), "this history was written by another kind of program"
    if mark_of(file_text) not in (mark_of(first["text"]), first["file_before"]):
        return PromptBook(file_text), "the file was changed elsewhere, so its history no longer fits"
    line = Timeline(first["limit"], first["room"])
    line.saved, line.floor, line.next = first["saved"], first["floor"], first["next"]
    line.done, line.undone = [step_from(step) for step in first["done"]], [step_from(step) for step in first["undone"]]
    book = PromptBook(first["text"], line)
    book.pins = pins_from(first["pins"])
    for number, text in enumerate(lines[1:], 1):
        try:
            book.perform(json.loads(text))
        except (ValueError, KeyError, TypeError):
            return book, f"the history could be read up to change {number - 1}"
    return book, "as you left it"
```

### TypeScript
```typescript
import { createHash } from "node:crypto";

const UNIT = "UTF-16 units"; // what a position counts in this language

const markOf = (text: string): string => createHash("sha256").update(text, "utf8").digest("hex").slice(0, 16);

type StoredPins = readonly [cursor: number, cues: readonly Cue[]];
type StoredStep = readonly [
  number: number, label: string, edits: readonly (readonly [number, string, string])[], before: StoredPins, after: StoredPins,
];
type Opening = Readonly<{
  format: number; unit: string; file_before: string; text: string; pins: StoredPins; limit: number; room: number;
  saved: number; floor: number; next: number; done: readonly StoredStep[]; undone: readonly StoredStep[];
}>;

const storedPins = (pins: Pins): StoredPins => [pins.cursor, pins.cues];
const storedStep = (step: Step): StoredStep => [
  step.number, step.label, step.edits.map((edit) => [edit.at, edit.out, edit.into] as const), storedPins(step.before), storedPins(step.after),
];
const pinsFrom = ([cursor, cues]: StoredPins): Pins => new Pins(cursor, cues);
const stepFrom = ([number, label, edits, before, after]: StoredStep): Step => ({
  number, label, edits: edits.map((parts) => new Edit(...parts)), before: pinsFrom(before), after: pinsFrom(after),
});

/** All that is needed to begin again: the text, the pins, the steps, and a mark of what the file held before. */
function openingLine(book: PromptBook, fileBefore: string): string {
  const line = book.timeline;
  const opening: Opening = {
    format: 1, unit: UNIT, file_before: markOf(fileBefore), text: book.text, pins: storedPins(book.pins),
    limit: line.limit, room: line.room, saved: line.saved, floor: line.floor, next: line.next,
    done: line.done.map(storedStep), undone: line.undone.map(storedStep),
  };
  return JSON.stringify(opening) + "\n";
}

const eventLine = (event: BookEvent): string => JSON.stringify(event) + "\n";

/** The book as the journal knows it, and what the person should be told. The file wins if it is a stranger. */
function reopen(journal: string, fileText: string): { book: PromptBook; told: string } {
  const lines = journal.split("\n").slice(0, -1); // after the last line end comes nothing, or a line that was cut off
  if (lines.length === 0) return { book: new PromptBook(fileText), told: "no history yet" };
  const first: Opening = JSON.parse(lines[0]);
  if (first.format !== 1 || first.unit !== UNIT) {
    return { book: new PromptBook(fileText), told: "this history was written by another kind of program" };
  }
  if (![markOf(first.text), first.file_before].includes(markOf(fileText))) {
    return { book: new PromptBook(fileText), told: "the file was changed elsewhere, so its history no longer fits" };
  }
  const line = new Timeline(first.limit, first.room);
  Object.assign(line, { saved: first.saved, floor: first.floor, next: first.next });
  line.done = first.done.map(stepFrom);
  line.undone = first.undone.map(stepFrom);
  const book = new PromptBook(first.text, line);
  book.pins = pinsFrom(first.pins);
  for (const [number, text] of lines.slice(1).entries()) {
    try {
      book.perform(JSON.parse(text));
    } catch {
      return { book, told: `the history could be read up to change ${number}` };
    }
  }
  return { book, told: "as you left it" };
}
```

Each event line is short:

```text
{"do": "step", "label": "typing", "edits": [[12, "", " "]], "cursor": 12, "cues": null, "join": false}
{"do": "step", "label": "typing", "edits": [[13, "", "N"]], "cursor": 13, "cues": null, "join": true}
{"do": "undo"}
```

Whether a letter joined the step before is *written down* and not decided again. When the journal is read, the pauses between the letters are over; only the decision can be repeated.

### The line that was cut off

The battery can die in the middle of writing a line. What does the journal look like then? All its earlier lines are whole and the last one is a fragment. `reopen` cuts the text at the line ends and drops what follows the last of them, so a fragment is never read.

You can test that without a battery. Record a rehearsal: thirteen letters, a rename, two undos and a redo. Then cut the journal at every place after its first line, reopen each stump, and compare the text with the texts that the evening really went through. There are 1,507 places to cut. Every one of them gives a text that existed, in the order in which they existed, and the most that is ever lost is the change that was being written.

If a line in the *middle* is damaged, `reopen` stops there and says how far it got. It does not skip the bad line and go on. The next event was written for a text that nobody can reconstruct any more, and since every edit checks what it expects to find, it would most likely be refused. A history is only worth believing up to its first gap. The caller should begin a fresh journal after such a repair, so that new lines do not follow the damage.

### Two files, one moment

Saving writes two files: the script, and a new journal whose first line starts from the saved text. Something can happen between the two. Each file on its own is safe if it is written under another name and then renamed over the old one, because the rename either happens or does not (Python's `os.replace` promises this where it succeeds). But there is no such trick for two files at once. So choose the order, and look at what each accident leaves behind.

![Three moments of one save: nothing written, the journal written, both written; the arrows show what reopening finds in each case, and that the middle case can be recognised because the journal knows the mark of the old file](10-two-files.svg)
<p align="center">Figure 6: the journal goes first, and carries the fingerprint of the script it is about to replace</p>

Write the journal first. If the program dies before the script is written, the journal holds the new text and the script file the old one. The journal also carries a mark, a short fingerprint of what the file held *before*, so `reopen` can tell this apart from a file changed by a stranger. It opens the newer text and nothing is lost. In the opposite order, the script would be new, the journal old, and the history would no longer fit the text that it came with.

And the stranger? When the lighting people have changed a comma in their own program, the file's fingerprint matches neither mark. Then the file wins and the history goes, with a sentence that says so. Playing old edits into a text that somebody else has altered is the one thing that must never happen. Vim, an editor that can also keep its undo history in a file, stores a fingerprint for the same reason and refuses a history that does not fit.

One line of the opening deserves suspicion: `"unit"`. Python counts code points and JavaScript counts UTF-16 units, so after a theatre mask in the margin every position differs by one. A journal written by one program and read by the other would be right in every test with plain letters. So the journal says what it counts, and a program that counts differently declines to read it.

### How long the journal gets

A line for each letter sounds like a lot. For 10,000 letters typed into the script it is 1.1 million bytes, 108 for each letter, which is about ten times the script. Nobody will notice that on a disk. The time to open is another matter. Performing the 10,000 events again took two and a half seconds on one laptop, because each of them builds a new string of 120,000 characters. After a whole day without a save, somebody would sit in front of an empty window and wonder.

Two remedies fit into the design as it is. Write a new first line whenever the journal has grown by, say, two thousand events, in the same way as at a save: under another name, then renamed. The text in the new first line is newer than the file, and the mark in `file_before` is still that of the file, so `reopen` accepts it. Or let the editor collect the letters of one word before it writes a line, at the price of losing up to a word. The first costs nothing that anybody can feel, so prefer it.

### What the history gives away

The first line of the journal holds every sentence that the director wrote and thought better of. Here is an invented incident that is easy to believe.

| When | What happened |
| --- | --- |
| Monday | The director types a note into the script, "if Ruth is late again, give the part to Ada", reads it, and deletes it. |
| Tuesday | She sends the whole folder to the cast, since the printer is broken and people want to read at home. |
| Wednesday | Ada opens the script and presses undo a few times, out of curiosity. |

The history did what it promised. Nobody had promised the director that deleted meant deleted. Since the journal is a file of its own, the repair is easy: "send to cast" sends the script and never the journal, and the menu gets an entry "forget the history of this script". With the steps stored *inside* the document, as some designs do, every copy would carry them. Whenever you make something survive, ask who else will now be able to read it.

## Version five: the pasted novel

The limit of 500 steps was chosen for typing. Then somebody uses the editor to look for a quotation: pastes a novel of 900,000 characters, finds it, cuts the novel out again, and repeats this with other novels until the laptop crawls. That is twenty steps, far inside the limit, and they hold 18 million characters.

A step is not a size. The limit that protects the laptop is a limit on *characters kept*, and `Timeline` has had it since version three under the name `room`: two million, for a start. `add` drops the oldest steps while the total is above it. After the same twenty steps, two remain, holding 1,800,000 characters. The count of 500 stays as well. A step is an object that holds other objects, and small ones consist mostly of packaging: a step for a word of six letters took about 540 bytes when measured in one Python installation. Five hundred of them are a quarter of a megabyte, which is fine. Two million characters typed in such words would be a third of a million steps and 180 megabytes, and the limit on characters would not have noticed.

The newest step is never dropped, however large. If it alone exceeds the room, it is kept, since an undo that silently does not work for the one enormous paste is the undo that people will need. The alternative, which some programs choose, is to ask first: "this change is too large to undo; go on?" Both are honest. Dropping it without a word is not.

Dropping steps costs nothing else, thanks to the floor from version two. The number of the last step dropped stands in for "no steps left", and the unsaved dot stays right.

## Version six: cues that hang on the text

**Interviewer:** The person at the lighting desk marks places in the script. "Bell" just before the word "rings". When the text above changes, the mark has to stay with its word.
**Candidate:** And when the word itself is deleted?
**Interviewer:** Then I suppose the mark stays where the word was, so that somebody notices.
**Candidate:** And if the deletion is undone?
**Interviewer:** Then it's back at its word. Obviously.

It is not obvious to the program. A cue is a name and a position. When an edit is made before it, the position shifts by the difference in length; when an edit is made after it, nothing happens; and when the letter it hangs on is taken out, it falls into the gap. That is the function `shifted`. Now follow one cue.

![A line of script with a cue on the word rings; after the sentence is cut, the cue sits at position 11; undoing by calculation puts it at 31, behind the sentence, while the remembered position 25 is right](10-cue.svg)
<p align="center">Figure 7: the way back cannot be calculated, because every letter of the sentence led to the same place</p>

`The doorbell rings.` is cut, together with the space in front of it, and a cue at 25 falls to 11, where the cut was made. The undo puts twenty characters back at 11, and a cue that hangs on the letter behind it is pushed to 31. The text is right and the cue is wrong. No cleverer version of `shifted` can repair this. A cue at 12, at 25 or at 30 would *all* have fallen to 11, so the information is no longer there. It is the same reason for which `Delete` had to keep what it removed.

The step already keeps a snapshot of the pins, before and after. Put the cues into the pins, next to the cursor, and the problem is solved with no further code: `undo` returns the pins as they were. In `PromptBook`, the whole of version six is the command `add_cue`, which records a step with no edits, only pins.

Is it still cheap? Suppose a script has eighty cues. A step then carries two lists of eighty pairs, and 500 steps carry 80,000 pairs, which is about as much as the script itself. Tolerable, but no longer nothing. If scripts had thousands of cues, a step would keep only those that fell into a gap, as `Delete` keeps only what it took out. The event in the journal is already thrifty in this way: it names the cues only when somebody moved them by hand, and calculates them otherwise.

The question for each part of a state is whether its changes are much smaller than the part itself. For the text they are, by a factor of thousands. For the cursor they are not, and a copy is the shorter program.

### One history or two?

Next to the script, the editor shows a plan of the stage. The director drags the table to the left. `History` from version two never looked at the text, so it can undo this as well, given an action for it.

#### Python
```python
@dataclass(frozen=True)
class Move:
    """On the stage plan, something goes from one place to another. Places are pairs of numbers."""
    thing: str
    start: tuple
    stop: tuple

    def apply(self, plan):
        return {**plan, self.thing: self.stop}

    def reverse(self, plan):
        return {**plan, self.thing: self.start}
```

#### TypeScript
```typescript
type Place = readonly [across: number, deep: number];
type StagePlan = Readonly<Record<string, Place>>;

/** On the stage plan, something goes from one place to another. */
const move = (thing: string, start: Place, stop: Place): EditAction<StagePlan> => ({
  apply: (plan) => ({ ...plan, [thing]: stop }),
  reverse: (plan) => ({ ...plan, [thing]: start }),
});
```

While the mouse is moving, each small movement is applied at once and recorded with `join=True`, so one drag is one step. In TypeScript the plan needs a `History<StagePlan>`, and the compiler makes sure that no text action gets into it.

The harder question is what one press of undo should mean when both panels are on the screen. The director moves the table, types a line, and then clicks on the plan to look at it. She presses undo.

| Design | What her undo takes back | What people say |
| --- | --- | --- |
| One history for everything | the line of text, although she is looking at the plan | "Something changed over there, what was it?" |
| One history for each panel, chosen by where she last clicked | the table | "Why didn't it undo my last change?" |
| One history, and undo shows what it did | the line of text, and the text panel scrolls to it and lights up | fewer complaints than either |

None of these is wrong. Two histories are right when the two things have nothing to do with each other, like two scripts in two windows. One history is right when a single command can change both. If "delete the character Nurse" removes her lines from the script and her chair from the plan, then two histories would let her chair come back while her lines stay gone. The theatre has such a command, so the plan has to share the script's timeline. What shares an invariant shares a history.

## Things that cannot be undone

An email that has been sent is gone. Delay it for a few seconds instead, and offer to cancel.

| Approach | How it works | Good for | Cost |
| --- | --- | --- | --- |
| Ask first | A dialog: "Send to 40 actors?" | Rare, serious actions | People learn to click yes without reading |
| Delay, with a way to cancel | Hold the email for ten seconds and show "Sending... Cancel" | Messages and posts | A short delay on every send |
| Make up for it | Send a correction afterwards | When delay is impossible | The first email was still read |

Whatever you choose, "send to cast" is not an action on the history. Undo changes the document; it cannot recall an email, and the editor should not pretend that it can. Keep a copy of exactly what was sent with the time, so that "which version did the cast receive?" has an answer.

The same reasoning gives a rule for every action: `apply` and `reverse` must only compute text. An action that writes a file, sends a message or updates a server would do so again on every redo, and could not truly be reversed. Keep to the rule, and undo can be pressed any number of times without anything outside the editor noticing.

### Version seven: the tray

The middle row of the table sounds like three lines of code: wait ten seconds, look whether somebody has pressed Cancel, send. The trouble is the moment at which the ten seconds are over, because two things can then happen at once. The clock says "send" and the finger says "cancel", and the screen must not answer "cancelled" to a person whose forty emails are on their way.

### Python
```python
from threading import Lock


class SendTray:
    """What has been sent off waits here for a while, and can be taken back until it leaves."""

    def __init__(self, deliver, wait=10.0):
        self._deliver, self._wait = deliver, wait
        self._lock = Lock()  # the clock ticks on one thread, the button is pressed on another
        self._waiting = []  # (number, text, when it is due), oldest first
        self._leaving = None  # the one that delivery has been asked for
        self._next = 1
        self.sent = []  # (number, text, when): exactly what went out

    def put(self, text, now):
        with self._lock:
            number, self._next = self._next, self._next + 1
            self._waiting.append((number, text, now + self._wait))
            return number

    def take_back(self, number):
        """True if it had not begun to leave."""
        with self._lock:
            before = len(self._waiting)
            self._waiting = [waiting for waiting in self._waiting if waiting[0] != number]
            return len(self._waiting) < before

    def tick(self, now):
        """One caller, every second or so. Sends what is due; a delivery that fails is tried again next time."""
        while True:
            with self._lock:
                if self._leaving is None:
                    if not self._waiting or self._waiting[0][2] > now:
                        return
                    self._leaving = self._waiting.pop(0)
                number, text, _ = self._leaving
            self._deliver(number, text)  # may take seconds, may raise
            self.sent.append((number, text, now))
            self._leaving = None
```

### TypeScript
```typescript
type Waiting = Readonly<{ number: number; text: string; due: number }>;

/** What has been sent off waits here for a while, and can be taken back until it leaves. */
class SendTray {
  readonly sent: { number: number; text: string; when: number }[] = []; // exactly what went out
  private readonly deliver: (number: number, text: string) => Promise<void>;
  private readonly wait: number;
  private waiting: Waiting[] = []; // oldest first
  private leaving: Waiting | null = null; // the one that delivery has been asked for
  private busy = false; // a tick is still waiting for a delivery
  private next = 1;

  constructor(deliver: (number: number, text: string) => Promise<void>, wait = 10.0) {
    this.deliver = deliver;
    this.wait = wait;
  }

  put(text: string, now: number): number {
    const number = this.next++;
    this.waiting.push({ number, text, due: now + this.wait });
    return number;
  }

  /** True if it had not begun to leave. */
  takeBack(number: number): boolean {
    const before = this.waiting.length;
    this.waiting = this.waiting.filter((waiting) => waiting.number !== number);
    return this.waiting.length < before;
  }

  /** Called every second or so. Sends what is due; a delivery that fails is tried again next time. */
  async tick(now: number): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      while (this.leaving !== null || (this.waiting.length > 0 && this.waiting[0].due <= now)) {
        const leaving: Waiting = this.leaving ?? this.waiting.shift()!;
        this.leaving = leaving;
        await this.deliver(leaving.number, leaving.text); // may take seconds, may fail
        this.sent.push({ number: leaving.number, text: leaving.text, when: now });
        this.leaving = null;
      }
    } finally {
      this.busy = false;
    }
  }
}
```

An email is in one of three places: waiting, leaving or sent. It moves from waiting to leaving under the lock, and `take_back` looks at the waiting ones under the same lock. So for every email exactly one of the two gets there first, and what `take_back` answers can be shown on the screen as it is. The delivery itself happens *outside* the lock. It may take several seconds, and the button must not freeze for so long.

![An email's way through the tray: put, waiting for ten seconds during which it can be taken back, leaving during delivery when it no longer can, and sent; a failed delivery returns to leaving and not to waiting](10-tray.svg)
<p align="center">Figure 8: an email can come back only from the first box, and a failed delivery does not return there</p>

What if the delivery fails, because the network is down? The email stays in `leaving` and goes out at the next tick. It does not return to the waiting ones, although that would be the friendlier picture. An error does not prove that nothing was sent. The mail server may have accepted it, and only the answer got lost. If the email could now be taken back, "cancelled" might be a lie again. For the same reason `deliver` is told the number of the email as well as its text: a receiver that remembers numbers can drop the second copy. Chapter 6 calls such a receiver idempotent and needs it for its announcements.

The TypeScript version has no lock, and needs none. Only one piece of JavaScript runs at a time in a page, and nothing else can come between the check and the `shift`. What it needs instead is a guard against *itself*. While `tick` waits for the delivery, the next tick may start, and `busy` sends it home.

The wait of ten seconds is a setting. Gmail, for one, lets people choose between 5, 10, 20 and 30 seconds. Ten seconds are plenty for somebody who sees the mistake at once, and very little for somebody who works with a screen reader or a single switch. The accessibility guidelines for the web, WCAG 2.2, ask for time limits that people can switch off, change or extend, with some exceptions. "Until I press Send now" belongs among the choices.

## Version eight: two people

**Interviewer:** The perhaps-next-year has arrived. The director and the stage manager want to work in one script, each on their own laptop.
**Candidate:** At the same moment?
**Interviewer:** During rehearsal, yes. He writes where people stand, she changes lines.
**Candidate:** When he presses undo, whose change goes?
**Interviewer:** His. She'd be furious otherwise.
**Candidate:** And if she has changed something inside the sentence that he takes back?
**Interviewer:** What are the options?
**Candidate:** His undo removes only his letters and leaves hers standing, or it takes hers along, or it refuses.
**Interviewer:** Hers must never vanish. What's left over, she can clean up.
**Candidate:** Is there always a connection to a server?
**Interviewer:** There's a small one in the office. If it's down, they talk to each other.

The question about undo has its answer, and with it the shared history has lost its simplest property. "The newest step" is now a different one for each person. Take back the newest step of the *document*, and Theo's undo removes the line that Ines is just typing. So each person has a list of their own steps. But then a step that is taken back is, as a rule, no longer the last thing that happened to the text, and its positions are out of date.

### Writing an edit again for a changed text

Theo typed ` She waits.` at position 11. Then Ines put `Act One. ` at the very beginning, nine characters. To take his words away, he must now cut at 20. What he wants is the same, and the edit that says it is another one. Finding that other edit is called *transforming* it, and the approach *operational transformation*. It was described in 1989 for an editor called GROVE, by Ellis and Gibbs.

### Python
```python
def landing(position, other, ahead):
    """Where text put in at `position` goes after another edit. `ahead` settles who comes first on a tie."""
    if position < other.at or (position == other.at and ahead):
        return position
    return max(position, other.end) + len(other.into) - len(other.out)


def adjusted(edit, other, ahead):
    """`edit` was written for the text before `other`. These edits do the same to the text after it."""
    if edit.at == other.at and bool(edit.out) != bool(other.out):
        ahead = not edit.out  # what is put in front of a word stays in front of whatever replaces it
    pieces = []
    rest = max(edit.at, other.end)  # what is left to take out behind the other edit
    if rest < edit.end:
        pieces.append(Edit(rest + len(other.into) - len(other.out), out=edit.out[rest - edit.at:]))
    front = edit.out[:max(0, other.at - edit.at)]  # and what is left in front of it
    if front or edit.into:
        pieces.append(Edit(landing(edit.at, other, ahead), out=front, into=edit.into))
    return pieces


def crossed(ours, theirs, ahead):
    """Two lists of edits to the same text. Returns each as it must read once the other has been made."""
    if len(ours) == len(theirs) == 1:
        return adjusted(ours[0], theirs[0], ahead), adjusted(theirs[0], ours[0], not ahead)
    moved = []
    for mine in ours:
        pieces, passed = [mine], []
        for other in theirs:
            pieces, after = crossed(pieces, [other], ahead)
            passed += after
        moved += pieces
        theirs = passed
    return moved, list(theirs)


class SharedScript:
    """One text and one log of changes, in the order in which they were accepted. Everyone undoes their own."""

    def __init__(self, text=""):
        self.text = text
        self.log = []  # (author, edits)
        self._done, self._undone = {}, {}  # for each author, places in the log

    def change(self, author, edits, seen):
        """`seen` is how much of the log the author's screen showed when the edits were made."""
        if not 0 <= seen <= len(self.log):
            raise ValueError(f"the log has {len(self.log)} entries")
        for _, later in self.log[seen:]:
            edits, _ = crossed(edits, later, ahead=False)
        self._done.setdefault(author, []).append(self._accept(author, edits))
        self._undone[author] = []

    def undo(self, author):
        return self._turn_back(author, self._done, self._undone)

    def redo(self, author):
        return self._turn_back(author, self._undone, self._done)

    def _turn_back(self, author, source, target):
        """Writes the reverse of an entry at the end of the log. Entries with nothing left are passed over."""
        entries = source.get(author, [])
        while entries:
            edits = self.reverse_of(entries.pop())
            if edits:
                target.setdefault(author, []).append(self._accept(author, edits))
                return True
        return False

    def reverse_of(self, entry):
        """The edits that take back one entry of the log now, after everything that came later."""
        edits = [edit.inverse() for edit in reversed(self.log[entry][1])]
        for _, later in self.log[entry + 1:]:
            edits, _ = crossed(edits, later, ahead=False)
        return edits

    def _accept(self, author, edits):
        for edit in edits:
            self.text = edit.apply(self.text)
        self.log.append((author, edits))
        return len(self.log) - 1
```

### TypeScript
```typescript
/** Where text put in at `position` goes after another edit. `ahead` settles who comes first on a tie. */
function landing(position: number, other: Edit, ahead: boolean): number {
  if (position < other.at || (position === other.at && ahead)) return position;
  return Math.max(position, other.end) + other.into.length - other.out.length;
}

/** `edit` was written for the text before `other`. These edits do the same to the text after it. */
function adjusted(edit: Edit, other: Edit, ahead: boolean): Edit[] {
  if (edit.at === other.at && (edit.out === "") !== (other.out === "")) {
    ahead = edit.out === ""; // what is put in front of a word stays in front of whatever replaces it
  }
  const pieces: Edit[] = [];
  const rest = Math.max(edit.at, other.end); // what is left to take out behind the other edit
  if (rest < edit.end) pieces.push(new Edit(rest + other.into.length - other.out.length, edit.out.slice(rest - edit.at)));
  const front = edit.out.slice(0, Math.max(0, other.at - edit.at)); // and what is left in front of it
  if (front !== "" || edit.into !== "") pieces.push(new Edit(landing(edit.at, other, ahead), front, edit.into));
  return pieces;
}

type Edits = readonly Edit[];

/** Two lists of edits to the same text. Returns each as it must read once the other has been made. */
function crossed(ours: Edits, theirs: Edits, ahead: boolean): [ours: Edits, theirs: Edits] {
  if (ours.length === 1 && theirs.length === 1) {
    return [adjusted(ours[0], theirs[0], ahead), adjusted(theirs[0], ours[0], !ahead)];
  }
  const moved: Edit[] = [];
  for (const mine of ours) {
    let pieces: Edits = [mine];
    const passed: Edit[] = [];
    for (const other of theirs) {
      const [across, after] = crossed(pieces, [other], ahead);
      pieces = across;
      passed.push(...after);
    }
    moved.push(...pieces);
    theirs = passed;
  }
  return [moved, theirs];
}

/** One text and one log of changes, in the order in which they were accepted. Everyone undoes their own. */
class SharedScript {
  text: string;
  readonly log: { author: string; edits: Edits }[] = [];
  private readonly done = new Map<string, number[]>(); // for each author, places in the log
  private readonly undone = new Map<string, number[]>();

  constructor(text = "") {
    this.text = text;
  }

  /** `seen` is how much of the log the author's screen showed when the edits were made. */
  change(author: string, edits: Edits, seen: number): void {
    if (seen < 0 || seen > this.log.length) throw new Error(`the log has ${this.log.length} entries`);
    const now = this.log.slice(seen).reduce((mine, later) => crossed(mine, later.edits, false)[0], edits);
    this.done.set(author, [...(this.done.get(author) ?? []), this.accept(author, now)]);
    this.undone.set(author, []);
  }

  undo(author: string): boolean {
    return this.turnBack(author, this.done, this.undone);
  }

  redo(author: string): boolean {
    return this.turnBack(author, this.undone, this.done);
  }

  /** Writes the reverse of an entry at the end of the log. Entries with nothing left are passed over. */
  private turnBack(author: string, source: Map<string, number[]>, target: Map<string, number[]>): boolean {
    const entries = source.get(author) ?? [];
    for (let entry = entries.pop(); entry !== undefined; entry = entries.pop()) {
      const edits = this.reverseOf(entry);
      if (edits.length > 0) {
        target.set(author, [...(target.get(author) ?? []), this.accept(author, edits)]);
        return true;
      }
    }
    return false;
  }

  /** The edits that take back one entry of the log now, after everything that came later. */
  reverseOf(entry: number): Edits {
    const reversed: Edits = this.log[entry].edits.map((edit) => edit.inverse()).reverse();
    return this.log.slice(entry + 1).reduce((mine, later) => crossed(mine, later.edits, false)[0], reversed);
  }

  private accept(author: string, edits: Edits): number {
    this.text = edits.reduce((text, edit) => edit.apply(text), this.text);
    this.log.push({ author, edits });
    return this.log.length - 1;
  }
}
```

`landing` and `adjusted` are the heart of it. There are only a few ways in which two edits can lie:

![Three pairs of edits on one line of text: the other edit lies wholly before, wholly behind, and overlapping; below each, what remains of our edit and where it moves](10-adjusted.svg)
<p align="center">Figure 9: what lies before shifts us, what lies behind does not, and what both have cut out is cut only once</p>

In the overlapping case, a part of what we wanted to take out is already gone. The adjusted edit cuts out only what is left. If the other edit put new letters into the middle of the range that we are cutting, those letters are not ours, and they stay. Our cut then falls into two pieces, one in front of them and one behind. That is why the function returns a list. It may also be empty: both wanted the same letter gone, and it is.

The third column of the figure is worth following by hand. We wanted to cut `waits` at 4. They have replaced `it` at 6 by `nt`, so the line now reads `She wants`. Behind their edit, one letter of ours is left, the `s`, which stood at 8 and still does, because two letters went and two came. In front of it are `w` and `a`, at 4. So two edits come out, and the one further back is listed first. Then the second can be made without its position having moved, for the same reason for which `replace_every` works from the end.

The first two lines of `adjusted` were added after watching it fail. Theo renames the first word, `Nurse`, to `Maid`, and Ines types `Act One. ` in front of that word at the same moment. Both edits are at position 0. Without the extra rule, her words could end up *behind* his new one: `MaidAct One.  waves.` Both laptops would agree on it, and both people would shake their heads. Agreement can be tested by a machine. Whether the result is what anybody meant has to be looked at.

One case has no natural answer. Both people put something in at the same position. Somebody's text has to come first, and it matters little whose, provided that both laptops decide alike. The parameter `ahead` carries that decision.

### Both ways round the diamond

Theo and Ines start with the same text and each make a change. His laptop shows his change, and then hers arrives, adjusted to his. Her laptop shows hers first, and then his, adjusted to hers. In the end both must see the same script.

![A diamond: from one text, Theo's edit leads left and Ines's edit leads right; the adjusted edits lead from both sides to the same text at the bottom](10-diamond.svg)
<p align="center">Figure 10: two laptops go different ways round and must meet at the bottom</p>

This can be tested completely on a small scale. There are 36 edits on a five-letter text that take out any stretch and put in nothing or one letter. Take every pair of them, with the tie settled either way: 36 × 36 × 2 = 2,592 diamonds. All of them close. Whoever writes `adjusted` from memory will find that the first attempt does not get there, and the list of pairs that fail says why.

A step is a list of edits, though, and a rename has dozens. `crossed` closes the diamond for whole lists, by laying small diamonds side by side until they fill the large one. It is worth noticing that it returns *both* sides. The server needs only one of them. The laptop needs the other: it shows Theo's letters as he types them, before the server has answered, and must fit in Ines's entries as if they had come first.

The server's part is `SharedScript`. It accepts changes one after another, and each author says how much of the log they had seen when they made the change. Everything accepted since is new to them, so their edits are taken across it. Here both laptops have seen nothing of each other:

```text
                                                      Enter Nurse. Nurse waves.
Ines   (0, "", "Act One. ")             seen 0        Act One. Enter Nurse. Nurse waves.
Theo   (13, "Nurse", "Maid"),
       (6, "Nurse", "Maid")             seen 0        Act One. Enter Maid. Maid waves.
```

Theo's edits were made for positions 13 and 6. The log records them at 22 and 15. Positions in the log always belong to the text at that point of the log, so a laptop that has been away for a minute fetches the entries it has missed and applies them in order.

The order in the log does a great deal of quiet work here. Because one server decides what comes first, only one diamond has to close at a time. Systems in which laptops send changes directly to one another, without anybody deciding, need more: three changes that arrive in different orders must also agree. That is notoriously easy to get wrong. The algorithm published with GROVE was later shown to fail in certain orders. If you have a server, let it decide.

### On the laptop

Theo's screen cannot wait for the office after each letter. His laptop shows his change at once and keeps it as *pending* until the server has accepted it. Suppose that he adds ` He bows.` at the end while an entry from Ines is on its way:

```text
                                  Theo's screen                          pending
both have the same text           Enter Maid.                            nothing
Theo types at 11                  Enter Maid. He bows.                   (11, "", " He bows.")
Ines's entry 0 arrives            Act One. Enter Maid. He bows.          (20, "", " He bows.")
his own entry 1 arrives           Act One. Enter Maid. He bows.          nothing
```

In the third line, `crossed(entry, pending, ahead=True)` gives both things that the laptop needs. The first list is the entry as it must be made on *this* screen, where his words are already there. The second is the pending change as it reads after the entry, and it is exactly what the server is going to write into its log. The server says `ahead=False` for the same case, because it looks at it from the other side. Whoever is in the log first is ahead.

The fourth line is only a confirmation. If the pending change has several parts because he went on typing, the later ones simply wait. A simple rule keeps this manageable: a laptop sends one change, waits for its confirmation, and then sends everything typed in the meantime as the next. So the server never has to think about more than one open change per person.

What if the connection is gone for an afternoon? The rule still holds, with a long list on either side. `crossed` compares each pending edit with each edit that has arrived, so 2,000 on one side and 3,000 on the other make six million small diamonds. It helps to join what can be joined first, since 2,000 letters are perhaps 350 words. The arithmetic is not the real difficulty, though. After an afternoon, two people have rewritten the same scene in two ways, and the adjusted edits will put both versions into each other, letter by letter, without any error. Beyond a few minutes of absence, show the differences and let somebody choose. The program can merge letters. It cannot merge intentions.

His cursor and all cues are moved with `shifted` when an entry from elsewhere arrives. The same goes for the little flag that shows where Ines is at the moment. Such flags are pins like the others, except that they belong to nobody's history.

### Undo is one more entry

To undo, `SharedScript` takes the author's newest entry, turns it round, and carries the result across everything that has been accepted since. What comes out is written *at the end of the log*, like any other change. Nothing is removed from the log. The other laptops need not know that such a thing as undo exists; they receive an edit.

Redo is the same function with the two lists exchanged. An undo is an entry like any other, so taking back the undo brings the letters back.

`_turn_back` skips entries of which nothing remains. If Ines has cut the sentence that Theo's last step had typed, his undo has nothing to do there. A key that does nothing makes people press it again, so the function goes on to the step before, and he sees something happen.

### What it does not bring back

Now an honest test. Theo is alone in the script. He types `Maid`, cuts out the `a`, and presses undo twice.

```text
start                              Enter .
types "Maid" at 6                  Enter Maid.
cuts "a" at 7                      Enter Mid.
undo                               Enter Maid.
undo                               Enter a.
```

The `a` stays. Follow the log to see why. The first entry put in four letters. The second took one of them out, and the third, his own undo, put a letter in. To this design, the `a` that came back is a *new* letter. It looks like the old one and stands in the same place, but nothing connects the two. When the first entry is taken back, it is carried across the second, loses its `a` there, and does not recognise it in the third.

This is not rare. In 2,000 random sessions by two people, twelve commands each on a six-letter text, both pressed undo at the end until nothing moved any more. In 1,743 of them the text was not the one they had begun with. Small texts and many deletions make this look worse than a real rehearsal would. Still, version one, with two stacks and nothing else, has never done that to anybody working alone.

There is a repair within the design. Let an entry and its undoing cancel each other, so that the first entry is carried across neither. ProseMirror, a library for building text editors, records such pairs and calls them mirrors. For somebody alone it is easily added. For two people, the entries that lie *between* the two of the pair must be rewritten as if the pair had never been. A short attempt at that, made for this chapter and not printed here, still went wrong in more than a third of the sessions. That is a good moment to ask whether positions are the right way to name letters at all.

## Version nine: every letter has a name

Every difficulty in version eight comes from one fact: position 7 means something else after each change. Suppose that every letter got a *name* when it was typed, and kept it for ever. "Take out the letter named 12" is true before and after any other change. Nothing needs adjusting.

The second idea is about the changes. An entry in the log happened, and to undo it you must cause something else to happen. Think of a change as a *switch* instead. Theo's cut hides the letter 12 as long as it is on. Undo turns it off.

### Python
```python
@dataclass
class Change:
    author: str
    put_in: frozenset  # names of letters
    cut: frozenset
    on: bool = True


class LetterScript:
    """Every letter keeps one name for life. A change is on or off, and the text is what that leaves visible."""

    def __init__(self, text=""):
        self._letters = list(enumerate(text))  # (name, letter) in reading order, the hidden ones too
        self._next = len(text)
        self.changes = []
        self._done, self._undone = {}, {}  # for each author, their changes

    def visible(self):
        hidden = set()
        for change in self.changes:
            hidden |= change.cut if change.on else change.put_in
        return [(name, letter) for name, letter in self._letters if name not in hidden]

    @property
    def text(self):
        return "".join(letter for _, letter in self.visible())

    def names(self, at, length):
        """The names of the letters that stand there now."""
        return [name for name, _ in self.visible()[at:at + length]]

    def change(self, author, after=None, into="", cut=()):
        """Put text in after the letter named `after` (None: at the very beginning) and hide the letters in `cut`."""
        order = [name for name, _ in self._letters]
        spot = 0 if after is None else order.index(after) + 1
        names = range(self._next, self._next + len(into))
        self._letters[spot:spot] = zip(names, into)
        self._next += len(into)
        change = Change(author, frozenset(names), frozenset(cut))
        self.changes.append(change)
        self._done.setdefault(author, []).append(change)
        self._undone[author] = []

    def undo(self, author):
        return self._switch(self._done.get(author, []), self._undone.setdefault(author, []), on=False)

    def redo(self, author):
        return self._switch(self._undone.get(author, []), self._done.setdefault(author, []), on=True)

    def _switch(self, source, target, on):
        """Turns changes off or on until one of them makes a visible difference."""
        before = self.text
        while source and self.text == before:
            change = source.pop()
            change.on = on
            target.append(change)
        return self.text != before
```

### TypeScript
```typescript
type Letter = Readonly<{ name: number; letter: string }>;
type Change = { readonly author: string; readonly putIn: ReadonlySet<number>; readonly cut: ReadonlySet<number>; on: boolean };

/** Every letter keeps one name for life. A change is on or off, and the text is what that leaves visible. */
class LetterScript {
  readonly changes: Change[] = [];
  private readonly letters: Letter[]; // in reading order, the hidden ones too
  private next: number;
  private readonly done = new Map<string, Change[]>(); // for each author, their changes
  private readonly undone = new Map<string, Change[]>();

  constructor(text = "") {
    this.letters = [...text].map((letter, name) => ({ name, letter }));
    this.next = this.letters.length;
  }

  visible(): Letter[] {
    const hidden = new Set(this.changes.flatMap((change) => [...(change.on ? change.cut : change.putIn)]));
    return this.letters.filter(({ name }) => !hidden.has(name));
  }

  get text(): string {
    return this.visible().map(({ letter }) => letter).join("");
  }

  /** The names of the letters that stand there now. */
  names(at: number, length: number): number[] {
    return this.visible().slice(at, at + length).map(({ name }) => name);
  }

  /** Put text in after the letter named `after` (null: at the very beginning) and hide the letters in `cut`. */
  change(author: string, after: number | null = null, into = "", cut: readonly number[] = []): void {
    const found = this.letters.findIndex(({ name }) => name === after);
    if (after !== null && found === -1) throw new Error(`no letter is named ${after}`);
    const added = [...into].map((letter): Letter => ({ name: this.next++, letter }));
    this.letters.splice(found + 1, 0, ...added); // not found is -1, so null means the beginning
    const change: Change = { author, putIn: new Set(added.map(({ name }) => name)), cut: new Set(cut), on: true };
    this.changes.push(change);
    this.done.set(author, [...(this.done.get(author) ?? []), change]);
    this.undone.set(author, []);
  }

  undo(author: string): boolean {
    return this.switchTo(false, author, this.done, this.undone);
  }

  redo(author: string): boolean {
    return this.switchTo(true, author, this.undone, this.done);
  }

  /** Turns changes off or on until one of them makes a visible difference. */
  private switchTo(on: boolean, author: string, source: Map<string, Change[]>, target: Map<string, Change[]>): boolean {
    const before = this.text;
    const from = source.get(author) ?? [];
    const to = target.get(author) ?? [];
    target.set(author, to);
    while (from.length > 0 && this.text === before) {
      const change = from.pop()!;
      change.on = on;
      to.push(change);
    }
    return this.text !== before;
  }
}
```

The whole state is the list of letters, including all that were ever typed, and the list of changes. The text follows from the two. A letter is hidden if some change that is on cut it, or if the change that put it in is off.

![Three rows of the same seven named letters: with both changes on, letter 8 is hidden; with the cut off, it is visible again; with both off, letters 7 to 10 are all hidden](10-letters.svg)
<p align="center">Figure 11: the text is what the switches leave visible, and it does not matter in which order they were turned</p>

Look at the last undo of the lone typist again. The `a` keeps its name while it is hidden. When the cut is turned off, the same letter is visible again. When the typing is turned off, all four go, the `a` with them. The same 2,000 random sessions all end with the opening text.

It is not luck. The visible text depends only on *which* changes are on, and on nothing that happened on the way. If all changes are off, what remains is the opening text. No test can show that as well as the shape of `visible` does.

Here are the two designs side by side. In each row, the last action is Theo pressing undo.

| What happened | Version eight, positions | Version nine, names |
| --- | --- | --- |
| Theo typed ` She waits.`; Ines put `Act One. ` at the beginning | his words go | his words go |
| Ines typed ` never` inside his words | `Enter Maid. never` | `Enter Maid. never` |
| Ines cut his words and brought them back with her own undo | nothing goes: the words are new to the log | his words go |
| Both cut the same words at the same moment | the words come back, although Ines wanted them gone too | nothing; they return once she takes hers back as well |

The second row is the leftover that the interviewer accepted. ` never` stands behind a full stop now and makes no sense, but it was Ines's, and she can see it. The last row shows what a switch means. Two people have asked for the sentence to go, and it is gone until neither of them asks for it any more.

### A sentence that moves

One case defeats both designs. Theo moves `He bows.` behind `She waits.`, which he does by cutting and pasting. In the same moment Ines puts `never ` into the old place, between `He` and `bows`.

```text
before                        He bows. She waits.
what both would want          She waits. He never bows.
what both versions give       never She waits. He bows.
```

To both designs, a move is a cut and an insertion. The sentence at the new place is made of new letters that happen to look the same, and Ines's word was meant for the old ones. Names do not help, because pasting gives new names. A design in which moving is a change of its own, "these letters now stand behind that one", can do better, and then has to answer what happens when two people move the same sentence to different places. For the theatre this is rare enough to live with. It is worth knowing before somebody reports it, and worth saying in an interview before somebody asks.

### What names cost

Letters are never thrown away, so that a change can be turned off after any length of time. In a script on which two people have worked for months, the hidden letters may well outnumber the visible ones, and every one of them carries a name. Something has to sweep up. It can be done only by giving something up: decide that changes older than, say, a week can no longer be switched, and forget the letters that they hide. That is the limit of 500 steps in new clothes, and exercise 11 builds it.

The listing takes the shortest way in two places. `visible` looks at every change each time; a real program would keep a count beside each letter of the changes that hide it, and adjust the counts when a switch is turned. And names are given out by one counter, on the server. Without a server, a name is a pair, such as laptop 2, letter 118, so that two laptops never invent the same one. Then a rule is needed for the order of two letters put after the same neighbour, and the design becomes a *conflict-free replicated data type*. Chapter 11 of Systems at Scale, A Shared Shopping List, starts from there. Yjs, a widely used library of this family, comes with an undo manager that takes back only the changes made by the origins it is told to track.

Which of the two would you build? For a new editor with a server, probably neither. You would take a library, and you would now know what to try on the first afternoon: type a word, cut a letter, undo twice.

What you *would* write yourself is the rule on the screen. When Theo's undo reaches a change that he made an hour ago on page 12, the screen has to go there. When it leaves something of Ines's standing, it should say so. And undo should stay within what he did in this sitting. Yesterday's work has since become everybody's.

## What each version cost

A growing design can be judged by what each new wish forced you to touch. The lines are those of the Python listings, without the empty ones.

| Version | New wish | New lines | What had to change in older code |
| --- | --- | --- | --- |
| one | undo, redo | 34 | |
| two | words, limit, the dot | 109 | nothing; `History` stands beside `Editor` |
| three | show it, name it, refuse nonsense | 191 | a new timeline; `History` is kept for things that are not text |
| four | yesterday's history | 43 | nothing: events were plain already |
| five | the pasted novel | 0 | a second condition in `add`, counted under three |
| six | cues | 0 | one command and one field, counted under three |
| seven | letters to the cast | 33 | nothing |
| eight | two people | 68 | the timeline does not fit any more; `Edit` does |
| nine | the letter that stayed | 47 | everything about positions goes |

Two rows deserve a comment. Versions five and six are free only because this chapter knew that they were coming, and listed version three in its final form. In the life of a real program each would have been a small change to `Timeline`, in one place. That is the point worth testing in your own designs. A new wish should land in one place, and you should be able to say which before you look.

The larger step is between seven and eight. Until then, everything rests on one sentence: the last thing that happened is the first to be taken back. The second person makes that sentence false, and no amount of tidy classes would have saved the two stacks. If you know at the start that several people will work at once, begin with names or with a library. If you do not know it, do not build it. What carries over from the small design is the value `Edit`, and the habit of writing down each change as data.

## The window for the chapel

A small workshop designs a stained-glass window for a chapel. The window is 16 rows of 12 panes, and each pane is one of a dozen kinds of glass. The person who does the drawing asks for a program.

**Interviewer:** There are three tools. Pour a colour into an area, mirror the left half to the right, and exchange one glass for another everywhere.
**Candidate:** Any single panes?
**Interviewer:** Yes, by clicking. But mostly those three.
**Candidate:** And undo?
**Interviewer:** That's why I'm asking you. In the program I have, I tried a green border last week, went back, tried something else, and the green one was gone. The committee wants to see the green one.
**Candidate:** So nothing that was ever on the screen may be lost?
**Interviewer:** Nothing. I'd rather have too many.
**Candidate:** How many are there in the end?
**Interviewer:** Three or four hundred for a window like this.

Start with the reverses, as this chapter has done so far. Mirroring destroys the right half, so its reverse needs the old right half. Pouring covers an area, so the reverse needs to know which panes belonged to it. Exchanging looks harmless and is the worst of the three. Exchange blue for green, and then green for blue, and the window is *not* what it was: the panes that had been green from the start are blue now as well. Each reverse has to remember much of the window, and the next tool that somebody invents will need one too.

Now look at the size. A design is 192 panes, one letter each. Four hundred of them are 76,800 letters, less than one copy of the script. The two facts that decided against copies in the theatre, a large document and small changes, are both missing here. So keep every version, and write no reverses.

### Python
```python
def filled(design, row, column, glass):
    """Every pane of one colour that hangs together with this one gets another glass."""
    old, panes, waiting = design[row][column], [list(line) for line in design], [(row, column)]
    if old == glass:
        return design
    while waiting:
        r, c = waiting.pop()
        if 0 <= r < len(panes) and 0 <= c < len(panes[r]) and panes[r][c] == old:
            panes[r][c] = glass
            waiting += [(r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)]
    return tuple("".join(line) for line in panes)


def mirrored(design):
    """The left half again on the right, turned round."""
    return tuple(line[:(len(line) + 1) // 2] + line[:len(line) // 2][::-1] for line in design)


def exchanged(design, old, new):
    """All panes of one glass become another, which may already be in the window."""
    return tuple(line.replace(old, new) for line in design)


@dataclass(frozen=True)
class Sketch:
    parent: int | None  # the sketch it was made from
    label: str
    design: tuple


class Sketchbook:
    """Every design that was ever tried. Going back throws nothing away."""

    def __init__(self, design):
        self.sketches = [Sketch(None, "blank", design)]
        self.here = 0
        self._onward = {}  # from a sketch to the one after it that was looked at last

    @property
    def design(self):
        return self.sketches[self.here].design

    def draw(self, label, design):
        if design == self.design:
            return
        self.sketches.append(Sketch(self.here, label, design))
        self.go_to(len(self.sketches) - 1)

    def go_to(self, number):
        """Show any sketch, and remember the way to it, so that undo and redo follow this line."""
        if not 0 <= number < len(self.sketches):
            raise ValueError(f"there is no sketch {number}")
        self.here = number
        while (parent := self.sketches[number].parent) is not None:
            self._onward[parent] = number
            number = parent

    def undo(self):
        parent = self.sketches[self.here].parent
        if parent is not None:
            self.here = parent

    def redo(self):
        self.here = self._onward.get(self.here, self.here)

    def differs(self, one, other):
        """The panes in which two sketches differ, as (row, column) pairs."""
        a, b = self.sketches[one].design, self.sketches[other].design
        return [(r, c) for r, line in enumerate(a) for c, glass in enumerate(line) if glass != b[r][c]]
```

### TypeScript
```typescript
type Design = readonly string[]; // one string for each row, one letter for each pane

/** Every pane of one colour that hangs together with this one gets another glass. */
function filled(design: Design, row: number, column: number, glass: string): Design {
  const old = design[row][column];
  if (old === glass) return design;
  const panes = design.map((line) => [...line]);
  const waiting: [number, number][] = [[row, column]];
  for (let next = waiting.pop(); next !== undefined; next = waiting.pop()) {
    const [r, c] = next;
    if (panes[r]?.[c] !== old) continue;
    panes[r][c] = glass;
    waiting.push([r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]);
  }
  return panes.map((line) => line.join(""));
}

/** The left half again on the right, turned round. */
const mirrored = (design: Design): Design =>
  design.map((line) => line.slice(0, Math.ceil(line.length / 2)) + [...line.slice(0, Math.floor(line.length / 2))].reverse().join(""));

/** All panes of one glass become another, which may already be in the window. */
const exchanged = (design: Design, old: string, glass: string): Design => design.map((line) => line.replaceAll(old, glass));

type Sketch = Readonly<{ parent: number | null; label: string; design: Design }>;

/** Every design that was ever tried. Going back throws nothing away. */
class Sketchbook {
  readonly sketches: Sketch[];
  here = 0;
  private readonly onward = new Map<number, number>(); // from a sketch to the one after it that was looked at last

  constructor(design: Design) {
    this.sketches = [{ parent: null, label: "blank", design }];
  }

  get design(): Design {
    return this.sketches[this.here].design;
  }

  draw(label: string, design: Design): void {
    if (design.join("\n") === this.design.join("\n")) return;
    this.sketches.push({ parent: this.here, label, design });
    this.goTo(this.sketches.length - 1);
  }

  /** Show any sketch, and remember the way to it, so that undo and redo follow this line. */
  goTo(number: number): void {
    if (this.sketches[number] === undefined) throw new Error(`there is no sketch ${number}`);
    this.here = number;
    for (let child = number, parent = this.sketches[number].parent; parent !== null; parent = this.sketches[child].parent) {
      this.onward.set(parent, child);
      child = parent;
    }
  }

  undo(): void {
    this.here = this.sketches[this.here].parent ?? this.here;
  }

  redo(): void {
    this.here = this.onward.get(this.here) ?? this.here;
  }

  /** The panes in which two sketches differ, as [row, column] pairs. */
  differs(one: number, other: number): [row: number, column: number][] {
    const a = this.sketches[one].design, b = this.sketches[other].design;
    return a.flatMap((line, r) => [...line].flatMap((glass, c): [number, number][] => (glass === b[r][c] ? [] : [[r, c]])));
  }
}
```

The three tools are plain functions from a design to a design. None of them knows that undo exists. That is the great saving of this approach: a new tool costs only itself.

`Sketchbook` contains no text and no panes either, apart from `differs`. It would keep any value that is never changed in place, and the last five words are its only condition. The rows are strings and the design is a tuple, so a sketch that has been stored cannot be altered by accident. With lists of lists, `sketches[3]` and the design on the screen might be the same object, and each brush stroke would alter the past. The clinic has that case.

### Going back without losing the way

The remarkable line is the one that is not there. `draw` does not clear anything. Each sketch knows its `parent`, the sketch that it was made from, and a sketch can have several children. The history is a tree.

![A tree of six sketches: from blank to all blue, which branches into a red centre and a green border; the green border leads to a mirrored version, the red centre to green for blue; the line that redo follows is marked](10-sketches.svg)
<p align="center">Figure 12: going back and trying something else starts a new branch, and nothing is thrown away</p>

This is the evening in the figure:

```text
draw       0 blank → 1 all blue → 2 a red centre
undo       back to 1
draw       1 → 3 a green border → 4 mirrored
go to 2    the red centre is back on the screen
undo       1, all blue
redo       2, not 3
```

The last line is a decision. When a sketch has two children, which one does redo mean? The one that was looked at last, and that is what `_onward` remembers. Any fixed rule, such as the oldest or the newest child, would now and then send somebody down a branch that they had just left. With this one, undo and redo always walk on the same line, and undo followed by redo changes nothing.

A tree is often rejected because people get lost in it, and the theatre rejects it too, further on. What is different here? In the script a version has no face. Nobody can tell version 212 from version 213 by looking. A design *is* a picture, and the workshop has a wall of four hundred small windows, in the order in which they were made. Nobody needs to see the tree. They point at the green one. `go_to` is the real tool here, and undo is the short way for the last step or two.

Text editors have their own answers. Vim keeps branches as well, and has a pair of commands that walk through all states of the text in order of time, whichever branch they lie on. In Emacs, undo itself becomes part of the history once you have done something else, so that you can undo the undoing. Nothing is lost there either, and there is no tree to look at.

### When the picture grows

How far does this carry? Suppose the workshop moves to photographs of the glass, 12 million points at 3 bytes each. A copy is then 36 MB, and four hundred are 14.4 GB. The answer is not to go back to reverses. Cut the picture into tiles, say 256 by 256 points, and let a version be a list of references to tiles. A version that changes one corner has one or two new tiles and shares all the others with its parent. The copies are cheap again, on the same condition as before: a tile that has been shared is never changed in place.

## Copies of a long text after all

The tiles suggest a question about the script. Could a *text* share its unchanged parts with the version before? Then copies would be cheap there as well, and the objection from "Or keep every version" would fall.

It can, and the idea is old. Never touch the original string. Describe a text as a row of *pieces*, each saying "from this string, the letters from here to there". Put a word into the middle, and the row changes from one piece to three: the front of the original, the new word, the rest of the original.

### Python
```python
@dataclass(frozen=True)
class Pieces:
    """A long text as a row of pieces, each a stretch of some string: (letters, start, stop). No letter is copied."""
    row: tuple = ()

    @classmethod
    def of(cls, text):
        return cls(((text, 0, len(text)),) if text else ())

    def __len__(self):
        return sum(stop - start for _, start, stop in self.row)

    def __str__(self):
        return "".join(letters[start:stop] for letters, start, stop in self.row)

    def split(self, place):
        """What stands before a place in the text, and what stands after it."""
        front, back = [], []
        for letters, start, stop in self.row:
            middle = min(max(start, start + place), stop)
            if start < middle:
                front.append((letters, start, middle))
            if middle < stop:
                back.append((letters, middle, stop))
            place -= stop - start
        return Pieces(tuple(front)), Pieces(tuple(back))

    def edited(self, edit):
        """A new version. This one stays as it is."""
        front, rest = self.split(edit.at)
        gone, back = rest.split(len(edit.out))
        if len(front) != edit.at or str(gone) != edit.out:
            raise ValueError(f"expected {edit.out!r} at {edit.at}")
        return Pieces(front.row + Pieces.of(edit.into).row + back.row)
```

### TypeScript
```typescript
type Piece = readonly [letters: string, start: number, stop: number];

/** A long text as a row of pieces, each a stretch of some string. No letter is copied. */
class Pieces {
  readonly row: readonly Piece[];

  constructor(row: readonly Piece[] = []) {
    this.row = row;
  }

  static of(text: string): Pieces {
    return new Pieces(text === "" ? [] : [[text, 0, text.length]]);
  }

  get length(): number {
    return this.row.reduce((sum, [, start, stop]) => sum + stop - start, 0);
  }

  toString(): string {
    return this.row.map(([letters, start, stop]) => letters.slice(start, stop)).join("");
  }

  /** What stands before a place in the text, and what stands after it. */
  split(place: number): [front: Pieces, back: Pieces] {
    const front: Piece[] = [], back: Piece[] = [];
    for (const [letters, start, stop] of this.row) {
      const middle = Math.min(Math.max(start, start + place), stop);
      if (start < middle) front.push([letters, start, middle]);
      if (middle < stop) back.push([letters, middle, stop]);
      place -= stop - start;
    }
    return [new Pieces(front), new Pieces(back)];
  }

  /** A new version. This one stays as it is. */
  edited(edit: Edit): Pieces {
    const [front, rest] = this.split(edit.at);
    const [gone, back] = rest.split(edit.out.length);
    if (front.length !== edit.at || gone.toString() !== edit.out) throw new Error(`expected "${edit.out}" at ${edit.at}`);
    return new Pieces([...front.row, ...Pieces.of(edit.into).row, ...back.row]);
  }
}
```

`edited` returns a new row, and the old one still describes the old text. Both point into the same strings. Look at what an edit costs in letters: only those that were put in.

Here is the evening of 500 changes once more, now with *every* version kept:

| | A string for every version | Pieces for every version |
| --- | --- | --- |
| Letters stored | 60,825,726 | 122,838 |
| Pieces stored | none | 250,993, of three values each |

A quarter of a million pieces are not nothing. But this is a history in which every version is present, without a single reverse, for about six megabytes if each value takes eight bytes. (As Python objects they take several times that.) The rows can share as well, if they are kept as trees whose unchanged branches are common to many versions, and then even that number shrinks to a small part.

So why does the prompt book not use it? For three reasons that are worth weighing anew in each project. The strings of 120,000 characters are small enough that copying one for each letter typed takes well under a millisecond. The label, the joining of words and the room limit all need to know *what changed*, which an `Edit` says and two rows of pieces do not. And reading becomes harder: finding the word "Nurse" now means searching across the borders of pieces. For texts of many megabytes the first reason disappears, and the pieces win. Visual Studio Code has kept its text in a structure of this kind since 2018, with a tree to find places quickly.

The general lesson is about the word "copy" in any comparison of commands and snapshots. A copy of a value that never changes is a reference, and costs nothing until something differs.

## Eighteen thousand word cards

An archive of a dialect has 18,000 word cards. On each stands a word, what it means, in which village it was heard, and in which year. Forty years ago somebody typed them in. Now volunteers correct them in a browser, a card at a time, sometimes several thousand at once.

On a Saturday morning Hanne learns that the village written "Dale" is called Upper Dale today. She selects all cards with "Dale" and changes them: 3,962 cards in one go. Five others spend the day reading cards again and correct what they find, 600 changes in all. In the evening somebody remembers that there *was* a village called Dale, further down the valley, until the reservoir came. Hanne wants to undo.

Ctrl+Z is of no use. The change was made ten hours ago, by one person, in a database that others have written to ever since. All the same, the wish is the same as in the script editor: take back *mine* and leave everybody else's. What are the choices?

| Idea | What happens |
| --- | --- |
| Restore last night's backup | Hanne's mistake is gone, and so are 600 corrections by five people. |
| Change "Upper Dale" back to "Dale" everywhere | There are now 6,008 cards with "Upper Dale", and 2,075 of them have it from somebody else. They would be wrong afterwards. |
| Write the old values back to her 3,962 cards | 35 of these cards have been given a village by somebody else since. Their work would be overwritten without a trace. |
| Write the old values back wherever nobody has written since | 3,927 cards go back at once. The other 35 are shown to Hanne. |

(The day is invented. The numbers come from the simulation further down, so that you can repeat it.)

The last row asks the program to know something that a table of cards does not contain: who wrote what stands there now. So every change is kept, with the old value, the new value, and the number of the change that had written this field *before*.

### Python
```python
@dataclass(frozen=True)
class Written:
    """What one change did to one field of one card."""
    old: str | None
    new: str | None
    over: int  # the number of the change that had written this field before, or 0


@dataclass(frozen=True)
class CardChange:
    who: str
    why: str
    written: dict  # from (card, field) to Written
    undoes: int = 0


class WordCards:
    """Records that many people correct. Nothing is ever rubbed out: taking a change back is a change too."""

    def __init__(self, cards):
        self.cards = {number: dict(fields) for number, fields in cards.items()}
        self.changes = []  # change 1 is changes[0]
        self._last = {}  # from (card, field) to the change that wrote it last

    def change(self, who, why, values, undoes=0):
        """`values` goes from (card, field) to the new value. Returns the number of the change."""
        written = {(card, field): Written(self.cards[card].get(field), new, self._last.get((card, field), 0))
                   for (card, field), new in values.items()}
        self.changes.append(CardChange(who, why, written, undoes))
        number = len(self.changes)
        for (card, field), item in written.items():
            self.cards[card][field] = item.new
            self._last[card, field] = number
        return number

    def stands(self, number, place):
        """Whether what is written there now is what this change wrote, seeing through changes taken back."""
        last = self._last.get(place, 0)
        while last > number:
            undone = self.changes[last - 1].undoes
            if not undone:
                return False  # somebody has written here since
            last = self.changes[undone - 1].written[place].over
        return last == number

    def can_go_back(self, number):
        """(places that would go back, places that have been written since)"""
        free, since = [], []
        for place in self.changes[number - 1].written:
            (free if self.stands(number, place) else since).append(place)
        return free, since

    def undo(self, who, number):
        free, _ = self.can_go_back(number)
        if not free:
            raise ValueError(f"nothing that change {number} wrote is still there")
        written = self.changes[number - 1].written
        return self.change(who, f"takes back change {number}", {place: written[place].old for place in free}, undoes=number)
```

### TypeScript
```typescript
/** What one change did to one field of one card. `over` is the change that had written it before, or 0. */
type Written = Readonly<{ card: number; field: string; old: string | null; value: string | null; over: number }>;
type CardChange = Readonly<{ who: string; why: string; written: ReadonlyMap<string, Written>; undoes: number }>;
type NewValue = Readonly<{ card: number; field: string; value: string | null }>;

const placeOf = (card: number, field: string): string => `${card}/${field}`;

/** Records that many people correct. Nothing is ever rubbed out: taking a change back is a change too. */
class WordCards {
  readonly cards: ReadonlyMap<number, Map<string, string | null>>;
  readonly changes: CardChange[] = []; // change 1 is changes[0]
  private readonly last = new Map<string, number>(); // from a place to the change that wrote it last

  constructor(cards: Iterable<readonly [number, Readonly<Record<string, string | null>>]>) {
    this.cards = new Map([...cards].map(([number, fields]) => [number, new Map(Object.entries(fields))]));
  }

  /** Returns the number of the change. */
  change(who: string, why: string, values: readonly NewValue[], undoes = 0): number {
    const written = new Map(values.map(({ card, field, value }): [string, Written] => {
      const found = this.cards.get(card);
      if (found === undefined) throw new Error(`there is no card ${card}`);
      const place = placeOf(card, field);
      return [place, { card, field, old: found.get(field) ?? null, value, over: this.last.get(place) ?? 0 }];
    }));
    const number = this.changes.push({ who, why, written, undoes });
    for (const [place, { card, field, value }] of written) {
      this.cards.get(card)?.set(field, value);
      this.last.set(place, number);
    }
    return number;
  }

  /** Whether what is written there now is what this change wrote, seeing through changes taken back. */
  stands(number: number, place: string): boolean {
    let last = this.last.get(place) ?? 0;
    while (last > number) {
      const undone = this.changes[last - 1].undoes;
      if (undone === 0) return false; // somebody has written here since
      last = this.changes[undone - 1].written.get(place)?.over ?? 0;
    }
    return last === number;
  }

  /** The places that would go back, and the places that have been written since. */
  canGoBack(number: number): { free: Written[]; since: Written[] } {
    const written = [...this.changes[number - 1].written];
    const pick = (standing: boolean) => written.filter(([place]) => this.stands(number, place) === standing).map(([, item]) => item);
    return { free: pick(true), since: pick(false) };
  }

  undo(who: string, number: number): number {
    const back = this.canGoBack(number).free.map(({ card, field, old }): NewValue => ({ card, field, value: old }));
    if (back.length === 0) throw new Error(`nothing that change ${number} wrote is still there`);
    return this.change(who, `takes back change ${number}`, back, number);
  }
}
```

### Has anybody written here since?

`stands` answers that question, and three simpler ways to answer it are wrong.

**Compare the value.** "If the field still says Upper Dale, it's still hers." In the simulation, 6 of the 35 cards say Upper Dale because a volunteer looked at the card again and wrote exactly that. Hanne's reason was wrong; theirs was the card. A value cannot say who vouches for it.

**Compare the time of the card.** "If the card has been changed since, leave it." On 122 of her cards somebody has changed something, but on 87 of them it was only the year or the meaning. The village there is still Hanne's, and there is no reason to refuse. The unit is the field, since that is the unit in which people write.

**Look only at the last writer.** This is almost right. Now suppose that Ama changed one of the villages by mistake and took that back at once. Then the last writer is Ama's undoing, and Hanne's undo would leave the card alone for ever, although what stands there is Hanne's value and nobody else's. So `stands` sees through changes that have been taken back. If the last one to write was an undoing, it asks who had written before the change that was undone, and so on.

![The writings on one field in order: Hanne's change 1, Ama's change 7, and change 8 that takes back 7; the question who stands here now jumps from 8 over 7 to 1](10-cards.svg)
<p align="center">Figure 13: an undoing puts back the earlier writer together with the earlier value</p>

The undoing is a change with a number of its own. That gives a redo for free: taking back the undoing brings Upper Dale back on the 3,927 cards where nobody has written in the meantime. It also gives an answer to the question that will be asked on Monday, "why does this card say Dale again?" The card's own list says who, when and which change it takes back.

Chapter 9 makes the same choice for money: nothing in the ledger is rubbed out, and a mistake is corrected by a new entry. The difference is worth seeing. An amount can always be balanced by its opposite, because sums do not care about order. A village name has no opposite. Only the old value can go back, and only as long as nobody has written over it.

### The day, simulated

```python
def a_day_at_the_archive(seed=5):
    """Invented: 18,000 word cards, one change that went too far, and what five others did before it was noticed."""
    rng = random.Random(seed)
    villages = ["Dale"] * 2 + ["Harrow End", "Millbeck", "Stone Cross", "Upper Dale", "Withy", "Yarrow", "Long Ash"]
    cards = WordCards({number: {"village": rng.choice(villages), "year": str(rng.randint(1890, 1960)), "meaning": "?"}
                       for number in range(1, 18_001)})
    dale = [number for number, card in cards.cards.items() if card["village"] == "Dale"]
    too_far = cards.change("Hanne", "Dale is now Upper Dale", {(number, "village"): "Upper Dale" for number in dale})
    for _ in range(600):
        who, card = rng.choice(["Ama", "Bo", "Cleo", "Dov", "Emre"]), rng.randint(1, 18_000)
        field, value = rng.choice([("village", rng.choice(villages)), ("year", str(rng.randint(1890, 1960))), ("meaning", "a gate")])
        cards.change(who, "read the card again", {(card, field): value})
    return cards, too_far
```

```text
cards, too_far = a_day_at_the_archive()
free, since = cards.can_go_back(too_far)     3,927 free, 35 written since
cards.undo("Ines", too_far)                  change 602
```

The screen should show the first two numbers *before* it asks for confirmation, with the 35 cards as a list. "Undo" on a single letter needs no explanation. "Undo" on 3,927 cards that others are looking at is itself a large change, and deserves the care that the first one did not get.

Suppose somebody corrects a card between the preview and the click. `undo` does not trust the preview. It asks `can_go_back` again, and in a database both must happen in one transaction. If nothing is left to take back, `undo` says so and does not write an empty change.

### In a database

The two tables behind this are ordinary, and the question can be asked in SQL. This is the version that looks only at the last writer:

```text
CREATE TABLE change (
    number INTEGER PRIMARY KEY,
    who    TEXT NOT NULL,
    why    TEXT NOT NULL,
    undoes INTEGER REFERENCES change
);
CREATE TABLE written (
    number INTEGER NOT NULL REFERENCES change,
    card   INTEGER NOT NULL,
    field  TEXT    NOT NULL,
    old    TEXT,
    new    TEXT,
    PRIMARY KEY (card, field, number)
);

-- what change :n may put back
SELECT mine.card, mine.field, mine.old
FROM written AS mine
WHERE mine.number = :n
  AND NOT EXISTS (SELECT 1 FROM written AS later
                  WHERE later.card = mine.card AND later.field = mine.field
                    AND later.number > mine.number);
```

The primary key starts with card and field, so the inner question is a short look into one index for each row. To see through undoings, add the column `over` and follow it in the program, for the few rows that this query refuses.

Nearly four thousand rows can go back in a single transaction without trouble. With four million, the transaction would hold its locks for minutes while others wait to save a card. Then take the places back in portions of a few thousand, each its own transaction and all under one number. If the program stops half-way, run it again. The places that have gone back are no longer "still hers", so the second run finds only the rest. An undo that can be interrupted and repeated comes for free from asking the question for each place, and it would not come from a list of rows prepared at the beginning.

What has left the archive in the meantime does not go back. If the cards are exported every noon to a map on the web, the map says Upper Dale until the next export, and a printed list says it for ever. So the change list has a second use. "Which exports ran between change 1 and change 602?" is the question that finds the places where the mistake still stands.

A few things belong in the design although they need no code here. *Who may undo?* Hanne may take back her own change; for somebody else's, ask for a second person. *For how long?* As long as the change list is kept, and it should be kept as long as the cards are. *What about new columns?* A change from last year may name a field that has been split in two since. Then the old value has nowhere to go, and `can_go_back` should list those places with the refused ones. *And prevention?* A line that says "this will change 3,962 cards; here are ten of them" is cheaper than all of this, and somebody might have seen the reservoir in one of the ten.

## Five ways to go back

This chapter has now built undo in five different ways. They differ in what is stored and in what must be true for the way back to work.

| Way | What is kept | What undo does | It works as long as | In this chapter |
| --- | --- | --- | --- | --- |
| Reverse the change | the change, with whatever it destroyed | applies the opposite | nothing has happened after it, or everything after it has been undone | `History`, `Timeline` |
| Keep a copy | each state | shows an older one | states are small, or share their parts, and are never altered | `Sketchbook`, the pins |
| Start again and stop earlier | one state and all changes since | performs them again without the last | changes give the same result every time | `Checkpoints`, the journal |
| Add an opposite entry | all entries, for good | writes a new one at the end | an opposite can be worked out for today's state | `SharedScript`, `WordCards` |
| Turn a switch | all changes, on or off | turns one off and looks again | the state can be worked out from the changes, in any order | `LetterScript` |

Three questions lead to a row.

*Is the state small?* Then keep copies and stop reading. It is the only way that needs no thought for each new command.

*Can others write between the change and its undo?* If not, reverse the change; two stacks are enough. If they can, the first three rows are out, since all of them assume that the latest change is yours.

*Must everybody be able to see what was undone?* Records that people answer for, such as cards, bookings or money, need the opposite entry. For a text that two people are writing, nobody cares about the way, and a switch gives the cleaner result.

Real programs mix the rows. The prompt book alone uses three: it reverses the text, copies the pins, and performs the journal again.

## Refactoring the crossword setter's grid

A woman who sets crosswords for a newspaper has used the same small program for years, and a nephew has extended it now and then. The grid is 15 by 15. She types letters and words, and sets black squares, which always come in pairs, opposite each other through the middle. For some time she has had two complaints: "Undo sometimes eats my letters", and "Taking back a word takes seven keystrokes."

### Python
```python
class TangledGrid:
    """A crossword setter's grid as it grew over the years. "." is an empty square and "#" a black one."""

    def __init__(self, size):
        self.size, self.cells = size, [["."] * size for _ in range(size)]
        self.log, self.undoing = [], False

    def letter(self, row, column, letter):
        if self.cells[row][column] == "#":
            return
        if not self.undoing:
            self.log.append(("letter", row, column, self.cells[row][column]))
        self.cells[row][column] = letter

    def word(self, row, column, text):
        for i, letter in enumerate(text):
            if column + i < self.size:
                self.letter(row, column + i, letter)

    def black(self, row, column):
        """Black squares come in pairs, opposite each other through the middle of the grid."""
        opposite_row, opposite_column = self.size - 1 - row, self.size - 1 - column
        new = "." if self.cells[row][column] == "#" else "#"
        if not self.undoing:
            self.log.append(("black", row, column))
        self.cells[row][column] = new
        self.cells[opposite_row][opposite_column] = new

    def undo(self):
        if not self.log:
            return
        self.undoing = True
        kind, *rest = self.log.pop()
        if kind == "letter":
            self.letter(*rest)
        elif kind == "black":
            self.black(*rest)
        self.undoing = False

    def show(self):
        return "/".join("".join(line) for line in self.cells)
```

### TypeScript
```typescript
type LogEntry = ["letter", number, number, string] | ["black", number, number];

/** A crossword setter's grid as it grew over the years. "." is an empty square and "#" a black one. */
class TangledGrid {
  readonly size: number;
  readonly cells: string[][];
  readonly log: LogEntry[] = [];
  undoing = false;

  constructor(size: number) {
    this.size = size;
    this.cells = Array.from({ length: size }, () => Array<string>(size).fill("."));
  }

  letter(row: number, column: number, letter: string): void {
    if (this.cells[row][column] === "#") return;
    if (!this.undoing) this.log.push(["letter", row, column, this.cells[row][column]]);
    this.cells[row][column] = letter;
  }

  word(row: number, column: number, text: string): void {
    [...text].forEach((letter, i) => {
      if (column + i < this.size) this.letter(row, column + i, letter);
    });
  }

  /** Black squares come in pairs, opposite each other through the middle of the grid. */
  black(row: number, column: number): void {
    const added = this.cells[row][column] === "#" ? "." : "#";
    if (!this.undoing) this.log.push(["black", row, column]);
    this.cells[row][column] = added;
    this.cells[this.size - 1 - row][this.size - 1 - column] = added;
  }

  undo(): void {
    const entry = this.log.pop();
    if (entry === undefined) return;
    this.undoing = true;
    if (entry[0] === "letter") this.letter(entry[1], entry[2], entry[3]);
    else if (entry[0] === "black") this.black(entry[1], entry[2]);
    this.undoing = false;
  }

  show(): string {
    return this.cells.map((line) => line.join("")).join("/");
  }
}
```

This is what undo looks like when it was not planned. Each command writes down what kind of thing it was. Undo performs a command again, chosen by the kind, and a flag called `undoing` stops that command from writing itself down a second time. Every new command must take part in all three habits, or undo breaks quietly.

The first complaint is easy to provoke, once you know what to look for:

```text
word CAT at the top left       CAT..
black square over the A        C#T..
undo                           C.T..       the A is gone
```

Setting a black square is treated as its own opposite. That is right only if the square was empty.

### Before changing anything

You do not need to understand the old program to preserve what it does. Let it write down what it does. `sitting` plays an invented evening on a small grid, with commands chosen at random, and returns a picture after each of them. Two versions of the grid behave alike if the pictures are the same.

```python
def sitting(grid, seed, calls=60, kinds=("letter", "word", "black", "undo", "undo")):
    """An invented evening of work on a small grid. Returns a picture of the grid after every call."""
    rng, pictures = random.Random(seed), []
    for _ in range(calls):
        kind = rng.choice(kinds)
        row, column = rng.randrange(grid.size), rng.randrange(grid.size)
        text = "".join(rng.choices("ABC", k=3))
        if kind == "letter":
            grid.letter(row, column, text[0])
        elif kind == "word":
            grid.word(row, column, text)
        elif kind == "black":
            grid.black(row, column)
        else:
            grid.undo()
        pictures.append(grid.show())
    return pictures


def unlike(old, new, evenings=300, **settings):
    """On how many evenings the two grids show a different picture at some moment."""
    return sum(sitting(old(5), seed, **settings) != sitting(new(5), seed, **settings) for seed in range(evenings))
```

`unlike(TangledGrid, TangledGrid)` gives 0, as it must. Three hundred evenings of sixty commands take a moment on a laptop. The grid is 5 by 5 on purpose: on a small grid the commands collide all the time, and only collisions are interesting. The fault shows itself on 287 of 300 evenings there, and on only 150 of 300 when the grid is 15 by 15. A rarer fault could slip through a large grid altogether.

### First the fault, then the shape

There are two things to do, and they must not be done together. A repair changes behaviour. A refactoring must not. If both go into one step, then every difference that the pictures show has two possible causes. So the fault goes first, in the old style, as tangled as the rest:

```text
         if not self.undoing:
-            self.log.append(("black", row, column))
+            self.log.append(("black", row, column,
+                             self.cells[row][column], self.cells[opposite_row][opposite_column]))
         self.cells[row][column] = new
@@
         elif kind == "black":
-            self.black(*rest)
+            row, column, one, other = rest
+            self.cells[row][column] = one
+            self.cells[self.size - 1 - row][self.size - 1 - column] = other
```

Compared with the original, 287 of the 300 evenings now differ. That is expected, but look at one or two of them all the same, to be sure that they differ for the reason you think. An easy test for that: play the evenings without black squares. Then 0 of 300 differ. The setter can have this version today. If anything goes wrong with the larger change, she still has her letters.

### One door

The repaired entry shows the way. What it stores is not "a black square was set" but *which squares held what*. If every command stored that, undo would not need to know any kinds. So give the grid one method through which all changes pass, and let it do the writing down:

```text
def letter(self, row, column, letter):
    if self.cells[row][column] != "#":
        self._put([(row, column, letter)])

def black(self, row, column):
    new = "." if self.cells[row][column] == "#" else "#"
    self._put([(row, column, new), (self.size - 1 - row, self.size - 1 - column, new)])

def undo(self):
    if self.log:
        for row, column, old in self.log.pop():
            self.cells[row][column] = old

def _put(self, squares):
    """The only place that changes the grid."""
    self.log.append([(row, column, self.cells[row][column]) for row, column, _ in squares])
    for row, column, value in squares:
        self.cells[row][column] = value
```

The kinds are gone, and so is the flag. Undo no longer performs commands, so there is nothing left to be stopped from recording itself. Against the repaired version, 0 of 300 evenings differ. This is the refactoring proper, and it is the step for which the pictures were made.

![Two shapes of the same program: before, each command writes the cells and the log itself and undo calls the commands again; after, all commands go through one method that writes both, and undo touches only the log and the cells](10-crossword.svg)
<p align="center">Figure 14: with one door, a new command cannot forget to write itself down</p>

### A word is one step

Now the second complaint. `word` calls `letter` for each letter and so makes one step each. With the door in place, it can collect its squares and hand them over together:

```text
def word(self, row, column, text):
    squares = [(row, column + i, letter) for i, letter in enumerate(text)
               if column + i < self.size and self.cells[row][column + i] != "#"]
    if squares:
        self._put(squares)
```

This one changes behaviour on purpose, so the pictures must differ: on 299 of 300 evenings they do. On evenings without words, 0 differ. Say in advance which evenings should change and which should not, and a planned change can be tested as strictly as a refactoring.

### Handing over to the history

What is left of the log is a list of steps with an undo and no redo, no limit and no unsaved dot. All of that exists. `History` from version two never looked at what its actions act on, so it can look after a grid.

### Python
```python
@dataclass(frozen=True)
class Squares:
    """One change to the grid: which squares, what was in them, and what is in them now."""
    changes: tuple  # (row, column, old, new)

    def apply(self, rows):
        return self._put(rows, [(row, column, new) for row, column, _, new in self.changes])

    def reverse(self, rows):
        return self._put(rows, [(row, column, old) for row, column, old, _ in reversed(self.changes)])

    @staticmethod
    def _put(rows, squares):
        rows = list(rows)
        for row, column, value in squares:
            rows[row] = rows[row][:column] + value + rows[row][column + 1:]
        return tuple(rows)


class CrosswordGrid:
    """The same grid. The commands say which squares change; the history does the rest."""

    def __init__(self, size):
        self.size, self.rows = size, ("." * size,) * size
        self.history = History()

    def letter(self, row, column, letter):
        self.word(row, column, letter)

    def word(self, row, column, text):
        self._put([(row, column + i, letter) for i, letter in enumerate(text)
                   if column + i < self.size and self.rows[row][column + i] != "#"])

    def black(self, row, column):
        new = "." if self.rows[row][column] == "#" else "#"
        pair = {(row, column), (self.size - 1 - row, self.size - 1 - column)}
        self._put([(r, c, new) for r, c in sorted(pair)])

    def undo(self):
        self.rows = self.history.undo(self.rows)

    def redo(self):
        self.rows = self.history.redo(self.rows)

    def show(self):
        return "/".join(self.rows)

    def _put(self, squares):
        """The only place that changes the grid."""
        action = Squares(tuple((r, c, self.rows[r][c], new) for r, c, new in squares))
        if squares:
            self.rows = action.apply(self.rows)
            self.history.record(action, now=0)
```

### TypeScript
```typescript
type Square = readonly [row: number, column: number, value: string];
type Rows = readonly string[];

const withSquares = (rows: Rows, squares: readonly Square[]): Rows =>
  squares.reduce((current, [row, column, value]) =>
    current.with(row, current[row].slice(0, column) + value + current[row].slice(column + 1)), rows);

/** The same grid. The commands say which squares change; the history does the rest. */
class CrosswordGrid {
  readonly size: number;
  readonly history = new History<Rows>();
  rows: Rows;

  constructor(size: number) {
    this.size = size;
    this.rows = Array<string>(size).fill(".".repeat(size));
  }

  letter(row: number, column: number, letter: string): void {
    this.word(row, column, letter);
  }

  word(row: number, column: number, text: string): void {
    this.put([...text].map((letter, i): Square => [row, column + i, letter])
      .filter(([r, c]) => c < this.size && this.rows[r][c] !== "#"));
  }

  black(row: number, column: number): void {
    const added = this.rows[row][column] === "#" ? "." : "#";
    this.put([[row, column, added], [this.size - 1 - row, this.size - 1 - column, added]]);
  }

  undo(): void {
    this.rows = this.history.undo(this.rows);
  }

  redo(): void {
    this.rows = this.history.redo(this.rows);
  }

  show(): string {
    return this.rows.join("/");
  }

  /** The only place that changes the grid. */
  private put(squares: readonly Square[]): void {
    if (squares.length === 0) return;
    const old = squares.map(([row, column]): Square => [row, column, this.rows[row][column]]);
    this.history.record({ apply: (rows) => withSquares(rows, squares), reverse: (rows) => withSquares(rows, old) }, 0);
    this.rows = withSquares(this.rows, squares);
  }
}
```

`Squares` is to the grid what `Edit` is to the script: a frozen value that knows the old and the new. A new command, such as emptying the whole grid, is now a list of squares and nothing else.

One detail in `black` needs care: the square in the very middle is its own opposite. The Python version makes a set of the pair, so the middle square appears once. The TypeScript version lets it appear twice, both times with the old value from before the change, and writing the same old value twice does no harm. The same thing done carelessly, by reading the old value just before each write, would remember a black square as the old value of itself. That is the "same twice" case of the next section in another dress.

| Step | Evenings that differ from the step before | Behaviour |
| --- | --- | --- |
| 1 letters under black squares come back | 287 of 300 | changed on purpose |
| 2 one door | 0 of 300 | the same |
| 3 a word is one step | 299 of 300, and 0 of 300 without words | changed on purpose |
| 4 handed to `History` | 0 of 300 | the same, and redo is new |

Four small steps, each of which can be given to the setter, and after each of which you can stop.

## A clinic for broken histories

Each of these programs has been written by somebody who understood undo. For each there is a very small input that shows the fault. Cover the explanation and try to find it first.

### The first undo works and the second brings it back

```text
class Notes:
    def __init__(self):
        self.text, self.past = "", []

    def set_text(self, text):        # called by the text box whenever its text changes
        self.past.append(self.text)
        self.text = text

    def undo(self):
        if self.past:
            self.set_text(self.past.pop())
```

Set the text to `a`, then to `ab`, and press undo four times: `a`, `ab`, `a`, `ab`. The undo goes through the same entrance as a change made by a person, so it is recorded like one. This happens most often when a text box announces every change, including those that your program makes. The cure is a second entrance: undo sets the text without recording. A flag `undoing` works too, until something is announced a little later, after the flag has been cleared.

### The copy that changed

```text
class Seating:
    def __init__(self, rows):
        self.rows, self.past = rows, []

    def seat(self, row, column, name):
        self.past.append(list(self.rows))     # a copy, to be safe
        self.rows[row][column] = name

    def undo(self):
        self.rows = self.past.pop()
```

Seat Ada in an empty row of two and press undo. She is still sitting there. `list(self.rows)` copies the outer list only, and both copies contain the *same* inner lists. The assignment writes into the past as well. `copy.deepcopy` cures it, or `structuredClone` in TypeScript. The better cure is to store values that cannot be altered, such as tuples and strings, or `readonly` arrays that are replaced and never written to. Then nobody has to remember to copy.

### The first undo does nothing

```text
class Slides:
    def __init__(self, first, limit=3):
        self.states, self.at, self.limit = [first], 0, limit

    def change(self, state):
        self.states[self.at + 1:] = [state]
        self.at += 1
        if len(self.states) > self.limit:
            self.states.pop(0)

    def undo(self):
        self.at = max(0, self.at - 1)
        return self.states[self.at]
```

One list and an index instead of two stacks. Make three changes. The fourth state pushes the first one out, and every state moves one place to the left, but `at` stays where it was and now points behind the end. The first undo arrives at the state that is already on the screen. With a fourth change, the first undo raises an error. It takes one more line, `self.at -= 1`, next to the `pop`. The fault appears only when the limit is reached, and nobody makes 500 changes while testing by hand. Test limits with a limit of three.

### The redo that knows nobody

```text
class AddPart:
    def __init__(self, title):
        self.title = title

    def apply(self, cast):
        self.id = next(numbers)               # every part has a number of its own
        return {**cast, self.id: self.title}

    def reverse(self, cast):
        return {number: title for number, title in cast.items() if number != self.id}
```

Add the part of the Nurse; she gets number 1. Rename part 1 to Maid. Undo both. Now redo the first: the part is there again, and it has number 2. Redo the second, and it asks for part 1 and fails. Undo and redo of a *single* action pass every test here. Only the two together show that `apply` does not do the same thing twice. Whatever an action draws from outside, such as a number, the date or a random choice, must be drawn once, when the action is made, and kept.

### One undo takes back the afternoon

```text
class Steps:
    def __init__(self):
        self.done, self.open = [], None

    def begin(self):
        self.open = []

    def record(self, action):
        if self.open is None:
            self.done.append([action])
        else:
            self.open.append(action)

    def end(self):
        self.done.append(self.open)
        self.open = None
```

`begin` and `end` make one step of many actions, and all is well until something fails between them. Then `end` is never called. From that moment every action goes into the open group. The menu offers undo for things that happened before the failure only, and if a later command calls `end`, a whole afternoon becomes one step. In Python, make the pair a `with` block that closes in any case, and in TypeScript use `try` and `finally`. Or avoid the pair altogether, as the listings in this chapter do: build the complete step first, then record it with one call.

### The letter that was there twice

```text
cut = Delete(0, 1)
both = Batch([cut, cut])
both.apply("abc")          c
both.reverse("c")          bbc
```

To cut two letters, somebody put the same `Delete` into the batch twice. It removes `a`, remembers it, then removes `b` and remembers that *instead*. Going back, it puts in `b` twice. The object had one place for its memory and was used two times. `Edit` has no memory that changes, and using one twice is refused, since the second time the letter at position 0 is not the one it expects.

### What the six have in common

Three of them lose information: the copy that was no copy, the memory that was overwritten, the number that was drawn again. The other three lose *count* of where they are. No amount of clicking finds either kind reliably, because each needs two or three particular things in a row. The random tests at the end of this chapter are made for both kinds. They need a small limit, a small text and plenty of redos to be of use.

## When undo is too much

A theatre also has a form for its heating: four rooms, a temperature for each, and a switch for the weekend. Somebody had read the first half of this chapter, and built it with `SetTemperature`, `ToggleWeekend`, a `Batch` for "all rooms the same", a history with a limit, and two buttons with bent arrows. It worked. Then came a colleague's review, and it was short: "Who presses these?"

Nobody did. People change one number, look at it, and press Save, or they close the window. What they need can be written down in full:

```text
before = dict(form)         when the window opens
form = dict(before)         when somebody presses "Discard changes"
```

Undo is worth its price where people *try things out*, where a change is large compared with the effort of making it, or where a slip destroys what somebody has made. A form with five fields has none of these. Its state fits on one line, and one step back is all the steps there are.

In between lie some cheaper relatives of undo that are often all that is wanted:

| What people do | What serves them | What it costs |
| --- | --- | --- |
| Fill in a short form | a button that discards everything since the window was opened | one copy |
| Delete a file or a message | a bin that is emptied after a month | a column `deleted_at`, and care in every query that must not show such rows |
| Close, archive or hide something | a short message with "Undo" that stays for a while | one opposite command |
| Change a setting that acts at once | "Keep this setting? Going back in 15 seconds" | one copy and a clock |
| Write a long text, draw, arrange | undo and redo | this chapter |

The fourth row deserves a second look, because it turns the question round. When the change may leave somebody unable to see or press anything, as a wrong screen resolution does, they cannot press undo either. So the program goes back by itself *unless* they say that all is well.

The bin is the one that is most often built too late. It undoes the act that people regret most, days after it, when any undo history has long been closed. If you have time for only one thing from this chapter in a program that keeps other people's records, build the bin.

What should make you change your mind about the heating form? The day when somebody arranges a whole week in it by dragging bars on a calendar. Then there are many small changes that build on each other, and the form has become an editor. A list of copies will do as its history, since the state is one small value. Until then, two lines are the better design.

## What the person sees

Everything so far happened behind the screen. A history can be right in every step and still leave people unsure of what it did. These are decisions about the screen, and they are cheap if the design has kept the information.

**Say what will happen, and what has happened.** The menu names the step: "Undo rename". After the undo, a line at the edge says "Undone: rename, 2 places". This line is not decoration for somebody who works with a screen reader, because the changed text is somewhere that they are not reading at the moment. Put the line in an area that the reader announces, and keep it short enough to be heard to the end.

**Go there.** The cursor in the step's pins brings the screen to the change. If the change is long, show its beginning. If the change concerns a panel that is closed, open the panel or name it.

**Mind the key that is held down.** A key that repeats can undo twenty steps in a second. That is useful, and people overshoot, so redo has to be just as quick. Then comes the most painful loss that is left in this design. Somebody goes back thirty steps to look at an old wording, touches the space bar by accident, and thirty steps are gone, because a new change empties the redo stack. The rule is right. Those steps no longer fit the text with the space in it. But undo the space, and the text is once more exactly the one to which they belonged. A drawer that keeps the last redo stack thrown away can hand it back at that moment. Exercise 7 builds it in a dozen lines.

**Decide who gets the key.** A text box in a browser comes with an undo of its own, which knows nothing about your cues and your renames. If both listen, one key press takes back two different things. The browser announces its own undo beforehand, as a `beforeinput` event whose type is `historyUndo` or `historyRedo`. The draft of the standard lets a page cancel both, and then your history does the work. That also covers people who choose Undo from a menu with the mouse. While a small window is open on top, with a search box in it, the key belongs to the search box.

**Do not undo what is not a change.** Scrolling, selecting, opening a panel and zooming should not become steps. If they do, people press undo five times and see their view jump about, and the sentence they regret is still there. The opposite mistake is rarer: deleting forty lines needs a visible step even if it was done with one key.

**Do not ask.** "Do you really want to undo?" is a question about something that can itself be taken back, by redo. It costs a click each time and prevents nothing. The one exception is the undo of a very large change that others can see, as with the word cards.

## If a library does the work

You will often use an editing component and not write one. Its history then makes the same decisions as this chapter, and the documentation tells you which. Two widely used ones, as documented at the time of writing:

| Question | ProseMirror's history plugin | The undo manager of Yjs |
| --- | --- | --- |
| How many steps are kept? | 100 unless you set `depth` | its page names no limit |
| When does a new step begin? | after a pause of 500 ms, or when the change is not next to the last one | changes within `captureTimeout`, 500 ms, are put together |
| Whose changes does undo take back? | all, except those marked as not belonging to the history, such as a colleague's; these are kept, and the older steps are adjusted to them | those whose origin is in `trackedOrigins` |

The numbers can change with the next release, so look them up. The questions stay. Before you choose a component, find out these things, by reading or by trying:

1. Type a word, delete a letter, undo twice. Does the letter stay behind?
2. Change the text from your program, as a rename would. Is that a step? Can you give it a name, and join several of them into one?
3. Load a different document into the same component. Does undo bring back the old one? This is a common surprise, and there is usually a way to clear the history, or to load without recording.
4. Can the history be saved and read back? If so, does it notice that the text has been changed in between?
5. Can you ask whether anything is unsaved, by comparing with a remembered moment, or do you only hear that something has changed?
6. Can your own data, such as cues, take part in a step?

An hour with these six is well spent. If the answer to the last one is no, you will end up with two histories, and "One history or two?" tells you what follows from that.

## Alternatives and edge cases

Four designs that were rejected for the first version, with what the later versions have to say about them:

| Design | How it works | Why not at first | Later |
| --- | --- | --- | --- |
| Actions that return their inverse | `apply` returns the new text and a new action that undoes it, so no action stores anything | the version with a stored field is easier to read | `Edit` goes one further: the inverse can be had without applying anything |
| Closures instead of classes | the TypeScript `insert` and `remove` | not rejected: they are compact, and version one uses them | a closure cannot be saved, compared or inspected, so version three leaves them behind |
| An undo tree | keep every branch instead of clearing redo | a script version has no face, and people get lost | right for the window, where a version can be recognised at a glance |
| One stack and an index | a single list and a position that moves back and forth | the same thing as two stacks; slightly harder to read | the clinic shows how the index goes wrong |

And the small cases that a reviewer will try:

| Case | What happens | Why |
| --- | --- | --- |
| Undo with nothing done | Nothing; `can_undo` is false, so the menu is greyed out | The two stacks make empty cases trivial |
| Deleting past the end | Removes what is there; undo puts back exactly that | `Delete` records what it removed when applied |
| Inserting past the end | The old `Insert` puts the text at the end and cannot take it back; `Edit` refuses | Only `Edit` checks what it finds |
| Replace that finds nothing | No step is recorded | An undo that does nothing confuses people |
| Rename that finds nothing, after an undo | No step, and redo is still possible | `add` returns before it clears anything |
| Empty search text | Refused | It would match everywhere |
| Typing straight after a save | A new step starts | Otherwise the dot would lie |
| The 501st step | The oldest is dropped and becomes the floor | Memory stays bounded and the dot stays honest |
| One change larger than the room | It is kept, and all older ones go | The largest change is the one most likely to be regretted |
| A `reverse` that raises | Text and stacks are unchanged | New text is worked out before stacks move |

Two failures are easy to miss. **Positions in different units.** If the screen reports a cursor position in UTF-16 units and the actions slice in code points, an undo near an emoji removes half a character. You notice it as stray replacement symbols, a question mark in a diamond, after undo; you prevent it by using one unit everywhere and putting emoji in the random tests. **An action applied to the wrong document.** `replace_every` finds positions in the text it is given; if that text is stale, perhaps because an autosave changed it in between, the positions are wrong. Here `Edit` helps, because it raises if the document disagrees with what it expects. The history's check-before-change order then turns the bug into an error instead of a corrupted script.

## How to test the design

Undo has a property that is ideal for random testing. Apply a hundred random actions, undo them all, and the document must equal the original. Redo them all, and it must equal the final version. A loop of ten lines finds more mistakes here than an afternoon of clicking.

### Python
```python
import random


def round_trip_holds(seed, steps=200):
    """Random edits; undoing everything must restore the start, redoing it the end."""
    rng = random.Random(seed)
    editor = ScriptEditor("Enter Nurse.", History(limit=steps))
    start = editor.text
    for i in range(steps):
        at, pick = rng.randint(0, len(editor.text)), rng.random()
        if pick < 0.6:
            editor.type_text(at, rng.choice("ab "), now=i * 0.4)
        elif pick < 0.9:
            editor.delete(at, rng.randint(1, 3), now=i * 0.4)
        else:
            editor.replace_all(rng.choice("ab"), rng.choice(["", "xyz"]), now=i * 0.4)
    end = editor.text
    while editor.history.can_undo:
        editor.undo()
    undone_all = editor.text == start
    while editor.history.can_redo:
        editor.redo()
    return undone_all and editor.text == end
```

### TypeScript
```typescript
/** Random edits; undoing everything must restore the start, redoing it the end. */
function roundTripHolds(seed: number, steps = 200): boolean {
  let state = seed % 2147483646 + 1;
  const next = (n: number): number => {
    state = (state * 48271) % 2147483647;
    return state % n;
  };
  const editor = new ScriptEditor("Enter Nurse.", new History(steps));
  const start = editor.text;
  for (let i = 0; i < steps; i++) {
    const at = next(editor.text.length + 1), pick = next(10);
    if (pick < 6) editor.typeText(at, "ab "[next(3)], i * 0.4);
    else if (pick < 9) editor.delete(at, 1 + next(3), i * 0.4);
    else editor.replaceAll("ab"[next(2)], ["", "xyz"][next(2)], i * 0.4);
  }
  const end = editor.text;
  while (editor.history.canUndo) editor.undo();
  const undoneAll = editor.text === start;
  while (editor.history.canRedo) editor.redo();
  return undoneAll && editor.text === end;
}
```

`round_trip_holds` uses every kind of change, including replaces that find nothing and deletes past the end. Run it for a few hundred seeds.

Three behaviours need tests of their own, with exact times passed in. Grouping: thirteen characters at 0.2-second intervals make two steps, and a pause of two seconds splits a word. The saved mark: both traps above, as named tests, because they are exactly the bugs a later tidy-up would bring back. And the limit: with a limit of two, three changes and two undos, the dot must be on, and the text must still contain the first change.

### Promises that hold after every command

The round trip looks only at the two ends. If redo puts back a wrong step and a later one happens to cover it, the ends still match. For the prompt book you can ask for more, because its steps have numbers. After *each* command, three things must be true:

- a step number always stands for the same text;
- when the dot is off, the text is the one that was saved last;
- an undo or a redo that says it did something has changed something.

The first of these is the strongest. It needs no second implementation to compare with, only a dictionary from numbers to texts.

### Python
```python
def broken_promise(commands, make_book):
    """Plays commands such as ("type_text", "a") or ("undo",), half a second apart. Returns what goes wrong, or None."""
    book = make_book()
    texts, saved = {book.timeline.here: book.text}, book.text
    for i, (name, *given) in enumerate(commands):
        before, clock = book.text, {} if name in ("click", "save", "undo", "redo") else {"now": i / 2}
        result = getattr(book, name)(*given, **clock)
        if name == "save":
            saved = book.text
        if texts.setdefault(book.timeline.here, book.text) != book.text:
            return f"step {book.timeline.here} stands for two texts"
        if not book.timeline.unsaved and book.text != saved:
            return "the dot is off, but this text was never saved"
        if name in ("undo", "redo") and result and book.text == before:
            return f"{name} changed nothing"
    return None


def some_commands(seed, count=200):
    rng = random.Random(seed)
    makers = [lambda: ("type_text", rng.choice("ab ")), lambda: ("click", rng.randint(0, 9)), lambda: ("backspace",),
              lambda: ("cut", rng.randint(0, 5), rng.randint(1, 3)), lambda: ("rename", "a", "bb"),
              lambda: ("save",), lambda: ("undo",), lambda: ("redo",)]
    return [rng.choices(makers, weights=(8, 1, 2, 1, 1, 1, 4, 2))[0]() for _ in range(count)]


def shortest(commands, fails):
    """Leaves commands out, large pieces first, for as long as what remains still fails."""
    size = len(commands) // 2
    while size > 0:
        length, start = len(commands), 0
        while start < len(commands):
            fewer = commands[:start] + commands[start + size:]
            if fails(fewer):
                commands = fewer
            else:
                start += size
        if len(commands) == length:
            size //= 2
    return commands


class CountedSave(Timeline):
    """Broken on purpose: it remembers how many steps there were at the save, and not which was the newest."""
    count = 0

    def mark_saved(self):
        self.count = len(self.done)

    @property
    def unsaved(self):
        return len(self.done) != self.count
```

### TypeScript
```typescript
type Command =
  | readonly ["typeText", string] | readonly ["click", number] | readonly ["backspace"] | readonly ["cut", number, number]
  | readonly ["rename", string, string] | readonly ["save"] | readonly ["undo"] | readonly ["redo"];

function carryOut(book: PromptBook, command: Command, now: number): unknown {
  switch (command[0]) {
    case "typeText": return book.typeText(command[1], now);
    case "click": return book.click(command[1]);
    case "backspace": return book.backspace(now);
    case "cut": return book.cut(command[1], command[2], now);
    case "rename": return book.rename(command[1], command[2], now);
    case "save": return book.save();
    case "undo": return book.undo();
    case "redo": return book.redo();
  }
}

/** Plays commands half a second apart. Returns what goes wrong, or null. */
function brokenPromise(commands: readonly Command[], makeBook: () => PromptBook): string | null {
  const book = makeBook();
  const texts = new Map([[book.timeline.here, book.text]]);
  let saved = book.text;
  for (const [i, command] of commands.entries()) {
    const before = book.text;
    const result = carryOut(book, command, i / 2);
    if (command[0] === "save") saved = book.text;
    const here = book.timeline.here;
    if (!texts.has(here)) texts.set(here, book.text);
    if (texts.get(here) !== book.text) return `step ${here} stands for two texts`;
    if (!book.timeline.unsaved && book.text !== saved) return "the dot is off, but this text was never saved";
    if ((command[0] === "undo" || command[0] === "redo") && result === true && book.text === before) return `${command[0]} changed nothing`;
  }
  return null;
}

/** Leaves commands out, large pieces first, for as long as what remains still fails. */
function shortest<T>(commands: readonly T[], fails: (fewer: readonly T[]) => boolean): readonly T[] {
  for (let size = Math.floor(commands.length / 2); size > 0;) {
    const length = commands.length;
    for (let start = 0; start < commands.length;) {
      const fewer = [...commands.slice(0, start), ...commands.slice(start + size)];
      if (fails(fewer)) commands = fewer;
      else start += size;
    }
    if (commands.length === length) size = Math.floor(size / 2);
  }
  return commands;
}

/** Broken on purpose: it remembers how many steps there were at the save, and not which was the newest. */
class CountedSave extends Timeline {
  private count = 0;

  override markSaved(): void {
    this.count = this.done.length;
  }

  override get unsaved(): boolean {
    return this.done.length !== this.count;
  }
}
```

A healthy `PromptBook` keeps the three promises in 300 random sessions of 200 commands each. Now put in a timeline with a fault, `CountedSave`, which remembers *how many* steps there were at the save. That is the first trap from the section on the history. 296 of the 300 sessions find it. (The Python listing has the generator, `some_commands`; the TypeScript one is the same idea with another source of chance, and is left to you.)

### Make the failure small

A session of 200 commands that fails tells you that there is a fault. It does not tell you where. So let the machine cut it down. `shortest` leaves out the first half of the commands and plays the rest. If the promise is still broken, the half was not needed. If not, it goes back in and the second half is tried, then quarters, and so on down to single commands.

![Bars for 200, 100, 50, 25, 13, 12, 6 and 3 commands that still fail; the last three are: type a, save, type b](10-shrink.svg)
<p align="center">Figure 15: twenty-two replays turn two hundred commands into three</p>

```text
type "a"
save
type "b"            the dot is off, but this text was never saved
```

Two hundred commands have become three, after 22 replays. Now anybody can see what is wrong. The `b` joined the step of the `a`, so there is still one step, the count is the same as at the save, and the dot says that all is well.

This works only because a session is a list of plain commands that can be played again from the start, with the time taken from the position in the list. If the test had called the clock, the shorter session might behave differently for reasons of its own. It is the same condition as for the journal and for `Checkpoints`: whatever is to be performed twice must not depend on anything outside.

Is your random test any good? Ask it to find a fault that you know. Break the timeline on purpose, once for each promise, and see whether the sessions notice. If they do not, the usual reasons are a text that is too long, a limit that is never reached, or commands so evenly mixed that no redo ever finds anything to do. `some_commands` types often, uses two letters and a blank, and undoes half as often as it types. These weights were found by looking at what the sessions did, and yours will be different.

### What a person still has to try

Some faults are invisible to a program that compares texts. Set half an hour aside, take a long script, and go through this list with the real editor:

- Hold the undo key down for three seconds, then the redo key. Does the screen keep up, and does the script come back?
- Undo something that happened forty pages away. Does the screen go there, and can you *see* what has changed?
- Read only the menu. Would you know what the next undo does?
- Type a name with an accent and an emoji, and delete both with backspace. Then undo.
- Press undo with the cursor in the search box.
- Rename a character with two hundred lines, and undo it with a screen reader running. What do you hear?
- Paste a very long text, undo, and go on typing. Does anything stutter?
- Close the program in the middle of a word, by force. Open it again.
- Give it to somebody who has never seen it, ask them to change a page and then put it back as it was. Say nothing, and watch which keys they try.

The last one finds the most. People reach for undo in places where nobody has thought of it, such as after dragging a panel to another side, and what they expect there is worth knowing before you decide what counts as a change.

### A bug report that can be performed

"Sometimes the letters after an undo are in the wrong place. We can't make it happen twice." That sentence stood at the beginning of version three. With version four in place, there is a better answer than to go and look. The journal contains everything that was done since the last save, letter for letter. Send it along with the complaint, and it can be performed at your desk as often as you like.

It can also be cut down. A journal is a list of plain commands like the ones in the test. `reopen` a shorter journal, ask whether it still shows the fault, and hand that question to `shortest`. A fault from the rehearsal room becomes four lines in a named test. Two cautions belong to it. The events in the journal are the *results* of commands, with positions already worked out. If you leave one out of the middle, a later one may no longer fit, and `Edit` will refuse it. For the search, count a refused journal as "does not show the fault". And the journal contains the script, with all that was deleted from it. Ask before it is sent, say what is in it, and delete it when the fault is found.

For the shared designs, there are two more promises. All laptops show the same text once they have seen the same log, whatever way round they went. And when everybody has undone everything, the opening text is back. Version nine keeps both. Version eight keeps the first and breaks the second, which this chapter knows only because it was tried.

## Python and TypeScript, where they differ

Most listings correspond line by line. In five places the languages lead to different programs.

**What a position counts.** In Python, one simple emoji is one character; in JavaScript it is two units, and a slice can cut between them. Neither is what a person calls a letter. A family emoji or a letter with a separate accent consists of several code points, and backspace should take all of it. JavaScript offers `Intl.Segmenter` to find the borders. Python's standard library has `unicodedata.iter_graphemes` for it since version 3.15, and nothing before that. For this chapter's history it does not matter where the borders are. An `Edit` puts back exactly what it took out, whole letters or halves. It matters in `backspace`, which decides what to take.

**What cannot be changed.** Python's `@dataclass(frozen=True)` refuses an assignment while the program runs. TypeScript's `readonly` is checked by the compiler and gone afterwards, so a library written in plain JavaScript can write to an `Edit` without a word. Neither goes deep: a frozen object that holds a list holds a list that can be changed. That is why the steps keep tuples of edits, or readonly arrays.

**Comparing values.** Two equal dataclasses are `==` in Python, and `design == self.design` compares tuples of strings from left to right. In TypeScript `===` asks whether two arrays are the *same* array, so the sketchbook joins the rows before it compares. The mistake is silent: `draw` would store a new sketch for each click that changes nothing.

**Two things at once.** `SendTray` needs a lock in Python, where the clock may tick on another thread. In TypeScript it needs the guard `busy`, because every `await` lets others in. The dangerous places are easier to see there, since each one is marked with the word.

**What survives JSON.** Tuples come back as lists in Python, so `reopen` rebuilds them. In TypeScript, the objects that come back have the right fields and none of the methods, and `new Edit(...)` has to be called again. Forget it, and the error comes much later, at the first undo after a restart. And in both languages `NaN`, dates and maps need care, which is a good reason to keep events down to strings, whole numbers and lists.

## Extensions an interviewer might ask for

The three classic ones, saving the history, a second kind of document and a second person, are versions four, six and eight. These come next.

**"Show the history as a list, and let me click on a moment."** The steps have labels and numbers already. Going to a moment means undoing or redoing until that number is the newest, which exercise 6 builds. Show the undone steps too, in grey, below the present one. For five hundred steps, group the list by saves, since those are the moments that people remember.

**"Undo this one, but keep what I did afterwards."** Taking one step out of the middle is the problem of version eight with only one person. Turn the edits of the step round and carry them across everything after them with `crossed`, then record the result as a new step called "undo rename". It can fail to mean anything: whoever renames the Nurse, then rewrites the sentence, and then takes back the rename will get a part of it or nothing. So show the effect before you do it.

**"Let me record a few commands and use them again."** The events of version four are a recording. But they contain positions, and "cut twenty characters at 11" is of little use elsewhere. Record what the person asked for, "delete to the end of the sentence", and not what it did. Undo needs the second, a macro the first. When it is played back, the whole macro is one step, for which exercise 5 has a function.

**"Keep more history on disk than in memory."** The journal has everything since the last save. Keep the old journals, one for each save, and the steps that fall off the end of memory can be read again. Then think of the director's note about Ruth, and decide how long.

**"Undo for the whole team: put the script back to how it was on Monday."** That is not undo but a version. Store a copy of the script for each day, let people look at Monday's beside today's, and restore it as a *new* change by whoever pressed the button, so that this can be undone as well.

## Mock interview: the coughs in the recordings

An interview of three quarters of an hour. The candidate has written the classic design before and does not start from it.

**Interviewer:** An archive collects interviews with old people, about ninety minutes each. Volunteers cut out coughs, telephone calls and long pauses. Design undo for the program they use.

**Candidate:** What is a recording, in numbers? I'd like to know how large the thing is that we're changing.

**Interviewer:** You tell me. Two channels, 44,100 samples a second, two bytes each.

**Candidate:** Ninety minutes are 5,400 seconds. Times 44,100, times two bytes, times two channels, that's a little over 950 million bytes. So I won't keep copies of the recording. How many cuts does a volunteer make?

**Interviewer:** A few hundred in an interview.

**Candidate:** And is it only cutting?

**Interviewer:** Cutting, and making quiet passages louder. There's also a filter against hum, which takes about half a minute to run over the whole recording.

**Candidate:** May the original file be changed?

**Interviewer:** Never. It's an archive.

**Candidate:** That helps a lot. Then the thing they're editing isn't sound at all. It's a list that says which pieces of the original to play. At the start there's one piece, from zero to the end. To cut out a cough, replace a piece by two:

```text
def cut(pieces, start, stop):
    """Pieces are (from, to) in the original, in samples. Takes out what lies between start and stop."""
    left = []
    for a, b in pieces:
        left += [(a, min(b, start)), (max(a, stop), b)]
    return tuple((a, b) for a, b in left if a < b)
```

**Interviewer:** `start` and `stop` are places in the original?

**Candidate:** Yes. The screen has to translate, because the volunteer clicks in what is left after earlier cuts. That's one function. But inside the program I want every place to be a place in the original.

**Interviewer:** Why?

**Candidate:** Because those never move. If the transcript says that the word "harbour" is at sample 185 million, that stays true, whatever anybody cuts out in front of it.

![A bar for the untouched original with two crossed-out pieces, and three lists of pieces below it, one for each version; the word harbour keeps its place in the original in all of them](10-pieces.svg)
<p align="center">Figure 16: the sound stays where it is; what is edited, copied and undone is a short list</p>

**Interviewer:** So, undo.

**Candidate:** Now the state is small. After 300 cuts it's at most 301 pieces of two numbers each. If I keep the whole list after every cut, that's about 45,000 pairs for the evening. So I'd keep copies, and write no reverses at all. Undo shows the list before.

**Interviewer:** You said you wouldn't keep copies.

**Candidate:** Not of the sound. Of the list, yes.

**Interviewer:** Fine. Louder passages?

**Candidate:** Each piece gets a third value, how much louder. Making a passage louder splits pieces at its ends and sets that value. It's applied while playing, so it's undone by the same copy.

**Interviewer:** And the filter against hum? You can't do that while playing.

**Candidate:** No. The filter reads the original and writes a *new* file, which takes its half-minute. Then the pieces need to say which file they come from. After the filter, the list has the same pieces but with the other file. Undo goes back to the list that names the first file. That takes no time, and redo takes none either, because the filtered file is still there.

**Interviewer:** When do you delete it?

**Candidate:** When no list in the history names it any more. That's when it falls off the end of the history, or after an undo and a new change, when the redo part is thrown away. I'd delete at the moment when the program closes, not at once. A file that is deleted too late costs disk space. One that is deleted too early costs somebody their undo.

**Interviewer:** The filter runs for half a minute. The volunteer presses undo during it.

**Candidate:** Then it hasn't changed the list yet, so there's no step to undo. I'd let undo cancel the filter. Hmm, wait. She may have made cuts while it was running.

**Interviewer:** She may.

**Candidate:** Then the filter mustn't write an old list back when it finishes. It should produce the file, and then a normal change is made to the list as it is *at that moment*: every piece from file one now comes from file two. The places are the same in both files, so her cuts stay as they are. And undo during the filter means her last cut, as always. Cancelling the filter is a button next to its progress bar.

**Interviewer:** Good. What would you test?

**Candidate:** That cutting never makes a sound longer or changes the order. That cutting the same thing twice does nothing the second time. A cut over several pieces, one that starts at zero, and one over everything, which leaves an empty list. Then random cuts and undos, and after each of them the list must equal the one that the test had written down for that moment.

**Interviewer:** And if two volunteers work on the same interview?

**Candidate:** Cuts are places in the original, so two sets of cuts can be put together in any order. What each of them does would be kept as a change that is on or off, and the pieces worked out from those that are on. But I'd first ask whether they really want that, or whether one of them takes the first half.

This went well, and the reason is visible in the first five minutes. The candidate asked how large the thing was and whether the original may change, and by then the design was nearly done. When the interviewer said "you said you wouldn't keep copies", the answer was a distinction and not a retreat. The one hesitation, about cuts made while the filter runs, was thought through aloud and ended in a rule: a long job must not bring back a state that it read at its beginning.

What a listener might have missed is the price. If the archive one day wants a real, edited file, it has to be written out, piece by piece. The candidate could have said so without being asked.

## Mock interview: the water polo table

This one starts badly.

**Interviewer:** At a water polo match somebody sits at a table with a tablet and records what happens: goals, fouls, time-outs. The score on the wall comes from that. Design undo for wrong entries.

**Candidate:** I'd use the command pattern. Each entry is a command with `execute` and `undo`, and there's a stack. `AddGoal` adds one to the score, its undo takes one away.

**Interviewer:** Go on.

**Candidate:** There's a second stack for redo. A new command clears it. I'd limit the stack to, say, a hundred.

**Interviewer:** The referee comes to the table and says: that goal a minute ago was by blue, not by white. Since then you've recorded a foul and another goal.

**Candidate:** Then they press undo three times, correct the goal and enter the other two again.

**Interviewer:** While the match is running?

**Candidate:** ... No. That's terrible. They'd be a minute behind, and the wall would show nonsense in between. Also, what about the time? Each entry has the time on the match clock. If the clock is part of the state... I was about to say that undo puts the clock back, but the players are still swimming.

(The candidate has just found both faults of the first design without help. What matters now is whether they patch it or let it go.)

**Candidate:** May I start again? I took undo from a text editor. There, the last thing is the one that's wrong. Here, the wrong one can be anywhere, everything after it is right, and the world doesn't stop. Let me ask what I should have asked first. Who enters things, one person?

**Interviewer:** One person, one tablet.

**Candidate:** Which wrong entries are there in practice?

**Interviewer:** Wrong team, wrong cap number, pressed twice, and once in a while a goal that the referee takes back.

**Candidate:** And what is worked out from the entries?

**Interviewer:** The score. The number of fouls for each player: in our league, whoever has three is out for the rest of the match. And at the end a sheet that both teams sign.

**Candidate:** Then I'd keep a list of entries and nothing else. An entry has a number, the time on the match clock, a kind, a team and a cap number. The score isn't stored. It's counted from the list. To take an entry back, I mark it as struck out. It stays in the list with a line through it.

**Interviewer:** Why not delete it?

**Candidate:** Because of the signature. Somebody will ask why the score went from five back to four. And because striking out can be taken back as well, by removing the mark, so there's my redo, for any entry and not only the last.

```text
 7   5:12   goal    white  4
 8   4:31   goal    white  4   struck out at 3:58
 9   4:22   foul    blue   9
10   4:05   goal    white  2
11   4:31   goal    blue   7   entered at 3:58, instead of 8
```

**Interviewer:** The last line is out of order.

**Candidate:** It has two times. When it happened and when it was entered. The list on the screen is sorted by when it happened, and the numbers show the order in which it was entered. "Wrong team" would be one button that does both, strikes out number 8 and adds number 11, so that the score never shows a moment in between.

**Interviewer:** And the clock?

**Candidate:** The clock isn't part of this at all. No entry sets it, so taking back an entry can't touch it. If the *clock* is wrong, because somebody stopped it too late, that's a correction of the clock and a kind of entry of its own: "clock set from 3:40 to 3:52, by order of the referee".

**Interviewer:** Blue 9 has two fouls. You record a third by mistake. The wall says that he's out, and he leaves the water. Then you strike it out.

**Candidate:** Then the count is two, and he may play again. The wall shows that by itself, since it's worked out. What can't be undone are the forty seconds during which he was missing, and the goal that white scored in that time. That goal is right. It happened. It's the referee's business what follows from it, and the program mustn't try to be clever.

**Interviewer:** Is there anything here that needs a question before it happens?

**Candidate:** The third foul. "This is the third for blue 9, he will be out." Not a dialog to click away. The button could simply show that it's the third before it's pressed. And I'd hold the hooter for a second, if the program sounds it, because a sound can't be struck out.

**Interviewer:** The tablet's battery dies.

**Candidate:** The list is only ever added to, so I write each line to a file as it's entered. A strike-out is a line too: "8 is struck out". A new tablet reads the lines and is where the old one was. I'd want to send them to a second device while the match is running, but I'd ask whether there's a network at the pool.

**Interviewer:** We have five minutes left. What's weak in this?

**Candidate:** The struck-out list can become long and unreadable if somebody's nervous, so the screen should fold it. And after the sheet is signed, nobody should strike out anything any more. Corrections after that need a new sheet. I'd also like to have said at the start that the stack was the wrong idea. I went for the pattern because the word undo was in the question.

The last remark is true, and it did no harm to say it. The first four minutes would have failed the interview if the candidate had defended the stack, for instance with a "jump three back, repair, and play forward" button. That can be made to work and is worse in every way than a list with lines through it. The turn came from testing the design against *one concrete minute* of a match. Do that yourself before the interviewer does: take your design, let something go wrong a minute ago, and follow what the person at the table has to press.

## Interview questions

First, a plan for the time, since undo tempts people to start with the classes. For an interview of forty minutes, something like this works:

| Minutes | What to do | What should be on the board |
| --- | --- | --- |
| 0 to 5 | Ask how large the thing is, who else changes it, how far back people want to go, and what leaves the program | three numbers and one sentence for each answer |
| 5 to 8 | Choose a row of "Five ways to go back" and say why the others lose | the choice, in one line |
| 8 to 20 | Write the action or the copy, the two stacks, and the rule that a new change clears redo | the code, small enough to be right |
| 20 to 25 | Play one example through by hand, with a redo that has been cleared | a table of steps and stacks |
| 25 to 35 | Grouping, the limit, the unsaved dot, or whatever the interviewer pulls at | one change to the design for each, in one place |
| 35 to 40 | Say what is weak, and what a second person would change | an honest list |

If you have to choose what to leave out, leave out the limit. Never leave out the example played by hand, because that is where most mistakes in these designs show themselves.


**Why command objects rather than snapshots?**
Memory and granularity. An action stores only what changed, so long histories of large documents stay small. Snapshots are simpler and safer and are right for small state; a mix with periodic snapshots gives most of the benefits of both.

**Why does a new change clear the redo stack?**
Each action is valid only for the document it was made against. After a new change, the undone actions would apply to text they were never meant for.

**How would you group typing into words, and who decides?**
The editor knows whether new text continues a word; the history knows whether the person paused and whether the newest step is the saved one. The editor asks to join, and the history agrees only if timing and the save mark allow it.

**How does the unsaved indicator survive a history limit?**
Remember which step was newest at the save, and represent "no steps left" by the last dropped step rather than by nothing, so that undoing to the bottom of a trimmed history never looks like the saved state.

**How do you undo something like sending an email?**
You do not. Keep it out of the history, delay it with a chance to cancel, and record exactly what was sent. Actions on the history must only change the document.

**Where does the cursor go after an undo?**
To where it was just before the undone change was made, and the screen follows it. Store it in the step. Working it out from the edits is possible for a plain insertion and guesswork for a replacement in many places at once.

**A step is described by its position, the text taken out and the text put in. What is gained over an action with a method for undo?**
It can be reversed by swapping two fields, checked against the document before it is applied, joined with its neighbour, measured, written to a file and shown in a menu. The price is that only changes to a text can be said in this way. Another kind of document needs another small value, such as squares with their old and new content.

**How would you make the history survive a crash?**
Write each change as a line at the end of a file as soon as it has been made, and perform the lines again at the start. Drop a last line that is incomplete. Keep a fingerprint of the document with it, so that a history is never applied to a text that somebody has altered in between. Mention that the file contains deleted text, and who might read it.

**Is a line that has been written safe?**
Not at once. The operating system may hold it in memory for a while. Asking for it to be forced to the disk (`os.fsync` in Python) after each letter is slow, so do it after each pause in typing and at each save, and say how many seconds of work can be lost if the power fails. If only the program crashes, a line that was handed to the operating system survives.

**Two people edit one document. What does undo mean?**
Take back my latest change, as far as it is still there, and leave everything that others have written. It follows that the latest change of the document and my latest change are two things, so there is one list of steps for each person, and an older step must be adjusted to all that has come since or must refer to letters by name.

**Why not simply lock the page on which somebody is working?**
It is a fair answer, so take it seriously. With a lock, two stacks are enough again. It fails where people work close together, as in a rehearsal, and it needs a rule for the lock of somebody who has gone home. For two people who rarely touch the same page it is far less work than either of the two designs above.

**What is the difference between undo and "restore an old version"?**
Undo takes back a change and depends on what kind of change it was. Restoring sets the whole document to an earlier state, including the parts that others have changed. For one person working alone, the two come to the same. For several, undo is about *whose*, and restoring is about *when*.

**When would you refuse to undo?**
When going back would destroy work that is not mine, as with a card on which somebody has written since; when the effect has left the program; and when the document is not the one that the history belongs to. In each case say so, and offer what is possible: the list of places that can go back, a correction, the file as it is.

**You know version control. Which of its commands are undo?**
`git revert` writes a new commit that does the opposite of an old one, and it can meet conflicts if the same lines have changed since. That is the opposite entry, as with the word cards, and it is the right one for commits that others already have. `git reset` moves the branch back to an earlier commit, which is the copy of an earlier state. It suits commits that nobody else has seen. The two exist side by side because the question "has somebody built on it?" has two answers.

**The drawing program lets people paint with a brush. Commands or snapshots?**
A stroke changes thousands of points, and the reverse needs all the old ones. So keep the old content of the area that the stroke touched, not of the whole picture, and swap it back on undo. With tiles, the area is the set of tiles that were touched. Say what the limit is measured in: bytes, not strokes, because one stroke across the whole picture may weigh as much as a hundred small ones.

**How do you test it?**
With random commands and promises that hold after each of them: everything undone gives the start, everything redone gives the end, a step number always stands for one text. Use a small text, a small limit and a clock that the test sets. When something fails, let the machine shorten the list of commands before you read it.

## Try it

1. Write a `Replace` action. Can you build it from the two you have?
2. Two people edit the same document. Whose change should undo remove?
3. Add an action that turns a selection into capitals. What must it store?
4. Somebody types `Nurze`, takes back two letters and types `se`. In the prompt book this makes three steps. Change `backspace` so that a slip corrected while typing belongs to the word.
5. "New scene" should be one step, although it pastes a heading, adds a cue and renames something. Write `together(book, label, commands, now)`, which runs any commands and leaves a single step, or none at all if one of them fails.
6. Write `go_to(book, number)` for the list of history steps.
7. Build the drawer from "What the person sees". A stray letter after many undos must not cost the steps that were undone.
8. For the sketchbook, find the first sketch that looked exactly like a given design, and the last sketch from which two others were both made.
9. `can_go_back` tells Hanne which cards have been written since. She asks which *changes* are in the way. Find them.
10. The laptop is closed while a letter to the cast is waiting in the tray. What should happen, and what has to be written down for it?
11. Write `sweep(keep)` for `LetterScript`: only the newest `keep` changes can still be switched, and letters hidden for good are forgotten.
12. "Insert today's date" is undone on Friday evening and redone on Saturday morning. What should appear? Which class of this chapter gets it right without any thought, and which does not?

### Worked answers

**1. Replace.** Yes: `replace(at, length, text)` above is a `Batch` of `Delete(at, length)` and `Insert(at, text)`. Its reverse undoes the insert first and then puts the deleted text back, so no new class is needed. From version three on, `Edit` has it built in.

**2. Whose change.** Your own, adjusted for everything others have done since, as version eight does. Undoing the newest change in the whole document, whoever made it, would let one person destroy another's work by accident.

**3. Capitals.** It must store the original text of the selection when it is applied, just as `Delete` stores what it removed. Turning capitals back into lower case is not a reverse: `McBeth` in capitals is `MCBETH`, and lower-casing that gives `mcbeth`. So `apply` records `document[at:at + length]` and returns the document with that part in capitals, and `reverse` puts the recorded text back. The general rule: if an action loses information, it must keep that information itself. There is a small trap in the lengths. `Straße` in capitals is `STRASSE`, one letter longer, so `reverse` must take out as many letters as were put in, and not as many as there were before. With `Edit(at, old, old.upper())` nobody has to think of it.

**4. A slip.** The backspace asks to join the typing, under the same conditions as a letter would. The newest edit must have put something in, or the backspace would start to eat what stood there before.

#### Python
```python
class CarefulBook(PromptBook):
    """A slip that is corrected while typing belongs to the word."""

    def backspace(self, now):
        line = self.timeline
        slip = line.may_join("typing", now) and line.done[-1].edits[-1].into != ""
        at = self.pins.cursor
        if at > 0:
            self.change("typing" if slip else "deleting", [Edit(at - 1, out=self.text[at - 1])], now, join=True)
```

#### TypeScript
```typescript
/** A slip that is corrected while typing belongs to the word. */
class CarefulBook extends PromptBook {
  override backspace(now: number): void {
    const last = this.timeline.done.at(-1)?.edits.at(-1);
    const slip = this.timeline.mayJoin("typing", now) && last !== undefined && last.into !== "";
    const at = this.pins.cursor;
    if (at > 0) this.change(slip ? "typing" : "deleting", [new Edit(at - 1, this.text[at - 1])], now, true);
  }
}
```

`joined` does the rest: `Nurze` minus two letters plus `se` becomes one edit that puts in `Nurse`. If somebody goes on deleting past the beginning of the word, the last backspaces find an edit that puts nothing in any more, and begin a step called "deleting".

**5. Several commands, one step.** Let the commands work on a trial book. Only if all of them succeed are its edits handed to the real one, in a single change. There is no group to be left open, which was the fifth case of the clinic.

#### Python
```python
def together(book, label, commands, now):
    """Runs `commands`, a function that is given a book, and makes one step of it. If it fails, nothing has changed."""
    trial = PromptBook(book.text, Timeline(limit=1_000_000, room=10 ** 12))
    trial.pins = book.pins
    commands(trial)
    edits = [edit for step in trial.timeline.done for edit in step.edits]
    book.change(label, edits, now, cues=trial.pins.cues)
```

#### TypeScript
```typescript
/** Runs `commands`, a function that is given a book, and makes one step of it. If it fails, nothing has changed. */
function together(book: PromptBook, label: string, commands: (trial: PromptBook) => void, now: number): void {
  const trial = new PromptBook(book.text, new Timeline(1_000_000, 1e12));
  trial.pins = book.pins;
  commands(trial);
  book.change(label, trial.timeline.done.flatMap((step) => step.edits), now, false, trial.pins.cues);
}
```

The trial book needs a history without limits, or a large paste would push out the beginning of its own step.

**6. Going to a step.** Find out on which side the number lies, then press undo or redo until it is the newest. If the history no longer holds it, say so and change nothing. The floor counts as a place too: it is the oldest text that can still be reached.

#### Python
```python
def go_to(book, number):
    """Undo or redo until step `number` is the newest one. False if the history no longer holds it."""
    line = book.timeline
    if number == line.floor or any(step.number == number for step in line.done):
        move = book.undo
    elif any(step.number == number for step in line.undone):
        move = book.redo
    else:
        return False
    while line.here != number:
        move()
    return True
```

#### TypeScript
```typescript
/** Undo or redo until step `number` is the newest one. False if the history no longer holds it. */
function goTo(book: PromptBook, number: number): boolean {
  const line = book.timeline;
  const isHere = (step: Step): boolean => step.number === number;
  const back = number === line.floor || line.done.some(isHere);
  if (!back && !line.undone.some(isHere)) return false;
  while (line.here !== number) {
    if (back) book.undo();
    else book.redo();
  }
  return true;
}
```

**7. The drawer.** When `add` empties the redo stack, put its content aside, together with the number of the step behind which it fits. Once the history stands at that number again, the steps may come back.

#### Python
```python
class KeepingTimeline(Timeline):
    """A stray letter after many undos no longer costs the steps that were undone."""
    drawer = None  # (the step behind which they fit, the undone steps)

    def add(self, label, edits, before, after, join=False):
        here, undone = self.here, list(self.undone)
        super().add(label, edits, before, after, join)
        if undone and not self.undone:
            self.drawer = here, undone

    def rescue(self):
        """Once the stray letter has been undone, the text is the one to which these steps belong."""
        if self.drawer is None or self.drawer[0] != self.here:
            return False
        (_, self.undone), self.drawer = self.drawer, None
        return True
```

#### TypeScript
```typescript
/** A stray letter after many undos no longer costs the steps that were undone. */
class KeepingTimeline extends Timeline {
  private drawer: { behind: number; undone: Step[] } | null = null;

  override add(...given: Parameters<Timeline["add"]>): void {
    const behind = this.here, undone = [...this.undone];
    super.add(...given);
    if (undone.length > 0 && this.undone.length === 0) this.drawer = { behind, undone };
  }

  /** Once the stray letter has been undone, the text is the one to which these steps belong. */
  rescue(): boolean {
    if (this.drawer === null || this.drawer.behind !== this.here) return false;
    this.undone.splice(0, this.undone.length, ...this.drawer.undone);
    this.drawer = null;
    return true;
  }
}
```

The number is what makes this safe. It stands for one text and no other, so "the same number" means "the same text", and the old steps fit. On the screen, offer it only at the moment when it is possible: after the stray letter has been undone, the menu says "Bring back 30 undone steps". The stray letter itself can then no longer be redone. Nobody will miss it.

**8. Two questions to the sketchbook.** The first is a search. The second collects the way from one sketch back to the blank window, and then walks back from the other until it meets that way.

#### Python
```python
def tried_before(book, design):
    """The first sketch that looked exactly like this, or None."""
    return next((number for number, sketch in enumerate(book.sketches) if sketch.design == design), None)


def common_start(book, one, other):
    """The last sketch from which both of these were made."""
    def way_back(number):
        way = []
        while number is not None:
            way.append(number)
            number = book.sketches[number].parent
        return way
    behind = set(way_back(other))
    return next(number for number in way_back(one) if number in behind)
```

#### TypeScript
```typescript
/** The first sketch that looked exactly like this, or null. */
function triedBefore(book: Sketchbook, design: Design): number | null {
  const found = book.sketches.findIndex((sketch) => sketch.design.join("\n") === design.join("\n"));
  return found === -1 ? null : found;
}

/** The last sketch from which both of these were made. */
function commonStart(book: Sketchbook, one: number, other: number): number {
  const wayBack = (start: number): number[] => {
    const way: number[] = [];
    for (let number: number | null = start; number !== null; number = book.sketches[number].parent) way.push(number);
    return way;
  };
  const behind = new Set(wayBack(other));
  return wayBack(one).find((number) => behind.has(number)) ?? 0; // every sketch comes from sketch 0
}
```

Every sketch has sketch 0 among its ancestors, so there is always an answer. `common_start` of a sketch with itself is the sketch. With it, the program can show two designs next to the one at which their ways parted, which is often what the committee is really arguing about.

**9. What is in the way.** Follow the chain of writers for each place, as `stands` does, and collect the changes that have not been taken back themselves.

#### Python
```python
def in_the_way(cards, number):
    """The later changes that would have to go before this one can go back completely, newest first."""
    found = set()
    for place in cards.changes[number - 1].written:
        last = max(n for n, change in enumerate(cards.changes, 1) if place in change.written)
        while last > number:
            change = cards.changes[last - 1]
            if change.undoes:
                change = cards.changes[change.undoes - 1]  # both the change and its undoing are seen through
            else:
                found.add(last)
            last = change.written[place].over
    return sorted(found, reverse=True)
```

#### TypeScript
```typescript
/** The later changes that would have to go before this one can go back completely, newest first. */
function inTheWay(cards: WordCards, number: number): number[] {
  const found = new Set<number>();
  for (const place of cards.changes[number - 1].written.keys()) {
    let last = cards.changes.findLastIndex((change) => change.written.has(place)) + 1;
    while (last > number) {
      let change = cards.changes[last - 1];
      if (change.undoes === 0) found.add(last);
      else change = cards.changes[change.undoes - 1]; // both the change and its undoing are seen through
      last = change.written.get(place)?.over ?? 0;
    }
  }
  return [...found].sort((a, b) => b - a);
}
```

If Hanne undoes the changes in this list, newest first, and then her own, every card goes back. (If the list is empty and the change still cannot go back, then it has been taken back already.) Whether she *should* is another matter, since most of them are good work by others. The list lets her see that before she asks.

**10. The closed lid.** There are three possible promises: the letter goes out as soon as the program is opened again, it goes out at the time that was promised even though the lid is closed, or it does not go out and the draft is there next morning. The second needs a server that does the waiting, and that is why mail programs in a browser can do it. For a program on a laptop, choose the third, or the first with a visible message, "one letter is still waiting", and a fresh ten seconds. Sending it at once when the lid is opened three days later would be the worst choice, because by then nobody is thinking of it.

What must be written down is the number, the text and the fact that it is waiting, before the screen says "Sending". When delivery begins, "leaving" must be written *before* the letter goes out. If the program finds a letter in that state at the start, it does not know whether it was sent. It may ask the mail server by the number, or ask the person. It must not guess.

**11. Sweeping.** The changes that are too old to be switched keep the effect that they have now. What they hide is hidden for good and can go.

```python
class SweptScript(LetterScript):
    def sweep(self, keep):
        """Only the newest `keep` changes can still be switched. Letters that older ones have hidden are forgotten."""
        old = self.changes[:max(0, len(self.changes) - keep)]
        gone = set().union(*(change.cut if change.on else change.put_in for change in old))
        self._letters = [(name, letter) for name, letter in self._letters if name not in gone]
        self.changes = self.changes[len(old):]
        for lists in (self._done, self._undone):
            for author in lists:
                lists[author] = [change for change in lists[author] if not any(change is each for each in old)]
        return len(gone)
```

The text is the same before and after, which makes a good test. Letters that are *visible* must keep their names, since later changes may refer to them. One danger remains. A change that arrives late from another laptop may name a letter that has been swept away, to put its text behind it. `change` then raises an error. So sweep only what every laptop has seen, or keep the names of swept letters for as long as a laptop may stay away. In TypeScript, the lists of `LetterScript` would have to be `protected` for a subclass to do this.

**12. The date.** Friday's date. Redo brings back what was undone, not what the command would do today. In the prompt book this is right without any thought: the event contains the text that was put in, so the clock was asked once. An action class that asks for the date in `apply` gets it wrong, and what is worse, it gets it wrong only when midnight lies between the undo and the redo. Neither the round trip nor any test that finishes within a day will notice. The rule from the clinic covers it: whatever comes from outside is asked for once, when the action is made.

## Summary

Undo works when each change is a thing that can be kept. In the classic design it is an object that applies and reverses itself, and a history keeps two stacks of them. A new change empties the redo stack, because old actions fit only the document they were made for. Steps group several actions, a limit drops the oldest, and the unsaved dot compares the newest step with the one at the last save.

The script editor grew from there. An action became plain data, position, text out and text in, which can be checked, joined and written to a file. The journal of those events survives a dead battery, and a fingerprint keeps it away from a text that has been altered. Small things such as cursor and cues are copied, not calculated. What leaves the program cannot be undone, so it waits in a tray for a moment.

Two people end the reign of the two stacks, since the last change is no longer mine. Either edits are adjusted to everything that came after them, or each letter gets a name and each change becomes a switch. The first loses track of letters that were deleted and came back. The second does not, and pays with hidden letters.

Elsewhere other ways win. A small design is copied whole, and going back starts a branch. In records that many people correct, undo is a new change that puts back only what still stands. A form with five fields needs a copy and a button.

Ask how large the state is, whether anybody else can write between the change and its undo, and whether the undoing must be seen. Then test with random commands, a small text and a small limit, and let the machine shorten what fails.
