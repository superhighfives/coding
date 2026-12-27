# Halving the search

**In short:** Binary search is not only "find this value in a sorted array." It works on any yes/no question whose answer flips once across an ordered range, and one small template covers almost every case.
**Minutes:** 8
**Reading:** binary-search, big-o
**Practice:** GES, ROT, TSS, HSH, PAG
**Kind:** Build

## The short version

Binary search finds the first "yes" in any range where a yes/no question flips once, with or without an array. What you need to know:

- The question must be **monotonic**: once it is true, it stays true for every bigger input.
- Use one template with a **half-open** range `[lo, hi)`, where `lo` is a candidate and `hi` is not. It returns `hi` when there is no "yes."
- The invariant: everything before `lo` is "no," and everything from `hi` onward is "yes." Round `mid` down, and use `hi = mid` and `lo = mid + 1`.
- For the last "yes," find the first "no" and step back one.
- With no array, search the answers, such as the smallest truck capacity that works. A million candidates take about 20 steps.

```ts
function firstTrue(lo: number, hi: number, ok: (n: number) => boolean): number {
  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (ok(mid)) hi = mid;
    else lo = mid + 1;
  }
  return lo; // the first n where ok(n) is true, or hi
}
```

```ts
function intSqrt(x: number): number {
  return firstTrue(0, x + 1, (n) => n * n > x) - 1;
}
intSqrt(17); // 4
```

---

A test passed in version 0 of your app. It fails in version 15. One change between them broke it. You could run the test on each version in turn. Or you could test version 8, learn which half holds the change, and throw the other half away.

That is what `git bisect` does. It needs no sorted array and no target value. Each version answers a yes/no question ("does the test fail?"), and the answers go "no, no, yes, yes" without ever flipping back.

The [essay on counting the work](/essays/counting-the-work) showed why halving is fast. This essay is about how to write it correctly the first time, and how to spot it when the problem doesn't look like a search.

## A question that flips once

Write the answers for each version in a row:

| Version  | 0   | …   | 10  | 11  | …   | 15  |
| -------- | --- | --- | --- | --- | --- | --- |
| Failing? | no  | …   | no  | yes | …   | yes |

We want the first "yes." Call the question `ok`. The only rule is that `ok` is **monotonic**: once it is true, it stays true for every bigger input. If it can flip back, a "no" in the middle no longer proves that everything to its left is "no," and halving is not safe.

A sorted array is one source of such a question. In `[2, 5, 5, 9]`, "is this item at least 5?" gives `no, yes, yes, yes`. But versions, days, sizes and speeds give the same shape with no array at all.

## One template

Here is the whole tool. It finds the first `n` in a range where `ok(n)` is true:

```ts
// First n in [lo, hi) where ok(n) is true, or hi if there is none.
// ok must be false, false, ..., true, true across the range.
function firstTrue(lo: number, hi: number, ok: (n: number) => boolean): number {
  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (ok(mid)) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}
```

To trust it, say the **invariant**, a sentence that is true each time the loop starts: every `n` before `lo` is a "no," and every `n` from `hi` onward is a "yes" or past the end.

Each step keeps that true. If `ok(mid)` is true, `mid` and everything after it is a "yes," so `hi = mid` is safe. If it is false, `mid` and everything before it is a "no," so `lo = mid + 1` is safe. When `lo === hi`, nothing unknown is left, and the first "yes" is at `lo`.

Trace it on the versions, with the break at 11, `lo = 0` and `hi = 16`:

| `lo` | `hi` | `mid` | Failing? | Move      |
| ---- | ---- | ----- | -------- | --------- |
| 0    | 16   | 8     | no       | `lo = 9`  |
| 9    | 16   | 12    | yes      | `hi = 12` |
| 9    | 12   | 10    | no       | `lo = 11` |
| 11   | 12   | 11    | yes      | `hi = 11` |

The loop returns 11. Sixteen versions took four tests. If the test never fails, `lo` climbs to 16 and the function returns `hi`. That "one past the end" result is how the template says "none."

The loop never stops early on a "yes," so it also finds the first of several equal items.

## Half-open or closed

The range `[lo, hi)` is **half-open**: `lo` is a candidate, `hi` is not. The [binary search reading](/read/binary-search) also shows the **closed** form, `[lo, hi]`, with `while (lo <= hi)` and `hi = mid - 1`. Both are correct. The bugs come from mixing them, such as a half-open start with a closed update.

So pick one on purpose. Half-open is the better default:

- The range is empty when `lo === hi`, so the condition is `lo < hi`.
- "None" has a natural value, `hi`, so you don't need `-1`.
- It matches `slice(start, end)`, which also leaves out `end`.

The closed form fits one job well: an exact match that returns from inside the loop. For everything else, use the half-open template and check for an exact match after it.

## Where the middle goes

Two details in `mid` matter more than they look.

First, **round down**. With `lo < hi`, that makes `lo <= mid < hi`. So both `hi = mid` and `lo = mid + 1` make the range smaller, and the loop ends.

Change one line to see why. Say the "no" branch sets `lo = mid`. With `lo = 4` and `hi = 5`, `mid` is 4. If `ok(4)` is false, `lo` stays 4 and the loop runs forever. The rule from the [essay on two fingers](/essays/two-fingers) applies: every path through the loop must move something.

