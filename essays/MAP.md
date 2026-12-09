# Essay map

The plan for the essays: about 30, one idea each, that between them link every question in `questions/questions.md` at least once. [FORMAT.md](FORMAT.md) says how to write one.

The order mixes the arcs. A UI essay comes about every fourth day, for the React UI interview. Nothing is sent yet, so the numbers can still change. After the first send, give a new essay a free number instead of renumbering.

To check the plan, run:

```sh
bun scripts/essay-coverage.ts
```

It lists the questions and reading that no essay links. It reads the Practice and Reading of each written essay, and of each planned row below.

**Status:** planned, drafted (written, not yet read by you), reviewed (read and checked for giveaways), or sent.

## The plan

| #   | Slug                        | Title                                         | The one idea                                                                    | Reading                                                             | Practice                     | Status   |
| --- | --------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ---------------------------- | -------- |
| 01  | how-to-start                | How to start when you don't know how          | Work an example by hand. What you tracked on paper is the data structure.       | working-a-problem, big-o                                            | SUM, WRD, CRT                | drafted  |
| 02  | the-map-habit               | Why so many problems come down to a Map       | Swap a nested search for a lookup.                                              | map-and-set, objects                                                | WRD, DUP, GRP, TWO, ANA, LRU | reviewed |
| 03  | what-a-closure-remembers    | What a function remembers after it returns    | A closure keeps variables, not copies.                                          | functions-and-closures, values-and-variables, the-event-loop        | SLP, EVT, DBN, POL           | reviewed |
| 04  | where-state-lives           | Where state should live                       | Keep the least state, as low as it can go. Derive the rest.                     | state, components-and-props, context                                | TAB, LST, SHP, CTY, KAN      | reviewed |
| 05  | counting-the-work           | Counting the work                             | Big-O is counting steps as the input grows.                                     | big-o, binary-search                                                | GES, MID, TWO, ROT, TSS      | reviewed |
| 06  | what-equal-means            | What "equal" means                            | References compared with values. Copy instead of change.                        | values-and-variables, objects, state                                | DUP, DEQ, THR                | drafted  |
| 07  | last-in-first-out           | Last in, first out                            | A stack is for whatever must be finished most recent first.                     | stacks-and-queues                                                   | UND, RCH, BRK, CMD, EXR      | reviewed |
| 08  | effects-are-for-syncing     | Effects are for syncing, not computing        | An effect connects React to something outside it. Everything else is render.    | effects, waterfalls, custom-hooks-and-render-props                  | FAQ, CTY, GAL, TBL, TST      | drafted  |
| 09  | time-is-an-input            | Why your clock should be a parameter          | Pass the time in. Store deadlines, not durations.                               | time-and-expiry, designing-a-class, classes, map-and-set            | EXP, KVS, LDB, RTL, TSS      | reviewed |
| 10  | sorting-is-about-ties       | Sorting is a decision about ties              | A comparator states what "before" means. Sort first, and the rest gets easy.    | sorting, arrays, generics, types                                    | GST, ANA, BNK, LDB, FSY      | drafted  |
| 11  | two-fingers                 | Two fingers on one list                       | Two indexes that move toward each other, or one behind the other.               | two-pointers, arrays                                                | SUM, PAL, MID                | drafted  |
| 12  | components-are-functions    | Components are functions of props             | Composition over configuration: children, slots and compound components.        | components-and-props, children-and-composition, compound-components | TAB, FAQ, GAL, THR           | drafted  |
| 13  | a-window-that-slides        | A window that slides                          | Keep a running answer, and update it as one item enters and one leaves.         | sliding-window, map-and-set                                         | SUM, STR, LUS, RTL           | drafted  |
| 14  | recursion-is-trust          | Recursion is trust                            | Solve the smallest case. Trust the call for the rest. Trees and tries.          | recursion, trees                                                    | FLT, WLK, BST, LCA, SUB, AUT | drafted  |
| 15  | design-the-methods-first    | Design the methods, then the fields           | Start from what callers ask. Pick fields that answer it fast. Guard invariants. | designing-a-class, classes                                          | CRT, PRK, INV, LIB, FSY      | planned  |
| 16  | forms-are-state             | Forms are state with opinions                 | Controlled inputs, one source of truth, errors derived from values.             | state, components-and-props                                         | LST, SGN, NTF                | planned  |
| 17  | halving-the-search          | Halving the search                            | Binary search works on any yes/no question that flips once.                     | binary-search, big-o                                                | GES, ROT, TSS, HSH, PAG      | planned  |
| 18  | everything-is-a-graph       | Everything is a graph if you squint           | Nodes, edges, a frontier and a visited set. BFS for nearest, DFS for all.       | graphs, stacks-and-queues                                           | RCH, ISL, GRD, PRM, WEB      | planned  |
| 19  | state-machines              | There's a state machine in every status field | Name the states. List the moves. Reject the rest.                               | designing-a-class, classes                                          | TKT, SNK, VND, AUC, RTY      | planned  |
| 20  | why-did-it-render           | Why did it render?                            | Renders follow state. Keys, memo and context decide how far a change spreads.   | rendering-cost, context, bundle-size                                | TBL, TST, KAN                | planned  |
| 21  | strings-cant-change         | Strings are arrays you can't change           | Build with arrays and join. Normalize before you compare.                       | strings, arrays                                                     | WRD, PAL, URL, LUS, TOK      | planned  |
| 22  | sort-then-sweep             | Sort by start, then sweep                     | Most interval problems are a sort and one pass.                                 | intervals, sorting, heaps                                           | MRG, MTG, CAL, HTL           | planned  |
| 23  | what-comes-first            | What has to happen first?                     | Topological order, and how to find a cycle.                                     | graphs, recursion                                                   | DEP, CRS, SHT, VCS           | planned  |
| 24  | many-at-once                | Many at once, but not too many                | Start work, cap how much runs, and collect results in order.                    | promises-and-async, the-event-loop                                  | DFL, POL, WEB, CSV, RTR      | planned  |
| 25  | the-best-one                | When you only need the best one               | A heap gives the smallest item fast, without sorting everything.                | heaps, sorting                                                      | TOP, KTH, RTY, RTE, BAT      | planned  |
| 26  | remembering-smaller-answers | Remembering smaller answers                   | Dynamic programming: name the subproblem, then fill a table.                    | dynamic-programming, recursion                                      | VND, COI, WBK, EDT, DIF      | planned  |
| 27  | moving-pointers             | Moving pointers, not data                     | Linked lists, and why LRU needs both a map and a list.                          | linked-lists                                                        | REV, LRU, BUF, MEM           | planned  |
| 28  | reading-text-into-structure | Reading text into structure                   | Tokenize, then parse. One function per rule of the grammar.                     | parsing, strings, recursion                                         | CFG, LOG, EXR, JSN, VMS      | planned  |
| 29  | hashing-buckets             | Hashing turns anything into a bucket          | A hash maps a key to a number. Stable hashes spread keys and keep them put.     | map-and-set, binary-search                                          | FLG, URL, DFL, HSH           | planned  |
| 30  | how-a-spec-grows            | How a spec grows                              | Write level 1 so level 4 doesn't hurt: one path for reads, one for writes.      | working-a-problem, designing-a-class                                | KVS, BNK, LIB, PUB           | planned  |

## Suggested by replies

Ideas for essays from your replies, when the same confusion comes up more than once.
