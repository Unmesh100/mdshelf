# 10. Undo and Redo

Undo is the feature that lets people experiment. It is painful to add at the end of a project and straightforward if you plan for it, because it depends on one idea: treat each change as a thing you can hold on to.

This chapter designs undo and redo for the script editor of a small theatre company. It starts with the classic design, two stacks of actions that know how to reverse themselves, and then adds what real people notice: undoing a word rather than a letter, undoing a forty-line replace in one step, a history that cannot grow without limit, a marker that knows whether there are unsaved changes, and actions that cannot be undone at all.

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
interface EditAction {
  apply(text: string): string;
  reverse(text: string): string;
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

The old `Editor` stays as it is. It is still a correct and complete design for a smaller problem, and its tests keep passing.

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


def replace_every(document, old, new):
    """One action replacing every `old`, last first, so earlier positions stay valid."""
    if not old:
        raise ValueError("nothing to look for")
    places, start = [], document.find(old)
    while start != -1:
        places.append(start)
        start = document.find(old, start + len(old))
    return Batch(replace(at, len(old), new) for at in reversed(places))
```

### TypeScript
```typescript
/** Several actions, done in order and undone in reverse order, as one. */
class Batch implements EditAction {
  readonly actions: readonly EditAction[];

  constructor(actions: Iterable<EditAction>) {
    this.actions = [...actions];
  }

  apply(text: string): string {
    return this.actions.reduce((current, action) => action.apply(current), text);
  }

