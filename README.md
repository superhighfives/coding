# coding

One TypeScript problem a day, by email. Reply with your code and Claude reviews it in the same thread.

I've never done a coding interview. I picked up a copy of _Cracking the Coding Interview: 189 Programming Questions and Solutions_ by Gayle Laakmann McDowell and realised I probably wouldn't do particularly well, so I wanted to brush up on my Node, JavaScript and TypeScript. This is how I'm doing it: a problem lands in my inbox every morning, I reply when I've got something, and I get proper feedback back. It's built to be self-hosted, so you can run your own.

## How it works

- **7 AM Pacific:** a cron emails the next question from `questions/questions.md`.
- **Levels:** most questions are small builds in three or four levels: a key-value store, then add expiry, then backups. You get level 1 first. Score 3 or more and the next level comes back with your feedback, along with the model answer for the level you just did. The rest are classic one-level data structure and algorithm problems.
- **Reply** with code, pseudocode or a plan. Claude scores it from 1 to 5 and replies in the thread with what works, bugs and edge cases, time and space complexity, and a question to take it further.
- **Training wheels:** for when you don't know where to start. Each level comes with a short primer on the idea behind it (using a `Map` as a tally, a stack for undo, a sliding window) and starter code with the signatures in place and the logic left as plain-English TODOs. Claude writes these the first time a level needs them, then they're kept.
  - **Walkthrough:** reply `step` and it takes you through the level one step at a time: work an example by hand, pick a data structure, plan, write the core, handle edge cases, check the cost. You try each step before seeing how to think about it.
  - **Tutor:** reply `stuck:` and say what's confusing you. Claude replies with a nudge and one guiding question, never the answer. On the web view it can see your editor too.
  - **Fading:** help fades per skill (maps, sorting, recursion, graphs and so on). After two scores of 4 or more without the walkthrough or tutor, the primer stops coming up front; after four, the starter code does too. Everything stays available on request, and using help never changes your score.
- **Foundations first:** 18 small problems, one pattern each, come before the main bank: counting with a `Map`, sorting with comparators, two pointers, a stack, a queue, recursion, binary search, BFS, promises and so on.
- **One-word replies:** `hint` (one more hint), `step` (the walkthrough), `primer`, `starter`, `answer` (the model answer for this level), `skip` (move on to the next level without passing) and `next` (send another question now). `stuck:` (or `help:` or `?`) followed by anything starts a conversation with the tutor.
- **Order:** every question once, easiest first. After that the ones you scored lowest on come back, starting again from level 1. A question's score is the average across its levels, with levels you didn't reach counting as 0.
- **Questions stack up:** a new one arrives every morning whether or not you've finished the last. Each thread routes to its own question, so you can work on several at once.
- **Web view** (behind Cloudflare Access): the latest question, the whole bank with your best scores, a TypeScript editor with the training wheels alongside (primer, starter, walkthrough, tutor), hints, skip and the model answer, and every past attempt. It also shows how far the help has faded for each skill. "Email me one now" sends one on demand.

It's built with TanStack Start on Cloudflare Workers, D1 with Drizzle, Cloudflare Email Sending (outbound) and Email Routing (inbound), and the Claude API (`claude-sonnet-5-5`, structured output) for feedback. Tooling is Bun, Biome, Vite, Tailwind and Vitest.

## Run it locally

No Cloudflare login or API key needed. Outbound email is simulated and written to `.wrangler/tmp/email/`.

```sh
bun install
cp .dev.vars.example .dev.vars          # add ANTHROPIC_API_KEY to get real feedback
bun run db:migrate:local
bun run seed:local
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

After editing it, run `bun run seed:remote`. Seeding upserts by id, so it never touches your attempts.

## Run your own

Fork it, then change the few places that name me: `OWNER_EMAIL`, `FROM_EMAIL`, `APP_URL` and the route in `wrangler.jsonc`. Then follow [SETUP.md](SETUP.md).

## Deploying

See [SETUP.md](SETUP.md).

## How it fits together

| Piece                                     | Where                                                                                                       |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Worker entry: fetch, `scheduled`, `email` | `src/server.ts`                                                                                             |
| Daily pick and send                       | `src/lib/daily.ts`, `src/lib/picker.ts`                                                                     |
| Runs, levels, hints, skips                | `src/lib/runs.ts`                                                                                           |
| Inbound replies                           | `src/lib/inbound.ts`, `src/lib/reply.ts`                                                                    |
| Training wheels: guides, tutor, fading    | `src/lib/guide.ts`, `src/lib/tutor.ts`, `src/lib/learn.ts`, `src/lib/fading.ts`, `src/components/learn.tsx` |
| Feedback                                  | `src/lib/grader.ts` (`claude-sonnet-5-5`, structured JSON output)                                           |
| Emails                                    | `src/lib/emails.ts`, `src/lib/markdown.ts`, `src/lib/mailer.ts`                                             |
| Web pages                                 | `src/routes/index.tsx`, `src/routes/q.$id.tsx`, `src/components/`                                           |
| Server functions, Access check            | `src/lib/api.ts`, `src/lib/access.ts`                                                                       |
| Schema                                    | `src/db/schema.ts`, `drizzle/`                                                                              |
| Bank parser and seed                      | `src/lib/questions-md.ts`, `scripts/seed.ts`                                                                |
