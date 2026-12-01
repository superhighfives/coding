# Two pointers
**Skills:** two-pointers
**In short:** Two indexes walking through a sequence, from both ends or at different speeds, so one pass does the work of a nested loop.

Many problems look like they need every pair of items, which is O(n²). When the data is sorted, or has some order you can use, two indexes moving in a planned way can often get there in O(n).

## Pattern 1: from both ends

Start one pointer at the front and one at the back. Look at both, decide which one to move, and stop when they meet.

Checking whether an array reads the same both ways:

```ts
function isMirror(items: number[]): boolean {
  let left = 0;
  let right = items.length - 1;
  while (left < right) {
    if (items[left] !== items[right]) return false;
    left++;
    right--;
  }
  return true;
}
```

The power comes when the data is sorted. Then moving a pointer has a predictable effect: moving the left one inward makes its value bigger, moving the right one inward makes it smaller. So at each step you can rule out a whole set of pairs at once, instead of trying each one.

## Pattern 2: two arrays side by side

One pointer in each array. Compare, take the smaller, move that pointer. This is the heart of merge sort:

```ts
function mergeSorted(a: number[], b: number[]): number[] {
  const out: number[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] <= b[j]) out.push(a[i++]);
    else out.push(b[j++]);
  }
  // One side is used up; the rest of the other is already in order.
  return out.concat(a.slice(i), b.slice(j));
}
```

## Pattern 3: slow and fast

Both pointers go the same way, at different speeds. A "write" pointer marks where the next kept item goes, and a "read" pointer scans ahead. This is how you filter an array in place:

```ts
function removeZeros(items: number[]): number {
  let write = 0;
  for (let read = 0; read < items.length; read++) {
    if (items[read] !== 0) items[write++] = items[read];
  }
  return write; // the new length; items[0..write) are the kept ones
}
```

In linked lists, slow-and-fast pointers (one step versus two) find the middle or detect a loop.

## When to reach for it

- The input is sorted, or you're allowed to sort it.
- You're looking for a pair, or comparing the start with the end.
- You need to change an array in place with O(1) extra space.
- You're tempted to write a nested loop over the same array.

## Watch out for

- `while (left < right)` versus `<=`: decide whether the middle item, when they meet, needs checking.
- Make sure every path through the loop moves at least one pointer, or it never ends.
- Sorting first costs O(n log n). That's still better than O(n²), but if you need original indexes, remember them before you sort.

## Try it

Given a sorted array, remove duplicates in place and return how many unique values there are. `[1, 1, 2, 3, 3]` should return `3`, with the array starting `[1, 2, 3, ...]`.

<details>
<summary>One way to do it</summary>

```ts
function dedupeSorted(items: number[]): number {
  if (items.length === 0) return 0;
  let write = 1;
  for (let read = 1; read < items.length; read++) {
    if (items[read] !== items[write - 1]) items[write++] = items[read];
  }
  return write;
}
```

Because the array is sorted, duplicates sit next to each other. We only need to compare each item with the last one we kept. O(n) time, O(1) extra space.

</details>
