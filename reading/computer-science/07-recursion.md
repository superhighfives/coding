# Recursion and backtracking
**Skills:** recursion
**In short:** A function that solves a problem by calling itself on a smaller piece of it. Perfect for anything nested, and for trying every option.

Recursion feels like magic until you see the pattern. Every recursive function answers two questions: what's the smallest case I can answer straight away, and how do I turn a bigger case into a smaller one?

## The two parts

```ts
function countdown(n: number): void {
  if (n === 0) {            // base case: stop here
    console.log("liftoff");
    return;
  }
  console.log(n);
  countdown(n - 1);         // recursive case: a smaller problem
}
```

- **Base case:** the input is small enough to answer directly. Without one, the function never stops.
- **Recursive case:** do a little work, and hand a smaller problem to yourself. Every call must get closer to the base case.

## Trust the function

The hardest part is not trying to trace every call in your head. Instead, assume the recursive call already works for the smaller input, and ask: "given that answer, how do I finish mine?"

```ts
// A comment and all its replies, to any depth.
type Comment = { text: string; replies: Comment[] };

function countComments(c: Comment): number {
  let total = 1;                                   // this comment
  for (const r of c.replies) total += countComments(r); // trust it works on each reply
  return total;
}
```

The base case is hidden: a comment with no replies skips the loop and returns 1. You don't need to know how `countComments` works on a reply. You only need it to return the right number.

## Where it shines

- **Nested data:** folders, JSON, comments with replies, trees. The data is recursive, so the code is too.
- **Divide and conquer:** split the problem in half, solve each half, combine. Merge sort and binary search work this way.
- **Trying every option:** backtracking (below).

## Backtracking

Backtracking builds an answer one choice at a time. At each step it tries every choice, goes deeper, and then undoes the choice before trying the next one.

```ts
// Every way to make a string of length n from "ab" with no two b's in a row.
function noDoubleB(n: number): string[] {
  const results: string[] = [];
  const path: string[] = [];

  function go() {
    if (path.length === n) {
      results.push(path.join(""));   // a complete answer
      return;
    }
    for (const ch of ["a", "b"]) {
      if (ch === "b" && path.at(-1) === "b") continue; // prune: not allowed
      path.push(ch);    // choose
      go();             // explore
      path.pop();       // un-choose
    }
  }

  go();
  return results;
}
// noDoubleB(3): ["aaa", "aab", "aba", "baa", "bab"]
```

Choose, explore, un-choose. The `continue` is pruning: skipping choices that can't lead anywhere, which is what keeps backtracking fast enough.

## Watch out for

- **Stack depth:** each call waiting on another uses a stack frame. JavaScript gives you roughly ten thousand. For very deep input, use a loop and your own stack.
- **Repeated work:** some recursions solve the same sub-problem again and again (the classic one is Fibonacci). Cache the answers. That's dynamic programming.
- **Shared state:** in backtracking, if you push onto a shared `path`, you must pop it. When saving a result, save a copy (`path.join("")` or `[...path]`), not the array itself.

## Try it

Write `power(x: number, n: number): number` for whole `n >= 0`, using recursion, in O(log n) multiplications. Hint: x¹⁰ is (x⁵)².

<details>
<summary>One way to do it</summary>

```ts
function power(x: number, n: number): number {
  if (n === 0) return 1;
  const half = power(x, Math.floor(n / 2));
  return n % 2 === 0 ? half * half : half * half * x;
}
```

Each call halves `n`, so there are about log₂ n calls. Computing `half` once and squaring it is the key: calling `power` twice would undo the saving.

</details>
