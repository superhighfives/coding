# How to tell whether code will be fast enough

**In short:** You can estimate how much work code does by counting steps as the input grows. That count is what [Big O](/read/big-o) names, and it shows when a simple idea stops working.
**Minutes:** 8
**Reading:** big-o, sorting, binary-search, two-pointers
**Practice:** GES, MID, TWO, ROT, TSS
**Kind:** Classic

## The short version

Big O estimates how the work in code grows as the input grows, so you can compare two ideas before you run them. What you need to know:

- One loop over `n` items is O(n). A loop inside a loop over the same items is O(n²), so ten times the input means a hundred times the work.
- Cutting the search range in half at each step is O(log n). For 1,000 sorted numbers, about ten steps are enough.
- Sorting costs O(n log n). That is more than one pass but much less than a nested loop, and it can make later searches fast.
- Some built-in methods hide a loop: `includes`, `indexOf`, `find`, `splice`, `shift` and spread. One of them inside a loop makes a nested loop.
- Big O ignores constants. It shows the shape of the work, not how fast the code runs today. Pick a shape, then measure.

```ts
// Slow: includes scans b again for every name in a
const slow = a.filter((name) => b.includes(name));

// Fast: build a Set once, then each lookup is about one step
const bNames = new Set(b);
const common = a.filter((name) => bNames.has(name));
```

---

Suppose you have two lists of names, and you want the names that appear in both. A short line of code does it:

```ts
const common = a.filter((name) => b.includes(name));
```

With ten names in each list, this runs in a blink. With a million names in each list, it makes about a trillion comparisons, which can take many minutes. The code looks the same in both cases. The input size changed, and that is the question to ask: how does the work grow when the input grows?

Big O is the short name for that growth. It does not measure seconds. It describes the shape of the work, so you can compare two ideas before you run either one.

## Counting steps

Count a step as one basic action: one comparison, one assignment, or one read. Let `n` be the number of items in the input. Then count the steps in terms of `n`.

One loop over the input takes `n` steps. Computer scientists write this as O(n), or "linear":

```ts
let total = 0;
for (const x of items) total += x; // about n steps
```

A loop inside a loop, over the same items, takes `n × n` steps. That is O(n²), or "quadratic":

```ts
for (let i = 0; i < items.length; i++) {
  for (let j = i + 1; j < items.length; j++) {
    check(items[i], items[j]); // about n²/2 steps in total
  }
}
```

The inner loop starts at `i + 1`. It runs `n − 1` times on the first pass, `n − 2` on the second, and so on. The total is about n²/2. Big O drops the one-half and keeps n². We come back to this rule below.

## Halving and log n

Some code gets faster as it goes. A guessing game shows this. Someone thinks of a number from 1 to 16. You guess, and they say "higher" or "lower." The best guess is always the middle of the numbers that are still possible.

| Step | Guess | Reply   | Range left |
| ---- | ----- | ------- | ---------- |
| 1    | 8     | higher  | 9 to 16    |
| 2    | 12    | lower   | 9 to 11    |
| 3    | 10    | higher  | 11 to 11   |
| 4    | 11    | correct | none       |

You need four guesses for 16 numbers. Each guess cuts the range in half. Halving 16 four times leaves 1, and 2⁴ = 16, so the count is log₂ 16 = 4. The "log" here means base 2: how many times you can halve a number before you reach 1.

For 1,000 numbers, ten halvings are enough. 2¹⁰ is 1,024, so 1,000 divided by 1,024 is less than one. The work is O(log n). The same idea is the heart of [Guess the number](/q/GES), and it also works for a list you can search by position, which is [binary search](/read/binary-search). The list must be sorted first. Otherwise a "higher" reply tells you nothing about the numbers to the left.

## Why sorting costs n log n

Sorting is a common step in fast code, so its cost matters. Many sorts, including the idea behind merge sort, split the list in halves until each piece holds one item. Then they merge the pieces back together in order. Each merge step looks at every item once.

Take eight items:

| Merge pass | Pieces merged     | Items looked at |
| ---------- | ----------------- | --------------- |
| 1          | 4 merges of 1 + 1 | 8               |
| 2          | 2 merges of 2 + 2 | 8               |
| 3          | 1 merge of 4 + 4  | 8               |
| Total      |                   | 24              |

