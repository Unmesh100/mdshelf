# 03. Hash Lookups

A hash map answers one question quickly: have I met this before, and what did I note down about it? A lot of slow code is a loop asking that question the hard way.

## Remember the last sighting

A door records badge numbers in order. Report the first time a badge is used again within `k` scans of its previous use.

For each scan, only the latest earlier position matters, since any older one is further away. That is one map entry per badge.

### Python
```python
def quick_repeat(scans, k):
    last_seen = {}
    for i, badge in enumerate(scans):
        if badge in last_seen and i - last_seen[badge] <= k:
            return last_seen[badge], i
        last_seen[badge] = i
    return None
```

### JavaScript
```javascript
function quickRepeat(scans, k) {
  const lastSeen = new Map();
  for (let i = 0; i < scans.length; i++) {
    const before = lastSeen.get(scans[i]);
    if (before !== undefined && i - before <= k) return [before, i];
    lastSeen.set(scans[i], i);
  }
  return null;
}
```

Comparing every pair of scans would take $O(n^2)$ time. The map brings that down to $O(n)$ on average, in exchange for $O(n)$ memory.

## Choose a key that says "same"

Grouping is the other everyday use. The hard part is not the map but the key: two items should share a key exactly when you want them together.

Suppose two delivery routes count as alike if they visit the same stops, in any order and any number of times. Sorting the distinct stops gives every such route the same key.

### Python
```python
def group_routes(routes):
    groups = {}
    for name, stops in routes:
        key = tuple(sorted(set(stops)))
        groups.setdefault(key, []).append(name)
    return list(groups.values())
```

### JavaScript
```javascript
function groupRoutes(routes) {
  const groups = new Map();
  for (const [name, stops] of routes) {
    const key = JSON.stringify([...new Set(stops)].sort());
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(name);
  }
  return [...groups.values()];
}
```

`JSON.stringify` is there for a reason. Joining the stops with a comma would confuse the single stop `"A,B"` with the two stops `"A"` and `"B"`.

## What to watch for

| Situation | What goes wrong |
| --- | --- |
| A list used as a key in Python | It is mutable, so it cannot be hashed. Use a tuple. |
| An array used as a key in a JavaScript `Map` | It is compared by identity, so equal arrays do not match. |
| Updating the map before checking it | An item can match itself. |
| Data that is already sorted | Two indices may do the job with no extra memory. |

## Try it

1. Given invoice amounts and one payment, find two invoices that add up to it.
2. Find the longest run of consecutive ticket numbers in an unsorted pile, without sorting it.
