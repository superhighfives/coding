# What has to happen first?

**In short:** When tasks depend on other tasks, the rules form a directed graph. A valid order exists exactly when that graph has no cycle, and the work is to find the order, or to show the loop that stops it.
**Minutes:** 9
**Reading:** graphs, recursion
**Practice:** DEP, CRS, SHT, VCS
**Kind:** Build

## The short version

When tasks depend on other tasks, you need an order that respects every rule. What you need to know:

- Each rule is a directed edge in a graph. Pick one direction, "needs" or "before", and use it everywhere. Mixed directions give an order that is exactly backward.
- An order that respects every edge is a **topological order**. One exists exactly when the graph has no **cycle**, a loop of tasks that wait on each other.
- Kahn's method starts with the tasks that wait on nothing. It counts each task's **in-degree**, the number of tasks it still waits on.
- If the method stops with tasks left over, there is a cycle. Report the loop itself, such as `pants -> shoes -> pants`.
- Many orders can be valid. Pick a tie rule, so two runs on the same rules give the same answer.

```ts
const before: [string, string][] = [
  ["socks", "shoes"],
  ["pants", "shoes"],
  ["shirt", "belt"],
];
// "socks before shoes": follow the arrows to walk forward in time
```

```ts
const waitingOn = new Map(items.map((item) => [item, 0]));
for (const [, later] of before) {
  waitingOn.set(later, (waitingOn.get(later) ?? 0) + 1);
}
// with all six rules: socks 0, pants 0, shirt 0, shoes 2, belt 2, jacket 2, watch 0
```

---

It is early, and you are getting dressed. Socks go on before shoes. So do pants, unless you like a challenge. The belt waits for the pants and the shirt. The jacket waits for the shirt and the belt. The watch can go on whenever you like.

You do this without thinking. A computer needs a method to turn the rules into one line of steps. The result is called a **topological order**, and it shows up in build tools, package installs, spreadsheets and course plans. The method is short. Most bugs come from the parts around it: which way the arrows point, what happens when rules contradict, and which of many correct answers you return.

## A rule is an edge

Each rule links two tasks, so the rules form a [graph](/read/graphs). The tasks are the nodes. "Socks before shoes" is an edge. [The essay on graphs](/essays/everything-is-a-graph) asked what you can reach. Here we ask what order respects every edge.

The edges are **directed**, so decide which way an arrow points before you write code. There are two honest choices:

- **Needs:** an arrow from `shoes` to `socks` says "shoes needs socks". This is how people usually state rules.
- **Before:** an arrow from `socks` to `shoes` says "socks comes before shoes". Follow the arrows, and you walk forward in time.

Both are correct. Bugs come from mixing them in one program, and the symptom is an order that is exactly backward. Pick one direction, name your variables after it, and write it in a comment.

This essay uses "before" edges. Here are the rules as pairs:

```ts
const before: [string, string][] = [
  ["socks", "shoes"],
  ["pants", "shoes"],
  ["pants", "belt"],
  ["shirt", "belt"],
  ["shirt", "jacket"],
  ["belt", "jacket"],
];
const items = ["socks", "pants", "shirt", "shoes", "belt", "jacket", "watch"];
```

The watch is in no pair, but it is still a task. That is why `items` is a separate list. Build the nodes only from the pairs, and the watch silently drops out.

## Start with what needs nothing

Ask a simpler question. Which tasks can I start right now? The ones that wait on nothing: socks, pants, shirt and watch.

Put one on, and cross out its rules. Pants are on, so shoes wait on one fewer thing. Repeat: find a task that waits on nothing, do it, cross out its rules. That is the whole idea. It is called **Kahn's algorithm**, and the [graphs reading](/read/graphs) lists its steps.

To make "waits on nothing" fast, count. For each task, store how many tasks it still waits on. That is its **in-degree**, the number of edges that point into it.

```ts
const waitingOn = new Map(items.map((item) => [item, 0]));
for (const [, later] of before) {
  waitingOn.set(later, (waitingOn.get(later) ?? 0) + 1);
}
// socks 0, pants 0, shirt 0, shoes 2, belt 2, jacket 2, watch 0
```

Every task at zero goes in a **ready** list. Take one from the front and add it to the order. Each task it comes before now waits on one fewer thing. When a count drops to zero, that task joins the back of the ready list.

Here is the trace. The ready list starts as `socks, pants, shirt, watch`, in the order of `items`:

| Take   | Counts that change       | Joins ready | Ready after         |
| ------ | ------------------------ | ----------- | ------------------- |
| socks  | shoes 2 → 1              | none        | pants, shirt, watch |
| pants  | shoes 1 → 0, belt 2 → 1  | shoes       | shirt, watch, shoes |
| shirt  | belt 1 → 0, jacket 2 → 1 | belt        | watch, shoes, belt  |
| watch  | none                     | none        | shoes, belt         |
| shoes  | none                     | none        | belt                |
| belt   | jacket 1 → 0             | jacket      | jacket              |
| jacket | none                     | none        | empty               |