Eight halves down to one takes three passes, because log₂ 8 = 3. Each pass costs n. So the total is n × log n, or 8 × 3 = 24. This is why [sorting](/read/sorting) costs O(n log n). JavaScript engines such as V8 use Timsort for `sort`. Its worst case is also O(n log n).

Here is how the three growth rates compare. The numbers are rounded.

| n         | log₂ n | n log n    | n²                |
| --------- | ------ | ---------- | ----------------- |
| 10        | 3.3    | 33         | 100               |
| 1,000     | 10     | 10,000     | 1,000,000         |
| 1,000,000 | 20     | 20,000,000 | 1,000,000,000,000 |

At a million items, n log n is only about 20 times n. But n² is a million times n. That gap is why a sort of a large list is fine, and a nested loop over it is not.

## Trading a sort for less work

Some fast methods pay for order once, then save work on every search or pass.

[Two pointers](/read/two-pointers) is one example. If the list is sorted, two indexes can walk toward each other and check every useful pair in one pass. Sorting costs n log n, and the pass costs n. Together that is n log n + n. Checking every pair with a nested loop costs n². For a million items, that is about 20 million steps against a trillion. The problem [Meet in the middle](/q/MID) uses this trade.

Other fast methods pay in memory instead of order. A [Set](/read/map-and-set) keeps a copy of each item in a hash table. A lookup costs about one step on average, and the table takes extra space, O(n).

Binary search follows the same logic when you search many times. Say you have a million items and a million lookups. Scanning each lookup costs n per search, so the total is a trillion steps. Sorting once costs about 20 million steps. Then each binary search costs about 20 steps, which adds about 20 million more. The total is about 40 million.

The trade only pays when you search often. For one lookup in an unsorted list, a single scan (n steps) is cheaper than a sort (n log n). Keeping data in order as it arrives is the heart of [the time-series store](/q/TSS), and the same halving idea works on a list that was sorted and then rotated, as in [Binary search in a rotated array](/q/ROT).

## Hidden loops and the usual confusions

The most common mistake is not a wrong formula. It is a loop you do not see. Several built-in methods walk the whole array: `includes`, `indexOf`, `find`, `splice`, `shift`, `unshift`, `slice`, and spread with `[...]`. Put one inside a loop, and you have a nested loop.

The first example in this essay does this. `b.includes(name)` scans `b` for every name in `a`. The fix is to build a `Set` from `b` once:

```ts
const bNames = new Set(b); // one pass over b
const common = a.filter((name) => bNames.has(name)); // one pass over a
```

Spread is a quiet case. This code copies the whole array on every loop:

```ts
let out: number[] = [];
for (const x of items) {
  out = [...out, x]; // copies every item so far
}
```

For four items, the copies are 0, 1, 2, and 3, which is 6 copies in total. For 1,000 items, the total is 499,500, which is about n²/2. The fix is `out.push(x)`, which adds one item and does not copy the others.

`splice` in a loop has the same cost, and a bug too. Removing an item moves every item after it:

```ts
for (let i = 0; i < items.length; i++) {
  if (items[i] < 0) items.splice(i, 1); // skips the item that moves into slot i
}
```

Big O also ignores constants. O(2n) and O(100n) are both O(n). That does not make the constant free. A loop that does 100 steps per item is still linear, and for ten items a simpler loop may be faster. Big O tells you how the work grows. It does not tell you how fast the code runs today. Use it to pick a shape, and then measure.

## Tying it together

Count the loops. Then count the hidden loops inside each line. Ask what grows, and by how much, when the input grows ten times. A nested loop turns a ten-times larger input into a hundred-times larger job. A halving step turns it into a few more steps. A sort costs more than one pass but less than a nested loop, and it often buys a much faster search later.

The same counting appears in other tools. A database index keeps rows in sorted order so a lookup can halve the search. `git bisect` uses halving to find the commit that broke a build. Spreadsheet lookups that match approximately work on sorted columns. Each one trades some order or memory for less work, and you can estimate the trade with the steps you count here.
