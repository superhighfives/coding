# When you only need the best one

**In short:** A heap keeps the smallest (or largest) item ready to read, and adds or removes an item in O(log n). It beats sorting when items keep arriving, or when you only need the top few. When the data is small and fixed, a sort is simpler.
**Minutes:** 9
**Reading:** heaps, sorting
**Practice:** TOP, KTH, RTY, RTE, BAT
**Kind:** Classic

## The short version

How a heap finds the best item without sorting the rest. What you need to know:

- If the data is small and fixed, a scan or a sort is enough, and it is easier to read.
- A min-heap is an array where each parent is smaller than or equal to its children. So the smallest item is always at index 0.
- `push` and `pop` cost O(log n), because each swap moves one level in a tree about log₂ n levels tall.
- The comparator picks min or max. It must also break ties, because a heap is not stable: it loses arrival order.
- To keep the best k, keep at most k items with the weakest on top. To delete, mark the item in a `Set` and skip it when it reaches the top.

```ts
const laps = [83.4, 81.9, 85.0, 82.2, 81.7];
Math.min(...laps); // 81.7
laps.toSorted((a, b) => a - b).slice(0, 3); // [81.7, 81.9, 82.2]

// Earliest first. At the same minute, by label.
const alarms = new Heap<Alarm>(
  (a, b) => a.at - b.at || a.label.localeCompare(b.label),
);
```

---

A phone has a clock app with forty alarms. Some repeat, some are one-off, and the user adds and deletes them all day. The app has one job at any moment: know which alarm rings next.

The first version sorts the array after every change. That works, but each sort orders all forty alarms when the app only reads the first one. With four thousand timers on a server, the waste starts to matter.

A heap knows the best item without ordering the rest.

## When a sort is enough

Start with the cases where you don't need a heap. If the data arrives once and you need the best one, one pass with a running best is O(n):

```ts
const laps = [83.4, 81.9, 85.0, 82.2, 81.7];
Math.min(...laps); // 81.7
```

If you need the best few, once, from a small list, sort a copy and slice:

```ts
laps.toSorted((a, b) => a - b).slice(0, 3); // [81.7, 81.9, 82.2]
```

The sort is O(n log n), and for a few hundred items that is nothing. Every reader understands it at a glance. The [essay on ties](/essays/sorting-is-about-ties) covers the comparator, and [the essay on counting the work](/essays/counting-the-work) shows how to tell when the cost starts to matter.

A heap earns its place when the collection keeps changing and you keep asking for the best item. Then a sort after each change does the whole job again, every time.

## A tree that lives in an array

A min-heap is a binary tree with one rule: each parent is smaller than or equal to its children. So the smallest item is always at the root. The rule says nothing about left and right. A heap is not sorted, only sorted enough to know its top.

The tree lives in a plain array, in level order, with no nodes or pointers. For the item at index `i`:

- its parent is at `(i - 1) >> 1`, which is `Math.floor((i - 1) / 2)` for these indices
- its children are at `2i + 1` and `2i + 2`

To add an item, put it at the end of the array, then swap it with its parent while it should be above that parent. This is the **sift-up**. To take the top, move the last item into the root's place, then swap it down with its smaller child until it fits. This is the **sift-down**.

The examples below use a small `Heap<T>` class with this shape:

```ts
class Heap<T> {
  // compare(a, b) is negative when a must be nearer the top than b.
  constructor(compare: (a: T, b: T) => number);
  push(item: T): void; // append, then sift up
  pop(): T | undefined; // take the root, then sift down
  peek(): T | undefined; // read index 0
}
```

`peek` reads index 0, so it is O(1). The [heaps reading](/read/heaps) traces both sifts by hand. Writing the class is one of the practice questions.

## Trace a sift-up

Each alarm is minutes since midnight and a label. Push gym (480), coffee (450) and standup (540). The array is now `[450, 480, 540]`: coffee at the root, with two children.

Now push wake at 420, and watch it climb:

| Step   | `i` | Parent  | Compare   | Array after the step   |
| ------ | --- | ------- | --------- | ---------------------- |
| append | 3   |         |           | 450, 480, 540, **420** |
| 1      | 3   | 1 (480) | 420 < 480 | 450, **420**, 540, 480 |
| 2      | 1   | 0 (450) | 420 < 450 | **420**, 450, 540, 480 |
| 3      | 0   |         | at root   | stop                   |

Two swaps, and wake is on top. Then push meds at 435. It lands at index 4, swaps with 450 at index 1, and stops under 420. The array is `[420, 435, 540, 480, 450]`.

As a list, that array is not sorted: 540 sits before 480. As a tree, every parent is smaller than its children. That is all the heap promises, and it is enough to answer "what's next?"

Each swap climbs one level, and a tree of n items is about log₂ n levels tall, so a push is O(log n). A pop's sift-down is also O(log n), for the same reason.

## The comparator picks the direction

The class takes a comparator, just like `toSorted`. Return a negative number when `a` belongs nearer the top. With `a - b` the smallest number is on top, so it is a min-heap. With `b - a` it is a max-heap. You don't need a second class.

Two alarms can ring at the same minute. Add kettle at 420, next to wake:

```ts
type Alarm = { at: number; label: string };

const alarms = new Heap<Alarm>(
  (a, b) => a.at - b.at || a.label.localeCompare(b.label),
);
```