The order is `socks, pants, shirt, watch, shoes, belt, jacket`. Every rule holds, because the method never takes a task that still waits on something.

Each task enters the ready list once, and each rule lowers one count once. So the work is O(V + E), the same cost as the searches in the graph essay.

## The other way: finish what you need first

The second method starts from the other end, with "needs" edges. To get the jacket on, ask what it needs: the belt and the shirt. The belt needs the pants and the shirt. The pants need nothing, so they are finished. Write each task down when everything it needs is finished. The order in which tasks finish is a valid order.

This is a depth-first search that records a node **after** it explores what the node needs. That is called **post-order**. It fits recursion well: as in [the essay on recursion](/essays/recursion-is-trust), you trust each call to finish what a task needs, then write down the task. A set of finished tasks keeps a shared need, like the shirt, from appearing twice.

The two methods usually give different orders, and both are correct. Kahn's method works in waves. Depth-first works in chains, one task all the way down before the next. The [recursion reading](/read/recursion) has more on why the trust holds.

## When the rules contradict

Now someone with tall boots adds "shoes before pants". Pants already come before shoes, so each waits on the other. That loop is a **cycle**, and with a cycle no valid order exists.

Kahn's method notices without extra code. Here is the run:

| Take  | What happens             | Ready after  |
| ----- | ------------------------ | ------------ |
| socks | shoes 2 → 1              | shirt, watch |
| shirt | belt 2 → 1, jacket 2 → 1 | watch        |
| watch | none                     | empty        |

The ready list is empty, but only three of seven tasks are in the order. When the method stops with tasks left over, the graph has a cycle. One count tells you if an order exists.

But look at the four left over: pants, shoes, belt and jacket. Only pants and shoes form the loop. The belt and the jacket wait on the pants, so they are stuck too. An error that lists all four sends the reader to the wrong place. An error that says "cycle" alone is worse.

The useful report is the path: `pants -> shoes -> pants`. That names the two rules that disagree, and a person can fix one of them.

## Finding the loop itself

You can find that path in the leftovers. Every stuck task waits on at least one other stuck task, or its count would have reached zero. So start at any stuck task and step to a stuck task it waits on, again and again. There are only so many tasks, so you must come back to one. The steps from its first visit to the repeat are a cycle.

Walk it from the jacket:

| At     | Waits on (still stuck) | Step to |
| ------ | ---------------------- | ------- |
| jacket | belt                   | belt    |
| belt   | pants                  | pants   |
| pants  | shoes                  | shoes   |
| shoes  | pants                  | pants   |

The walk reaches the pants a second time. Cut off what came before the first visit, the jacket and the belt, and the cycle is `pants -> shoes -> pants`.

Depth-first search can find a cycle as it runs, too. Whichever way you find it, return the path as data, with each step pointing at the next. Data is easier to test and to show than a sentence.

## More than one right answer

The first trace gave `socks, pants, shirt, watch, shoes, belt, jacket`. Put the ready list in alphabetical order and take the smallest name first, and the same rules give `pants, shirt, belt, jacket, socks, shoes, watch`. Both are valid. This small wardrobe has 182 valid orders.

That freedom causes problems. If the order depends on which file was read first, two runs on the same rules can disagree. Tests fail at random, and diffs show changes that aren't real.

The fix is a **tie rule**. When the ready list holds more than one task, the rule says which goes first: input order, alphabetical, or priority. [The essay on sorting](/essays/sorting-is-about-ties) makes the same point about comparators. A rule you don't state is still a rule, just one you didn't pick.

A queue in input order is the cheapest tie rule. Sorting by name costs more, but the output no longer depends on how the input was arranged.

## Only redo what changed

Order matters again after the first run. Take a recipe. The stock goes into the sauce, the sauce goes into the stew, and the salad is separate. You taste the stock and add salt. What do you redo?

The sauce and the stew, not the salad. A build tool works the same way: change one file, and it rebuilds what uses that file, then what uses those, and nothing else. A spreadsheet does the same with cells.

There are two steps. First, find everything downstream of the change, a reachability search like the ones in the graph essay. Then put that smaller set in topological order.

The order matters when two paths meet. Say the stew uses the stock directly as well as through the sauce. Redo each reader the moment its input changes, and you make the stew with the old sauce, then make it again. In order, each item is made once, with fresh inputs.

## Where to practice

[Dependency resolver](/q/DEP) starts with a single install order and builds up to cycles and versions. [Course order](/q/CRS) asks for one method by name, so read its rules on order closely. [Spreadsheet](/q/SHT) is long, and its later levels come back to this essay's last two sections. [Mini version control](/q/VCS) stores history as a graph that can't have a cycle, because a commit only points at commits that already exist.

When a problem says "before", "after", "needs" or "depends on", draw the arrows first and choose their direction on purpose. Then decide what to return when the rules contradict each other, and which order to return when they don't.
