# 11. A Shared Shopping List

Two people share a list. One is at home adding eggs, and the other is in a shop basement with no signal, ticking off milk. When the phone comes back online, both changes should survive. The app is small, but it raises one of the harder questions in the field: what do you do when two changes were made without knowing about each other?

## Send changes, not whole lists

If each phone uploads its copy of the whole list, the last upload wins and the other person's work disappears. Send the individual changes instead: *add eggs*, *tick milk*. Changes to different items never get in each other's way.

Each phone keeps a queue of changes that have not been sent. It applies them to the screen at once and sends them when it can. The queue must survive the app being closed.

## When the same item changes twice

Now one person ticks milk while the other renames it to "oat milk". Look at the item as a set of separate fields, each with its own version. The tick and the new name touch different fields, so both can be kept.

A real clash needs a rule. For a shopping list, *the later change wins* is good enough. Two details make it dependable:

- Ties must be settled the same way everywhere, for example by comparing device names.
- A deleted item leaves a marker behind. Otherwise a phone that was offline will bring it back.

### Python
```python
def merge(mine, theirs):
    """Each side maps (item, field) to (time, device, value). The newest wins."""
    result = dict(mine)
    for key, change in theirs.items():
        if key not in result or change[:2] > result[key][:2]:
            result[key] = change
    return result
```

### TypeScript
```typescript
type Change = { time: number; device: string; value: unknown };
type Fields = Record<string, Change>;

const newer = (a: Change, b: Change) => a.time > b.time || (a.time === b.time && a.device > b.device);

/** Each side maps "item/field" to its latest change. The newest wins. */
function merge(mine: Fields, theirs: Fields): Fields {
  const result = { ...mine };
  for (const [key, change] of Object.entries(theirs)) {
    if (!(key in result) || newer(change, result[key])) result[key] = change;
  }
  return result;
}
```

This merge has a pleasant property. It gives the same result in any order, and merging the same changes twice does no harm. So the phones can sync in any sequence, as often as they like, and still end up equal.

## Whose clock?

Phone clocks drift, and people change them. Use a counter that moves forward instead: whenever a device sees a change, it sets its own counter to one more than the highest it has seen. A change made after seeing another will then always count as later.

## The server's part

The server gives each accepted change a sequence number within its list. A phone remembers the last number it saw and asks for everything after it. That one question covers the first load, a quick refresh and a week offline.

Open lists keep a live connection to receive changes at once. If the connection drops, the same question fills the gap, so the live path never has to be perfect.

## Is this enough for a document editor?

No. "The later change wins" would throw away sentences when two people type in the same paragraph. Text needs a method that merges at the level of letters. Match the machinery to what a lost change would cost.

## Try it

1. Two people drag the same item to different positions. What should happen?
2. How long should you keep the markers for deleted items?
