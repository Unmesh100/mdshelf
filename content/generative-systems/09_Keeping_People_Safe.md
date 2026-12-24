# 09. Keeping People Safe

A system that can write anything can write the wrong thing. Safety is not a filter added in the last week. It is a set of decisions about what the product is for, what it may do and what happens when it fails.

## Imagine the bad day

Before launch, spend an hour with the team and finish this sentence twenty times: "It would be terrible if it ...". Sort the results by how likely and how harmful they are.

| Kind of harm | Example |
| --- | --- |
| Wrong and trusted | A false dose of medicine |
| Leaks | One customer's details shown to another |
| Misuse | Hundreds of fake reviews |
| Unfair | Polite replies to some names and curt ones to others |
| Harmful to the user | Encouraging someone in distress |

Each serious line needs an owner, a defence and a test.

## Several thin walls

No single defence is reliable, so use several:

1. **Scope.** An assistant for recipes does not need opinions on law.
2. **Permissions.** What the system cannot reach, it cannot leak.
3. **Checks on the way in,** for requests it should not serve.
4. **Checks on the way out,** for private data and unsafe content.
5. **A person** for decisions that are hard to reverse.
6. **Limits and records,** to slow down abuse and to understand it.

Each check has a cost. If a filter blocks 2% of innocent requests, many real people are being turned away. Measure both kinds of mistake.

## Private data

Send the model only what the task needs. Remove or replace names and numbers if they do not matter. Decide how long conversations are kept and who may read them, and tell people. If their words may be used for training, ask them first.

### Python
```python
import re

PATTERNS = {
    "EMAIL": r"[\w.+-]+@[\w-]+\.[\w.-]*\w",
    "CARD": r"\b\d(?:[ -]?\d){12,15}\b",
}

def hide_private(text):
    """Swap private values for labels. Returns the text and a way to restore them."""
    found = {}
    for label, pattern in PATTERNS.items():
        def swap(match):
            tag = f"[{label}_{len(found) + 1}]"
            found[tag] = match.group()
            return tag
        text = re.sub(pattern, swap, text)
    return text, found

def restore(text, found):
    for tag, value in found.items():
        text = text.replace(tag, value)
    return text
```

Patterns catch the obvious cases and miss others, such as an address written in an unusual way. Treat this as one of the walls, not the whole house.

## Be honest in the interface

Say that people are talking to a machine. Show sources. Make uncertain answers look uncertain. Offer an easy way to reach a person. Do not let the product claim to be a doctor, a friend or a human.

## Attack it yourself

Ask colleagues to break it, with a small prize for the best attempt. Try odd languages, role play, long inputs and instructions hidden in documents. Add each success to the test set, so that it stays fixed.

## When it happens anyway

Prepare before launch: a way to switch off one feature, someone on call, a way to find affected conversations, and a plain message for the people concerned. After an incident, ask which wall was missing, not who was careless.

## Try it

1. Write ten endings to "It would be terrible if it ..." for a homework helper.
2. A filter blocks questions about breast cancer because of one word. How would you have found this before launch?