Second, **don't let `/` give a fraction**. In JavaScript, `5 / 2` is `2.5`, and `items[2.5]` is `undefined`, not an error. Use `Math.floor`, or a shift: `lo + ((hi - lo) >> 1)`. The shift is common for array indexes, but it turns the value into a 32-bit integer first:

```ts
const big = 2 ** 31;
console.log(Math.floor((big + big) / 2)); // 2147483648
console.log((big + big) >> 1); // 0
```

Indexes almost never get that big. Answer ranges can, as the next sections show, so use `Math.floor` there.

## The last one that is still true

Some questions want the last "yes." Integer square root is one: the largest `n` where `n * n <= x`. The answers go "yes, yes, no, no," which is the wrong way round for the template.

Turn the question over. The last `n` where `n * n <= x` is one before the first `n` where `n * n > x`:

```ts
function intSqrt(x: number): number {
  return firstTrue(0, x + 1, (n) => n * n > x) - 1;
}

console.log([0, 1, 15, 16, 17, 1_000_000].map(intSqrt));
// [0, 1, 3, 4, 4, 1000]
```

The range ends at `x + 1` because the first "too big" `n` can be that large, when `x` is 0 or 1. The reading solves this with a middle that rounds up. Turning the question over keeps one template and one rounding rule.

The same move answers any "last ≤" question: find the first item past the line, then step back one. Check the case where that is index 0, because one before it is `-1`, which means "none."

## Searching over answers

The best uses of binary search have no array. You search the possible answers.

You must ship packages in a fixed order. Each day the truck carries a run of packages up to its capacity. What is the smallest capacity that ships everything in `D` days?

The useful fact: if a capacity works, every bigger one also works. So "does this capacity finish in time?" flips once. Write a check that costs one pass, then search:

```ts
function daysNeeded(weights: number[], capacity: number): number {
  let days = 1;
  let load = 0;
  for (const w of weights) {
    if (load + w > capacity) {
      days++;
      load = 0;
    }
    load += w;
  }
  return days;
}

function smallestCapacity(weights: number[], days: number): number {
  const heaviest = Math.max(...weights);
  const total = weights.reduce((sum, w) => sum + w, 0);
  return firstTrue(
    heaviest,
    total + 1,
    (cap) => daysNeeded(weights, cap) <= days,
  );
}
```

Choose the range with care. Below the heaviest package, nothing ships, and `daysNeeded` gives a wrong count. At the total weight, one day is enough. So the answer is in `[heaviest, total + 1)`.

Trace it on `[3, 2, 2, 4, 1, 4]` in 3 days, from `lo = 4` and `hi = 17`:

| `lo` | `hi` | `mid` | Days needed | Fits? | Move      |
| ---- | ---- | ----- | ----------- | ----- | --------- |
| 4    | 17   | 10    | 2           | yes   | `hi = 10` |
| 4    | 10   | 7     | 3           | yes   | `hi = 7`  |
| 4    | 7    | 5     | 4           | no    | `lo = 6`  |
| 6    | 7    | 6     | 3           | yes   | `hi = 6`  |

The answer is 6: `[3, 2]`, `[2, 4]`, `[1, 4]`. Each check is one pass of `n`, and there are about log₂(total) checks, so O(n log total).

Look for this shape when a question asks for "the smallest X that works" or "the earliest time that works." The first day a savings balance passes a goal is another case, since more days never give less money.

## How few steps

Each step halves the candidates, so the count is log₂ of the range. Sixteen candidates take 4 steps. A million take about 20, and a billion about 30. So a huge answer range is fine: even 2⁵³ possible answers take 53 checks. In the truck search, the cost to watch is `daysNeeded`, not the number of steps.

## The cost of staying sorted

Search over an array has a price that comes before the search. The data must be sorted by the same order the question uses. If a list is sorted by name, "is the price at least 50?" can flip many times along it, and the template gives a wrong answer with no error. The [essay on sorting](/essays/sorting-is-about-ties) covers how to say exactly which order you have.

Keeping data sorted as items arrive costs more than finding a spot. Finding where a new item goes is O(log n). Putting it there with `splice` moves every item after it, which is O(n). A thousand inserts into a million items can move up to a billion items.

So count both sides. If you insert often and search rarely, collect the items and sort once. If you do both all the time, a balanced tree or a database index keeps both at O(log n).

## Where the questions use this

- [Guess the number](/q/GES) starts with the classic search and then asks for a boundary. Say the invariant before you write the loop.
- [Binary search in a rotated array](/q/ROT) has data that is not plainly sorted. Before you halve, work out what one look at the middle can prove.
- [Time-series store](/q/TSS) is a build where sorted data meets real inserts. Count the cost of each operation.
- [Consistent hashing](/q/HSH) puts a search inside a bigger design, where the data changes as servers come and go.
- [Paginated API](/q/PAG) starts with no search at all. Later levels show where one fits when the data changes between requests.

## To sum up

Binary search finds the first "yes" in any range where a yes/no question flips once. Use one template with a half-open range `[lo, hi)`. Its invariant: everything before `lo` is "no," and everything from `hi` onward is "yes." Round `mid` down, and use `hi = mid` and `lo = mid + 1`. For the last "yes," find the first "no" and step back one. When there is no array, search the answers. A million candidates take about 20 steps. Searching a sorted array is cheap, but keeping it sorted on every insert is not.
