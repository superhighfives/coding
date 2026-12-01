# Sliding window
**Skills:** sliding-window
**In short:** Keep a running answer for a stretch of the input, and update it as the stretch slides, instead of recomputing from scratch.

"The best stretch of", "the longest run where", "within the last N": these phrases mean a window. Rather than looking at every possible stretch (O(n²) or worse), you move a window along and adjust it one item at a time.

## Fixed-size windows

When the window is always `k` long, each slide adds one item on the right and drops one on the left. Keep the running value, and update it with those two items:

```ts
// The highest average temperature over any 3 consecutive days.
function bestThreeDays(temps: number[]): number | null {
  if (temps.length < 3) return null;
  let sum = temps[0] + temps[1] + temps[2];
  let best = sum;
  for (let right = 3; right < temps.length; right++) {
    sum += temps[right] - temps[right - 3]; // add the new day, drop the oldest
    best = Math.max(best, sum);
  }
  return best / 3;
}
```

Each step is O(1), so the whole thing is O(n), however big the window.

## Growing and shrinking windows

When the window's size depends on a rule ("at most two different colors", "sum no more than 100"), use two indexes, `left` and `right`:

1. Move `right` forward to grow the window, adding the new item to your running state.
2. While the window breaks the rule, move `left` forward to shrink it, removing that item from your state.
3. The window is now valid. Record the answer if it's the best so far.

```ts
// The longest stretch of `cost` whose total is at most `budget`.
// Costs are all positive.
function longestWithin(cost: number[], budget: number): number {
  let left = 0;
  let total = 0;
  let best = 0;
  for (let right = 0; right < cost.length; right++) {
    total += cost[right];
    while (total > budget) {
      total -= cost[left];
      left++;
    }
    best = Math.max(best, right - left + 1);
  }
  return best;
}
```

It looks like a nested loop, but it's O(n): `left` and `right` each move forward at most n times in total.

## What to keep in the window

The running state can be a sum, a count, or a `Map` of counts for "how many of each thing is in the window". The question to ask is: when an item enters or leaves, can I update the state in O(1)? If yes, a window works.

## When to reach for it

- The problem is about contiguous stretches: subarrays or substrings, not any subset.
- You want the longest, shortest, best or count of such stretches.
- Something happens "in the last N seconds" (a rate limiter is a window over time).

## Watch out for

- The shrinking rule only works if growing the window never fixes a broken window. Negative numbers break this for sums: adding a negative item could bring the total back under budget.
- Window length is `right - left + 1`, not `right - left`.
- Decide whether to record the answer before or after shrinking. For "longest valid", it's after.

## Try it

Write `shortestReaching(nums: number[], target: number): number`: the length of the shortest stretch whose sum is at least `target`, or `0` if none. All numbers are positive. `shortestReaching([2, 1, 5, 2, 8], 7)` is `1`, because `8` alone is enough.

<details>
<summary>One way to do it</summary>

```ts
function shortestReaching(nums: number[], target: number): number {
  let left = 0;
  let sum = 0;
  let best = Infinity;
  for (let right = 0; right < nums.length; right++) {
    sum += nums[right];
    while (sum >= target) {
      best = Math.min(best, right - left + 1);
      sum -= nums[left];
      left++;
    }
  }
  return best === Infinity ? 0 : best;
}
```

This time we record the answer *while* the window is valid, then shrink to see if a shorter one still works. O(n) time, O(1) space.

</details>
