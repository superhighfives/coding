# Remembering smaller answers

**In short:** Dynamic programming is recursion where the same smaller questions come up again and again. Name the smaller question in one sentence, store each answer once, and fill the answers in an order where everything you need is already known.
**Minutes:** 10
**Reading:** dynamic-programming, recursion
**Practice:** VND, COI, WBK, EDT, DIF
**Kind:** Classic

## The short version

How dynamic programming (DP) makes slow recursion fast by storing each smaller answer once. What you need to know:

- First write the smaller question as one exact sentence: "`best(i)` is the most you can collect from the first `i` houses."
- Find the ways the last step could go. For the houses: skip the last house, or take it and skip its neighbor.
- Plain recursion asks the same questions again and again. A memo, a `Map` from question to answer, runs each one once. For 30 houses, 4,356,617 calls drop to 61.
- A table fills answers from the smallest up, in an order where every cell you need is ready. Walk back through the table to find the choices.
- A greedy method takes the best-looking step and never looks back. Try to break it with a small example before you trust it.

```ts
const street = [2, 7, 9, 3, 1];
// best[i] = Math.max(best[i - 1], best[i - 2] + values[i - 1])
bestTable(street); // [0, 2, 7, 11, 11, 12]
chosenHouses(street, bestTable(street)); // [0, 2, 4]
```

---

[The essay on recursion](/essays/recursion-is-trust) ended with a warning. A recursive function can be correct and still be far too slow, because it asks the same smaller questions many times. Counting the ways up 30 stairs took more than two and a half million calls.

Dynamic programming, or DP, is the fix: when a smaller question comes up again, remember its answer. Most of the work is not the remembering. It is deciding exactly what the smaller question is. The [dynamic programming reading](/read/dynamic-programming) shows the steps on Fibonacci, and the [recursion reading](/read/recursion) covers the base it stands on.

## Name the smaller question

Here is a new problem. You walk down a row of houses to collect for a charity. Each house will give a known amount. Neighbors talk, so if you knock on one door, you can't knock on the house next to it. What is the most you can collect?

```ts
const street = [2, 7, 9, 3, 1];
```

The hard step is one sentence. Write down what a smaller answer means, with nothing vague in it:

> `best(i)` is the most you can collect from the first `i` houses.

Now look at the last of those houses, house `i - 1`. There are only two cases. You skip it, and the answer is `best(i - 1)`. Or you take it, which blocks house `i - 2`, and the answer is `best(i - 2)` plus its value. The best answer is the larger of the two.

```ts
function best(values: number[], i: number): number {
  if (i <= 0) return 0;
  return Math.max(best(values, i - 1), best(values, i - 2) + values[i - 1]);
}

best(street, street.length); // 12
```

This is the same trust as before. You never ask how `best(i - 1)` gets its answer. But each call starts two more, so the cost grows like the stairs did. On a street of `n` houses:

| Houses | Calls     |
| ------ | --------- |
| 10     | 287       |
| 20     | 35,421    |
| 30     | 4,356,617 |

Yet a street of 30 houses has only 31 different questions, `best(0)` to `best(30)`, plus `best(-1)` at the edge. Every other call repeats one of them.

Notice how much the sentence did. It said "first `i` houses", not "from house `i`". Each choice gives a different recurrence, and a vague sentence gives one that is wrong by one. If you can't write the sentence, you aren't ready for the code.

## A Map is the smallest change

The smallest fix keeps the recursion and adds a memo. Before you work out an answer, check whether you have it. After, store it. A `Map` from question to answer is [the Map habit](/essays/the-map-habit) again: swap repeated work for a lookup.

```ts
function bestMemo(
  values: number[],
  i: number,
  memo = new Map<number, number>(),
): number {
  if (i <= 0) return 0;
  const known = memo.get(i);
  if (known !== undefined) return known;
  const answer = Math.max(
    bestMemo(values, i - 1, memo),
    bestMemo(values, i - 2, memo) + values[i - 1],
  );
  memo.set(i, answer);
  return answer;
}
```

A few lines changed, and the counts collapse:

| Houses | Calls before | Calls with a memo |
| ------ | ------------ | ----------------- |
| 10     | 287          | 21                |
| 20     | 35,421       | 41                |
| 30     | 4,356,617    | 61                |

Each `best(i)` is now worked out once. The rest are lookups. The work went from exponential to about 2n, which is the kind of change [the essay on counting the work](/essays/counting-the-work) teaches you to look for.

The key must hold everything the answer depends on. `values` never changes here, so `i` is enough.

## Fill a table instead

The memo version still recurses, so a deep input can still run out of stack. The other way turns the order around. Start from the smallest questions and fill an array upward.

```ts
function bestTable(values: number[]): number[] {
  const best = [0, values[0]];
  for (let i = 2; i <= values.length; i++) {
    best[i] = Math.max(best[i - 1], best[i - 2] + values[i - 1]);
  }
  return best;
}
```

The one new decision is the **fill order**. `best[i]` needs `best[i - 1]` and `best[i - 2]`, so if you fill from left to right, both are always ready. Here is the table for the street:

| `i` | Last house value | Skip it: `best[i-1]` | Take it: `best[i-2]` + value | `best[i]` |
| --- | ---------------- | -------------------- | ---------------------------- | --------- |
| 0   |                  |                      |                              | 0         |
| 1   | 2                |                      |                              | 2         |
| 2   | 7                | 2                    | 0 + 7                        | 7         |
| 3   | 9                | 7                    | 2 + 9                        | 11        |
| 4   | 3                | 11                   | 7 + 3                        | 11        |
| 5   | 1                | 11                   | 11 + 1                       | 12        |

