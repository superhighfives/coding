# Bundle size
**In short:** Every kilobyte of JavaScript has to be downloaded, parsed and run before the page responds. Ship less, split it by route, and load the heavy parts only when needed.

On a fast laptop, a big JavaScript bundle barely registers. On a mid-range phone over a patchy connection, it's seconds of a page that looks ready but doesn't respond. Bundle size is one of the few performance costs every visitor pays.

## Why JavaScript costs more than its size

An image of 300 kB only has to be downloaded and decoded. 300 kB of JavaScript has to be downloaded, then parsed, compiled and run on the main thread, the same thread that handles taps and scrolling. That's why the gzipped size (what crosses the network) and the raw size (what the engine works through) both matter.

## Look before you cut

Your build tool prints chunk sizes. Run `bun run build` in this project and you'll see something like:

```
dist/client/assets/read.index-….js     1.09 kB │ gzip:   0.56 kB
dist/client/assets/index-….js        348.92 kB │ gzip: 113.42 kB
dist/client/assets/q._id-….js        516.36 kB │ gzip: 173.07 kB
```

The question page (`q._id`) is the biggest, and almost all of that is CodeMirror, the editor. The `index` chunk is the shared base: React and the router. For a visual breakdown, a bundle analyzer plugin (like `rollup-plugin-visualizer`) shows which packages take up the space.

## Split by route

A visitor to the home page doesn't need the editor. Splitting code by route means each page downloads only what it uses. This app already gets that: CodeMirror only appears in the question page's chunk, and the reading pages are about 1 kB each, because the router splits each route file into its own chunk.

## Load heavy things on demand

Inside a page, `lazy` delays a component's code until it first renders:

```tsx
const Chart = lazy(() => import("./chart"));

function Stats({ open }: { open: boolean }) {
  return open ? (
    <Suspense fallback={<p>Loading chart…</p>}>
      <Chart />
    </Suspense>
  ) : null;
}
```

Good candidates: editors, charts, maps, rich text, anything behind a tab, modal or "show more". You can start the download early, on hover, by calling the same `import("./chart")` before it's needed.

## Keep the server's work on the server

Code that only runs on the server never needs to reach the browser. In this app, the reading you're looking at is Markdown bundled into the server (see `src/lib/reading.ts`). It's read inside a server function, so none of the text, or the code that parses it, is in the browser's bundle. The browser gets the finished piece as data.

Frameworks with server functions or server components make this the default. It's worth checking it's happening: search the built client files for a string that should only be on the server.

## Choose dependencies with care

- **Check the cost before adding a package.** Sites like bundlephobia show what it adds.
- **Import only what you use.** `import { debounce } from "lodash-es"` can be tree-shaken (unused code dropped). `import _ from "lodash"` usually can't.
- **Use the platform.** `Intl.DateTimeFormat`, `structuredClone`, `fetch`, `URL` and modern array methods replace whole libraries.
- **Watch for duplicates.** Two versions of the same library in the bundle, from different dependencies, is common.

## Watch out for

- Barrel files (an `index.ts` that re-exports everything) can defeat tree-shaking, pulling in a whole folder to use one function.
- Splitting too finely: many tiny chunks means many requests. Route-level splitting plus a few lazy heavy components is the sweet spot.

> [!WARNING]
> **Everything that client code imports goes to the browser.** That includes an API key in a shared config file, and server-only helpers that a component imports by accident. In Vite, every `import.meta.env.VITE_*` variable is public. Keep secrets in server environment variables, and read them only in server-only code, such as a server function.

## Try it

The editor is only needed once someone starts a question. Sketch how you'd delay loading it until then, and what the user sees while it loads.

<details>
<summary>One way to do it</summary>

Make the editor a lazy component: `const Editor = lazy(() => import("#/components/editor").then((m) => ({ default: m.Editor })))`. (`lazy` expects a default export, so the `.then` adapts a named one.) Render it inside `<Suspense fallback={...}>`, with a fallback the same height as the editor, so the page doesn't jump when it arrives.

To hide the wait, start the import when the user hovers or focuses the "Start" button. By the time they click, it's usually there.

The trade-off: the question page would load faster for someone only reading, but there's a short wait at the moment they want to type. Measure both before deciding.

</details>
