# Essay format

The daily email sends one essay. An essay is a long read on one question, such as "Why do so many problems come down to a Map?" It draws on several ideas, links to the concepts and the questions on the site, and ends with "Go deeper" and "Push yourself" lists. Reply to the email to talk it through.

[MAP.md](MAP.md) is the plan: which essays come next, and the questions and concepts each one links. Each essay is one file at `essays/<nn>-<slug>.md`:

- **Order:** the number. The daily email sends essays in this order. When every essay has gone out, the one sent longest ago comes round again. To add one, give it the number where it fits. If you have had the essays after it, it comes next.
- **Slug:** the rest of the name. It's the URL (`/essays/<slug>`) and how sends are tracked, so never rename one.

An essay looks like this:

````md
# Why so many problems come down to a Map

**In short:** One or two sentences: the question, and why it matters.
**Minutes:** 10
**Reading:** map-and-set, objects
**Practice:** WRD, GRP, ANA, LRU
**Kind:** Classic

## The short version

One sentence on what the essay is about. What you need to know:

- Three to five bullets, one idea each.

```ts
// One or two tiny examples from the essay, with the result in a comment.
```
````

---

A paragraph or two that sets the scene.

## A subheading

…

````

- **In short:** required. It shows under the title, in the email and on the index.
- **Minutes:** required. About how long it takes to read.
- **Reading:** one to five concept slugs (`reading/<track>/<nn>-<slug>.md`), in the order to read them next. They show as "Go deeper".
- **Practice:** two to six question IDs from `questions/questions.md`, easiest first. They show as "Push yourself", with your best score.
- **Kind:** required. `UI`, `Build` or `Classic`: the kind of question it prepares you for. Use the kind that most of its practice questions have. When "Send me" asks for one kind, the daily email sends only essays of that kind.
- **Links:** write site links as paths: `[a Map](/read/map-and-set)`, `[Group by](/q/GRP)`, `[the essay on time](/essays/time-is-an-input)`. The email adds the site's address.
- **The short version:** required, first, and ended by a `---` line. It's for a reader with little time or energy: someone who reads only this should get the main idea. One sentence, then "What you need to know:" and three to five bullets, then one or two short ` ```ts ` examples taken from the essay. 80 to 260 words. It shows in a box above the essay, and doesn't count toward its length.
- **Length:** 1,200 to 2,000 words. Keep paragraphs short, since it's read on a phone.
- Use `##` subheadings, short ` ```ts ` examples, and small tables to trace code by hand.
- Indent code with 2 spaces, never tabs.
- **Never give an answer away.** Before you write, read every level of each Practice question: the prompt, the hints and the model answer. Then:
  - Use examples that aren't in `questions/questions.md`. Check by searching for the task, not only the title.
  - Show no code that is a question's model answer, or one with the names changed. If the topic's standard algorithm is the answer (a topological sort, a concurrency pool, a heap class), teach it in prose with a hand trace instead.
  - Don't put a question's hint 1 next to its link. A link line says what the question asks or what to watch for, never how to solve it.
  - Explaining a technique in prose is fine, even if a hint names it. That is what the essay is for.
  - A concept the essay links must follow the same rules, or the essay can't hide what the concept shows.
- Teach the idea, not the interview. Don't open with an interview or frame the essay around one. Advice for working against the clock goes in a `## When time is short` section that opens: "In a coding interview, or any time you have a short window to build this or explain it to someone:".
- Don't end with questions for the reader. The email invites a reply.
- Write in American English.

Run `bun scripts/essay-coverage.ts` to see what no essay links yet. `src/lib/essays.test.ts` checks that every essay parses, starts with a short version, links only to pages that exist, is 1,200 to 2,000 words long, and fits in an email that Gmail shows whole.
````