The answer is the last cell, 12. In other problems it can be another cell, and the sentence tells you which.

## Walk back to find the choices

The table says 12, but not which houses. You don't need a second search. The table already records each decision. At each `i`, if `best[i]` equals `best[i - 1]`, skipping was enough, so the house was skipped. If not, the house was taken.

```ts
function chosenHouses(values: number[], best: number[]): number[] {
  const chosen: number[] = [];
  let i = values.length;
  while (i > 0) {
    if (best[i] === best[i - 1]) {
      i -= 1;
    } else {
      chosen.push(i - 1);
      i -= 2;
    }
  }
  return chosen.reverse();
}

chosenHouses(street, bestTable(street)); // [0, 2, 4]
```

Start at `i = 5`. 12 is not 11, so house 4 was taken. Jump to `i = 3`. 11 is not 7, so house 2 was taken. Jump to `i = 1`. 2 is not 0, so house 0 was taken. That is 2 + 9 + 1, which is 12.

## Two inputs, two dimensions

When the smaller question needs two numbers, the table has two dimensions. Take a grid of costs. You go from the top left to the bottom right, moving only right or down, and pay for every cell you stand on.

```ts
const grid = [
  [1, 1, 8],
  [2, 9, 9],
  [1, 1, 1],
];
```

The sentence first:

> `cost[r][c]` is the cheapest total to reach row `r`, column `c`, including that cell.

You reach a cell from above or from the left. So `cost[r][c]` is the cell's own cost plus the smaller of those two neighbors. In the top row there is no cell above, and in the left column there is no cell to the left.

```ts
function cheapestTable(grid: number[][]): number[][] {
  const cost: number[][] = [];
  for (let r = 0; r < grid.length; r++) {
    cost[r] = [];
    for (let c = 0; c < grid[r].length; c++) {
      const fromAbove = r > 0 ? cost[r - 1][c] : Infinity;
      const fromLeft = c > 0 ? cost[r][c - 1] : Infinity;
      const before = r === 0 && c === 0 ? 0 : Math.min(fromAbove, fromLeft);
      cost[r][c] = before + grid[r][c];
    }
  }
  return cost;
}
```

Fill row by row, left to right, and the cells above and to the left are always done. Here is the filled table:

|           | Column 0 | Column 1 | Column 2 |
| --------- | -------- | -------- | -------- |
| **Row 0** | 1        | 2        | 10       |
| **Row 1** | 3        | 11       | 19       |
| **Row 2** | 4        | 5        | 6        |

The answer is the bottom-right cell, 6. To find the route, walk back the same way as with the houses. From each cell, subtract its own cost, and find the neighbor (above or left) that holds what is left. From the corner that gives down, down, right, right: 1 + 2 + 1 + 1 + 1.

A memo version works too. Its key must hold both numbers, for example the string `` `${r},${c}` ``.

## Keep only the last row

Each row needs only the row above and the cells to its left. So you can throw old rows away.

```ts
function cheapestCost(grid: number[][]): number {
  let row: number[] = [];
  for (let r = 0; r < grid.length; r++) {
    const next: number[] = [];
    for (let c = 0; c < grid[r].length; c++) {
      const fromAbove = r > 0 ? row[c] : Infinity;
      const fromLeft = c > 0 ? next[c - 1] : Infinity;
      const before = r === 0 && c === 0 ? 0 : Math.min(fromAbove, fromLeft);
      next[c] = before + grid[r][c];
    }
    row = next;
  }
  return row[row.length - 1];
}
```

It still returns 6, and space drops from rows × columns to one row. The houses can do the same with two variables. The price is the walk back: once a row is gone, so are its decisions. Save space only when you need the number alone.

## Greedy or DP?

A **greedy** method takes the step that looks best right now and never looks back. When it works, it is simpler than a table.

Try it on the grid. Always step to the cheaper of right and down:

| At         | Right | Down | Step  | Total |
| ---------- | ----- | ---- | ----- | ----- |
| row 0, c 0 | 1     | 2    | right | 2     |
| row 0, c 1 | 8     | 9    | right | 10    |
| row 0, c 2 | none  | 9    | down  | 19    |
| row 1, c 2 | none  | 1    | down  | 20    |

Greedy pays 20. The table found 6. The cheap first step led into the expensive top row, and greedy can't undo a step.

That is the test. Before you build a table, try to break the greedy rule with a small example. If the best-looking step loses even once, you need DP. If you can't break it, you should still be able to say why it is safe.

## Where to practice

Each of these has DP in it. For each one, write the sentence for the smaller question before you write any code.

- [Vending machine](/q/VND) is mostly a class design question. One level needs the kind of search this essay is about.
- [Coin change](/q/COI) asks for a fewest and then a count. The two answers need two different sentences.
- [Word break](/q/WBK) asks a yes or no question about a string, then asks for every answer.
- [Edit distance](/q/EDT) and [Line diff](/q/DIF) compare two sequences. Two inputs usually mean a table with two dimensions.

## One habit

Write the sentence first. Find the ways the last step could have gone. Store each answer once, in a Map or a table, filled in an order where everything you need is ready. Try to break the greedy shortcut before you trust it.
