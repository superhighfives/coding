# How to start when you don't know how

**In short:** When a problem gives you a blank page, solve a small example by hand, slowly. The steps you took are the algorithm, and what you wrote down on paper is the data structure.
**Minutes:** 9
**Reading:** working-a-problem, big-o
**Practice:** SUM, WRD, CRT
**Kind:** Classic

## The short version

When you face a blank editor, solve a small example by hand before you write any code. What you need to know:

- Say the problem back and write the signature. Decide each edge case, such as an empty input, and write it down.
- Solve a small example on paper, slowly. The steps you take are the algorithm.
- What you keep on paper is the data structure. A tally of letters is a `Map`. A list of names that you only check is a `Set`.
- Plan in comments, then fill in each comment with code. Trace the code by hand on a small input.
- Look for work you repeated by hand. When you remove it, the code often gets faster.

```ts
// Find the first letter that appears only once.
const counts = new Map<string, number>();
for (const letter of "swiss") {
  counts.set(letter, (counts.get(letter) ?? 0) + 1);
}
counts.get("s"); // 3
counts.get("w"); // 1, so the answer is "w"
```

---

Tomorrow you will open a question and see an empty function. The prompt makes sense. The examples make sense. But your mind goes quiet when you look at the editor, and you don't know what the first line should be.

That is normal. It happens to people who write code every day. The fix is not to think harder about code. The fix is to stop thinking about code for a few minutes.

This essay shows one habit that gets you from the prompt to a first line. It follows the [working a problem](/read/working-a-problem) reading, slowly, on a real example.

## Say it back first

Here is a small problem that is not in the question bank:

> Given a word, return the first letter that appears only once. If no letter appears only once, return `null`.

Before anything else, say it back in your own words and write the signature:

```ts
function firstUnique(word: string): string | null;
```

Then look for the edges. The prompt doesn't answer all of them, so decide and write each decision down:

- An empty word has no letters, so the answer is `null`.
- "Only once" means in the whole word, not only in the part that comes after.
- Upper and lower case are different letters. `"S"` and `"s"` don't match. (A different prompt could say the opposite. Read it.)

This takes a minute. It also removes a lot of bugs before they exist.

## Solve it on paper

Now take a small example and solve it by hand. Use paper, or a comment in the editor. Don't write code yet. Write steps, and notice what you do.

Take the word `"swiss"`. The answer is `"w"`. You can see that at once, but "at once" doesn't help you write code. Slow down and watch your own steps.

The first thing most people do looks like this:

1. Look at `s`. Search the rest of the word for another `s`. There is one. Move on.
2. Look at `w`. Search the whole word for another `w`. There isn't one. The answer is `w`.

That is a real algorithm. It works. In code it is short:

```ts
function firstUniqueSlow(word: string): string | null {
  for (const letter of word) {
    if (word.indexOf(letter) === word.lastIndexOf(letter)) return letter;
  }
  return null;
}
```

If a letter appears once, its first position and its last position are the same. This version is correct. Keep it. A slow answer that works is worth more than a fast one that doesn't, and later it gives you something to test the fast one against.

## What you wrote down is the data structure

Now try a longer word by hand, such as `"teammates"`. Every letter up to the last one has a twin, so the answer is the final `s`. To find that, you search the whole word again for each of nine letters. It starts to feel tiring. You look at the same letters over and over.

So most people change how they work. They make a tally sheet. They read the word once and put a mark next to each letter they see. Then they read the word again and stop at the first letter with one mark.

Look at that tally sheet. It is a list of letters, and next to each letter is a number. You looked letters up by name, and you changed the number next to them. That is a `Map<string, number>`. You didn't choose it from a list of data structures. You found it, because it was the thing you kept on paper.

This is the core idea:

- **What you did** is the algorithm. Read once to count, then read again to find.
- **What you kept track of** is the data structure. A count for each letter.

Here is another example, to show that the structure changes with the problem. A door log reads `in Ana`, `in Ben`, `out Ana`, `in Cy`. Who is still inside at the end? By hand, you write a list of names. You add a name when someone comes in. You cross out a name when someone leaves. You never need a count, and the order doesn't matter. You only ask "is this name on the list?" and you add or remove it. That is a `Set`.

## Ask your paper

The tally sheet and the door log differ in one way: what you wrote next to each item. The door log has only names. The tally sheet has a number next to each letter.

```ts
const inside = new Set<string>();
inside.add("Ana");
inside.has("Ana"); // true

const counts = new Map<string, number>();
counts.set("s", 3);
counts.get("s"); // 3
```

If you only ask "have I seen this?", use a `Set`. If you ask "what do I know about this?", such as a count, a position or a total, use a `Map`. If the log also counted Ana's visits, you would need a `Map`.

Order works the same way. When you need something you wrote down, which one do you take? To check the brackets in `( [ ] )`, you write down each opener. Each closer must match the newest opener, so you cross off the last thing you wrote. Newest first is a **stack**, like a pile of plates. A printer that gets jobs A, B and C prints A first. Oldest first is a **queue**, like a line at a shop.

