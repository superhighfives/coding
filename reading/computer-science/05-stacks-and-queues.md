# Stacks and queues
**Skills:** stacks-queues
**In short:** A stack hands back the newest item first; a queue hands back the oldest. Picking the right one is often the whole trick.

Both are just lists with a rule about which end you take from. The rule is what makes them useful: it matches the order a problem needs things handled in.

## Stack: last in, first out

Think of a pile of plates. You add to the top and take from the top.

```ts
const stack: string[] = [];
stack.push("a");
stack.push("b");
stack.pop();       // "b": the newest
stack.at(-1);      // "a": peek without removing
stack.length === 0; // is it empty?
```

`push` and `pop` work on the end of an array, so both are O(1).

Reach for a stack when the most recent thing is the one you need to deal with next:

- **Undo:** the last change is the first to reverse.
- **Matching pairs:** an opening tag waits on the stack until its closing tag arrives.
- **Going back:** browser history, or backtracking out of a dead end in a maze.
- **Nested things:** each time you go one level deeper, push; each time you come out, pop.

Recursion uses a stack too (the call stack). Any recursive function can be rewritten with your own stack and a loop, which avoids stack overflows on deep input.

## Queue: first in, first out

Think of a line at a shop. People join at the back and leave from the front.

```ts
const queue: string[] = [];
queue.push("first");
queue.push("second");
queue.shift();     // "first": the oldest
```

Reach for a queue when things should be handled in the order they arrived:

- **Jobs and tasks**, processed fairly.
- **Breadth-first search:** explore everything one step away before anything two steps away.
- **Buffers:** messages waiting to be sent.

## The shift problem

`shift()` removes the first item, so every other item moves down one place. That's O(n). For a few items it doesn't matter, but in a loop over thousands it turns O(n) work into O(n²).

The simple fix is to keep a `head` index and never actually remove anything:

```ts
const items: number[] = [1, 2, 3];
let head = 0;
while (head < items.length) {
  const next = items[head++]; // O(1)
  // ... may push more onto items
}
```

For a long-lived queue, a class that wraps this (and tidies up the used part now and then) or a linked list gives O(1) at both ends.

## Deque

A double-ended queue lets you add and remove at both ends. Arrays can do it (`unshift` and `shift` at the front), but the front is O(n). It's handy for "keep the last N" windows.

## When to reach for which

Ask: "when I take the next item, do I want the newest or the oldest?" Newest means stack. Oldest means queue. If you want the *smallest* or *most urgent*, you need a heap instead.

## Watch out for

- Popping from an empty array gives `undefined`, not an error. Check the length first if empty is possible.
- When a stack-based check finishes, check the stack is empty too. Leftover items mean something was never closed.

## Try it

Write `squash(s: string): string`, which repeatedly removes pairs of the same letter next to each other. `squash("abbaca")` is `"ca"`: remove `bb` to get `"aaca"`, then `aa` to get `"ca"`.

<details>
<summary>One way to do it</summary>

```ts
function squash(s: string): string {
  const stack: string[] = [];
  for (const ch of s) {
    if (stack.at(-1) === ch) stack.pop();
    else stack.push(ch);
  }
  return stack.join("");
}
```

The stack holds what's left so far. Each new letter only ever pairs with the newest leftover, which is the top of the stack. O(n) time and space.

</details>
