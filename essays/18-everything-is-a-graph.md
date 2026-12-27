# Everything is a graph if you squint

**In short:** Many problems become a graph once you name the nodes and the edges. Then one loop answers them: a frontier of nodes to visit, and a visited set so that nothing is visited twice.
**Minutes:** 9
**Reading:** graphs, stacks-and-queues
**Practice:** RCH, ISL, GRD, PRM, WEB
**Kind:** Classic

## The short version

Many problems become a graph once you name the nodes and the edges, and then one loop answers them. What you need to know:

- A graph is a set of **nodes** and the **edges** between them. An edge can go one way (**directed**) or both ways (**undirected**).
- Store it as an **adjacency list**: a `Map` from each node to the nodes one edge away. Read it with `graph.get(node) ?? []`.
- The loop keeps a **frontier** of nodes found but not yet looked at, and a **visited** set. Mark a node when you add it, not when you take it.
- Take from the front (a queue) for **breadth-first search**, which finds the fewest steps. Take from the back (a stack) for **depth-first search**.
- Each node and each edge is read once, so the work is O(V + E).

```ts
for (const node of frontier) {
  for (const next of graph.get(node) ?? []) {
    if (visited.has(next)) continue;
    visited.add(next);
    frontier.push(next);
  }
}
// From "hall": hall, kitchen, library, cellar, study, vault
```

---

Picture a small text adventure. You stand in the hall. A door leads to the kitchen, another to the library, and a trapdoor in the cellar drops into a vault. The player asks a simple question: can I get to the vault from here, and how?

That looks like a map of a house, not computer science. But it is a graph problem, and so are many others. Once you see the graph, you already know the loop that solves it.

## Name the nodes and the edges

A [graph](/read/graphs) is a set of things, called **nodes**, and links between them, called **edges**. Spotting one is mostly a naming exercise. Ask two questions: what are the things, and what connects two of them?

| Problem        | Node    | Edge                               |
| -------------- | ------- | ---------------------------------- |
| Text adventure | room    | a door from one room to another    |
| Subway map     | station | a line runs between two stops      |
| Flights        | airport | a direct flight, one way           |
| Word ladder    | word    | the two words differ by one letter |
| Family tree    | person  | one is the parent of the other     |

Some edges go one way. A flight from Lisbon to Oslo does not mean there is a flight back, and a trapdoor only drops down. These graphs are **directed**. Other edges go both ways, like a subway line between two stops. Those graphs are **undirected**.

A family tree is a tree only while you follow parent links downward. To find cousins, you go up to a grandparent and back down. Follow edges both ways, and it is a graph.

## From a list of pairs to a Map

Graph data usually arrives as a list of pairs. Here are the doors in the house, each one way, written as `[from, to]`:

```ts
const doors: [string, string][] = [
  ["hall", "kitchen"],
  ["hall", "library"],
  ["kitchen", "cellar"],
  ["library", "cellar"],
  ["library", "study"],
  ["study", "hall"],
  ["cellar", "vault"],
];
```

To find the doors out of the library in a list of pairs, you scan every pair. The fix is an **adjacency list**: a `Map` from each node to the nodes one edge away.

```ts
function buildGraph(pairs: [string, string][]): Map<string, string[]> {
  const graph = new Map<string, string[]>();
  for (const [from, to] of pairs) {
    const list = graph.get(from);
    if (list) list.push(to);
    else graph.set(from, [to]);
  }
  return graph;
}

const rooms = buildGraph(doors);
// "library" => ["cellar", "study"]
```

This is the same move as [the essay on the Map habit](/essays/the-map-habit): turn a slow scan into a fast lookup by key. For an undirected graph, add each pair in both directions.

The vault has no doors out, so it never becomes a key. Code that reads the map must use `graph.get(node) ?? []`, so that a dead end gives an empty list and not `undefined`.

## One loop

Every search over a graph keeps two things:

- The **frontier**: nodes you have found but not yet looked at.
- The **visited** set: every node you have already found, so you never add it again.

```ts
function explore(graph: Map<string, string[]>, start: string): string[] {
  const frontier = [start];
  const visited = new Set([start]);
  const order: string[] = [];
  for (const node of frontier) {
    order.push(node);
    for (const next of graph.get(node) ?? []) {
      if (visited.has(next)) continue;
      visited.add(next);
      frontier.push(next);
    }
  }
  return order;
}
```

The `for...of` loop keeps going as `frontier` grows, because an array's iterator checks the length at each step. So the array acts as a queue, and you never call `shift`. Trace `explore(rooms, "hall")`. The frontier column shows what is still waiting:

| Take    | New nodes added  | Frontier after   |
| ------- | ---------------- | ---------------- |
| hall    | kitchen, library | kitchen, library |
| kitchen | cellar           | library, cellar  |
| library | study            | cellar, study    |
| cellar  | vault            | study, vault     |
| study   | none             | vault            |
| vault   | none             | empty            |

The library also has a door to the cellar, but the cellar was already visited, so nothing happens. The same check stops the study's door back to the hall.

## Queue or stack

The frontier above is a **queue**: the oldest node comes out first. That gives **breadth-first search** (BFS). It visits the start, then everything one step away, then everything two steps away. Because it works outward in rings, the first time BFS reaches a node is along a path with the fewest edges.

