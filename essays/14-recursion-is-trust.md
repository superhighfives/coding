# Recursion is trust

**In short:** To write a recursive function, solve the smallest case, then assume the call already works on a smaller piece and use its answer. You don't trace the whole call tree in your head. That one habit makes nested data, trees and tries much easier to work with.
**Minutes:** 10
**Reading:** recursion, trees
**Practice:** FLT, WLK, BST, LCA, SUB, AUT
**Kind:** Classic

## The short version

To write a recursive function, answer the smallest case, then trust the call to work on a smaller piece. What you need to know:

- The **base case** is the smallest input you can answer straight away.
- The **recursive case** assumes the call already works on a smaller input, and uses that answer to finish the job. You don't trace every call in your head.
- The trust is safe when the base case is right and each call moves closer to it. That second rule is called **progress**.
- Information goes up through return values, and down through arguments, such as a `depth` for indenting a menu.
- Trust has two limits. Calls that overlap repeat work, so store each answer. Very deep input overflows the call stack, so keep your own stack in an array.

```ts
function digitSum(n: number): number {
  if (n < 10) return n; // base case
  return (n % 10) + digitSum(Math.floor(n / 10));
}
digitSum(4096); // 19
```

---

Most people meet recursion the same way. Someone shows a function that calls itself, and they try to follow it. One call opens another, and after four levels the trace falls apart.

That is the wrong method. Nobody writes a recursive function by tracing every call. You write it by trusting one call. This essay explains that trust, why it is safe, and where it stops being enough.

## Two questions

Every recursive function answers two questions:

1. What is the smallest input I can answer straight away? This is the **base case**.
2. If someone gave me the answer for a slightly smaller input, how would I finish the job? This is the **recursive case**.

Here is a warm-up. Add up the digits of a whole number, so `4096` gives `4 + 0 + 9 + 6`, which is 19.

```ts
function digitSum(n: number): number {
  if (n < 10) return n;
  return (n % 10) + digitSum(Math.floor(n / 10));
}
```

A number below 10 is one digit, so its sum is the number itself. That is the base case. For a bigger number, `n % 10` is the last digit, and `Math.floor(n / 10)` is every digit before it. If `digitSum` already works on that shorter number, you add the last digit and you are done.

Read the recursive line again. It does not say how the shorter number gets summed. It assumes that it does. That assumption is the trust.

## Why the trust is safe

The trust is not wishful thinking. It is the same argument as a proof by induction, and it holds when two things are true:

- The base case returns the right answer.
- Each call moves closer to the base case.

The second rule is called **progress**. `Math.floor(n / 10)` has one fewer digit than `n`, so every chain of calls reaches a one-digit number. If you forget progress, for example by calling `digitSum(n)` instead, the function never stops.

You don't need to trace calls to write the function. A trace is still useful to check it, once. Here is `digitSum(4096)`:

| Call             | Waits for       | Returns         |
| ---------------- | --------------- | --------------- |
| `digitSum(4096)` | `digitSum(409)` | `6 + 13`, so 19 |
| `digitSum(409)`  | `digitSum(40)`  | `9 + 4`, so 13  |
| `digitSum(40)`   | `digitSum(4)`   | `0 + 4`, so 4   |
| `digitSum(4)`    | nothing         | 4 (base case)   |

Read the table from the bottom up. That is the order the answers come back.

## The stack you don't see

Each row in that table waited for the row below it. JavaScript keeps those waiting calls on the **call stack**. Each call gets a frame that holds its own `n`. The newest call finishes first, and then the one that called it can continue. That is last in, first out, the same order as undo and bracket matching in [the essay on stacks](/essays/last-in-first-out). Each frame has its own variables, so an inner call cannot overwrite the outer call's `n`.

## Nested data is the natural home

A loop sums digits just as well. Recursion earns its place when the data is nested and you don't know how deep it goes.

Take a folder stored as a plain object. Each key is a name. A string value is a file, and an object value is another folder:

```ts
type Folder = { [name: string]: Folder | string };

function countFiles(folder: Folder): number {
  let total = 0;
  for (const entry of Object.values(folder)) {
    total += typeof entry === "string" ? 1 : countFiles(entry);
  }
  return total;
}
```

The type is recursive, so the function is too. A file counts as one. A subfolder is the same problem, smaller, so the function asks itself. The base case is hidden: an empty folder skips the loop and returns 0.

Here is a small project, and the order the calls finish in:

```ts
const project: Folder = {
  "README.md": "# Hello",
  src: {
    "main.ts": "start()",
    lib: { "math.ts": "add()", "text.ts": "trim()" },
  },
  assets: {},
};
countFiles(project); // 4
```

| Call finishes         | Adds up                            | Returns |
| --------------------- | ---------------------------------- | ------- |
| `countFiles(lib)`     | two files                          | 2       |
| `countFiles(src)`     | `main.ts` 1, `lib` 2               | 3       |
| `countFiles(assets)`  | nothing                            | 0       |
| `countFiles(project)` | `README.md` 1, `src` 3, `assets` 0 | 4       |

When you wrote `countFiles`, you never thought about `lib`. You thought about one folder and trusted the call for the rest.

[Flatten it](/q/FLT) is a good first test of this habit on nested arrays. Before you write any code, name the base case and the recursive case out loud.

