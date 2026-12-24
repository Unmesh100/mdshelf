# 10. Trees and Tries

A tree is a node with smaller trees hanging from it. That definition repeats itself, and so do most good solutions: answer the question for each branch, then combine the answers.

## Two directions for information

- **Upwards.** Each branch reports something to its parent, such as its height or its total. The work happens after the recursive calls.
- **Downwards.** The parent passes something to each branch, such as a limit or the path so far. The work happens before the calls.

Before writing code, finish this sentence: "Given a node, my function returns ...". If that is hard to do, the plan is not ready.

## Limits passed downwards

In a search tree, everything to the left of a node is smaller and everything to the right is larger. Is a given tree a valid search tree?

Comparing each node with its own children is not enough. A value deep in the left branch might be larger than the root. Instead, pass down the range each branch has to stay within.

### Python
```python
class TreeNode:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

def is_search_tree(node, low=float("-inf"), high=float("inf")):
    if node is None:
        return True
    if not low < node.value < high:
        return False
    return (is_search_tree(node.left, low, node.value)
            and is_search_tree(node.right, node.value, high))
```

### JavaScript
```javascript
class TreeNode {
  constructor(value, left = null, right = null) {
    this.value = value;
    this.left = left;
    this.right = right;
  }
}

function isSearchTree(node, low = -Infinity, high = Infinity) {
  if (!node) return true;
  if (!(low < node.value && node.value < high)) return false;
  return isSearchTree(node.left, low, node.value) && isSearchTree(node.right, node.value, high);
}
```

Every node is checked once, so the time is $O(n)$. The space is the depth of the recursion, which is $O(n)$ for a tree that is one long branch.

## Words that share a beginning

A trie is a tree of letters. Each path from the root spells a prefix, and words that begin alike share the same path. That makes it a natural fit for suggestions as someone types.

### Python
```python
class Suggester:
    def __init__(self):
        self.root = {}

    def add(self, word):
        node = self.root
        for letter in word:
            node = node.setdefault(letter, {})
        node[""] = True  # a complete word ends here

    def suggest(self, prefix):
        node = self.root
        for letter in prefix:
            if letter not in node:
                return []
            node = node[letter]
        found = []

        def collect(node, word):
            for letter in sorted(node):
                if letter == "":
                    found.append(word)
                else:
                    collect(node[letter], word + letter)

        collect(node, prefix)
        return found
```

### JavaScript
```javascript
class Suggester {
  root = new Map();

  add(word) {
    let node = this.root;
    for (const letter of word) {
      if (!node.has(letter)) node.set(letter, new Map());
      node = node.get(letter);
    }
    node.set("", true); // a complete word ends here
  }

  suggest(prefix) {
    let node = this.root;
    for (const letter of prefix) {
      node = node.get(letter);
      if (!node) return [];
    }
    const found = [];
    const collect = (node, word) => {
      for (const letter of [...node.keys()].sort()) {
        if (letter === "") found.push(word);
        else collect(node.get(letter), word + letter);
      }
    };
    collect(node, prefix);
    return found;
  }
}
```

The end marker matters. Without it, a trie that holds only `carton` could not tell you whether `car` was ever added.

## Try it

1. Find the largest sum along any path from the root to a leaf.
2. Print a tree level by level. A queue is easier here than recursion.
