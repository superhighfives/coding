# Working in this repo

A daily TypeScript practice app: TanStack Start on Cloudflare Workers, D1 with Drizzle, Bun, Biome and Vitest. [README.md](README.md) explains how it fits together.

## Adding or changing a question

Questions live in `questions/questions.md`, in the format in [questions/FORMAT.md](questions/FORMAT.md). Every question also needs its written lesson and guides in `questions/guides/<ID>.json`. The site reads them from there and never writes them, so a question is not finished until its file exists.

1. Add or edit the question in `questions/questions.md`.
2. Write its lesson and guides:

   ```sh
   bun scripts/write-guides.ts --only <ID>
   ```

   This calls Claude with the `ANTHROPIC_API_KEY` from the environment or `.dev.vars`, and costs about $0.08 for each piece (one lesson, plus one guide for each level).
3. Read the new file. Make sure the starter code and the walkthrough match the question and don't give away the model answer.
4. Run `bun run test`. The test in `src/lib/guides.test.ts` fails while any question or level has no lesson or guide. CI runs it before deploy, so a missing file stops the deploy.
5. Commit `questions/questions.md` and the guide file together. The site builds both in, so pushing to `main` deploys them. There's nothing to seed.

If you change a level's prompt or model answer, the old guide can be wrong. Delete that level from the file (or the lesson, if the change affects it) and run step 2 again. The script writes only what's missing.

Run one copy of the script at a time. Two copies write the same pieces, and each one costs money.
