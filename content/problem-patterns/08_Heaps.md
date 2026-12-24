# 08. Heaps

A heap keeps one promise: the smallest item is always at hand. It does not keep the rest sorted, and that is what makes it cheap. Adding an item or removing the smallest takes $O(\log n)$ time, and looking at the smallest takes $O(1)$.

## Keep the best few

A phone system wants the `k` longest calls from a stream that is too long to store. Oddly, the right tool is a heap that exposes the *shortest* call.

Think of the heap as a leaderboard with `k` places. A new call only has to beat the weakest entry on the board, and the smallest item is exactly that entry.

### Python
```python
import heapq

def longest_calls(durations, k):
    board = []
    for duration in durations:
        if len(board) < k:
            heapq.heappush(board, duration)
        elif board and duration > board[0]:
            heapq.heapreplace(board, duration)
    return sorted(board, reverse=True)
```

### JavaScript
```javascript
class MinHeap {
  items = [];
  get size() {
    return this.items.length;
  }
  peek() {
    return this.items[0];
  }
  push(value) {
    const a = this.items;
    let i = a.push(value) - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (a[parent] <= a[i]) break;
      [a[parent], a[i]] = [a[i], a[parent]];
      i = parent;
    }
  }
  pop() {
    const a = this.items;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      while (true) {
        let least = i;
        for (const child of [2 * i + 1, 2 * i + 2]) {
          if (child < a.length && a[child] < a[least]) least = child;
        }
        if (least === i) break;
        [a[least], a[i]] = [a[i], a[least]];
        i = least;
      }
    }
    return top;
  }
}

function longestCalls(durations, k) {
  const board = new MinHeap();
  for (const duration of durations) {
    if (board.size < k) {
      board.push(duration);
    } else if (board.size && duration > board.peek()) {
      board.pop();
      board.push(duration);
    }
  }
  return board.items.sort((a, b) => b - a);
}
```

Python ships with `heapq`. JavaScript has no built-in heap, so the version above includes a small one.

For $n$ calls the time is $O(n \log k)$, and memory stays at $O(k)$ no matter how long the stream runs.

## How the array hides a tree

A heap is drawn as a tree but stored as a plain list. The children of the item at position $i$ are at $2i + 1$ and $2i + 2$. Each parent is no larger than its children, so the smallest item has to be at position 0.

## Heap, sort or neither?

| You need | Reach for |
| --- | --- |
| Only the smallest or largest item | One pass, no extra structure |
| The best `k` from many items | A heap of size `k` |
| The next smallest, again and again, while items arrive | A heap |
| Everything in order, once | A sort |

## Try it

1. Merge several sorted logs by keeping the next entry of each one in a heap.
2. Use two heaps, one for each half of the data, to report a running median.
