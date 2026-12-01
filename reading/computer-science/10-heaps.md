# Heaps
**Skills:** heaps
**In short:** A heap always knows its smallest (or largest) item, and adding or removing costs O(log n). It's how you build a priority queue.

A queue hands back the oldest item. Sometimes you want the most urgent: the job with the highest priority, the next timer to fire, the cheapest route so far. Sorting the whole list every time something changes costs O(n log n). A heap gets you the top item in O(1), and keeps itself in order in O(log n) per change.

JavaScript doesn't have a built-in heap, so you'll write a small one when you need it.

## The idea

A min-heap is a binary tree with one rule: every parent is smaller than or equal to its children. That means the smallest item is always at the root. It doesn't say anything about left versus right, so a heap is *not* fully sorted. It's only sorted enough.

The tree lives in a plain array. For the item at index `i`:

- its parent is at `Math.floor((i - 1) / 2)`
- its children are at `2 * i + 1` and `2 * i + 2`

## Adding: sift up

Put the new item at the end, then swap it with its parent while it's smaller than the parent.

```ts
class MinHeap {
  #items: number[] = [];

  get size() {
    return this.#items.length;
  }

  peek(): number | undefined {
    return this.#items[0];
  }

  push(value: number): void {
    const a = this.#items;
    a.push(value);
    let i = a.length - 1;
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (a[parent] <= a[i]) break;
      [a[parent], a[i]] = [a[i], a[parent]];
      i = parent;
    }
  }
}
```

## Removing the top: sift down

Take the root. Move the last item into the root's place, then swap it with its smaller child while it's bigger than that child.

```ts
  pop(): number | undefined {
    const a = this.#items;
    const top = a[0];
    const last = a.pop();
    if (a.length === 0 || last === undefined) return top;
    a[0] = last;
    let i = 0;
    while (true) {
      const l = 2 * i + 1;
      const r = l + 1;
      let smallest = i;
      if (l < a.length && a[l] < a[smallest]) smallest = l;
      if (r < a.length && a[r] < a[smallest]) smallest = r;
      if (smallest === i) break;
      [a[smallest], a[i]] = [a[i], a[smallest]];
      i = smallest;
    }
    return top;
  }
```

Each sift moves one level per step, and the tree is about log₂ n levels tall, so both are O(log n).

To store objects (jobs, routes), compare with a function instead of `<`: pass a `compare(a, b)` into the constructor, the same way you'd pass one to `sort`.

## Top k

"The k biggest of n items" is a classic heap job. Keep a *min*-heap of size k. For each item, push it; if the heap grows past k, pop the smallest. At the end the heap holds the k biggest. That's O(n log k), better than sorting everything when k is small.

## When to reach for it

- You repeatedly need the smallest or largest of a changing collection.
- Scheduling: run the job with the earliest time or highest priority next.
- Top k, or "the kth largest".
- Shortest paths with weights (Dijkstra).

If the collection doesn't change after you build it, sorting once is simpler.

## Watch out for

- A heap isn't sorted. Reading `#items` in order doesn't give sorted output. Pop repeatedly instead.
- For a max-heap, flip the comparison, or store negated numbers in a min-heap.
- With ties, a heap doesn't keep insertion order. If order matters, add a tie-breaker (like a counter) to the comparison.

## Try it

Using the `MinHeap` above, write `smallestK(nums: number[], k: number): number[]`, which returns the k smallest numbers in ascending order.

<details>
<summary>One way to do it</summary>

```ts
function smallestK(nums: number[], k: number): number[] {
  const heap = new MinHeap();
  for (const n of nums) heap.push(n);
  const out: number[] = [];
  while (out.length < k && heap.size > 0) {
    const next = heap.pop();
    if (next !== undefined) out.push(next);
  }
  return out;
}
```

Pushing all n items is O(n log n), and k pops is O(k log n). (The "top k" trick above, with a max-heap of size k, gets this down to O(n log k).)

</details>
