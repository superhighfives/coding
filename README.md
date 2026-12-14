# coding

One essay a day on the ideas behind TypeScript problem solving, with links to the concepts and the questions that put it into practice. Reply to talk it through with Claude in the thread. You write the code on the site, where Claude reviews it.

I picked up a copy of _Cracking the Coding Interview: 189 Programming Questions and Solutions_ by Gayle Laakmann McDowell at a house party (I am very cool) and I didn't do very well, so I wanted to brush up on my TypeScript and coding questions. This is how I'm doing it: a problem lands in my inbox every morning, I reply with how I'd think about it, then I build it on the site and get proper feedback. It's built to be self-hosted, so you can run your own.

![The lessons page: the questions in progress, latest first, and training wheels by skill](docs/screenshots/home.png)

## Features

- **A daily email:** an essay or a lesson every morning, about Classic, Build or UI questions. Reply to talk it through with Claude.
- **Essays:** 30 long reads, about 9 minutes each, sent in order. Each one builds the ideas behind a question up from the start.
- **Lessons:** 94 questions in levels, from foundations to multi-level builds and React tickets. Claude scores each level from 1 to 5.
- **Training wheels:** a primer, starter code, a step-by-step walkthrough and a tutor. They fade per skill as you improve.
- **Concepts:** short pages, about 3 minutes each, on one idea each. Look one up when a question or an essay needs it.
- **Interview mode:** a timed run with all help hidden, like a real screen.
- **UI tickets:** a small codebase, a live preview and a mockup you can measure, as in Figma.

## What it looks like

### An essay arrives

Every morning an essay lands in your inbox: a 1,200 to 2,000 word read on one question, such as why so many problems come down to a `Map`. It builds the ideas up from the start, with small examples and traces by hand, and links inline to the concepts and the questions. It ends with "Go deeper" (concepts) and "Push yourself" (questions on the site). There's nothing to answer. Reply if you want to ask about something, push back, or follow a thread, and Claude talks it through with you. The essays live in `essays/`, and [essays/FORMAT.md](essays/FORMAT.md) describes the format. Each one also has a page at `/essays/<slug>`.

