/**
 * Builds a live preview of a front-end ticket: an HTML document for an iframe
 * that runs the files on React's development build, so the preview shows the
 * same warnings (keys, effects run twice by StrictMode) as a Vite dev server.
 *
 * Sucrase strips the types and compiles JSX and imports to CommonJS. A small
 * `require` in the iframe links the modules. There is no type checking.
 *
 * Load this module with `import()`: React's sources make it about 1.3 MB.
 */
import { transform } from "sucrase";
import react from "../../node_modules/react/cjs/react.development.js?raw";
import jsxDevRuntime from "../../node_modules/react/cjs/react-jsx-dev-runtime.development.js?raw";
import jsxRuntime from "../../node_modules/react/cjs/react-jsx-runtime.development.js?raw";
import reactDom from "../../node_modules/react-dom/cjs/react-dom.development.js?raw";
import reactDomClient from "../../node_modules/react-dom/cjs/react-dom-client.development.js?raw";
import scheduler from "../../node_modules/scheduler/cjs/scheduler.development.js?raw";
import type { Files } from "./ticket-files";

/** The packages a ticket can import. The codebases use only React. */
const PACKAGES: Record<string, string> = {
	react,
	"react/jsx-runtime": jsxRuntime,
	"react/jsx-dev-runtime": jsxDevRuntime,
	"react-dom": reactDom,
	"react-dom/client": reactDomClient,
	scheduler,
};

/** What the iframe sends to the page with postMessage. */
export type PreviewMessage = {
	source: "coding-preview";
	level: "log" | "info" | "warn" | "error";
	text: string;
};

export type PreviewBuild =
	| { ok: true; html: string }
	| { ok: false; file: string; message: string };

export function buildPreview(files: Files): PreviewBuild {
	const modules: Record<string, string> = {};
	for (const [path, source] of Object.entries(files)) {
		if (path.endsWith(".css")) {
			modules[path] =
				`__css(${JSON.stringify(path)}, ${JSON.stringify(source)});`;
			continue;
		}
		if (!/\.[jt]sx?$/.test(path)) continue;
		try {
			modules[path] = transform(source, {
				transforms: ["typescript", "jsx", "imports"],
				jsxRuntime: "automatic",
				production: false,
				filePath: path,
			}).code;
		} catch (e) {
			// Sucrase starts its messages with "Error transforming <file>: ".
			const message = e instanceof Error ? e.message : String(e);
			return {
				ok: false,
				file: path,
				message: message.replace(/^Error transforming \S+: /, ""),
			};
		}
	}
	const entry = files["src/main.tsx"] !== undefined ? "src/main.tsx" : null;
	if (!entry && !resolveApp(files)) {
		return {
			ok: false,
			file: "src/App.tsx",
			message: "There is no src/App.tsx to render.",
		};
	}
	// In a <script>, "</script" or "<!--" in a string would end the element early.
	const json = JSON.stringify({ packages: PACKAGES, modules, entry }).replace(
		/</g,
		"\\u003c",
	);
	return {
		ok: true,
		html: `<!doctype html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body>
<div id="root"></div>
<script type="application/json" id="modules">${json}</script>
<script>(${runtime.toString()})();</script>
</body>
</html>`,
	};
}

function resolveApp(files: Files) {
	return ["src/App.tsx", "src/App.ts", "src/App.jsx", "src/App.js"].find(
		(p) => p in files,
	);
}

/**
 * Runs inside the iframe, so it can use only what it defines. It is turned
 * into source with toString(), so keep it free of imports and outer names.
 */