With the second rule, kettle is at the root, because "kettle" comes before "wake". Without it, the order of the two is an accident of where they sat in the array.

A heap is not stable. Its swaps jump over items, so arrival order is lost. If a tie needs a particular order, the comparator must say so. That is the lesson of [the essay on ties](/essays/sorting-is-about-ties): zero is a decision, so make it on purpose.

## Keep only k

In a long-jump final, the results come in one at a time, and the screen shows the three best jumps so far. You could keep every jump and sort after each one, or keep only three.

The trick feels backwards at first. To keep the three largest, use a min-heap of at most three items. Its root is the weakest of the jumps you kept, which is the mark a new jump has to beat. Push each new jump. If the heap now holds four, pop the root, which drops the weakest of the four.

Trace it with jumps in centimeters:

| Jump | Heap after the push and pop | Root | Dropped |
| ---- | --------------------------- | ---- | ------- |
| 712  | 712                         | 712  |         |
| 698  | 698, 712                    | 698  |         |
| 745  | 698, 712, 745               | 698  |         |
| 701  | 701, 712, 745               | 701  | 698     |
| 730  | 712, 730, 745               | 712  | 701     |
| 690  | 712, 730, 745               | 712  | 690     |
| 751  | 730, 751, 745               | 730  | 712     |

Look at the 690 row. The new jump goes in, and then it is the one that comes straight back out. That is correct: it never made the top three. At the end, pop the three and reverse them to get 751, 745, 730.

Each step costs O(log k), not O(log n), because the heap never holds more than k + 1 items. For a million jumps and a podium of three, that saves time and memory. For the three fastest laps, flip the comparator: a max-heap of size three, with the slowest kept lap on top.

## What happens next

A heap ordered by time is a **priority queue** of events. Timers, scheduled messages and a game's spawn list all work this way: look at the top, and if it is due, pop it and run it.

```ts
function ringDue(now: number): string[] {
  const rang: string[] = [];
  while ((alarms.peek()?.at ?? Infinity) <= now) {
    const next = alarms.pop();
    if (next) rang.push(next.label);
  }
  return rang;
}
```

With the alarms above, `ringDue(440)` returns `["kettle", "wake", "meds"]`, in that order, and coffee at 450 is now on top. The loop never touches the alarms that are not due. Running an event can push new ones, such as the next ring of a repeating alarm, and the heap puts them in place in O(log n).

The [essay on sort then sweep](/essays/sort-then-sweep) uses the same move in a parking lot: a min-heap of departure times answers "when does the next space open?"

## Lazy deletion

The user deletes the coffee alarm. A heap only finds its top quickly. To remove coffee, it would search the whole array, then repair the tree around the hole.

Instead, leave coffee in the heap, and write its label in a `Set` of cancelled alarms. When a cancelled alarm reaches the top, pop it and skip it:

```ts
const cancelled = new Set<string>(["coffee"]);

function nextAlarm(): Alarm | undefined {
  let top = alarms.peek();
  while (top && cancelled.has(top.label)) {
    alarms.pop();
    top = alarms.peek();
  }
  return top;
}
```

Now `nextAlarm()` returns gym. This is **lazy deletion**: pay for the removal only when the item reaches the top. The heap holds dead items for a while, so its `size` is no longer the count of live alarms.

## JavaScript has no heap

There is no `Heap` or `PriorityQueue` in the standard library, so you write a small one when you need it. Write it once with a comparator, as above, and the same class is a min-heap, a max-heap, or a queue of objects.

Test the class before you build on it. Push a shuffled list, pop until it is empty, and check that the output is sorted. That test finds an off-by-one in the child indices.

## What it costs

For n items, with k the number you keep:

| The job                            | Sort, or keep sorted | Scan for the best     | Heap          |
| ---------------------------------- | -------------------- | --------------------- | ------------- |
| The best one, once                 | O(n log n)           | O(n)                  | O(n log n)    |
| The best k, once                   | O(n log n)           | O(n × k)              | O(n log k)    |
| Add one, then take the best, often | O(n) each, to insert | O(n) each, to find it | O(log n) each |

The scan wins the first row. For small data the second row is close, and the sort wins on clarity. The heap wins the third row: when the collection changes between reads, it is the only one that does not redo most of the work.

## In the practice questions

[Top k frequent words](/q/TOP) asks you to write the heap class yourself, and to compare it with a plain sort in your explanation. Its prompt states a tie rule, so put it in the comparator. [Kth largest element](/q/KTH) has a cost target in its first level, so read it before you choose a structure. [Task queue with retries](/q/RTY) is a build question where the spec says what happens when priorities are equal. [Cheapest route](/q/RTE) puts a heap inside a graph search, so read [everything is a graph](/essays/everything-is-a-graph) first. [Batch scheduler](/q/BAT) adds a new pressure at each level, so decide at each level whether the order changes over time.

## To sum up

If the data is fixed and small, sort it or scan it. If items keep arriving and you keep asking for the best one, use a heap: an array where each parent beats its children, so the top is at index 0 and each push or pop is O(log n). The comparator decides min or max, and ties need their own rule. To keep the best k, keep k with the weakest on top. To run events in time order, pop while the top is due. To delete, mark the item and skip it at the top.
