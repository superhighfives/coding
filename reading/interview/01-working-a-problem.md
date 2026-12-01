# Working a problem
**In short:** A repeatable way to go from a blank page to working code: understand it, work an example, pick a data structure, plan, write, test, then improve.

The hard part of most problems isn't the code. It's knowing where to start. This is the order the walkthrough uses (`step` in an email reply), written out so you can run it in your head without one.

## 1. Restate it

Say the problem back in your own words, in one or two sentences. Then pin down the edges:

- What exactly goes in, and what comes out? Write the signature.
- Empty input? One item? Duplicates? Negative numbers? Huge input?
- What happens on a tie? What if something isn't found?

If the prompt doesn't say, decide, and write your decision down as a comment. Many lost points come from a rule that was skimmed.

## 2. Work an example by hand

Take a small example and solve it on paper, slowly, noticing what you do. Not in code: in steps. "I look at the first word. I've not seen it, so I write it down with a 1."

This is the most skipped step and the most useful. Whatever you did by hand is your algorithm. Whatever you kept track of on paper is your data structure.

Then try an awkward example: the empty one, the tie.

## 3. Pick the data structure

Ask what you kept looking up while working the example:

| You needed to… | Reach for |
| --- | --- |
| look something up by key, or count | `Map` |
| remember what you've seen | `Set` |
| handle the newest first | stack |
| handle the oldest first | queue |
| always get the smallest or most urgent | heap |
| find things in sorted data | binary search |
| deal with nested data | recursion |
| follow connections | graph + BFS/DFS |

## 4. Get something that works

Start with the straightforward approach, even if it's slow. Say its complexity out loud: "this is O(n²) because for each item I scan the rest." A working slow answer is worth more than a broken fast one, and it gives you something to test the fast one against.

## 5. Plan in plain words

Before writing code, write the steps as comments:

```ts
function solve(input: string[]): string | null {
  // count each item
  // walk the counts, keeping the best so far
  // break ties by alphabetical order
  // null if there was nothing
}
```

Then fill in under each comment. If a comment is hard to fill in, it's a smaller problem. Solve that one on its own.

## 6. Test it like you mean it

Run the examples from the prompt. Then run your awkward ones. Trace the code by hand on one small input, line by line, writing the variables down. Most bugs show up here: an off-by-one, a missing `return`, a `let` that should have been reset.

## 7. Then make it better

Look for wasted work:

- A loop inside a loop? Can a `Map` or `Set` replace the inner one?
- Sorting? Do you need the full order, or only the biggest?
- Recomputing the same thing? Keep it in a variable, a running total or a cache.
- Is there a sorted order to use for two pointers or binary search?

Then state the final time and space complexity.

## When you're stuck

- Make the example smaller.
- Solve a simpler version (no ties, only positive numbers, a fixed size) and then add the hard part back.
- Ask: what would I need to know at each step to decide what to do? That "what I need to know" is your state.
- Reply `stuck:` with what's confusing you. The tutor nudges, it won't hand you the answer.

## Try it

Run steps 1 to 3 on this, without writing any code: "Given a list of meeting start times as `"HH:MM"` strings, return the busiest hour of the day."

<details>
<summary>One way to think it through</summary>

1. **Restate:** for each hour (`0`–`23`), how many meetings start in it? Return the hour with the most. Questions to settle: what's returned for an empty list (probably `null`)? On a tie, the earliest hour?
2. **By hand:** `["09:15", "09:45", "14:00"]`. I read the hour off each one: 9, 9, 14. I keep a count per hour. 9 has 2, which is the most.
3. **Data structure:** I kept a count per hour, so a `Map<number, number>`, or since there are exactly 24 hours, an array of 24 zeros. Then one pass to find the biggest, with the tie rule.

</details>
