# Question format

`questions/questions.md` holds every question. Each one looks like this:

````md
## KVS · Key-value store
**Topic:** Hash maps
**Difficulty:** Easy
**Kind:** Build
**Skills:** maps, classes, time

Optional one-paragraph intro, shown above level 1. Sets the scene: what you're building and how the levels relate.

### Level 1 · Set, get, delete
#### Prompt
What to build at this level, the exact API (TypeScript signatures in a fenced block), and two or three worked examples.

#### Hints
1. A nudge.
2. A bigger nudge.
3. Nearly the answer.

#### Model answer
```ts
// complete, runnable TypeScript for this level (includes earlier levels' code)
```

Why it works, edge cases, time and space complexity.

### Level 2 · Expiry
#### Prompt
…
#### Hints
…
#### Model answer
…

---
````

- **Id:** three capital letters, unique, taken from the title (`KVS` for Key-value store). Ids are stable: seeding upserts by id, and runs link to it. Add new questions at the end of the file: a question's place in the file orders the bank, and old `Qnn` links find their question by that place.
- **Difficulty:** `Intro`, `Easy`, `Medium` or `Hard` (the whole question). New questions go out easiest first, then in file order. `Intro` is the foundations track: small, single-skill problems that teach one pattern each.
- **Skills:** one to three from this list, most important first. Training wheels fade per skill as you improve.
  - `arrays`: loops, indexes, `map`/`filter`/`reduce`
  - `strings`: slicing, splitting, building strings
  - `maps`: `Map`, `Set` and objects as lookups and counters
  - `sorting`: comparators, sorting by several keys
  - `two-pointers`: two indexes moving through a sequence
  - `sliding-window`: a window over a sequence that grows and shrinks
  - `binary-search`: halving a sorted search space
  - `stacks-queues`: last-in-first-out and first-in-first-out
  - `linked-lists`: nodes and pointers
  - `recursion`: functions that call themselves, backtracking
  - `trees`: binary trees, tries, nested structures
  - `graphs`: nodes and edges, BFS, DFS, topological order
  - `heaps`: priority queues, top-k
  - `intervals`: ranges, overlaps, sweeps
  - `dp`: dynamic programming
  - `parsing`: turning text into structure
  - `classes`: designing a class with state and methods
  - `time`: timestamps, expiry, windows of time
  - `async`: promises, timers, concurrency
  - `js`: JavaScript and TypeScript semantics, generics, types
  - `react-components`: building UI from a mockup, composition, reusing what the codebase has
  - `react-state`: `useState` and `useReducer`, lifting state, derived values, forms
  - `react-effects`: effects, fetching, timers, cleanup, custom hooks
- **Kind:** `Build` (3 or 4 levels, each extending the last), `Classic` (usually one level) or `UI` (a front-end ticket, below).
- **UI tickets** practise a front-end screen: extend a small React codebase to match a mockup. Write them in CodeSignal's four-level order where you can: render the mockup, add interaction, fetch from the codebase's fake API, then extend the design. The intro holds a set-up line, **The codebase** (one fenced block per file, each starting with a `// src/…` comment) and **The mockup** (a text wireframe and the spec values you'd read in Figma's inspect panel). Model answers give every changed file in full, plus any new CSS. The workspace renders the model answers as the level's mockup, so each level's answer must show the finished design for that level. The grader uses a UI rubric for this kind, and feedback says "State and rendering" where other kinds say "Complexity".
- Levels are revealed one at a time. A level unlocks once the previous one scores 3 or more, or you reply `next level`.
- Every question ends with a line containing only `---`. Don't use `---` anywhere else.

## After adding or changing a question

Write its lesson and guides with `bun scripts/write-guides.ts --only <ID>`, read the file it makes in `questions/guides/`, and commit it with the question. A test fails, and CI won't deploy, while any question or level has none. If you change a level's prompt or model answer, delete that level's guide from the file and write it again. [AGENTS.md](../AGENTS.md) has the full steps.