## Trees: a node and its subtrees

A tree is a node with children, and each child is a tree. The [trees reading](/read/trees) lists the words: root, leaf, depth, height. The definition is recursive, so tree code usually is too.

The trust is the whole method here. You never ask how a subtree got its answer. You ask what one node does with it. [Walk a tree](/q/WLK) is the place to practice that question.

Trees also come in special shapes. A binary tree has at most two children, `left` and `right`. A binary search tree adds an ordering rule. An org chart is a tree where each person lists their reports. [Validate a binary search tree](/q/BST) and [Lowest common ancestor](/q/LCA) give you one of each to practice on.

## Down through arguments, up through returns

The most useful design question in recursive code is this: what does each call get from its caller, and what does it give back? Information can move in two directions.

**Up, through return values.** `countFiles` sends information up. Each call returns a result, and the caller combines them. The parent cannot finish until its children answer.

**Down, through arguments.** Sometimes a call needs context that only its ancestors have. Rendering a nested menu as indented text is an example. An item does not know how far to indent itself. Its parent does.

```ts
type MenuItem = { label: string; items: MenuItem[] };

function renderMenu(items: MenuItem[], depth = 0): string[] {
  const lines: string[] = [];
  for (const item of items) {
    lines.push(`${"  ".repeat(depth)}${item.label}`);
    lines.push(...renderMenu(item.items, depth + 1));
  }
  return lines;
}
```

Given a "File" menu with "New" and "Export", where "Export" has "PDF", and a "Help" menu after it, the calls look like this:

| Call               | `depth` | Lines it adds       |
| ------------------ | ------- | ------------------- |
| top-level items    | 0       | `File`, `Help`      |
| items under File   | 1       | `  New`, `  Export` |
| items under New    | 2       | none                |
| items under Export | 2       | `    PDF`           |

The output joins to:

```
File
  New
  Export
    PDF
Help
```

Each call gets `depth` from its caller and passes `depth + 1` to its children. The lines go up, and the context goes down. Many real functions do both. When one gives a wrong answer, check that each value comes from the call that actually knows it.

## A trie is a tree keyed by letters

Strings can form a tree too. A **trie** stores words one letter per level. Each node has a child for each next letter, so words that share a start share a path. Store "tea", "ten" and "to":

```
(root)
└── t
    ├── e
    │   ├── a   ← "tea" ends here
    │   └── n   ← "ten" ends here
    └── o       ← "to" ends here
```

The `t` node is stored once, though three words use it. The path to `e` exists, but "te" is not a word. So each node also needs a mark that says whether a word ends there.

A trie is still a node and its subtrees, so the same trust applies. A question about the `t` node is a question about the tries below it. The [trees reading](/read/trees) shows the node type, and [Autocomplete](/q/AUT) builds a full one, level by level.

## Trust has two limits

### Repeated work

Count the ways to climb `n` stairs when each step is one stair or two:

```ts
function ways(n: number): number {
  if (n <= 1) return 1;
  return ways(n - 1) + ways(n - 2);
}
```

The logic is correct. Your last move was either one stair or two, so add the two smaller answers. But each call starts two more, and they ask the same questions again and again:

| `n` | `ways(n)` | Calls made |
| --- | --------- | ---------- |
| 10  | 89        | 177        |
| 20  | 10,946    | 21,891     |
| 30  | 1,346,269 | 2,692,537  |

Trust tells you the answer is right. It tells you nothing about the cost. When the smaller pieces overlap, store each answer the first time you compute it. [The essay on counting the work](/essays/counting-the-work) shows how to see this growth before you run the code.

The folder and menu functions do not have this problem. In a tree, each node has one parent, so each subtree is visited once.

### Very deep input

The call stack has a limit. JavaScript gives you roughly ten thousand frames, and the exact number depends on the engine and the frame size. Make a folder nested 100,000 levels deep, and `countFiles` stops with `RangeError: Maximum call stack size exceeded`.

The fix is to keep the stack yourself, in an array:

```ts
function countFilesWithStack(root: Folder): number {
  const stack: Folder[] = [root];
  let total = 0;
  for (let folder = stack.pop(); folder !== undefined; folder = stack.pop()) {
    for (const entry of Object.values(folder)) {
      if (typeof entry === "string") total += 1;
      else stack.push(entry);
    }
  }
  return total;
}
```

The array holds the folders still to open, which is what the call frames held before. Its size is limited by memory, not by the engine's frame limit. The deep folder now gives 1, and `project` still gives 4.

Write the recursive version first, because it is easier to get right. Switch to an explicit stack when the input can be thousands of levels deep, such as a long chain or data from a user.

## Backtracking is the same trust

The [recursion reading](/read/recursion) also covers backtracking, where each call makes one choice and trusts deeper calls to finish the rest. It is a tree of choices that you never store. [Subsets and permutations](/q/SUB) is where to practice it.

## One habit

Write the base case first. Check that every call moves toward it. Then write the recursive case as if the call already works, because if the first two steps are right, it does. Decide what each call receives and what it gives back. Watch for repeated work and very deep input.

Nested values with no fixed depth also came up in [the essay on equality](/essays/what-equal-means). The same two questions apply there.