The full table pairs what your paper showed with the tool that fits:

| On paper, you…                          | Use             |
| --------------------------------------- | --------------- |
| looked things up by name, or counted    | `Map`           |
| only asked "have I seen this?"          | `Set`           |
| took the newest item first              | stack           |
| took the oldest item first              | queue           |
| always took the smallest or most urgent | heap            |
| searched a sorted list                  | binary search   |
| opened things inside other things       | recursion       |
| followed links from item to item        | graph + BFS/DFS |

You don't need to learn the table. Work the example, look at your paper, and find the row that matches.

## Plan in comments, then write

Before the real code, write the steps as comments. Use the words you used on paper:

```ts
function firstUnique(word: string): string | null {
  // count each letter
  // read the word again, in order
  // return the first letter with a count of 1
  // null if there is none
}
```

Now each comment is a small problem. Fill in each one under it:

```ts
function firstUnique(word: string): string | null {
  const counts = new Map<string, number>();
  for (const letter of word) {
    counts.set(letter, (counts.get(letter) ?? 0) + 1);
  }
  for (const letter of word) {
    if (counts.get(letter) === 1) return letter;
  }
  return null;
}
```

If one comment is hard to fill in, that comment is a smaller problem. Put the rest aside and solve that part alone. The empty function is not one big problem any more. It is four small ones.

## Test it by hand

Run the examples from the prompt first. Then trace the code on one small input, line by line, and write down the variables. Here is the first loop on `"swiss"`:

| Step | `letter` | `counts` after the step  |
| ---- | -------- | ------------------------ |
| 1    | `s`      | `s => 1`                 |
| 2    | `w`      | `s => 1, w => 1`         |
| 3    | `i`      | `s => 1, w => 1, i => 1` |
| 4    | `s`      | `s => 2, w => 1, i => 1` |
| 5    | `s`      | `s => 3, w => 1, i => 1` |

The second loop starts again at the first letter. `s` has a count of 3, so it moves on. `w` has a count of 1, so the function returns `"w"`. That matches the paper.

Then try the awkward inputs you wrote down at the start:

| Input    | What happens                                     | Result |
| -------- | ------------------------------------------------ | ------ |
| `""`     | Neither loop runs.                               | `null` |
| `"a"`    | `a => 1`, and the second loop stops at `a`.      | `"a"`  |
| `"aabb"` | `a => 2, b => 2`, so no letter has a count of 1. | `null` |
| `"Ss"`   | `S => 1, s => 1`, so it stops at `S`.            | `"S"`  |

The last row checks the case decision from the start.

Most bugs show up in this step: an off-by-one, a missing `return`, a variable that should have been reset. Tracing feels slow, but it is faster than guessing.

## Then make it better

Now compare the two versions. The slow one looked fine, but `indexOf` and `lastIndexOf` each read the word from one end. They are loops that hide inside a method call. So for each letter, the slow version can read the whole word again. For a word of `n` letters, that is about `n × n` steps. In [Big O](/read/big-o) terms it is O(n²).

The tally version reads the word twice, once to count and once to find. That is about `2n` steps, which is O(n). Double the word, and the work doubles. In the slow version, double the word and the work can go up four times.

You found the faster version the same way you found the data structure. You noticed what felt tiring by hand. Reading the same letters again and again was the waste, and a tally sheet removed it. [The essay on Big O](/essays/counting-the-work) goes further into counting the work. [The essay on Maps](/essays/the-map-habit) shows how often this "remember what you've seen" move comes back.

## When you're stuck

Sometimes the example doesn't help. When that happens, change the example, not the code:

- **Make it smaller.** Three items, not ten. One item. No items.
- **Solve an easier version first.** No ties, no negative numbers, a fixed size. Then add the hard part back.
- **Ask what you need to know at each step.** "To decide about this letter, I need to know how many times it appears in the whole word." The thing you need to know is your state.

None of these need code. That is the point. Code is the last step, not the first.

## Your first three questions

Use each question below to practice the habit, not only to get the answer.

[Running totals](/q/SUM) is the best place to start. Work the first example on paper and look at how little you write down as you go. Pay attention to the tie rule. Decide what "earliest" means for your steps before you write any code.

[Count the words](/q/WRD) is a tally, like the one in this essay, but over words, not letters. Before you count, decide on paper what a "word" is. Test the prompt's rules about spaces and case on the awkward examples. The second level adds a tie rule too. Work a tie by hand before you write the comparison.

[Shopping cart](/q/CRT) is a class, not a single function. Play shopkeeper on paper. After each call in the example, write down what the cart holds. The shape of that note tells you what to store. Check the example's totals by hand, in cents.

## To sum up

When the editor is blank, close it for a few minutes. Say the problem back, and write the edges down. Solve a small example on paper, slowly, and notice what you do. The steps are your algorithm. The notes you kept are your data structure. Then plan in comments, fill them in, trace it by hand, and look for the work you repeated.

Do it on every question for a week. After that, the empty function stops being a wall. It becomes the place where you copy what you already did on paper.