  reverse(text: string): string {
    return this.actions.reduceRight((current, action) => action.reverse(current), text);
  }
}

const replace = (at: number, length: number, added: string): Batch => new Batch([remove(at, length), insert(at, added)]);

/** One action replacing every `old`, last first, so earlier positions stay valid. */
function replaceEvery(text: string, old: string, added: string): Batch {
  if (old === "") throw new Error("nothing to look for");
  const places: number[] = [];
  for (let start = text.indexOf(old); start !== -1; start = text.indexOf(old, start + old.length)) places.push(start);
  return new Batch(places.reverse().map((at) => replace(at, old.length, added)));
}
```

`Batch` is a group of actions that is itself an action, so the history and the editor treat it like any other. This is the *composite* pattern from Chapter 3, Parts Instead of Parents. It applies its actions in order and reverses them in the opposite order, the way you take off your shoes before your socks: the last thing done is the first undone. `replace` is a `Batch` of a `Delete` and an `Insert`, which answers the question this chapter's first version left open: yes, a replace can be built from the two actions you have.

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
class History {
  private readonly done: EditAction[][] = []; // each step is a list of actions
  private undone: EditAction[][] = [];
  private readonly limit: number;
  private readonly pause: number;
  private lastTime: number | null = null; // when the newest step last grew; null after undo or redo
  private floor: EditAction[] | null = null; // the last step dropped to stay within the limit
  private saved: EditAction[] | null = null; // the newest step when the document was saved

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
  record(action: EditAction, now: number, join = false): void {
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

  undo(text: string): string {
    const step = this.done.at(-1);
    if (step === undefined) return text;
    const result = step.reduceRight((current, action) => action.reverse(current), text);
    this.undone.push(step);
    this.done.pop();
    this.lastTime = null;
    return result;
  }

  redo(text: string): string {
    const step = this.undone.at(-1);
    if (step === undefined) return text;
    const result = step.reduce((current, action) => action.apply(current), text);
    this.done.push(step);
    this.undone.pop();
    this.lastTime = null;
    return result;
  }

  markSaved(): void {
    this.saved = this.state();
  }

  private state(): EditAction[] | null {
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

## Things that cannot be undone

An email that has been sent is gone. Delay it for a few seconds instead, and offer to cancel.

| Approach | How it works | Good for | Cost |
| --- | --- | --- | --- |
| Ask first | A dialog: "Send to 40 actors?" | Rare, serious actions | People learn to click yes without reading |
| Delay, with a way to cancel | Hold the email for ten seconds and show "Sending... Cancel" | Messages and posts | A short delay on every send |
| Make up for it | Send a correction afterwards | When delay is impossible | The first email was still read |

Whatever you choose, "send to cast" is not an action on the history. Undo changes the document; it cannot recall an email, and the editor should not pretend that it can. Keep a copy of exactly what was sent with the time, so that "which version did the cast receive?" has an answer.

The same reasoning gives a rule for every action: `apply` and `reverse` must only compute text. An action that writes a file, sends a message or updates a server would do so again on every redo, and could not truly be reversed. Keep to the rule, and undo can be pressed any number of times without anything outside the editor noticing.

## Alternatives

### Snapshots

You could store the whole document before each change instead. It is simpler and cannot go wrong, but it uses more memory.

| | Reversible actions | Snapshots |
| --- | --- | --- |
| Memory | Small | A copy for each step, unless parts are shared |
| Effort | Every action needs a correct reverse | Almost none |
| Good for | Large documents, many small edits | Small state, complicated edits |

Put numbers on it. A 60-page script is perhaps 120,000 characters (an illustrative figure). JavaScript strings take two bytes a character, so 500 snapshots cost about 120 MB, too much for an old laptop. Five hundred steps of typing cost well under a megabyte, even counting the overhead of each small object. For a form with six fields, though, snapshots are the right answer: the whole state is a few hundred bytes, and there is nothing to get wrong.

A useful mix is to keep reversible actions plus a snapshot every hundred steps. Any state can then be rebuilt from the nearest snapshot by replaying at most a hundred actions, and a bug in one `reverse` can damage at most a hundred steps instead of the whole history. Editors for very large files go further and use data structures that share unchanged text between versions, so that a snapshot costs only the part that changed.

### Other designs that were rejected

| Design | How it works | Why not here |
| --- | --- | --- |
| Actions that return their inverse | `apply` returns the new text and a new action that undoes it, so no action stores anything | A cleaner idea, and good when actions are shared; it costs a new object on every apply, and the stored-field version is easier to read |
| Closures instead of classes | The TypeScript `insert` and `remove` | Compact, but a closure cannot be saved to a file, compared or inspected, which persistent or shared undo will need |
| An undo tree | Keep every branch instead of clearing redo | Nothing is ever lost, but people find "go back to a branch" hard to use; worth it only for experts |
| One stack and an index | A single list and a position that moves back and forth | Equivalent to two stacks; slightly less memory, slightly harder to read |

## Edge cases and failure modes

| Case | What happens | Why |
| --- | --- | --- |
| Undo with nothing done | Nothing; `can_undo` is false, so the menu is greyed out | The two stacks make empty cases trivial |
| Deleting past the end | Removes what is there; undo puts back exactly that | `Delete` records what it removed when applied |
| Replace that finds nothing | No step is recorded | An undo that does nothing confuses people |
| Empty search text | Refused | It would match everywhere |
| Typing straight after a save | A new step starts | Otherwise the dot would lie |
| The 501st step | The oldest is dropped and becomes the floor | Memory stays bounded and the dot stays honest |
| A `reverse` that raises | Text and stacks are unchanged | New text is worked out before stacks move |

Two failures are easy to miss. **Positions in different units.** Python counts code points, but JavaScript counts UTF-16 units, in which an emoji takes two. If the screen reports a cursor position in one unit and the actions slice in another, an undo near an emoji removes half a character. You notice it as stray replacement symbols, a question mark in a diamond, after undo; you prevent it by using one unit everywhere and putting emoji in the random tests. **An action applied to the wrong document.** `replace_every` finds positions in the text it is given; if that text is stale, perhaps because an autosave changed it in between, the positions are wrong. A cheap guard is for `Delete` to also store what it expected to remove and to raise if the document disagrees. The history's check-before-change order then turns the bug into an error instead of a corrupted script.

## Extensions an interviewer might ask for

**"Make the history survive closing the script."** Save the steps with the script. That needs actions that are data: a type name and fields such as position, text and the removed text. Classes with fields can be written out and read back; closures cannot. Store the save mark as an index into the saved steps, since object identity does not survive a file.

**"Undo for the stage plan too."** Write actions for it, such as "move the table from one position to another", which stores both positions. `History` needs no change, because it never looked at the text.

**"Next year, two people edit at once."** Then *whose* change does undo remove? Your own, or people will see their work disappear because someone across the room pressed undo. But your own undo must be adjusted for what others did since. Suppose you inserted `Act One ` at position 40, and a colleague then typed 10 characters at position 0. Your text now starts at 50, so your undo must delete at 50, not 40. Adjusting an action for changes made since it was created is called *operational transformation*. The alternative is to give every character a permanent id, so that undo deletes characters by id and positions never need adjusting, which is the approach of *conflict-free replicated data types*. Either way, the simple two-stack design changes. The Systems at Scale volume discusses merging concurrent edits in Chapter 11, A Shared Shopping List.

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

`round_trip_holds` uses every kind of change, including replaces that find nothing and deletes past the end. Run it for a few hundred seeds. A stronger version interleaves random undos and redos with the edits, and checks after every call that the text equals the newest entry of a plain list of past texts kept by the test; that catches a redo that applies the wrong step even when the final text happens to be right.

Three behaviours need tests of their own, with exact times passed in. Grouping: thirteen characters at 0.2-second intervals make two steps, and a pause of two seconds splits a word. The saved mark: both traps above, as named tests, because they are exactly the bugs a later tidy-up would bring back. And the limit: with a limit of two, three changes and two undos, the dot must be on, and the text must still contain the first change.

## Interview questions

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

## Try it

1. Write a `Replace` action. Can you build it from the two you have?
2. Two people edit the same document. Whose change should undo remove?
3. Add an action that turns a selection into capitals. What must it store?

### Worked answers

**1. Replace.** Yes: `replace(at, length, text)` above is a `Batch` of `Delete(at, length)` and `Insert(at, text)`. Its reverse undoes the insert first and then puts the deleted text back, so no new class is needed.

**2. Whose change.** Your own, adjusted for everything others have done since, as the collaboration extension describes. Undoing the newest change in the whole document, whoever made it, would let one person destroy another's work by accident.

**3. Capitals.** It must store the original text of the selection when it is applied, just as `Delete` stores what it removed. Turning capitals back into lower case is not a reverse: `McBeth` in capitals is `MCBETH`, and lower-casing that gives `mcbeth`. So `apply` records `document[at:at + length]` and returns the document with that part in capitals, and `reverse` puts the recorded text back. The general rule: if an action loses information, it must keep that information itself.

## Summary

Undo works when every change is an object that can apply itself and reverse itself, and a history keeps two stacks of them. A new change empties the redo stack, because old actions fit only the document they were made for. That is the command pattern, and the first `Editor` in this chapter is a complete version of it.

Real editors need more, and each addition has an owner. Steps group several actions: a `Batch` makes a replace one action, and the history joins typing into words when the editor asks and the timing allows. The history keeps within a limit by dropping the oldest steps, and it tracks the save by remembering which step was newest, with a floor so that a trimmed history never pretends to be saved. Actions only compute text; anything with effects outside the editor, such as sending an email, is delayed and cancelled instead of undone. Test it all with random edits, because undo's round trip is a property that random input checks better than any hand-made example.
