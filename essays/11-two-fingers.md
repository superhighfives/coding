# Two fingers on one list

**In short:** Many problems that seem to need every pair of items need only two indexes that move by rules. Each move is safe when you can say what it rules out, and that turns O(n²) work into one pass.
**Minutes:** 9
**Reading:** two-pointers, arrays
**Practice:** SUM, PAL, MID
**Kind:** Classic

## The short version

This essay is about two indexes, or "fingers", that move through one list by rules, in place of a loop inside a loop. What you need to know:

- A nested loop checks every pair, which is O(n²). Two fingers that only move forward take one pass, O(n).
- There are two shapes. One finger behind the other, or one at each end, walking toward the middle.
- A move is safe only if you can say what it rules out. That sentence is the **invariant**: a rule that is true each time the loop starts.
- Pick `<` or `<=` by asking: when the fingers meet, does that item still need work?
- If the data is not sorted, the sort costs O(n log n), and it is often the largest cost.

```ts
let left = 0;
let right = items.length - 1;
while (left < right) {
  [items[left], items[right]] = [items[right], items[left]];
  left++;
  right--;
}
// [1, 2, 3] becomes [3, 2, 1]
```

---

Search a list by hand, and you don't compare each number with every other number. You put a finger on each of two numbers, look, and move one finger. A few moves later, you have the answer.

Code often does the slow version: a loop inside a loop that checks every pair. This essay is about the finger version: its two shapes, the rule that makes it correct, and the cost it can hide.

## The pair loop

Here is a small problem. You get a sorted list of numbers and a gap `k`, which is more than zero. Is there a pair of numbers that are exactly `k` apart?

The first idea checks every pair:

```ts
function hasGapSlow(nums: number[], k: number): boolean {
  for (let i = 0; i < nums.length; i++) {
    for (let j = i + 1; j < nums.length; j++) {
      if (nums[j] - nums[i] === k) return true;
    }
  }
  return false;
}
```

That's correct, but it does about n²/2 checks, so 100,000 numbers need about five billion. The [essay on counting the work](/essays/counting-the-work) shows how to count this.

It also ignores a fact we were given: the list is sorted. In sorted data, a step to the right never makes a value smaller. That lets a finger move with a purpose.

## One finger behind the other

Put `i` on the first number and `j` on the second. Look at the gap between them:

```ts
function hasGap(nums: number[], k: number): boolean {
  let i = 0;
  let j = 1;
  while (j < nums.length) {
    const gap = nums[j] - nums[i];
    if (gap === k) return true;
    if (gap < k) j++;
    else i++;
  }
  return false;
}
```

Each finger has one effect. Moving `j` forward never makes the gap smaller. Moving `i` forward never makes it bigger. So for a gap that is too small or too big, there's one useful move.

Trace it on `[1, 3, 4, 8, 12]` with `k = 5`:

| `i` | `j` | `nums[i]` | `nums[j]` | Gap | Move         |
| --- | --- | --------- | --------- | --- | ------------ |
| 0   | 1   | 1         | 3         | 2   | too small: j |
| 0   | 2   | 1         | 4         | 3   | too small: j |
| 0   | 3   | 1         | 8         | 7   | too big: i   |
| 1   | 3   | 3         | 8         | 5   | found        |

Four looks, where the pair loop can need ten. With `k = 6`, `j` falls off the end after seven looks, and the answer is `false`.

Why start both fingers on the left? Try them at the two ends instead. The gap from the first to the last is the biggest gap in the list. If it's too big, moving either finger inward makes it smaller, so the rule can't choose. Start where each move has exactly one effect.

## Why a move is safe

The fast version never checks 1 with 12. How do we know it never skips the answer?

Look at the third row. The gap from 1 to 8 is 7, which is too big. Any number after 8 is at least 8, so its gap from 1 is at least 7, which is also too big. So 1 can't be in any pair that we haven't checked. Moving `i` past it throws away only pairs that can't work.

Every move has an argument like that. Put it into words, and you have the **invariant**: a sentence that is true each time the loop starts. Here: "no pair that uses a number before `i` is the answer, and no pair `(i, x)` with `x` before `j` is the answer."

If you can say that sentence, you can trust the loop. When a two-pointer solution goes wrong, the bug is almost always a move that rules out more than it should.

## From both ends

The second shape starts one finger at each end, and they walk toward each other. A symmetric question is the plainest case. To reverse an array in place, swap the two ends, then move both fingers inward:

```ts
function reverseInPlace<T>(items: T[]): void {
  let left = 0;
  let right = items.length - 1;
  while (left < right) {
    [items[left], items[right]] = [items[right], items[left]];
    left++;
    right--;
  }
}
```

Sorted data gives a more interesting case. You want the squares of a sorted list that has negative numbers, in order. Squaring `[-4, -1, 0, 3, 10]` gives `[16, 1, 0, 9, 100]`, which is out of order. You could sort again. But the big squares come from big negatives on the left or big positives on the right. The biggest unused square is always at one of the two ends.

So fill the output from the back:

