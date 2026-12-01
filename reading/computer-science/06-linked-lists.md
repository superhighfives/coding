# Linked lists
**Skills:** linked-lists
**In short:** A chain of nodes, each pointing at the next. Adding and removing are O(1) once you're in the right place, but finding a place is O(n).

An array keeps its items side by side in memory, so you can jump to any index. A linked list doesn't. Each node holds a value and a pointer to the next node, and you get around by following pointers. That trade makes some things much cheaper and others much more expensive.

## A node

```ts
class ListNode<T> {
  constructor(
    public value: T,
    public next: ListNode<T> | null = null,
  ) {}
}

// 1 -> 2 -> 3
const head = new ListNode(1, new ListNode(2, new ListNode(3)));
```

The list *is* its first node, called the head. The last node's `next` is `null`.

## Walking it

```ts
let node = head;
while (node) {
  console.log(node.value);
  node = node.next;
}
```

Almost every linked-list function is this loop with something extra.

## Changing it

To insert or remove, you change pointers. The order you change them in matters, because the moment you overwrite a `next`, you lose whatever it pointed at.

```ts
// Insert `fresh` after `node`
fresh.next = node.next;  // first, hold on to the rest
node.next = fresh;       // then link it in

// Remove the node after `node`
node.next = node.next?.next ?? null;
```

Both are O(1). In an array, inserting in the middle is O(n) because everything after it moves.

Drawing boxes and arrows on paper really helps here. Most linked-list bugs come from losing track of a pointer.

## Tricks worth knowing

- **Dummy head:** start with a fake node in front of the real head. Then "insert at the front" and "remove the first node" aren't special cases. Return `dummy.next` at the end.
- **Slow and fast pointers:** move one pointer one step and another two steps. When fast reaches the end, slow is in the middle. If there's a loop, fast eventually laps slow and they meet.
- **Three pointers:** `prev`, `current` and `next` let you rewire nodes as you walk, without losing the rest of the list.

## Doubly linked lists

Give each node a `prev` pointer too, and you can remove any node in O(1) if you already have it, and walk backwards. Pair one with a `Map` from key to node, and you can find a node in O(1) *and* move it in O(1). That combination is behind many caches.

## When to reach for it

- You add and remove in the middle often, and you already have a pointer to where.
- You need O(1) at both ends of a queue.
- The problem gives you one (a lot of interview questions do).

For most everyday code, an array is faster in practice because it's kinder to the CPU cache. Use a list when its O(1) moves matter.

## Watch out for

- `null` checks: `node.next.next` crashes at the end of the list. Check each step.
- Losing the rest of the list by overwriting `next` too early.
- Forgetting to update the head when the first node changes.

## Try it

Write `middle(head)`, which returns the middle node (the second middle one for an even length) in one pass.

<details>
<summary>One way to do it</summary>

```ts
function middle<T>(head: ListNode<T>): ListNode<T> {
  let slow = head;
  let fast: ListNode<T> | null = head;
  while (fast?.next && slow.next) {
    slow = slow.next;
    fast = fast.next.next;
  }
  return slow;
}
```

The `slow.next` check is only there for TypeScript: `fast` is always ahead, so it runs out first. `fast` moves twice as quickly, so when it runs out of list, `slow` has gone halfway. For `1 -> 2 -> 3 -> 4`, it returns the node holding `3`.

</details>
