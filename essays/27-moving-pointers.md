# Moving pointers, not data

**In short:** A linked list keeps order in the links between nodes, not in positions. So once you hold the right node, you insert or remove in O(1) by changing a few references. The price is that there is no index, and finding a node is a walk.
**Minutes:** 9
**Reading:** linked-lists
**Practice:** REV, LRU, BUF, MEM
**Kind:** Build

## The short version

How a linked list changes order by moving references instead of shifting items. What you need to know:

- An array keeps order by position. An insert at the front or in the middle shifts every later item, which is O(n).
- A linked list keeps order in links. Each node holds a value and a reference to the next node. A reference is the address of one object, not a copy.
- Once you hold a node, an insert after it is O(1). Finding the node is a walk from the head, which is O(n).
- Before you overwrite a reference, make sure something else holds what it pointed at. Swap the two lines below, and the rest of the list is lost.
- A dummy head or a sentinel removes the special case at the ends. Add `prev` to unlink a node you hold, and a `Map` from key to node to find it without a walk.

```ts
function insertAfter(node: Song, value: string): void {
  const fresh: Song = { value, next: null };
  fresh.next = node.next; // hold on to the rest
  node.next = fresh; // then link the new node in
}
// A → B → C, insert X after B: A → B → X → C
```

---

You're listening to a playlist. You tap "Play next" on a song, and the app puts it right after the current one.

If the playlist is an array, that tap moves every later song along by one slot. A linked list does the same job by changing two references. This essay is about how that works, the order the changes must happen in, and when the trade isn't worth it.

## Why arrays shift

An array stores its items side by side. Position is the order. That's why `songs[2]` is instant: the engine jumps straight to the slot.

The same fact makes inserts slow. To make room at the front, every item must move one slot to the right:

```ts
const queue = ["B", "C", "D"];
queue.unshift("A"); // ["A", "B", "C", "D"]
queue.splice(2, 0, "X"); // ["A", "B", "X", "C", "D"]
```

Here is what `unshift` does:

| Step | Moves    | Array          |
| ---- | -------- | -------------- |
| 1    | D to 3   | `[B, C, D, D]` |
| 2    | C to 2   | `[B, C, C, D]` |
| 3    | B to 1   | `[B, B, C, D]` |
| 4    | A into 0 | `[A, B, C, D]` |

That's one move for each item already there, so it's O(n). `splice` moves everything after the insert point, and a remove shifts the other way. The [essay on counting the work](/essays/counting-the-work) shows how this adds up: n inserts at the front cost O(n²).

## A node and a reference

A linked list stores order somewhere else. Each item lives in its own small object, called a node, and each node says which node comes next:

```ts
type Song = { value: string; next: Song | null };

const c: Song = { value: "C", next: null };
const b: Song = { value: "B", next: c };
const a: Song = { value: "A", next: b };
```

The first node is the head, and the last node's `next` is `null`. The nodes can be anywhere in memory. Order comes only from the `next` fields.

`next` doesn't hold a copy of the next song. It holds a reference, which is the address of one object. The [essay on what "equal" means](/essays/what-equal-means) explains this. So `a.next === b` is `true`, and a variable `current` that points at `b` points at the same node as `a.next`. If you hold a node, you can change what comes after it without touching anything else.

## Two lines, in the right order

To play a song next, make a new node and link it in after the current one:

```ts
function insertAfter(node: Song, value: string): void {
  const fresh: Song = { value, next: null };
  fresh.next = node.next; // hold on to the rest
  node.next = fresh; // then link the new node in
}
```

Nothing shifts, so it's O(1) for three songs or three million.

Think of a train. To add a car after car B, couple the new car to car C first, then couple B to the new car. If you unhook B from C first, the rest of the train rolls away. Here is the insert of `X` after `B` in `A → B → C`, in the right order:

| Step | Line                     | `B.next` | `X.next` | Walk from A |
| ---- | ------------------------ | -------- | -------- | ----------- |
| 1    | `fresh.next = node.next` | C        | C        | A, B, C     |
| 2    | `node.next = fresh`      | X        | C        | A, B, X, C  |

After step 1, `X` points into the list, but nothing points at `X` yet. Step 2 links it in.

Now swap the two lines:

| Step | Line                     | `B.next` | `X.next` | Walk from A      |
| ---- | ------------------------ | -------- | -------- | ---------------- |
| 1    | `node.next = fresh`      | X        | `null`   | A, B, X          |
| 2    | `fresh.next = node.next` | X        | X        | A, B, X, X, X, … |

Step 1 overwrites the only reference to `C`, so the rest of the list is gone. Step 2 makes it worse: `node.next` is already `X`, so `X` points at itself, and a walk never ends.

The rule: **before you overwrite a reference, make sure something else holds what it pointed at.** Draw boxes and arrows on paper and cross out each arrow as you change it.

## The price is the walk

A list has no `list[2]`. To reach a node, you start at the head and follow `next` until you find it, which is O(n). So "insert in O(1)" has a condition: **once you hold the right node**. If you must search for the place first, the search costs O(n), and the cheap insert saves you nothing.

