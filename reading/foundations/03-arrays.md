# Arrays
**Skills:** arrays
**In short:** Looping, indexes, and the array methods (`map`, `filter`, `reduce`, `find`, `some`) that replace most hand-written loops.

Arrays are the default container: an ordered list you can read by position. Most questions start with one, so it's worth knowing the tools well enough that you don't have to think about them.

## Looping

```ts
const temps = [12, 18, 9];

for (const t of temps) console.log(t);                 // values
for (let i = 0; i < temps.length; i++) console.log(i); // when you need the index
for (const [i, t] of temps.entries()) console.log(i, t); // both
```

Use `for…of` unless you need the index or need to look at neighbors (`temps[i - 1]`). Don't use `for…in` on arrays: it walks keys as strings.

## The everyday methods

Each one takes a function and calls it once per item:

```ts
const prices = [4, 10, 25, 3];

prices.map((p) => p * 1.2);          // a new array, one result per item
prices.filter((p) => p > 5);         // [10, 25]: the items that pass
prices.find((p) => p > 5);           // 10: the first that passes, or undefined
prices.findIndex((p) => p > 5);      // 1, or -1
prices.some((p) => p > 20);          // true: at least one passes
prices.every((p) => p > 0);          // true: all pass
prices.includes(25);                 // true
prices.reduce((sum, p) => sum + p, 0); // 42: fold everything into one value
```

`reduce` carries a running value (the accumulator) from one item to the next. Always give it a starting value (the `0` above). Without one it uses the first item, and crashes on an empty array.

If a `reduce` gets hard to read, a plain loop with a `let` is fine. Clear beats clever.

## Copying versus changing

Some methods change the array in place. Others return a new one:

| Changes the array | Returns a new one |
| --- | --- |
| `push`, `pop`, `shift`, `unshift` | `slice`, `concat`, `[...a, x]` |
| `splice` | `toSpliced` |
| `sort`, `reverse` | `toSorted`, `toReversed` |

`slice(start, end)` takes a copy from `start` up to, but not including, `end`. `a.at(-1)` reads the last item.

## Making arrays

```ts
Array.from({ length: 3 }, (_, i) => i * i); // [0, 1, 4]
new Array(3).fill(0);                       // [0, 0, 0]
```

For a grid, don't write `new Array(3).fill([])`. Every row would be the same array. Use `Array.from({ length: rows }, () => [])`.

## Watch out for

- Off-by-one: the last index is `length - 1`.
- `shift()` is O(n) because every other item moves down. In a hot loop, use an index instead (see the queues piece).
- `sort()` with no comparator sorts as strings: `[10, 9, 1].sort()` gives `[1, 10, 9]`.
- Chaining `filter().map()` loops twice. That's usually fine. Pick clarity until it isn't.

## Try it

Given `[3, -1, 4, -1, 5]`, use array methods to get the sum of the positive numbers, doubled.

<details>
<summary>One way to do it</summary>

```ts
const result = [3, -1, 4, -1, 5]
  .filter((n) => n > 0)
  .map((n) => n * 2)
  .reduce((sum, n) => sum + n, 0); // 24
```

Read it top to bottom: keep the positives, double them, add them up.

</details>
