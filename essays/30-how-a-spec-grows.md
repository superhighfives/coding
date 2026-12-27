# How a spec grows

**In short:** A leveled build task rewards code that is easy to change more than code that is clever. Read every level you can see, pass level 1 with the simplest correct structure, and keep each change cheap so the last level doesn't hurt.
**Minutes:** 9
**Reading:** working-a-problem, designing-a-class
**Practice:** KVS, BNK, LIB, PUB
**Kind:** Build

## The short version

How to work a build task that grows over several levels without breaking what already works. What you need to know:

- Read every level you can see before you code. Note exact output formats, error cases, ties and edges, and watch for words such as "history" or "undo".
- Pass level 1 fast with the simplest correct structure, such as one `Map` keyed by name. Don't add an index or a cache that nobody asked for.
- Keep each level's examples in a function, and run all of them after every change.
- Refactor between levels, not during. First change the structure while every example passes, then add the feature.
- Send every change through one private write path, and take time as a parameter. Then a new rule is one check, and undo is one record for each write. Budget the clock, and keep earlier levels green.

```ts
function check(label: string, actual: unknown, expected: unknown): void {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(ok ? "ok  " : "FAIL", label);
}

check("remove", box.remove("soup"), true); // logs "ok   remove"
```

---

Some timed assessments give you one class and four levels. A common format allows about 90 minutes. Level 1 asks for a few methods. Each later level adds a feature to the same class, and the tests for earlier levels often keep running.

The [essay on designing the methods first](/essays/design-the-methods-first) is about the class: which fields, which rules, one write path. This essay is about the process around it. How do you read the spec, spend the clock, and move from one level to the next without breaking what already works?

The short answer: write level 1 so that level 4 doesn't hurt. That does not mean you build level 4 early. It means level 1 is small, correct and easy to change.

## Read every level you can see

Before you write a line, read all of the spec that you can see. Some platforms show every level at the start. Others show one level at a time, and you unlock the next one when you pass.

If you can see all four levels, read all four. Don't design for them yet. Look for words that tell you the shape: "at a timestamp", "history", "undo", "sorted by", "top n". A level that asks for history changes what you must keep. If you know it will come, you won't throw away data in level 1 that level 4 needs.

If you see one level at a time, read the current one twice. On the second read, look only at the details:

- **Exact output formats.** Is it `"soup(4)"` or `"soup: 4"`? Sorted by name, or in the order things were added? A wrong space fails a test just as a wrong algorithm does.
- **Error cases.** Does a bad call return `false`, return `null`, or throw? Does a failed call change anything?
- **Ties.** When two items have the same score, which one comes first?
- **Edges.** Empty input, a missing key, an item added twice.

Write each answer as a comment above the method. That takes two minutes. It is the same habit as the "restate it" step in [working a problem](/read/working-a-problem), and it removes bugs before they exist.

## Pass level 1 fast

Level 1 is usually the easiest level, and it is the base for everything after it. Spend little time on it, but don't make it clever.

Pick the simplest structure that answers each method correctly. If callers look things up by name, use a `Map` keyed by name. Don't add an index for a query that nobody asked for yet. Don't add a cache. Each extra structure is one more thing that every later level must keep in step.

Here is a running example that is not in the question bank. Level 1 is a recipe box: `add(recipe)`, `get(name)` and `remove(name)`. A recipe has a name, a number of servings and a list of ingredients. The structure is one `Map<string, Recipe>` and two private helpers that change it. That is all.

Then pass the tests and move on. A level 1 that took ten minutes leaves time for a level 4 that needs thirty.

## Keep the old examples running

Each level gives you examples. Keep them. Put each level's examples in its own small function, and call every one of them after each change.

```ts
function check(label: string, actual: unknown, expected: unknown): void {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(ok ? "ok  " : "FAIL", label);
}

function level1(): void {
  const box = new RecipeBox();
  check(
    "add",
    box.add({ name: "soup", servings: 4, ingredients: ["leek"] }),
    true,
  );
  check(
    "add twice",
    box.add({ name: "soup", servings: 2, ingredients: [] }),
    false,
  );
  check("remove", box.remove("soup"), true);
  check("get gone", box.get("soup"), null);
}
```

When level 3 arrives, call `level1()`, `level2()` and `level3()`. If the platform runs its own tests, run those for every level too. A level 4 feature that breaks level 1 often costs more points than it earns.

Sometimes a later level changes a signature. For example, every method may now take a timestamp. Then update the old examples to the new signature, but keep what they check. They are still the best proof that the old behavior survived.

## Refactor between levels, not during

When a new level arrives, you will often see that your structure doesn't fit it. It is tempting to change the structure and add the feature in one edit. Don't.

Do it in two steps:

1. **Refactor while green.** Change the structure so that the new feature will fit. Add no new behavior. Run every earlier example. They must all still pass.
2. **Then add the feature.** Write the new method or rule on top of the new structure. Run everything again.