```ts
function sortedSquares(nums: number[]): number[] {
  const out = new Array<number>(nums.length);
  let left = 0;
  let right = nums.length - 1;
  let write = nums.length - 1;
  while (left <= right) {
    const l = nums[left] * nums[left];
    const r = nums[right] * nums[right];
    if (l > r) {
      out[write] = l;
      left++;
    } else {
      out[write] = r;
      right--;
    }
    write--;
  }
  return out;
}
```

Trace it on `[-4, -1, 0, 3, 10]`:

| `left` | `right` | Left square | Right square | Writes | At `write` |
| ------ | ------- | ----------- | ------------ | ------ | ---------- |
| 0      | 4       | 16          | 100          | 100    | 4          |
| 0      | 3       | 16          | 9            | 16     | 3          |
| 1      | 3       | 1           | 9            | 9      | 2          |
| 1      | 2       | 1           | 0            | 1      | 1          |
| 2      | 2       | 0           | 0            | 0      | 0          |

The result is `[0, 1, 9, 16, 100]`. The invariant: everything from `write + 1` to the end is the biggest squares, in order, and everything between `left` and `right` is still unused.

## `<` or `<=`?

The two loops have different conditions. When the fingers meet on the same index, ask: does that item still need work?

In `reverseInPlace`, it doesn't. The middle item stays where it is, so `left < right` stops first. In `sortedSquares`, it does. In the last row, `left` and `right` are both 2, and the square of 0 still has to go into `out[0]`. With `<`, the loop would stop one step early and leave a hole.

Don't pick the condition by habit. Run the shortest inputs in your head: none, one, two. `sortedSquares([7])` must run the loop once. `reverseInPlace([7])` has nothing to do.

Also check that every path through the loop moves at least one finger. If a branch moves nothing, the loop never ends.

## A reader and a writer

One finger behind the other has a second job. One finger reads every item. The other marks where the next kept item goes. This removes items from an array in place, with no second array.

Say a negative sensor reading means an error. Drop the errors and keep the order:

```ts
function dropNegatives(readings: number[]): void {
  let write = 0;
  for (let read = 0; read < readings.length; read++) {
    if (readings[read] >= 0) {
      readings[write] = readings[read];
      write++;
    }
  }
  readings.length = write;
}
```

Trace it on `[4, -1, 7, -3, 2]`. The array column shows it after each step:

| `read` | Value | Keep? | `write` after | Array               |
| ------ | ----- | ----- | ------------- | ------------------- |
| 0      | 4     | yes   | 1             | `[4, -1, 7, -3, 2]` |
| 1      | -1    | no    | 1             | `[4, -1, 7, -3, 2]` |
| 2      | 7     | yes   | 2             | `[4, 7, 7, -3, 2]`  |
| 3      | -3    | no    | 2             | `[4, 7, 7, -3, 2]`  |
| 4      | 2     | yes   | 3             | `[4, 7, 2, -3, 2]`  |

Then `readings.length = write` cuts it to `[4, 7, 2]`.

The array looks like a mess along the way, with two 7s in row three. That's fine, because of the invariant: everything before `write` is a kept item, in the original order. Nothing after it matters yet.

Why is it safe to write over items? `write` never gets ahead of `read`, so we only write to a slot we have already read.

This changes the caller's array. If the caller didn't ask for that, use `filter`. The [arrays reading](/read/arrays) lists which methods change an array and which return a new one.

## What it costs

In every loop above, each step moves at least one finger, and each finger moves in only one direction. So the loop runs at most about 2n times, which is O(n), against O(n²) for the pair loop. Extra space is a few numbers, plus the output in `sortedSquares`.

The cost to watch is the one before the loop. If your input isn't sorted, you must sort it first, and a sort is O(n log n). That's still much better than O(n²), but it's usually the largest cost in the function. Two warnings:

- **Sort numbers with a comparator.** `[10, -2, 9].sort()` gives `[-2, 10, 9]`, because the default compares strings. The [essay on sorting](/essays/sorting-is-about-ties) explains why. Use `toSorted((a, b) => a - b)`.
- **A sort loses positions.** If the answer must be indexes into the original array, keep each value with its index before you sort.

Sometimes a `Map` does better, in one pass with no sort. Two fingers win when the data is already sorted, or when you must work in place with no extra memory.

## Where the questions use this

- [Running totals](/q/SUM) has no second finger. It's the warm-up: a single loop whose state you can say in one sentence, which is the skill the rest of this essay rests on.
- [Palindromes](/q/PAL) puts the both-ends shape on a string, where not every character counts. Decide the loop condition with the shortest inputs first.
- [Meet in the middle](/q/MID) is two levels of finger work on sorted data. Before you write each loop, write the sentence that says why each move is safe.

## To sum up

Two indexes that move by rules can replace a nested loop. Start them at the two ends when the question is about both ends, or when sorted data gives each move one clear effect. Put one behind the other to compare neighbors at a distance, or to read and write in place. Each move is safe only if you can say what it rules out. That sentence is the invariant. Pick `<` or `<=` by asking whether the item where the fingers meet still needs work. The loop is O(n), but count the O(n log n) sort if the data doesn't arrive sorted.
