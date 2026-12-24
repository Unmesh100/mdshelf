# 09. Linked Lists

In a linked list each item knows only where the next one is. Inserting in the middle is cheap, but there is no way to jump to an item or step backwards. Most linked list problems test whether you can work within those limits without losing your place.

## Turn the arrows around

To reverse a list, visit each node and point it at the one before it. Changing the arrow destroys your only route forward, so save that first.

### Python
```python
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next

def reverse(head):
    before = None
    while head:
        after = head.next
        head.next = before
        before, head = head, after
    return before
```

### JavaScript
```javascript
class Node {
  constructor(value, next = null) {
    this.value = value;
    this.next = next;
  }
}

function reverse(head) {
  let before = null;
  while (head) {
    const after = head.next;
    head.next = before;
    before = head;
    head = after;
  }
  return before;
}
```

At every moment there are two lists: a finished one that starts at `before` and an untouched one that starts at `head`. If you can say what each variable points to, the order of the four steps follows.

## Two speeds

Does a list ever loop back on itself? You could store every node you visit, but there is a way that needs no memory. Send two walkers along the list, one taking single steps and the other taking double steps.

If the list ends, the fast walker finds the end. If it loops, both walkers end up inside the loop, and the gap between them closes by one on every turn, so they must meet.

### Python
```python
def has_loop(head):
    slow = fast = head
    while fast and fast.next:
        slow = slow.next
        fast = fast.next.next
        if slow is fast:
            return True
    return False
```

### JavaScript
```javascript
function hasLoop(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
    if (slow === fast) return true;
  }
  return false;
}
```

Compare the nodes themselves, not their values. Two different nodes can hold the same value.

## A stand-in for the head

Removing the first node is awkward because nothing points to it. Put a temporary node in front of the list, work as usual, and return whatever follows the temporary node. The special case disappears.

## Try it

1. Use the two walkers to find the middle of a list in one pass.
2. Check whether a list reads the same in both directions, using constant extra space.
