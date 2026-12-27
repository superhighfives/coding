# Why undo, brackets and the back button share a shape

**In short:** A stack gives back the most recent thing first. Several everyday problems need exactly that order, and once you see the shape, you find it everywhere.
**Minutes:** 8
**Reading:** stacks-and-queues, recursion, parsing, graphs
**Practice:** UND, RCH, BRK, CMD, EXR
**Kind:** Build

## The short version

This essay is about the stack, a list that gives back the newest item first, and the queue, which gives back the oldest. What you need to know:

- A **stack** adds and removes at one end. `push` adds to the end of an array, and `pop` removes from the end. This order is called LIFO, "last in, first out".
- Undo, the back button and balanced brackets all ask the same question: what is the newest thing still open? The top of a stack holds it.
- A **queue** takes from the front instead. This order is FIFO, "first in, first out". A breadth-first search uses a queue to visit the nearest items first.
- Recursion uses a hidden stack, the call stack. You can often move it into an array that you control.
- Keep the top at the end of the array. `shift` and `unshift` work at the front, which is slow on a large array.

```ts
const history: string[] = [];
history.push("typed hello");
history.push("made it bold");
history.pop(); // "made it bold": the last thing added
```

```ts
const line: string[] = [];
line.push("Ana");
line.push("Ben");
line.shift(); // "Ana": the first one in
```

---

Press Ctrl+Z in a text editor. The last change goes away first. Press it again and the change before that goes. You never reach the first change while a later one still exists. That order has a name, and a plain JavaScript array can hold it.

## Last in, first out

A **stack** is a list where you add and remove items at one end only. Adding is called **push**. Removing is called **pop**, and it returns the item it removed.

```ts
const history: string[] = [];
history.push("typed hello");
history.push("made it bold");
history.pop(); // "made it bold": the last thing added
```

Computer scientists call this **LIFO**, for "last in, first out". The item that went in last comes out first.

The **top** of a stack is the end you push to. In a JavaScript array, that is the last index. `history.at(-1)` looks at the top without removing it. Push and pop both work at that end, so each one takes the same small amount of work, however long the array gets.

Undo is the clearest example. Each edit goes on the stack. Undo pops the newest edit and reverses it. Redo needs a second stack for the edits you undid, which is the pattern in [the undo stack](/q/UND). A later step, [undo and redo commands](/q/CMD), wraps each edit in an object that knows how to reverse itself.

The browser back button works the same way. Think of it as two stacks. Each page you visit goes on the back stack. Pressing back pops a page off the back stack and pushes the current page onto the forward stack. Visiting a new page clears the forward stack. This is a simple model. Real browsers store more than this, but the order matches.

## Queue: first in, first out

A **queue** works the other way. The oldest item comes out first, like a line at a shop or a print queue that prints documents in the order they were sent.

```ts
const line: string[] = [];
line.push("Ana");
line.push("Ben");
line.shift(); // "Ana": the first one in
```

Here `push` still adds to the end, but `shift` removes from the front. The name is **FIFO**, for "first in, first out".

Queues show up when you search a [graph](/read/graphs). A graph is a set of things and the links between them, such as people and their friendships. Say Ana is friends with Ben and Cy, Ben is friends with Dee, and Cy is friends with Eli. To find everyone by distance from Ana, you visit one ring at a time. A queue does that:

| Step | Take from front | Add to back | Queue after |
| ---- | --------------- | ----------- | ----------- |
| 1    | Ana             | Ben, Cy     | Ben, Cy     |
| 2    | Ben             | Dee         | Cy, Dee     |
| 3    | Cy              | Eli         | Dee, Eli    |
| 4    | Dee             | nothing     | Eli         |
| 5    | Eli             | nothing     | empty       |

Ana, then her friends, then their friends. The order is nearest first. This method is called breadth-first search. The [reading on graphs](/read/graphs) explains the code, and [Who can I reach?](/q/RCH) uses it.

Swap the queue for a stack and the walk changes. Pop Cy first, then Eli, and you go deep down one branch before you return to Ben. The same data, and a different order, because of one choice of end.

## Brackets are a stack

Check whether `([]{})` is balanced, meaning every opening bracket has a matching closing bracket in the right order. Read it one character at a time, and keep a stack of the openings you still wait on.

