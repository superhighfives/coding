# Dynamic programming
**Skills:** dp
**In short:** When a problem breaks into smaller versions of itself that overlap, solve each one once and remember the answer.

Dynamic programming (DP) has a scary name for a simple idea: don't solve the same sub-problem twice. It's what you reach for when trying every option works, but takes forever because the same work happens again and again.

## The idea, with Fibonacci

Each Fibonacci number is the sum of the two before it. The direct recursive version is short, but terribly slow:

```ts
function fib(n: number): number {
  if (n < 2) return n;
  return fib(n - 1) + fib(n - 2);
}
```

`fib(5)` calls `fib(3)` twice and `fib(2)` three times. The number of calls roughly doubles with each step of `n`, so it's O(2ⁿ). `fib(50)` takes far too long.

The sub-problems overlap. So remember them.

## Top down: memoize

Keep the recursion, and add a cache:

```ts
function fib(n: number, memo = new Map<number, number>()): number {
  if (n < 2) return n;
  const cached = memo.get(n);
  if (cached !== undefined) return cached;
  const result = fib(n - 1, memo) + fib(n - 2, memo);
  memo.set(n, result);
  return result;
}
```

Now each `fib(k)` is worked out once: O(n).

## Bottom up: fill a table

Or turn it around and build up from the smallest cases:

```ts
function fib(n: number): number {
  const table = [0, 1];
  for (let i = 2; i <= n; i++) table[i] = table[i - 1] + table[i - 2];
  return table[n];
}
```

No recursion, so no stack limit. And since each step only needs the last two values, you could keep two variables instead of a table: O(1) space.

## How to spot a DP problem

- It asks for the number of ways, the minimum, the maximum, or "is it possible".
- You can describe the answer for size n in terms of answers for smaller sizes.
- A brute-force recursion would revisit the same inputs.

## How to write one

1. **Define the state.** What does `dp[i]` (or `dp[i][j]`) mean, in words? "The fewest steps to reach position i." Getting this sentence right is most of the work.
2. **Write the recurrence.** How does `dp[i]` come from smaller states? "To reach i, I came from i − 1 or i − 2."
3. **Set the base cases.** The smallest states you can answer directly.
4. **Pick an order.** Fill the table so every state you need is ready before you need it.
5. **Read off the answer.** Often `dp[n]`, sometimes the best value across the table.

Many DP problems on two sequences (two strings, say) use a 2D table, where `dp[i][j]` is the answer for the first `i` items of one and the first `j` of the other.

## Watch out for

- Off-by-one in the table size. A table for "the first i items" usually needs `n + 1` rows, with row 0 meaning "nothing yet".
- Using a cache key that misses part of the state. If the answer depends on two things, the key must include both.
- Reaching for DP when a greedy rule (always take the biggest) works. Try to find a counterexample to the greedy rule first. If you can, you need DP.

## Try it

You can climb a staircase one or two steps at a time. Write `ways(n: number): number`: how many different ways can you reach the top of `n` steps? `ways(3)` is `3` (1+1+1, 1+2, 2+1).

<details>
<summary>One way to do it</summary>

```ts
function ways(n: number): number {
  let twoBack = 1; // ways to stand at step 0: do nothing
  let oneBack = 1; // ways to reach step 1
  for (let i = 2; i <= n; i++) {
    const here = oneBack + twoBack;
    twoBack = oneBack;
    oneBack = here;
  }
  return oneBack;
}
```

State: the number of ways to reach step i. Recurrence: your last move was one step (from i − 1) or two (from i − 2), so add those. It's Fibonacci in disguise. O(n) time, O(1) space.

</details>
