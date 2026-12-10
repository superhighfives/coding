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

Put the new item at the end of the array. Then compare it with its parent. If it's smaller, swap them, and compare again from the parent's index. Stop when the parent is smaller or equal, or when the item reaches the root.

Push 5, 3, 8 and 1 into an empty min-heap:

| Push | Array after the append | Swaps                   | Array after    |
| ---- | ---------------------- | ----------------------- | -------------- |
| 5    | 5                      | none                    | 5              |
| 3    | 5, 3                   | 3 < 5                   | 3, 5           |
| 8    | 3, 5, 8                | none, 8 > 3             | 3, 5, 8        |
| 1    | 3, 5, 8, 1             | 1 < 5, then 1 < 3       | 1, 3, 8, 5     |

The last push climbs two levels: from index 3 to its parent at 1, then to the root at 0.

## Removing the top: sift down

Take the root; that's the answer. Move the last item into the root's place. Then compare it with its children. If the smaller child is smaller than it, swap them, and repeat from that child's index. Stop when both children are bigger or equal, or when there are no children.

Pop from `1, 3, 8, 5`: take 1, and move 5 to the root, giving `5, 3, 8`. Its children are 3 and 8. The smaller is 3, and 3 < 5, so swap: `3, 5, 8`. Index 1 has no children, so stop. The next pop would return 3.

Each sift moves one level per step, and the tree is about log₂ n levels tall, so both are O(log n). The details to get right are the index formulas, the empty-heap case, and picking the *smaller* child when sifting down.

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

Push 7, 2, 9, 4 and 1 into an empty min-heap, one at a time, and write the array after each push. Then pop once, and write the array again.

<details>
<summary>The answer</summary>

| Step   | Array           |
| ------ | --------------- |
| push 7 | 7               |
| push 2 | 2, 7            |
| push 9 | 2, 7, 9         |
| push 4 | 2, 4, 9, 7      |
| push 1 | 1, 2, 9, 7, 4   |
| pop    | 2, 4, 9, 7      |

Pushing 4 swaps it with 7. Pushing 1 swaps it with 4, then with 2. The pop returns 1, moves 4 to the root, and swaps it with its smaller child, 2. At index 1, its only child is 7, which is bigger, so it stops.

</details>