Take from the other end, and the frontier becomes a **stack**:

```ts
for (let node = frontier.pop(); node !== undefined; node = frontier.pop()) {
  // same body as before
}
```

Now the newest node comes out first, so the search follows one branch deep before it comes back. This is **depth-first search** (DFS). From the hall the order becomes `hall, library, study, cellar, vault, kitchen`. It found the same six rooms in a different order.

[The essay on stacks](/essays/last-in-first-out) shows the same choice of end on a smaller scale. Pick BFS when you need the fewest steps. When you need every reachable node, or only a yes or no, either works. DFS is often written with recursion, as in [the essay on recursion](/essays/recursion-is-trust). That version is short, but a long chain of nodes can use up the call stack, and an array stack has no such limit.

## Mark when you add, not when you take

The loop marks a node as visited at the moment it enters the frontier. It is tempting to mark it later, when you take it out, since that is when you "visit" it.

Try it on the house. The kitchen and the library both have a door to the cellar. When you take the kitchen, the cellar is not yet marked, so it goes in. When you take the library, the cellar is still waiting and still not marked, so it goes in a second time. The frontier becomes:

```
hall, kitchen, library, cellar, cellar, study, vault
```

That is seven entries for six rooms. A second check on the way out skips the extra cellar, so the answer is still right. But the frontier now holds one entry for each edge into a node. In a graph of 100 nodes where every node links to every other, marking late puts 4,951 entries in the frontier. Marking early puts in 100. If you forget the check on the way out as well, the duplicates get expanded, and their neighbors get added again.

Mark on add, and each node enters the frontier exactly once.

## Distance and the path back

Often you need more than "can I reach it?": how far is it, and which way do I go? Both come from storing one more value when you add a node.

- For **distance**, store a `Map` from node to steps. A new node gets its parent's distance plus one.
- For the **path**, store a `Map` from node to the node it was reached from. Then walk those links backward from the goal.

The second map does the job of the visited set too, since a node is visited when it has an entry.

## Edges you compute

A word ladder changes one word into another, one letter at a time, and every step must be a real word. Here is a short dictionary:

```ts
const words = [
  "cold",
  "bold",
  "cord",
  "card",
  "core",
  "word",
  "care",
  "ward",
  "warm",
];
```

No one hands you a list of pairs here. The edges are a rule: two words connect when they differ by exactly one letter. So you compute each node's neighbors when you need them. This is an **implicit graph**.

```ts
function oneApart(a: string, b: string): boolean {
  let diff = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++;
  return diff === 1;
}

function ladder(from: string, to: string): string[] | null {
  const parent = new Map<string, string | null>([[from, null]]);
  const frontier = [from];
  for (const word of frontier) {
    if (word === to) break;
    for (const next of words) {
      if (parent.has(next) || !oneApart(word, next)) continue;
      parent.set(next, word);
      frontier.push(next);
    }
  }
  if (!parent.has(to)) return null;
  const path: string[] = [];
  for (let w: string | null = to; w !== null; w = parent.get(w) ?? null)
    path.push(w);
  return path.reverse();
}
```

Trace `ladder("cold", "warm")`:

| Take | New words, with parent                |
| ---- | ------------------------------------- |
| cold | bold (cold), cord (cold)              |
| bold | none                                  |
| cord | card (cord), core (cord), word (cord) |
| card | care (card), ward (card)              |
| core | none                                  |
| word | none                                  |
| care | none                                  |
| ward | warm (ward)                           |
| warm | goal, stop                            |

Walk back from `warm`: ward, card, cord, cold. Reverse it, and the answer is `cold → cord → card → ward → warm`. Four steps, and BFS guarantees no shorter ladder exists in this dictionary. Ask for `ladder("cold", "bolt")` and the frontier runs out, so the result is `null`.

Puzzles work the same way. In a sliding tile puzzle, each node is one arrangement of the tiles, stored as a string such as `"1234_5678"`. Each edge is one legal slide. You compute the moves from the current state, and the same loop finds the fewest moves.

## Cycles and cost

The study has a door back to the hall. Without the visited set, the search goes hall, library, study, hall, library, study, and it never stops. Trees have no cycles, which is why tree code often skips the set. Most graphs have them. The visited set ends every cycle, because a node that is already marked never enters the frontier again.

That rule also sets the cost. Each node enters the frontier once, and each node's edges are read once, when you take it out. So the work is **O(V + E)**, the number of nodes (vertices) plus the number of edges. [The essay on counting the work](/essays/counting-the-work) explains how to read that.

Implicit graphs add a catch: finding the neighbors has its own cost. `ladder` compares each word with the whole dictionary, so each step costs O(n) for n words. That is fine for nine words and slow for a hundred thousand.

## Where to practice

[Who can I reach?](/q/RCH) is the most direct place to start. [Count islands](/q/ISL) and [Shortest path in a grid](/q/GRD) hide their graphs in a shape that does not look like one at first. [Permissions](/q/PRM) starts as plain lookups and grows from there. [Web crawler](/q/WEB) adds the network and real time to the mix. The [stacks and queues reading](/read/stacks-and-queues) covers the frontier itself.

When a problem asks what you can reach, how far it is, or which way to go, name the nodes and the edges first. The loop is usually the easy part after that.