![The essays page: search, filters, one bar per essay in the order they're sent, and the essay cards](docs/screenshots/essays.png)

![The question on the web view](docs/screenshots/question.png)

### You build it on the site, and get a real review

Submit whatever you've got from the editor on the web view. Here's a first go at the word-counting question that splits on single spaces:

```ts
function countWords(sentence: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const word of sentence.toLowerCase().split(" ")) {
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return counts;
}
```

A few seconds later, in the same thread:

> **■■□□□ 2/5 · Level 1 · Tally every word**
>
> The Map tally loop is the right shape and gets the first example right, but splitting on a single space breaks the whitespace rule, so two of the three examples return wrong results.
>
> **Bugs, edge cases, design**
>
> - `split(" ")` splits on every single space, so runs of spaces create empty-string tokens that get counted. `countWords("  Go go   GO  ")` returns `Map { "" => 6, "go" => 3 }` instead of `Map { "go" => 3 }`. Fix: split on `/\s+/`, which treats a run of whitespace as one separator.
> - The empty sentence breaks too: `"".split(" ")` is `[""]`, so `countWords("")` returns `Map { "" => 1 }` instead of an empty map. …

Below 3/5 you revise and resubmit. At 3 or more you get the model answer for that level and the next level unlocks.

### Stuck? Training wheels

Each level can come with a primer on the idea behind it, written for this level but using a different example so it doesn't give the answer away, and starter code with the logic left as plain-English TODOs.

![Training wheels on the web view: a primer on counting with a Map, then picking a winner](docs/screenshots/training-wheels.png)

![Starter code with TODOs describing what each part needs to do](docs/screenshots/starter.png)

Open the walkthrough on the web view to work through a level one step at a time, trying each step before you see how to think about it. Or say where you're stuck and talk it through. The tutor nudges; it doesn't hand over the answer:

> **You:** stuck: once I have the counts, how do I pick the winner when two words tie?
>
> **Tutor:** Good question, and you've already got the hard part if you have the counts. Here's a way to think about it: picture walking through the map one entry at a time, holding a "best so far" word and its count in your hands.
>
> Try it on `"b a b a c"`. The counts are `b => 2, a => 2, c => 1`.
>
> - You start with no best word.
> - You look at `b` (2). What do you do?
> - Then you look at `a` (2). It doesn't have a higher count than `b`. What's the one extra question you'd ask to decide whether `a` should replace `b`?

![The walkthrough and the tutor on the web view](docs/screenshots/walkthrough-and-tutor.png)

As you get the hang of a skill, the help fades: first the primer stops coming up front, then the starter code. It's all still there when you ask.

### Concepts

When you want to brush up rather than solve, **concepts** (`/read`) has short pieces, about 3 minutes each, on the ideas behind the questions. Essays are the long reads that tie several ideas together. A concept is one idea, to look up when you need it. They read like the primers, but each one stands alone: the idea in plain words, small examples, when to reach for it, what trips people up, and a "try it" with the answer folded away. They use the same four tracks as the future plans further down:

- **Foundations:** values and references, functions and closures, arrays, objects, `Map` and `Set`, strings, types, generics, classes, sorting, promises, the event loop.
- **Classic computer science:** Big O, two pointers, sliding windows, binary search, stacks and queues, linked lists, recursion, trees, graphs, heaps, dynamic programming.
- **Interview-style problems:** working a problem from a blank page, designing a class, time and expiry, intervals, parsing.
- **React and front end:** components and props, composition, state, effects, context, compound components, custom hooks, rendering cost, waterfalls, bundle size. The examples come from this app's own components.

Each piece lists the questions that use its skill, with your best score. Each question links back to its concept, and the skills under training wheels link to theirs. The files live in `reading/`, and [reading/FORMAT.md](reading/FORMAT.md) describes the format. They're bundled at build time, so there's nothing to seed.

![The concepts page: search, a filter per track, and the concept cards](docs/screenshots/concepts.png)

### Choose what comes

The **email** page (`/email`) chooses what the daily email sends: lessons or essays, about Classic, Build or UI, or Surprise me for any of the three. "Email me one now" sends the next one at once.

![The email page: lessons or essays, then one of four groups](docs/screenshots/email.png)

## How it works

- **7 AM Pacific:** a cron emails the next essay from `essays/`, in order. When every essay has gone out, the one sent longest ago comes round again. The **email** page (`/email`) chooses what comes: essays or lessons, about Classic, Build or UI, or Surprise me for any of the three. A lesson is a question with a short lesson on its ideas and a few questions to answer by reply.
- **Email is for reading and talking:** reply to an essay and Claude talks it through in the thread, with no score. The conversation is kept per essay. Reply `next` to get the next one now. The level-by-level commands (`hint`, `step`, `answer` and so on) point you to the site. Replies to question emails sent before the essays still get a discussion of the question.
- **Levels:** most questions are small builds in three or four levels: a key-value store, then add expiry, then backups. You get level 1 first. Score 3 or more and the next level comes back with your feedback, along with the model answer for the level you just did. The rest are classic one-level data structure and algorithm problems.
- **Submit** on the site with code, pseudocode or a plan. Claude scores it from 1 to 5 with what works, bugs and edge cases, time and space complexity, and a question to take it further.
- **Training wheels:** for when you don't know where to start. Each level comes with a short primer on the idea behind it (using a `Map` as a tally, a stack for undo, a sliding window) and starter code with the signatures in place and the logic left as plain-English TODOs. They're written ahead, so they open at once.
  - **Walkthrough:** on the site, it takes you through the level one step at a time: work an example by hand, pick a data structure, plan, write the core, handle edge cases, check the cost. You try each step before seeing how to think about it.
  - **Tutor:** on the site, say what's confusing you. Claude replies with a nudge and one guiding question, never the answer. It can see your editor too.
  - **Fading:** help fades per skill (maps, sorting, recursion, graphs and so on). After two scores of 4 or more without the walkthrough or tutor, the primer stops coming up front; after four, the starter code does too. Everything stays available on request, and using help never changes your score.
- **React tickets:** twelve tickets in the shape of a front-end screen: a small existing codebase, a text mockup with Figma-style spec values, and a feature to build in levels. The newer ones follow CodeSignal's four-level order: render, interact, fetch from a fake API, then extend. On the web view you edit the codebase's files in tabs next to a live preview and its console. The preview runs React's development build in StrictMode, so it shows the same warnings as a Vite dev server, but it doesn't type-check. Your files carry over from level to level, and Submit sends the files you changed in that level. Claude grades them on behavior, where state lives, what's derived, effects, reuse of the codebase, the mockup and accessibility.
- **Foundations first:** 18 small problems, one pattern each, come before the main bank: counting with a `Map`, sorting with comparators, two pointers, a stack, a queue, recursion, binary search, BFS, promises and so on.
- **Order:** every question once, easiest first. After that the ones you scored lowest on come back, starting again from level 1. A question's score is the average across its levels, with levels you didn't reach counting as 0. When the daily email sends lessons, the group on the **email** page picks the kind: Classic, Build, UI or Surprise me. Only that kind is sent, by the same rules, until none is free.
- **Questions stack up:** a new one arrives every morning whether or not you've finished the last. Each thread routes to its own question, so you can discuss several at once.
- **Web view** (behind Cloudflare Access): the questions in progress, latest first, the whole bank with your best scores, a TypeScript editor with the training wheels alongside (primer, starter, walkthrough, tutor), hints, skip and the model answer, and every past attempt. It also shows how far the help has faded for each skill. On the email page, "Email me one now" sends one on demand.
- **Interview mode** (web view): practise a question like a timed screen. It starts a clock: 45 minutes for a UI ticket (the coding part of a 55-minute UI mock-up interview), 90 for other questions (a CodeSignal progressive assessment). It hides every kind of help (primer, starter, walkthrough, tutor, hints, the model answer and skip) until you end it. The bar shows how long each level took. The clock is kept in your browser per run, so a reload doesn't reset it.
- **Mockup** (UI tickets): next to the preview, the level's finished design, rendered from the model answers. Click an element to see its size, font, colors and spacing, with the CSS variable each value matches. Then hover another element to measure the distance between them, as in Figma. Switch to Interact to try hover and selected states. It stays on in interview mode, as Figma does in the real interview.
- **Workspace** (UI tickets): a file tree, ⌘P to open a file by name, and VS Code's main shortcuts (⌘D, ⌥↑/↓, ⌘/, ⇧⌘K, ⌘L, Ctrl+G, ⇧⌥F to format), to feel like CodeSignal's Monaco editor. **Autocomplete** has an on/off switch in the header, kept per browser; it applies to every editor.

It's built with TanStack Start on Cloudflare Workers, D1 with Drizzle, Cloudflare Email Sending (outbound) and Email Routing (inbound), and the Claude API (`claude-sonnet-5-5`, structured output) for feedback. Tooling is Bun, Biome, Vite, Tailwind and Vitest.

## Run it locally

No Cloudflare login or API key needed. Outbound email is simulated and written to `.wrangler/tmp/email/`.

```sh
bun install
cp .dev.vars.example .dev.vars          # add ANTHROPIC_API_KEY to get real feedback
bun run db:migrate:local
bun run dev                              # http://localhost:3000
```

Without an API key every answer gets a placeholder 3/5, so you can still click through every level.

Try the jobs against the dev server:

```sh
# the daily email
curl -X POST localhost:3000/api/cron/daily -H "x-cron-secret: dev-secret"
curl "localhost:3000/cdn-cgi/handler/scheduled?cron=0+15+*+*+*"

# a reply (put the token from the sent subject, e.g. [#k3x9q2], in reply.eml's subject)
curl -X POST "localhost:3000/cdn-cgi/handler/email?from=you@example.com&to=coding@mail.superhighfives.com" \
  --data-binary @reply.eml
```

Local replies need `OWNER_EMAIL` to match the sender and an `Authentication-Results: mx.cloudflare.net; … dmarc=pass` header in the raw mail. Production makes the same checks. Simulated replies land in `.wrangler/tmp/email/*/reply/`.

## Checks

```sh
bun run test        # vitest: parser, picker, reply parsing, emails, grader, Access, end-to-end inbound
bun run typecheck
bunx biome check .
bun run build
```

## The question bank

The bank is `questions/questions.md`, and [questions/FORMAT.md](questions/FORMAT.md) describes the format. Each question is `## Qnn · Title`, then `**Topic:**`, `**Difficulty:**`, `**Kind:**` and `**Skills:**`, an optional intro, then one `### Level n · Name` per level, each with `#### Prompt`, `#### Hints` and `#### Model answer`, and a final `---`.

It's built into the Worker at build time (`src/lib/bank-plugin.ts`), so edits ship on deploy, with their guides. If the file doesn't parse, the build fails.

### Lessons and guides, written ahead

Each question's lesson and each level's guide (primer, starter code and walkthrough) are written once by Claude and kept in `questions/guides/<ID>.json`. They're bundled at build time, like the concepts, so they ship on deploy and nobody waits for them. The database keeps only what happens: runs, attempts and feedback, tutor conversations and settings.

After adding a question, write its files before you deploy. A test fails while any question or level has none.

```sh
bun scripts/write-guides.ts --only ABC      # write one question
bun scripts/write-guides.ts --limit 3       # the first 3 questions with gaps
bun scripts/write-guides.ts                 # everything missing
```

Writing needs `ANTHROPIC_API_KEY`, from the environment or `.dev.vars`. It skips what's already in a file, so you can stop it and run it again, and it prints the token use and cost at the end. To write a piece again, delete it from the file.

## Run your own

Fork it, then change the few places that name me: `OWNER_EMAIL`, `FROM_EMAIL`, `APP_URL` and the route in `wrangler.jsonc`. Then follow [SETUP.md](SETUP.md).

## Deploying

See [SETUP.md](SETUP.md).

## Future plans

Not built yet, but where this is heading.

- **Tracks.** Right now everything is one bank, sent foundations first, then easiest to hardest. Over time it should split into clearer tracks you can pick between or mix:
  - **Foundations:** the small, one-pattern problems the bank starts with.
  - **Classic computer science:** data structures and algorithms (trees, graphs, heaps, dynamic programming) on their own terms.
  - **Interview-style problems:** the multi-level builds and classic problems in the spirit of _Cracking the Coding Interview_.
  - **React and front end:** component composition (compound components, render props, context), and React performance patterns: avoiding waterfalls, bundle size, rendering cost.
- **Choosing a track:** a setting on the web view for which tracks the daily email draws from, with progress and fading shown per track.

## How it fits together

| Piece                                     | Where                                                                                                                            |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Worker entry: fetch, `scheduled`, `email` | `src/server.ts`                                                                                                                  |
| Daily essay and its pick                  | `src/lib/daily.ts`, `src/lib/essays.ts`, `essays/`                                                                               |
| Runs, levels, hints, skips                | `src/lib/runs.ts`                                                                                                                |
| Inbound replies, discussions              | `src/lib/inbound.ts`, `src/lib/reply.ts`, `src/lib/essay-discuss.ts`, `src/lib/discuss.ts`                                       |
| Training wheels: guides, tutor, fading    | `src/lib/guide.ts`, `src/lib/guides.ts`, `src/lib/tutor.ts`, `src/lib/learn.ts`, `src/lib/fading.ts`, `src/components/learn.tsx` |
| Feedback                                  | `src/lib/grader.ts` (`claude-sonnet-5-5`, structured JSON output)                                                                |
| Emails                                    | `src/lib/emails.ts`, `src/lib/markdown.ts`, `src/lib/mailer.ts`                                                                  |
| Web pages                                 | `src/routes/index.tsx`, `src/routes/q.$id.tsx`, `src/components/`                                                                |
| Server functions, Access check            | `src/lib/api.ts`, `src/lib/access.ts`                                                                                            |
| Schema                                    | `src/db/schema.ts`, `drizzle/`                                                                                                   |
| Bank parser and build                     | `src/lib/questions-md.ts`, `src/lib/bank-plugin.ts`, `src/lib/bank.ts`                                                           |
| Concepts                                  | `reading/`, `src/lib/reading.ts`, `src/routes/read.index.tsx`, `src/routes/read.$slug.tsx`                                       |