The playlist works because the app already holds the current song. Good uses of a list are like that.

## A dummy head

To remove a node, you change the `next` of the node before it. The first node has no node before it, so you change `head` instead. That second branch repeats in every function that changes the list.

A dummy head removes it. Put a fake node in front of the real head, and every real node has a node before it:

```ts
function removeAll(head: Song | null, value: string): Song | null {
  const dummy: Song = { value: "", next: head };
  let node = dummy;
  while (node.next !== null) {
    if (node.next.value === value) node.next = node.next.next;
    else node = node.next;
  }
  return dummy.next;
}
```

Removing `"A"` from `A, A, B, A` gives `B`, and from a list of one `A` gives `null`, with no branch for the head. Note that `node` moves only when it doesn't remove, because after a remove, `node.next` is a node it hasn't checked yet.

## Two directions

Now say the user closes a browser tab, and you hold the tab's node. In a singly linked list, you need the node before it, and only a walk from the head finds that. The fix is a second reference in each node, back to the node before it:

```ts
class Tab {
  prev: Tab = this;
  next: Tab = this;
  constructor(public id: string) {}
}

function insertAfter(node: Tab, fresh: Tab): void {
  fresh.prev = node;
  fresh.next = node.next;
  node.next.prev = fresh;
  node.next = fresh;
}

function unlink(node: Tab): void {
  node.prev.next = node.next;
  node.next.prev = node.prev;
  node.prev = node;
  node.next = node;
}
```

There's no `null` here. The list is one sentinel node whose `next` is the first tab and whose `prev` is the last. An empty list is a sentinel that points at itself. That's the dummy head taken all the way: every real node has a node on each side, so `unlink` never checks for an end.

Order still matters in `insertAfter`. The new node's own arrows go first, since nothing reads them yet. Then `node.next.prev` changes before `node.next`, because after the last line `node.next` means something else.

The cost is one more reference per node. Pay it when you must remove a node you hold, or walk backward.

## A Map that points into the list

When the user closes the tab with id `"mail"`, you have a string, not a node. A walk to find it is O(n) again. So keep a `Map` beside the list, from id to node:

```ts
const ends = new Tab("");
const byId = new Map<string, Tab>();

function open(id: string): void {
  const tab = new Tab(id);
  insertAfter(ends.prev, tab);
  byId.set(id, tab);
}

function close(id: string): void {
  const tab = byId.get(id);
  if (tab === undefined) return;
  unlink(tab);
  byId.delete(id);
}
```

Open `mail`, `docs`, `news` and `chat`, then close `news`, and a walk from `ends.next` gives `mail, docs, chat`.

Each structure answers one question. The `Map` answers "where is this one?" in O(1). The list answers "what order are they in?" and lets you change that order in O(1). The [essay on the Map habit](/essays/the-map-habit) makes the same move: replace a search with a lookup. To drag a tab to a new place, look it up, `unlink` it, then `insertAfter` its new neighbor. That's three O(1) steps.

This pairing is the classic answer when the order changes all the time and you must also reach any item by its key.

The two must stay in step. Put both changes in one function, as `open` and `close` do, so no caller can do half.

## When an array still wins

Big-O counts steps, not the time each step takes. A CPU reads memory in chunks, so a walk over an array gets many items in each chunk. List nodes can be anywhere, and each `next` may jump to memory the CPU hasn't loaded. For a scan, an array is often many times faster.

Other reasons to pick an array:

- **Small n.** A to-do list of 30 items doesn't need a list.
- **Index access.** "Show songs 40 to 60" is a `slice` on an array and a walk on a list.
- **Simplicity.** Every reader knows `splice`. A list is a class, a sentinel and rules to keep.
- **Moves to a neighbor.** To move a to-do item up one place, swap it with the item above. That's O(1) in an array too.

Pick a list when you hold nodes, the order changes often, and shifting shows up when you measure.

## Reusing slots

Every removed node is garbage for the engine to collect, and busy code makes a lot of it.

One fix keeps nodes in arrays, with numbers in place of references: `next[i]` is the slot after slot `i`. A removed node's slot goes onto a second chain of empty slots, called a free list, and the next insert takes a slot from there first. It's the same idea used on itself. You'll rarely need it in TypeScript, but game engines and databases use it.

## Where the questions use this

- [Reverse a linked list](/q/REV) is all about the order of reference updates. Draw a list of three nodes on paper and change one arrow at a time before you write code.
- [LRU cache](/q/LRU) asks for two operations that are both O(1). Before you write it, decide which question each part of your design answers.
- [Text editor buffer](/q/BUF) is about where edits happen and what each one costs. Count that cost before you change your design.
- [Memory allocator](/q/MEM) changes its data on almost every call. For each structure you consider, count what a find, an insert and a remove cost.

## To sum up

A linked list keeps order in references, not positions. If you hold a node, you insert after it in O(1), where an array shifts every later item. Before you overwrite a reference, make sure something else holds what it pointed at. A dummy head or a sentinel removes the special case at the ends. Add `prev` to remove a node you hold, and a `Map` to find one without a walk. If you can't get the node cheaply, an array is often faster and always simpler.
