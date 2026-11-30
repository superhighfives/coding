# Question format

`questions/questions.md` holds every question. Each one looks like this:

````md
## Q07 · Key-value store
**Topic:** Hash maps
**Difficulty:** Easy
**Kind:** Build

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

- **Id:** `Qnn`, two digits or more, unique. Ids are stable: seeding upserts by id.
- **Difficulty:** `Easy`, `Medium` or `Hard` (the whole question). New questions go out easiest first, then by id.
- **Kind:** `Build` (3 or 4 levels, each extending the last) or `Classic` (usually one level).
- Levels are revealed one at a time. A level unlocks once the previous one scores 3 or more, or you reply `next level`.
- Every question ends with a line containing only `---`. Don't use `---` anywhere else.