function runtime() {
	const send = (level: string, args: unknown[]) => {
		parent.postMessage(
			{ source: "coding-preview", level, text: format(args) },
			"*",
		);
	};

	// Console calls show in the page's console panel as well as DevTools.
	for (const level of ["log", "info", "warn", "error"] as const) {
		const original = console[level].bind(console);
		console[level] = (...args: unknown[]) => {
			original(...args);
			send(level, args);
		};
	}
	window.addEventListener("error", (e) =>
		send("error", [e.error ?? e.message]),
	);
	window.addEventListener("unhandledrejection", (e) =>
		send("error", [e.reason]),
	);

	function format(args: unknown[]): string {
		const rest = [...args];
		let text = "";
		// React's warnings use printf-style placeholders: "%s".
		if (typeof rest[0] === "string" && /%[sdifoOc]/.test(rest[0])) {
			const template = rest.shift() as string;
			text = template.replace(/%[sdifoOc]/g, (p) => {
				const value = rest.shift();
				// %c takes a CSS style, which the console panel doesn't use.
				return p === "%c" ? "" : show(value);
			});
		}
		return [text, ...rest.map(show)].filter((s) => s !== "").join(" ");
	}

	function show(value: unknown): string {
		if (typeof value === "string") return value;
		if (value instanceof Error)
			return value.stack ?? `${value.name}: ${value.message}`;
		if (value instanceof Node) return `<${value.nodeName.toLowerCase()}>`;
		if (typeof value === "function") return `ƒ ${value.name || "anonymous"}()`;
		const seen = new WeakSet();
		try {
			return (
				JSON.stringify(value, (_k, v) => {
					if (typeof v === "object" && v !== null) {
						if (seen.has(v)) return "[Circular]";
						seen.add(v);
					}
					return typeof v === "undefined" ? "undefined" : v;
				}) ?? String(value)
			);
		} catch {
			return String(value);
		}
	}

	const data = JSON.parse(
		document.getElementById("modules")?.textContent ?? "{}",
	) as {
		packages: Record<string, string>;
		modules: Record<string, string>;
		entry: string | null;
	};
	const cache: Record<string, { exports: unknown }> = {};
	const process = { env: { NODE_ENV: "development" } };
	const EXTENSIONS = [
		"",
		".tsx",
		".ts",
		".jsx",
		".js",
		"/index.tsx",
		"/index.ts",
	];

	function __css(path: string, css: string) {
		const style = document.createElement("style");
		style.dataset.file = path;
		style.textContent = css;
		document.head.appendChild(style);
	}

	function resolve(from: string, spec: string): string {
		if (spec in data.packages) return spec;
		if (!spec.startsWith(".")) {
			throw new Error(
				`Cannot find module '${spec}'. The preview has only react and react-dom.`,
			);
		}
		const parts = from.split("/").slice(0, -1);
		for (const part of spec.split("/")) {
			if (part === "..") parts.pop();
			else if (part !== ".") parts.push(part);
		}
		const path = parts.join("/");
		const found = EXTENSIONS.map((ext) => path + ext).find(
			(p) => p in data.modules,
		);
		if (!found) throw new Error(`Cannot find module '${spec}' from '${from}'.`);
		return found;
	}

	function load(id: string): unknown {
		const cached = cache[id];
		if (cached) return cached.exports;
		const module = { exports: {} as unknown };
		cache[id] = module;
		const source = data.packages[id] ?? data.modules[id];
		const name = id in data.packages ? `node_modules/${id}` : id;
		// sourceURL names the file in stack traces and the DevTools sources panel.
		// The wrapper starts on the file's first line, so line numbers match.
		// biome-ignore lint/security/noGlobalEval: running the ticket's code is the point of the preview.
		const fn = window.eval(
			`(function (module, exports, require, process, __css) {${source}\n})\n//# sourceURL=${name}`,
		);
		fn(
			module,
			module.exports,
			(spec: string) => load(resolve(id, spec)),
			process,
			__css,
		);
		return module.exports;
	}

	try {
		if (data.entry) {
			load(data.entry);
		} else {
			const React = load("react") as typeof import("react");
			const { createRoot } = load(
				"react-dom/client",
			) as typeof import("react-dom/client");
			const app = load(resolve("src/main.tsx", "./App")) as {
				default?: React.ComponentType;
			};
			if (typeof app.default !== "function") {
				throw new Error("src/App.tsx has no default export to render.");
			}
			const root = document.getElementById("root");
			if (root) {
				createRoot(root).render(
					React.createElement(
						React.StrictMode,
						null,
						React.createElement(app.default),
					),
				);
			}
		}
	} catch (e) {
		send("error", [e]);
	}
}
