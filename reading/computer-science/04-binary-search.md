# Binary search
**Skills:** binary-search
**In short:** When the data is sorted, check the middle and throw away the half that can't hold the answer. A million items takes about 20 steps.

You already know binary search from looking up a word in a paper dictionary. You open near the middle, see you've gone too far, and ignore everything after that page. Each guess halves what's left, so it's O(log n).

## The shape

```ts
// Index of `target` in a sorted array, or -1.
function indexOf(sorted: number[], target: number): number {
  let lo = 0;
  let hi = sorted.length - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (sorted[mid] === target) return mid;
    if (sorted[mid] < target) lo = mid + 1; // answer is to the right
    else hi = mid - 1;                      // answer is to the left
  }
  return -1;
}
```

The thing to hold in your head is the **invariant**: "if the target is anywhere, it's between `lo` and `hi`". Every update must keep that true, and the range must shrink every time (that's why it's `mid + 1` and `mid - 1`, never `mid`).

## Searching for a boundary

Often you don't want an exact match, but the first place where something becomes true: the first day a stock was above 100, the first bad version. Think of the candidates as a row of `false, false, false, true, true`, and find the first `true`:

```ts
// First n in [lo, hi) where ok(n) is true, or hi if there is none.
// ok must be false, ..., false, then true, ..., true.
function firstTrue(lo: number, hi: number, ok: (n: number) => boolean): number {
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (ok(mid)) hi = mid; // mid might be the answer; keep it
    else lo = mid + 1;     // mid is definitely not
  }
  return lo;
}

// Versions 0 to 99 of an app. A bug arrived in version 37.
const broken = (version: number) => version >= 37;
firstTrue(0, 100, broken); // 37
```

`hi` starts one past the last candidate, so "none" has a natural answer: `hi` itself. The candidates can be anything you can number in order: versions, days, sizes, or the indexes of an array.

## Searching the answer, not the array

Binary search works on anything that goes from "no" to "yes" in order, even without an array. "What's the smallest speed that finishes in time?" If speed 10 works, so does 11. So you can binary search over speeds, testing each guess.

## When to reach for it

- The input is sorted and you need to find something in it.
- The question asks for the first or last point where a condition flips.
- You can check a guess quickly, and bigger guesses only get "more yes".
- You see constraints like "n up to 10⁹", where even O(n) is too slow.

## Watch out for

- Off-by-one: decide whether `hi` is the last index (`<=` loop) or one past it (`<` loop), and stick to that style all the way through.
- `lo = mid` (without `+ 1`) can loop forever when `lo + 1 === hi`.
- It only works on sorted data. If you have to sort first, that's O(n log n), so it only pays off if you search many times.

## Try it

Write `intSqrt(n: number): number`, the largest whole number whose square is at most `n`, without `Math.sqrt`. `intSqrt(17)` is `4`.

<details>
<summary>One way to do it</summary>

```ts
function intSqrt(n: number): number {
  let lo = 0;
  let hi = n;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2); // round up, or lo = mid could loop
    if (mid * mid <= n) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}
```

We're searching for the *last* number where `mid * mid <= n` is true. Because the update is `lo = mid`, we round the middle up so the range always shrinks. O(log n).

</details>
