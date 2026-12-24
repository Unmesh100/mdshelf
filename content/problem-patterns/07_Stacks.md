# 07. Stacks

A stack hands back the most recent thing first. It suits any problem where the latest unfinished item has to be dealt with before the older ones.

## Nested pairs

In a template, every opened block must be closed, and the block opened last must be closed first. Push each opening. At each closing, the top of the stack must be its partner.

### Python
```python
PARTNER = {")": "(", "]": "[", "}": "{"}

def well_nested(text):
    opened = []
    for ch in text:
        if ch in "([{":
            opened.append(ch)
        elif ch in PARTNER:
            if not opened or opened.pop() != PARTNER[ch]:
                return False
    return not opened
```

### JavaScript
```javascript
const PARTNER = { ")": "(", "]": "[", "}": "{" };

function wellNested(text) {
  const opened = [];
  for (const ch of text) {
    if ("([{".includes(ch)) opened.push(ch);
    else if (ch in PARTNER && opened.pop() !== PARTNER[ch]) return false;
  }
  return opened.length === 0;
}
```

There are three ways to fail: the wrong partner, a closing with nothing open, and something still open at the end. Test all three.

## Items waiting for an answer

You have a list of daily prices. For each day, how long until the price is lower?

Keep the days that are still waiting on a stack. When a cheaper day arrives, it answers every waiting day with a higher price, and those are all on top. Whatever is left underneath is no more expensive than today, so it keeps waiting.

### Python
```python
def days_until_cheaper(prices):
    wait = [0] * len(prices)
    waiting = []
    for today, price in enumerate(prices):
        while waiting and prices[waiting[-1]] > price:
            day = waiting.pop()
            wait[day] = today - day
        waiting.append(today)
    return wait
```

### JavaScript
```javascript
function daysUntilCheaper(prices) {
  const wait = new Array(prices.length).fill(0);
  const waiting = [];
  prices.forEach((price, today) => {
    while (waiting.length && prices[waiting[waiting.length - 1]] > price) {
      const day = waiting.pop();
      wait[day] = today - day;
    }
    waiting.push(today);
  });
  return wait;
}
```

Here is the stack for the prices 7, 9, 8, 4:

| Day | Price | Answered today | Still waiting |
| --- | --- | --- | --- |
| 0 | 7 | none | 7 |
| 1 | 9 | none | 7, 9 |
| 2 | 8 | 9, after 1 day | 7, 8 |
| 3 | 4 | 8 after 1 day, 7 after 3 days | 4 |

The waiting prices never go down from bottom to top, which is why this is called a monotonic stack. Each day is pushed once and popped at most once, so the time is $O(n)$.

## Try it

1. Change the comparison to find the next day with a *higher* price.
2. Build a stack that can also report its smallest item in constant time.