An opening bracket goes on the stack. A closing bracket must match the item on top. If it does, pop that item. The table shows the top on the right:

| Read | Action                  | Stack |
| ---- | ----------------------- | ----- |
| `(`  | push                    | `(`   |
| `[`  | push                    | `( [` |
| `]`  | matches top `[`, so pop | `(`   |
| `{`  | push                    | `( {` |
| `}`  | matches top `{`, so pop | `(`   |
| `)`  | matches top `(`, so pop | empty |

The stack is empty at the end, so the string is balanced. Now try `(]`. The `]` arrives while `(` is on top. It does not match, so the string is broken. Try `([` too. The string ends with `[` still on the stack, so something was never closed.

The brackets close in the reverse order they opened. The newest opening must close first. That is the stack's rule. [Balanced brackets](/q/BRK) uses this rule directly, and [the reading on parsing](/read/parsing) shows the same idea for whole formats. Parsers that handle nested brackets, as in [the expression evaluator](/q/EXR), rely on it.

## Recursion uses a stack you don't see

A recursive function calls itself. Here is a small one:

```ts
function factorial(n: number): number {
  if (n <= 1) return 1;
  return n * factorial(n - 1);
}
```

Trace `factorial(3)`:

1. `factorial(3)` starts. It cannot finish until `factorial(2)` returns.
2. `factorial(2)` starts. It waits for `factorial(1)`.
3. `factorial(1)` hits the base case and returns `1`.
4. `factorial(2)` finishes with `2 * 1`, which is `2`.
5. `factorial(3)` finishes with `3 * 2`, which is `6`.

The waiting calls form a stack. JavaScript keeps it for you. It is called the **call stack**, and each waiting call keeps its own variables in a **frame**. If the stack grows too deep, JavaScript stops with a "Maximum call stack size exceeded" error. The [recursion reading](/read/recursion) gives the rough limit.

You can often move that stack into an array. Here is a function that adds every number in a nested list, such as `[1, [2, 3]]`:

```ts
type Nested = (number | Nested)[];

function sumNested(list: Nested): number {
  const stack: (number | Nested)[] = [list];
  let total = 0;
  for (let item = stack.pop(); item !== undefined; item = stack.pop()) {
    if (typeof item === "number") total += item;
    else for (const child of item) stack.push(child);
  }
  return total;
}
```

Trace `sumNested([1, [2, 3]])`. The stack holds work still to do, with the top on the right:

| Pop           | Action                  | Stack after | Total |
| ------------- | ----------------------- | ----------- | ----- |
| `[1, [2, 3]]` | list, push its children | `1, [2, 3]` | 0     |
| `[2, 3]`      | list, push its children | `1, 2, 3`   | 0     |
| `3`           | number, add             | `1, 2`      | 3     |
| `2`           | number, add             | `1`         | 5     |
| `1`           | number, add             | empty       | 6     |

The result is 6. The loop does what the call stack did, but the stack is now an array you can see. Its depth is limited by memory, not by JavaScript's call limit. A sum does not care about order, so this version works without any extra care. Other problems need the children in order, and then you push them in reverse.

## Common confusions

**`shift` is slow on a large array.** Removing the first item moves every other item one place along. In a loop over thousands of items, that cost adds up. For a queue that grows, keep a `head` index, as the [stacks and queues reading](/read/stacks-and-queues) shows. A single `shift` on a short array does not matter.

**The top is the end, not index 0.** Index 0 is the first item in the array, which makes it feel like the top. A stack built at index 0 needs `unshift` and `shift`, and both work at the front, which is the slow end. Put the top at the end and use `push` and `pop`.

**Popping an empty array gives `undefined`.** JavaScript does not throw. Check the length before you read a value you need, and check that the stack is empty at the end of a bracket check.

## One shape

Undo, the back button, brackets and recursion all ask the same question: what is the most recent thing still open? The answer is the top of a stack. When the oldest item matters more, as in a line or a breadth-first search, you want a queue instead. The choice is the rule for which end you take from, and that choice often decides how simple the solution is.

The next time a problem says "go back", "close", or "undo", ask what the newest open item is. Then check whether a stack holds it.
