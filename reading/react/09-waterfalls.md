# Waterfalls
**In short:** A waterfall is waiting for one request to finish before starting the next, when they didn't depend on each other. Start independent work together, and as early as you can.

The slowest thing in most web apps isn't rendering. It's waiting on the network. And the most common way to wait too long is a waterfall: request A, wait, request B, wait, request C. If B didn't need A's answer, that wait was wasted.

## The basic case

```ts
// Waterfall: about 300ms if each takes 100ms
const user = await getUser(id);
const posts = await getPosts(id);
const stats = await getStats(id);

// Together: about 100ms
const [user, posts, stats] = await Promise.all([getUser(id), getPosts(id), getStats(id)]);
```

Ask of every `await`: does the next line actually need this result? If not, start both and await them together. The Promises piece in Foundations covers `Promise.all` and friends.

When part of the work *does* depend on an earlier result, start the independent work first, then await:

```ts
const postsPromise = getPosts(id);   // start now
const user = await getUser(id);
const team = await getTeam(user.teamId); // needs user
const posts = await postsPromise;    // already in flight
```

## Component waterfalls

React components that fetch their own data in effects create waterfalls without anyone writing two `await`s in a row:

1. `<Page>` renders, then its effect fetches the user.
2. Once that arrives, `<Page>` renders `<Posts>`.
3. `<Posts>` renders, then its effect fetches the posts.

Each level waits for the level above to render. Three nested components can be three round trips.

## The fix: load at the route

Fetch everything a page needs in one place, before it renders, in parallel. In TanStack Router (which this app uses), that place is the route's `loader`:

```tsx
export const Route = createFileRoute("/")({
  loader: () => getOverview(),
  component: Home,
});
```

`src/routes/index.tsx` loads the whole home page this way, in one server function. Inside `getOverview` (in `src/lib/api.ts`) the queries run on the server, close to the database, so even sequential queries there are fast compared with round trips from the browser.

Other tools for the same problem:

- **Prefetch on intent.** Start loading the next page's data when the user hovers a link. This app turns it on for every link with `defaultPreload: "intent"` in `src/router.tsx`, so hovering a question in the bank starts its loader.
- **Server components** (in frameworks that have them) fetch on the server as part of rendering.
- **Suspense with streaming** lets fast parts show while slow parts are still loading, instead of everything waiting for the slowest.

## Not just data

Waterfalls happen with code and assets, too:

- A lazily loaded component that, once loaded, lazily loads another.
- CSS that imports a font, which only starts downloading once the CSS has arrived.
- JavaScript that has to run before it can request the data the page needs.

Preload hints (`<link rel="preload">`), and loading data in the route rather than in a component, both help.

## Watch out for

- `await` inside a `for` loop over independent items. Use `Promise.all(items.map(...))` (with a limit on how many at once if the list is long).
- Moving everything to `Promise.all` when one failure shouldn't sink the rest. `Promise.allSettled` keeps the successes.
- Over-fetching to avoid a waterfall. Loading everything up front isn't free either.

## Try it

This handler takes about 400ms. Each call takes 100ms. `getCart` and `getRecommendations` need nothing but `userId`; `getPrices` needs the cart's item ids. Rewrite it to take about 200ms.

```ts
const profile = await getProfile(userId);
const cart = await getCart(userId);
const prices = await getPrices(cart.itemIds);
const recs = await getRecommendations(userId);
```

<details>
<summary>One way to do it</summary>

```ts
const [profile, cart, recs] = await Promise.all([
  getProfile(userId),
  getCart(userId),
  getRecommendations(userId),
]);
const prices = await getPrices(cart.itemIds);
```

Three independent calls run together (100ms), then the one dependent call (100ms). The chain you can't avoid is cart then prices, so 200ms is the floor.

</details>
