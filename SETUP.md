# Deploying coding

Everything here creates something in your Cloudflare account or touches DNS, so it's yours to run. Do it in this order.

## 0. Before you start

- If you're running your own copy, first set `OWNER_EMAIL`, `FROM_EMAIL`, `FROM_NAME`, `APP_URL` and the route in `wrangler.jsonc` to your own addresses and domain. The steps below use `superhighfives.com`; swap in yours.
- `superhighfives.com` must be a zone on your Cloudflare account (the Worker gets its own custom domain, `coding.superhighfives.com`, created on deploy).
- **Email Sending:** on the Workers Free plan you can only send to verified addresses. Either verify your own inbox as a destination in Email Routing (enough for this app, since it only mails you), or be on Workers Paid.

## 1. Put the code on GitHub

Create an empty repo (for example `superhighfives/coding`), then:

```sh
git remote add origin git@github.com:superhighfives/coding.git
git push -u origin main
```

## 2. Database

```sh
bunx wrangler login
bunx wrangler d1 create coding
```

Paste the `database_id` it prints into `wrangler.jsonc` (replacing the zeros), commit, then:

```sh
bun run db:migrate
bun run seed:remote
```

## 3. Email out (Cloudflare Email Sending)

Dashboard → **Compute & AI → Email Service → Email Sending → Onboard Domain** → `superhighfives.com`, then pick the subdomain `mail.superhighfives.com`. Add the DNS records it shows (SPF, DKIM, DMARC, the bounce MX). Wait until it says verified.

## 4. Email in (Cloudflare Email Routing)

1. **Email Routing** for `superhighfives.com` → enable it for the subdomain `mail.superhighfives.com` (this adds MX and SPF records on the subdomain only; your main domain's mail isn't touched).
2. **Routing rules → Create address:** `coding@mail.superhighfives.com` → action **Send to a Worker** → `coding`.
3. If you're on the Free plan, add your own inbox under **Destination addresses** and verify it.

## 5. Keep the web view private (Cloudflare Access)

Zero Trust → **Access → Applications → Add → Self-hosted**:

- Domain `coding.superhighfives.com`, no path
- Policy: Allow, emails = your address (one-time PIN is fine)

Then copy the app's **Application Audience (AUD) tag** and your team domain (`<team>.cloudflareaccess.com`) into `ACCESS_AUD` and `ACCESS_TEAM_DOMAIN` in `wrangler.jsonc`. Until both are set, the web view refuses everyone (the email side still works).

## 6. Secrets

```sh
bunx wrangler secret put ANTHROPIC_API_KEY     # for feedback
bunx wrangler secret put CRON_SECRET           # any long random string
# optional: route Claude calls through AI Gateway
bunx wrangler secret put ANTHROPIC_BASE_URL    # https://gateway.ai.cloudflare.com/v1/<account>/<gateway>/anthropic
```

## 7. Deploy

```sh
bun run deploy
```

Or let GitHub do it: add repo secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, and every push to `main` migrates then deploys (`.github/workflows/deploy.yml`).

## 8. Check it

Open `https://coding.superhighfives.com`, sign in through Access, and press **Email me one now**. The first question should arrive within a minute. Reply to it, and feedback comes back in the same thread. After that the cron sends one at 7 AM Pacific (`0 15 * * *` UTC, so 8 AM during daylight time; change it in `wrangler.jsonc`).

`/api/cron/daily` sits behind Access too, so curling it from outside only works if you add an Access bypass for that path (it's still guarded by `CRON_SECRET`).
