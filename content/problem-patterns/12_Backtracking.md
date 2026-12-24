# 12. Backtracking

Backtracking is organised trial and error. Make a choice, see where it leads, undo it, and try the next one. The skill lies in spotting dead ends early.

## Three questions

1. **What is a choice?** For example, which item to add next.
2. **When am I done?** For example, when the total matches exactly.
3. **When should I give up?** For example, when the total is already too high.

The third question decides whether the program takes a moment or a week.

## Spend a voucher exactly

A voucher must be spent in full, and each item on the shelf can be bought once. List every set of prices that adds up to the voucher. All prices are positive, and two items may cost the same.

### Python
```python
def exact_baskets(prices, voucher):
    prices = sorted(prices)
    baskets, basket = [], []

    def shop(start, left):
        if left == 0:
            baskets.append(basket[:])
            return
        for i in range(start, len(prices)):
            if prices[i] > left:
                break  # everything after this costs at least as much
            if i > start and prices[i] == prices[i - 1]:
                continue  # same price at the same point: same baskets
            basket.append(prices[i])
            shop(i + 1, left - prices[i])
            basket.pop()

    shop(0, voucher)
    return baskets
```

### JavaScript
```javascript
function exactBaskets(prices, voucher) {
  const sorted = [...prices].sort((a, b) => a - b);
  const baskets = [];
  const basket = [];

  const shop = (start, left) => {
    if (left === 0) {
      baskets.push([...basket]);
      return;
    }
    for (let i = start; i < sorted.length; i++) {
      if (sorted[i] > left) break; // everything after this costs at least as much
      if (i > start && sorted[i] === sorted[i - 1]) continue; // same baskets again
      basket.push(sorted[i]);
      shop(i + 1, left - sorted[i]);
      basket.pop();
    }
  };

  shop(0, voucher);
  return baskets;
}
```

Four details carry the solution:

- **Sorting** makes both shortcuts possible.
- **Passing `i + 1`** means items are only picked in one order, so 2 then 5 never comes back as 5 then 2.
- **Skipping equal prices** at the same point avoids listing a basket twice.
- **Copying the basket** when saving it matters, because the original keeps changing.

## What it costs

With $n$ items there are $2^n$ possible baskets, and in the worst case the search looks at a large share of them. Giving up early helps a great deal in practice but does not change that limit. If you only need to *count* the baskets, or find out whether one exists, the next chapter has a faster way.

## Try it

1. Place eight queens on a chessboard so that none attacks another. What do you need to remember to check a square in constant time?
2. List every way to split a string into words from a dictionary.
