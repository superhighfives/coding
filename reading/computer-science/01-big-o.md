# Big O
**In short:** A quick way to say how the work grows as the input grows, so you can tell a fast idea from a slow one before writing it.

Every piece of feedback in the bank ends with time and space complexity. Big O is the shorthand for it. It's not about exact speed. It answers one question: if the input gets ten times bigger, roughly how much more work is there?

## The common ones

From cheapest to most expensive:

| Big O | Name | Example | 10× the input means |
| --- | --- | --- | --- |
| O(1) | constant | `map.get(key)`, `arr[i]` | the same work |
| O(log n) | logarithmic | binary search | a few more steps |
| O(n) | linear | one loop over the input | 10× the work |
| O(n log n) | "n log n" | sorting | a bit more than 10× |
| O(n²) | quadratic | a loop inside a loop | 100× the work |
| O(2ⁿ) | exponential | trying every subset | far more: each extra item doubles the work |

For a feel: with a million items, O(n) is a million steps (instant), O(n log n) is about twenty million (still instant), and O(n²) is a trillion (minutes to hours).

## How to work it out

Look at the loops and what's inside them.

```ts
// O(n): one pass
for (const x of items) total += x;

// O(n²): for each item, look at every item
for (const a of items) {
  for (const b of items) { /* ... */ }
}

// O(n) again: two separate passes is 2n, and we drop constants
for (const x of items) { /* ... */ }
for (const x of items) { /* ... */ }
```

The rules:

- **Drop constants:** O(2n) is O(n). Big O is about the shape of the growth, not the exact count.
- **Keep the biggest term:** O(n² + n) is O(n²). At scale, the biggest term is all that matters.
- **Different inputs get different letters:** looping over `a` inside a loop over `b` is O(a × b), not O(n²).

## Hidden loops

Some one-liners are loops in disguise. These are each O(n):

- `arr.includes(x)`, `arr.indexOf(x)`, `arr.find(...)`
- `arr.shift()`, `arr.unshift(x)` (everything else moves over)
- `[...arr]`, `arr.slice()`, `str.split("")`
- `str1 + str2` on long strings

So `for (const x of a) if (b.includes(x)) ...` is O(a × b). Put `b` in a `Set` first and it becomes O(a + b). That single swap is the most common speed-up in the whole bank.

## Space

Space complexity counts the extra memory you use, not the input itself. A `Set` of every item is O(n) space. A couple of counters is O(1). Recursion uses space too: each call waiting on the stack is one frame, so recursing n levels deep is O(n) space.

## Average and worst case

`Map.get` is O(1) on average. In theory, bad luck could make it slower, but in practice you can treat it as O(1). When people say "O(1) lookups", they mean on average.

## Watch out for

- Calling an O(n) method inside a loop and calling the result O(n).
- Sorting (O(n log n)) when a single pass would do (O(n)).
- Worrying about Big O for tiny inputs. For ten items, the clearest code wins.

## Try it

What's the time complexity of each?

```ts
// 1
const unique = [...new Set(words)];

// 2
for (let i = 0; i < n; i++)
  for (let j = i + 1; j < n; j++) check(i, j);

// 3
let k = n;
while (k > 1) k = Math.floor(k / 2);
```

<details>
<summary>Answer</summary>

1. O(n): building the set is one pass, spreading it is another.
2. O(n²): the inner loop runs n−1, then n−2, and so on, which adds up to about n²/2. We drop the ½.
3. O(log n): `k` halves each time, so it takes about log₂ n steps to reach 1.

</details>
