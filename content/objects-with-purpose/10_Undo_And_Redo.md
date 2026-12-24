# 10. Undo and Redo

Undo is the feature that lets people experiment. It is painful to add at the end of a project and straightforward if you plan for it, because it depends on one idea: treat each change as a thing you can hold on to.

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

## Why a new action clears the redo list

Type a word, undo it, then type a different one. Redoing the first word now would apply it to a document it was never meant for, and its position might not even exist. Clearing the list keeps every remaining action valid.

## Snapshots are the alternative

You could store the whole document before each change instead. It is simpler and cannot go wrong, but it uses more memory.

| | Reversible actions | Snapshots |
| --- | --- | --- |
| Memory | Small | A copy for each step, unless parts are shared |
| Effort | Every action needs a correct reverse | Almost none |
| Good for | Large documents, many small edits | Small state, complicated edits |

A useful mix is to keep reversible actions plus a snapshot every hundred steps.

## Details people notice

- **Group small steps.** Undo should remove a word, not one letter. Merge an insert into the previous one if it follows directly and the person has not paused.
- **Some things cannot be undone.** An email that has been sent is gone. Delay it for a few seconds instead, and offer to cancel.
- **Limit the history.** Drop the oldest actions once there are too many.

## Test it with nonsense

Undo has a property that is ideal for random testing. Apply a hundred random actions, undo them all, and the document must equal the original. Redo them all, and it must equal the final version. A loop of ten lines finds more mistakes here than an afternoon of clicking.

## Try it

1. Write a `Replace` action. Can you build it from the two you have?
2. Two people edit the same document. Whose change should undo remove?
