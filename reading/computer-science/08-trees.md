# Trees and tries
**Skills:** trees
**In short:** Nodes with children and no loops. Most tree code is a short recursive function that visits each node once.

A tree is a node with zero or more children, each of which is also a tree. Folders, the DOM, a company org chart, and a parsed expression are all trees. Because each child is itself a tree, recursion fits them perfectly.

## Words

- **Root:** the top node. **Leaf:** a node with no children.
- **Depth:** how far a node is from the root. **Height:** the longest path down to a leaf.
- **Binary tree:** each node has at most two children, `left` and `right`.

```ts
interface TreeNode {
  value: number;
  left: TreeNode | null;
  right: TreeNode | null;
}
```

## Depth-first: the recursive shape

Most questions about a tree are "ask each child, then combine":

```ts
function sum(node: TreeNode | null): number {
  if (!node) return 0;                     // an empty tree
  return node.value + sum(node.left) + sum(node.right);
}

function count(node: TreeNode | null): number {
  if (!node) return 0;
  return 1 + count(node.left) + count(node.right);
}
```

Each node is visited once, so it's O(n). Space is O(h), the height, for the call stack.

The order you do the work in has names:

- **Pre-order:** this node, then children. Good for copying a tree, or printing an outline.
- **In-order** (binary trees): left, this node, right. On a binary search tree, this visits values in sorted order.
- **Post-order:** children, then this node. Good when a node needs its children's answers first, like folder sizes.

## Breadth-first: level by level

To visit nodes level by level (all depth 1, then all depth 2), use a queue instead of recursion:

```ts
function levels(root: TreeNode | null): number[][] {
  const out: number[][] = [];
  let row = root ? [root] : [];
  while (row.length) {
    out.push(row.map((n) => n.value));
    row = row.flatMap((n) => [n.left, n.right].filter((c) => c !== null));
  }
  return out;
}
```

## Binary search trees

A BST keeps a rule at every node: everything on the left is smaller, everything on the right is bigger. That makes finding a value like binary search: go left or right, halving the work each step. It's O(log n) if the tree is balanced, but O(n) if it has turned into a long chain.

## Tries

A trie is a tree for strings, one letter per level. Each node has a child per next letter, and a flag that says "a word ends here". Words that share a start share a path, so "all words starting with `ca`" is: walk `c`, then `a`, then collect everything below.

```ts
class TrieNode {
  children = new Map<string, TrieNode>();
  isWord = false;
}
```

## When to reach for it

- The data is nested or hierarchical.
- You need prefixes of strings (trie).
- You need sorted data that changes often (balanced BST, though in JavaScript a sorted array plus binary search is often enough).

## Watch out for

- The base case is usually `null` (an empty tree), not a leaf. Handling `null` once is simpler than checking both children everywhere.
- Very deep trees can overflow the stack. Use an explicit stack if depth could be in the thousands.
- In a BST check, each node must respect *all* its ancestors, not only its parent.

## Try it

Write `leaves(node)`: how many leaves a binary tree has.

<details>
<summary>One way to do it</summary>

```ts
function leaves(node: TreeNode | null): number {
  if (!node) return 0;
  if (!node.left && !node.right) return 1;
  return leaves(node.left) + leaves(node.right);
}
```

Two base cases: an empty tree has no leaves, and a node with no children *is* one. Everything else asks its children and adds.

</details>