If a test fails after step 1, you know that the refactor caused it. If a test fails after step 2, you know that the feature caused it. If you do both at once, a failure could come from either, and you lose time finding out which.

## How features arrive

The features that later levels add are not random. Most of them fall into a few kinds, and each kind has one move that makes it cheap. In the recipe box, imagine these levels:

| Level | The spec adds                           | Kind                 | The move that makes it cheap             |
| ----- | --------------------------------------- | -------------------- | ---------------------------------------- |
| 2     | `withIngredient("leek")`: names, sorted | A new query          | Answer it from the data you already keep |
| 2     | A box holds at most 50 recipes          | A new rule on writes | One check in the one write path          |
| 3     | `cook(name, at)` and `cookedSince(at)`  | Time                 | Take the time as a parameter             |
| 4     | `undo()` reverts the last change        | History              | The write path records what it replaced  |

**A new query.** First answer it with a loop over the data you already have. A scan over 50 recipes is fast. Add a second structure, such as a map from ingredient to recipe names, only when the spec's sizes make the scan too slow. If you do add one, update it only in the write path, so it can't drift.

**A new rule on writes.** If every change goes through one or two private helpers, a new rule is one check in one place, before any change. If changes happen in six methods, you must find all six. In a timed test, the one you miss is the bug.

**Time.** Take the time as an argument. Never read the clock inside the class. The [essay on time](/essays/time-is-an-input) explains why: your examples become repeatable, and "since" and "before" become plain comparisons. Store the time on the record that it belongs to.

**A status.** Sometimes a level gives each record a status, such as draft, tested and favorite, with rules about which changes are allowed. That is a [state machine](/essays/state-machines). Write the allowed moves down as data, and check them in the write path.

**History, undo and backups.** This is where one write path pays most. If every change goes through one helper, that helper can record what it replaced:

```ts
#undo: [string, Recipe | undefined][] = [];

// Every change goes through here, so every change can be undone.
#write(name: string, next: Recipe | undefined): void {
  this.#undo.push([name, this.#recipes.get(name)]);
  this.#set(name, next);
}

undo(): boolean {
  const last = this.#undo.pop();
  if (last === undefined) return false;
  this.#set(...last);
  return true;
}
```

`add` calls `#write(name, recipe)` and `remove` calls `#write(name, undefined)`. `#set` is the raw change, with no record, so `undo` itself can't be undone by mistake. A backup is a different shape of history: a copy of the whole state at one time. The trap there is a shared reference. The [essay on what equal means](/essays/what-equal-means) explains why a saved object that you change later changes the backup too.

## Patch or rewrite

Sometimes the new level doesn't fit, and a refactor feels too small. When should you replace the data structure instead of adding to it?

Rewrite when one of these is true:

- **The same patch goes into three or more methods.** That means the structure is missing an idea. Give the idea a home.
- **The patch adds a second copy of a fact.** For example, a recipe count kept beside a map that already knows its size. Two copies will disagree.
- **The main question changed.** If level 1 looked things up by name, but level 3 mostly asks "what was cooked after this time", the best key may no longer be the name.

Patch when the change is local: one new field on the record, or one new method that reads what is there.

A rewrite in a timed test sounds risky. It is less risky with the old examples in hand. Rewrite, run every level's examples, then add the feature. If the clock is short, a patch that passes is better than a rewrite that doesn't.

## Spend the clock on purpose

Make a rough budget before you start. For 90 minutes and four levels, a sensible split is about 10 minutes for level 1, 15 for level 2, 25 for level 3 and 30 for level 4, with a few minutes left over. The later levels are usually harder, so they get more time. If your platform's format is different, change the numbers, but make a budget.

Check the clock at the end of each level. If you are far over, don't try to make it up by rushing the next level. Rushed code breaks old tests.

Partial work often scores. Many leveled formats give points for each test that passes. So when time is short:

1. Keep every earlier level green. Don't leave a half-finished refactor in the code.
2. Get the simplest cases of the current level passing first, then the edge cases.
3. Submit before the timer ends. Code that runs and passes half the tests beats code that doesn't compile.

If a level is stuck for more than about ten minutes, make the example smaller, as in [how to start](/essays/how-to-start). Solve the plainest case by hand and write that first.

## Where the questions use this

- [Key-value store](/q/KVS) has four levels on one class. Read every level's output format closely, and run your level 1 examples again at the end.
- [Bank accounts](/q/BNK) passes a timestamp into every call from level 1, even before it matters. Read each level's exact string formats and tie rules twice.
- [Library checkout](/q/LIB) mixes calls that return `false` and calls that throw. Write the error rule above each method before you code it.
- [Pub/sub message log](/q/PUB) is the longest of the four. Budget the clock, and keep each level's examples running as the later levels change the structure.

## Back to the start

The first essay in this series, [how to start](/essays/how-to-start), began with a blank page and a small example worked by hand. A leveled spec is that same blank page four times. Each level is easier when the code from the last one is small, correct, and has one place to change.
