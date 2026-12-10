# Concept format

The site calls these pages **concepts**: short pieces, about 3 minutes each, on the ideas behind the questions. The files live in `reading/`. They're like the training-wheels primers, but standalone, so you can read them any time.

Each piece is one file at `reading/<track>/<nn>-<slug>.md`:

- **Track:** the folder. One of `foundations`, `computer-science`, `interview` or `react`, matching the tracks in the README.
- **Order:** the number. Pieces show in this order within a track, and each links to the next.
- **Slug:** the rest of the name. It's the URL (`/read/<slug>`), so it must be unique across all tracks.

A piece looks like this:

````md
# Map and Set
**Skills:** maps
**In short:** One sentence on what this is and why you'd want it.

A paragraph or two that sets the scene.

## The idea
…

## When to reach for it
…

## Watch out for
…

## Try it
A small exercise that isn't one of the questions.

<details>
<summary>One way to do it</summary>

```ts
// the answer
```

</details>
````

- **Skills:** zero to three from the skill list in [questions/FORMAT.md](../questions/FORMAT.md). This is how a piece ties to the lessons. Its page lists every question with one of these skills, and each question page links back to it. Leave the line out for pieces with no matching skill (Big O, React).
- **In short:** required. Shows on the index.
- Use examples that aren't the questions, so a concept never gives an answer away.
- Keep the blank lines around the content inside `<details>`, or the Markdown in it won't render.
- When an example is risky with untrusted input, add a warning banner after it: a quote that starts with `[!WARNING]`, then a bold one-line rule and why. Don't use a banner for general tips.

`src/lib/reading.test.ts` checks that every file parses and that every skill has at least one piece.
