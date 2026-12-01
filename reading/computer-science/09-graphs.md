# Graphs
**Skills:** graphs
**In short:** Things and the connections between them. Store them as an adjacency list, then explore with breadth-first or depth-first search.

A graph is a set of nodes and edges between them. Friends, flights between cities, web pages and links, tasks and the tasks they depend on: they're all graphs. Trees are a special case with no loops. Graphs can loop, so you have to remember where you've been.

## Words

- **Directed:** edges go one way (A follows B). **Undirected:** both ways (A and B are friends).
- **Weighted:** edges have a cost (distance, price).
- **Neighbors:** the nodes one edge away.
- **Cycle:** a path that comes back to where it started.

## Storing one: the adjacency list

Map each node to its neighbors:

```ts
const flights = new Map<string, string[]>([
  ["LHR", ["JFK", "CDG"]],
  ["CDG", ["JFK"]],
  ["JFK", []],
]);
```

Usually you build it from a list of edges: for each edge, push the second node onto the first node's list. For an undirected graph, add each edge both ways.

Grids are graphs too: each cell's neighbors are the cells up, down, left and right. You don't need to build anything; compute neighbors as you go.

## Breadth-first search (BFS)

Explore in rings: everything one step away, then two steps, and so on. Use a queue and a `visited` set.

```ts
function hops(g: Map<string, string[]>, from: string): Map<string, number> {
  const dist = new Map([[from, 0]]);   // doubles as "visited"
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    for (const next of g.get(node) ?? []) {
      if (dist.has(next)) continue;
      dist.set(next, (dist.get(node) ?? 0) + 1);
      queue.push(next);
    }
  }
  return dist;
}
```

Because BFS reaches nodes in order of distance, the first time it reaches a node is by the shortest path (counting edges). That's why it's the tool for "fewest steps".

## Depth-first search (DFS)

Go as deep as you can down one path before backing up. Recursion is the natural way to write it:

```ts
function dfs(g: Map<string, string[]>, node: string, seen = new Set<string>()) {
  if (seen.has(node)) return seen;
  seen.add(node);
  for (const next of g.get(node) ?? []) dfs(g, next, seen);
  return seen;
}
```

DFS is good for "is there any path", counting connected groups, and finding cycles.

Both BFS and DFS are O(V + E): every node (vertex) and every edge is looked at once.

## Topological order

When edges mean "must come before" (install A before B, take course A before B), a topological order lists nodes so every edge points forward. One way, called Kahn's algorithm:

1. Count incoming edges for every node.
2. Put every node with zero incoming edges in a queue.
3. Take one out, add it to the order, and lower the count of each of its neighbors. Any that reach zero join the queue.
4. If the order doesn't contain every node at the end, there's a cycle and no valid order exists.

## Weighted shortest paths

BFS counts edges. When edges have different costs, use Dijkstra's algorithm: like BFS, but always expand the cheapest-so-far node next, using a priority queue (a heap).

## Watch out for

- Forgetting `visited`. On a graph with a cycle, the search never ends.
- Mark a node visited when you *add* it to the BFS queue, not when you take it out, or it gets added many times.
- Nodes with no edges might not appear in your map at all. Use `g.get(node) ?? []`.

## Try it

An org chart maps each manager to their direct reports. Write `layers(chart, ceo)`, returning people grouped by how many levels below the CEO they are.

<details>
<summary>One way to do it</summary>

```ts
function layers(chart: Map<string, string[]>, ceo: string): string[][] {
  const out: string[][] = [];
  let layer = [ceo];
  while (layer.length) {
    out.push(layer);
    layer = layer.flatMap((person) => chart.get(person) ?? []);
  }
  return out;
}
```

This is BFS done one layer at a time. An org chart is a tree, so there are no cycles and we can skip the visited set. On a general graph, you'd need one.

</details>
