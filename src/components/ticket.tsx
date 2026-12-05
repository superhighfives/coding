import { Folder, Maximize2, Plus, RotateCw, Trash2, X } from "lucide-react";
import {
	Fragment,
	type ReactNode,
	type RefObject,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { getMockup } from "#/lib/api";
import type { InspectMessage, InspectToggle } from "#/lib/inspect";
import type { PreviewMessage } from "#/lib/preview";
import {
	changedFiles,
	definitionAt,
	type Files,
	serializeFiles,
} from "#/lib/ticket-files";
import { Editor, useAutocomplete } from "./editor";

/**
 * The files of a run live in localStorage, one key per file, so the code
 * carries on from level to level the way it would in a real codebase. Each
 * level also keeps the files it started with: the answer is what changed since.
 */
const listKey = (runId: number) => `coding:files:${runId}`;
const fileKey = (runId: number, path: string) =>
	`coding:files:${runId}:${path}`;
const baseKey = (runId: number, level: number) =>
	`coding:files:${runId}:base:${level}`;

function loadFiles(runId: number): Files | null {
	const list = localStorage.getItem(listKey(runId));
	if (!list) return null;
	const files: Files = {};
	for (const path of JSON.parse(list) as string[]) {
		files[path] = localStorage.getItem(fileKey(runId, path)) ?? "";
	}
	return files;
}

/** Replaces the run's files. Remount the TicketEditor to show them. */
export function saveFiles(runId: number, files: Files) {
	const old = loadFiles(runId) ?? {};
	for (const path of Object.keys(old)) {
		if (!(path in files)) localStorage.removeItem(fileKey(runId, path));
	}
	for (const [path, text] of Object.entries(files)) {
		localStorage.setItem(fileKey(runId, path), text);
	}
	localStorage.setItem(
		listKey(runId),
		JSON.stringify(Object.keys(files).sort()),
	);
}

/** Also makes `files` the level's starting point, so only later edits count. */
export function resetFiles(runId: number, level: number, files: Files) {
	saveFiles(runId, files);
	localStorage.setItem(baseKey(runId, level), JSON.stringify(files));
}

/** Starts the run's files from `files` if this browser has none yet. */
export function loadOrStartFiles(runId: number, files: Files): Files {
	const saved = loadFiles(runId);
	if (saved) return saved;
	saveFiles(runId, files);
	return files;
}

/**
 * A small IDE for a front-end ticket: the codebase's files in tabs, a live
 * preview of the app and its console. Reports the answer to submit, which is
 * every file that changed since the level started.
 */
export function TicketEditor(props: {
	runId: number;
	level: number;
	/** Where the files start if this browser has none for the run. */
	start: Files;
	/** The intro's files. Only files added since then can be deleted. */
	codebase: Files;
	onAnswer: (answer: string) => void;
	onSubmit: () => void;
	disabled: boolean;
	/** Names the level, so it's still visible in focus mode. */
	title: string;
	/** The level's actions, shown under the editor and preview. */
	children: ReactNode;
}) {
	const { runId, level } = props;
	const [files, setFiles] = useState<Files | null>(null);
	const [base, setBase] = useState<Files>({});
	const [active, setActive] = useState("src/App.tsx");
	const latest = useRef(props);
	latest.current = props;
	const section = useRef<HTMLElement>(null);
	const focus = useFocusMode(section);
	const [quickOpen, setQuickOpen] = useState(false);
	// Panel sizes, set by dragging the handles between them.
	const split = useResizable({
		key: "split",
		initial: 50,
		min: 25,
		max: 75,
		unit: "%",
		axis: "x",
		grow: "after",
	});
	const tree = useResizable({
		key: "tree",
		initial: 176,
		min: 120,
		max: 320,
		unit: "px",
		axis: "x",
		grow: "after",
	});
	const [autocomplete, setAutocomplete] = useAutocomplete();

	// localStorage only exists in the browser, so read it after hydration.
	useEffect(() => {
		const loaded = loadOrStartFiles(runId, latest.current.start);
		const savedBase = localStorage.getItem(baseKey(runId, level));
		const levelBase = savedBase ? (JSON.parse(savedBase) as Files) : loaded;
		if (!savedBase)
			localStorage.setItem(baseKey(runId, level), JSON.stringify(loaded));
		setFiles(loaded);
		setBase(levelBase);
		setActive((a) => (a in loaded ? a : (Object.keys(loaded).sort()[0] ?? a)));
	}, [runId, level]);

	useEffect(() => {
		if (files)
			latest.current.onAnswer(serializeFiles(files, changedFiles(files, base)));
	}, [files, base]);

	if (!files) {
		return (
			<p className="font-mono text-xs text-zinc-400">Loading the codebase…</p>
		);
	}

	const paths = Object.keys(files).sort();
	const changed = new Set(changedFiles(files, base));

	function addFile(name: string) {
		if (!files) return false;
		const path = name.startsWith("src/") ? name : `src/${name}`;
		if (!/^src\/[\w./-]+\.(tsx|ts|css)$/.test(path) || path in files)
			return false;
		const next = { ...files, [path]: "" };
		saveFiles(runId, next);
		setFiles(next);
		setActive(path);
		return true;
	}

	function deleteFile(path: string) {
		if (!files || !window.confirm(`Delete ${path}?`)) return;
		const { [path]: _, ...next } = files;
		saveFiles(runId, next);
		setFiles(next);
		setActive(
			"src/App.tsx" in next ? "src/App.tsx" : (Object.keys(next)[0] ?? ""),
		);
	}

	// On a wide screen the workspace breaks out of the page column to the
	// width and height of the window, like an IDE.
	const breakout =
		"lg:relative lg:left-1/2 lg:w-[calc(100vw-2.5rem)] lg:-translate-x-1/2";
	return (
		<div className="mt-10">
			{/* Outside the section, so focus mode (which scrolls the section's top
			    edge to the window's) leaves it just out of view. */}
			<hr
				className={`border-t-2 border-zinc-300 dark:border-zinc-700 ${breakout}`}
			/>
			<section
				ref={section}
				aria-label="Workspace"
				// ⌘P opens a file by name, as in VS Code, while focus is in here.
				onKeyDown={(e) => {
					if (e.key === "p" && (e.metaKey || e.ctrlKey) && !e.shiftKey) {
						e.preventDefault();
						setQuickOpen(true);
					}
				}}
				className={`pt-3 lg:flex lg:h-dvh lg:flex-col lg:pb-5 ${breakout}`}
			>
				<div className="mb-2 flex items-center gap-3 font-mono text-xs text-zinc-500">
					<span className="mr-auto">Editor · {props.title}</span>
					<button
						type="button"
						aria-pressed={autocomplete}
						onClick={() => setAutocomplete(!autocomplete)}
						className="rounded px-2 py-1 hover:text-zinc-900 dark:hover:text-zinc-100"
						title="Completion suggestions in the editor. Ask your interviewer whether CodeSignal has them."
					>
						Autocomplete {autocomplete ? "on" : "off"}
					</button>
					<button
						type="button"
						onClick={focus.locked ? focus.exit : focus.enter}
						className={`hidden items-center gap-1.5 rounded px-2 py-1 lg:inline-flex ${
							focus.locked
								? "text-red-600 hover:text-red-700 focus-visible:outline-current dark:text-red-400 dark:hover:text-red-300"
								: "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
						}`}
						title={
							focus.locked
								? "Give scrolling back to the page (Esc)"
								: "Fill the window and stop the page scrolling"
						}
					>
						{focus.locked ? (
							<X className="size-3.5" aria-hidden />
						) : (
							<Maximize2 className="size-3.5" aria-hidden />
						)}
						{focus.locked ? "Exit focus" : "Focus"}
					</button>
				</div>
				<div
					className="grid gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,var(--split))_0.5rem_minmax(0,1fr)] lg:gap-0"
					style={{ "--split": split.value }}
				>
					<div className="flex min-w-0 flex-col gap-2 lg:min-h-0">
						<div className="flex items-center justify-between gap-2 font-mono text-xs">
							<span
								className="truncate rounded bg-amber-100 px-2 py-1 text-amber-900 dark:bg-amber-400/15 dark:text-amber-300"
								title="⌘P to open a file by name"
							>
								{active}
								{changed.has(active) && (
									<span
										className="ml-1.5 inline-block size-1.5 rounded-full bg-amber-500 align-middle dark:bg-amber-400"
										aria-hidden
									/>
								)}
							</span>
						</div>
						{/* Fills the column, so the editor matches the preview's height. */}
						<div
							className="grid flex-1 gap-2 sm:grid-cols-[var(--tree)_0.5rem_minmax(0,1fr)] sm:gap-0 lg:min-h-0"
							style={{ "--tree": tree.value }}
						>
							<FileTree
								paths={paths}
								active={active}
								changed={changed}
								onOpen={setActive}
								onAdd={addFile}
							/>
							<Handle
								axis="x"
								label="Resize the file tree"
								className="hidden sm:flex"
								handle={tree.handle}
							/>
							<div className="relative min-h-[36rem] lg:min-h-0">
								{quickOpen && (
									<QuickOpen
										paths={paths}
										onOpen={(path) => {
											setActive(path);
											setQuickOpen(false);
										}}
										onClose={() => setQuickOpen(false)}
									/>
								)}
								<Editor
									autocomplete={autocomplete}
									className="cm-fill absolute inset-0"
									key={active}
									storageKey={fileKey(runId, active)}
									language={
										active.endsWith(".css")
											? "css"
											: active.endsWith(".tsx")
												? "tsx"
												: "ts"
									}
									onChange={(text) =>
										setFiles((f) =>
											f && f[active] !== text ? { ...f, [active]: text } : f,
										)
									}
									onSubmit={() => latest.current.onSubmit()}
									disabled={props.disabled}
									definition={(doc, pos) => {
										const target = definitionAt(doc, pos, active, paths);
										return (
											target && {
												from: target.from,
												to: target.to,
												open: () => setActive(target.path),
											}
										);
									}}
								/>
							</div>
						</div>
						{!(active in props.codebase) && (
							<button
								type="button"
								onClick={() => deleteFile(active)}
								className="inline-flex items-center gap-1.5 self-start font-mono text-xs text-zinc-400 hover:text-red-600"
							>
								<Trash2 className="size-3.5" aria-hidden />
								Delete {active}
							</button>
						)}
					</div>
					<Handle
						axis="x"
						label="Resize the editor and preview"
						className="hidden lg:flex"
						handle={split.handle}
					/>
					<Preview files={files} runId={runId} level={level} />
				</div>
				<div className="mt-3">{props.children}</div>
			</section>
		</div>
	);
}

/**
 * Focus mode, on a wide screen. The workspace is as tall as the window, so
 * scrolling it flush with the top and locking the page makes it work like an
 * editor: the wheel only moves the code, preview and console. The Focus button
 * enters it, and so does pausing a scroll with the workspace nearly in view.
 * Exit or Escape gives scrolling back, and it won't enter on its own again
 * until the workspace has left the view.
 */
function useFocusMode(ref: RefObject<HTMLElement | null>) {
	const [locked, setLocked] = useState(false);
	const lockedRef = useRef(false);
	lockedRef.current = locked;
	const dismissed = useRef(false);

	const enter = useCallback(() => {
		const top = ref.current?.getBoundingClientRect().top;
		if (top === undefined) return;
		const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
		window.scrollBy({ top, behavior: reduce.matches ? "auto" : "smooth" });
		setLocked(true);
	}, [ref]);

	const exit = useCallback(() => {
		dismissed.current = true;
		setLocked(false);
	}, []);

	// Lock the page while focused. Leave on Escape, or if the window narrows.
	useEffect(() => {
		if (!locked) return;
		const root = document.documentElement;
		const wide = window.matchMedia("(width >= 64rem)");
		const onKey = (event: KeyboardEvent) => {
			if (event.key === "Escape" && !event.defaultPrevented) exit();
			if (event.key === "Tab" && !event.defaultPrevented) trapTab(event);
		};
		// Tab and ⇧Tab wrap within the workspace: the page behind it can't scroll
		// to show what has focus.
		const trapTab = (event: KeyboardEvent) => {
			const section = ref.current;
			if (!section) return;
			const stops = [
				...section.querySelectorAll<HTMLElement>(
					'a[href], button, input, select, textarea, [contenteditable="true"], [tabindex]:not([tabindex="-1"])',
				),
			].filter(
				(el) =>
					!el.matches(":disabled") &&
					el.tabIndex >= 0 &&
					el.getClientRects().length > 0,
			);
			if (stops.length === 0) return;
			const first = stops[0];
			const last = stops[stops.length - 1];
			const at = document.activeElement;
			const inside = at instanceof Node && section.contains(at);
			if (!inside || (event.shiftKey ? at === first : at === last)) {
				event.preventDefault();
				(event.shiftKey ? last : first).focus();
			}
		};
		const onWidth = () => {
			if (!wide.matches) setLocked(false);
		};
		root.classList.add("workspace-locked");
		window.addEventListener("keydown", onKey);
		wide.addEventListener("change", onWidth);
		return () => {
			root.classList.remove("workspace-locked");
			window.removeEventListener("keydown", onKey);
			wide.removeEventListener("change", onWidth);
		};
	}, [locked, exit, ref]);

	// Enter when a scroll towards the workspace pauses with it nearly in view.
	useEffect(() => {
		const wide = window.matchMedia("(width >= 64rem)");
		let timer: ReturnType<typeof setTimeout> | undefined;
		let lastY = window.scrollY;
		let direction = 0;
		const near = () => {
			const top = ref.current?.getBoundingClientRect().top;
			return top !== undefined && Math.abs(top) < window.innerHeight / 6
				? top
				: null;
		};
		function onScroll() {
			const y = window.scrollY;
			if (y !== lastY) direction = Math.sign(y - lastY);
			lastY = y;
			if (lockedRef.current) return;
			if (near() === null) dismissed.current = false;
			clearTimeout(timer);
			timer = setTimeout(() => {
				const top = near();
				if (top === null || !wide.matches || dismissed.current) return;
				if (Math.abs(top) <= 1 || Math.sign(top) === direction) enter();
			}, 200);
		}
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => {
			clearTimeout(timer);
			window.removeEventListener("scroll", onScroll);
		};
	}, [ref, enter]);

	return { locked, enter, exit };
}

function NewFile({ onAdd }: { onAdd: (name: string) => boolean }) {
	const [name, setName] = useState<string | null>(null);
	if (name === null) {
		return (
			<button
				type="button"
				onClick={() => setName("")}
				className="flex w-full items-center gap-1.5 py-0.5 pr-2 pl-5 text-zinc-400 focus-visible:rounded focus-visible:-outline-offset-2 hover:text-zinc-900 dark:hover:text-zinc-100"
			>
				<Plus className="size-3.5" aria-hidden />
				File
			</button>
		);
	}
	return (
		<form
			className="px-1"
			onSubmit={(e) => {
				e.preventDefault();
				if (onAdd(name.trim())) setName(null);
			}}
		>
			<input
				// biome-ignore lint/a11y/noAutofocus: the field opens on click, so focus follows the click.
				autoFocus
				value={name}
				onChange={(e) => setName(e.target.value)}
				onKeyDown={(e) => e.key === "Escape" && setName(null)}
				onBlur={() => !name && setName(null)}
				placeholder="Name.tsx, then Enter"
				aria-label="New file name"
				className="w-full rounded border border-zinc-300 bg-transparent px-2 py-0.5 dark:border-zinc-700"
			/>
		</form>
	);
}

type LogLine = { id: number; level: PreviewMessage["level"]; text: string };

/**
 * The right-hand column: the live preview of your code, or the level's mockup
 * to build towards.
 */
function Preview({
	files,
	runId,
	level,
}: {
	files: Files;
	runId: number;
	level: number;
}) {
	const [view, setView] = useState<"preview" | "mockup">("preview");
	const frame = useRef<HTMLIFrameElement>(null);
	const [html, setHtml] = useState<string | null>(null);
	const [buildError, setBuildError] = useState<string | null>(null);
	const [reloads, setReloads] = useState(0);
	const [logs, setLogs] = useState<LogLine[]>([]);
	const consoleSize = useResizable({
		key: "console",
		initial: 160,
		min: 64,
		max: 480,
		unit: "px",
		axis: "y",
		grow: "before",
	});
	const nextId = useRef(0);

	// Rebuild a moment after typing stops. The preview module is large, so it
	// loads only here.
	useEffect(() => {
		let cancelled = false;
		const timer = setTimeout(async () => {
			const { buildPreview } = await import("#/lib/preview");
			if (cancelled) return;
			const build = buildPreview(files);
			if (build.ok) {
				setBuildError(null);
				setHtml(build.html);
				setLogs([]);
			} else {
				setBuildError(`${build.file}: ${build.message}`);
			}
		}, 400);
		return () => {
			cancelled = true;
			clearTimeout(timer);
		};
	}, [files]);

	useEffect(() => {
		function onMessage(e: MessageEvent) {
			const data = e.data as PreviewMessage | undefined;
			if (
				e.source !== frame.current?.contentWindow ||
				data?.source !== "coding-preview"
			)
				return;
			const id = nextId.current++;
			setLogs((l) => [
				...l.slice(-199),
				{ id, level: data.level, text: data.text },
			]);
		}
		window.addEventListener("message", onMessage);
		return () => window.removeEventListener("message", onMessage);
	}, []);

	const problems = logs.filter(
		(l) => l.level === "error" || l.level === "warn",
	).length;

	return (
		<div className="flex min-w-0 flex-col gap-2 lg:min-h-0">
			<div className="flex items-center justify-between font-mono text-xs text-zinc-500">
				<div className="flex items-center gap-1">
					{(["preview", "mockup"] as const).map((v) => (
						<button
							key={v}
							type="button"
							aria-pressed={view === v}
							onClick={() => setView(v)}
							className={`rounded px-2 py-1 capitalize ${
								view === v
									? "bg-zinc-200 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
									: "hover:text-zinc-900 dark:hover:text-zinc-100"
							}`}
						>
							{v}
						</button>
					))}
					<span className="ml-2 hidden xl:inline">
						{view === "preview"
							? "React dev build, StrictMode"
							: "Click to inspect, like Figma"}
					</span>
				</div>
				<button
					hidden={view !== "preview"}
					type="button"
					onClick={() => {
						setLogs([]);
						setReloads((r) => r + 1);
					}}
					className="inline-flex items-center gap-1.5 rounded px-2 py-1 hover:text-zinc-900 dark:hover:text-zinc-100"
				>
					<RotateCw className="size-3.5" aria-hidden />
					Reload
				</button>
			</div>
			{view === "mockup" && <Mockup key={`${runId}-${level}`} runId={runId} />}
			{view === "preview" && buildError && (
				<pre className="overflow-x-auto whitespace-pre-wrap rounded-md border border-red-300 bg-red-50 p-3 font-mono text-xs text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
					{buildError}
				</pre>
			)}
			<div
				hidden={view !== "preview"}
				className="h-[24rem] overflow-hidden rounded-md border border-zinc-200 bg-white lg:h-auto lg:min-h-0 lg:flex-1 dark:border-zinc-800"
			>
				{html ? (
					<iframe
						key={reloads}
						ref={frame}
						title="Preview"
						srcDoc={html}
						className="h-full w-full"
					/>
				) : (
					<p className="p-4 font-mono text-xs text-zinc-400">Building…</p>
				)}
			</div>
			<Handle
				axis="y"
				label="Resize the console"
				className="-my-1.5 hidden h-3 lg:flex"
				hidden={view !== "preview"}
				handle={consoleSize.handle}
			/>
			<div
				hidden={view !== "preview"}
				className="flex min-h-0 flex-col rounded-md border border-zinc-200 dark:border-zinc-800"
			>
				<div className="flex items-center justify-between border-b border-zinc-200 px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-zinc-400 dark:border-zinc-800">
					<span>
						Console
						{problems > 0 && (
							<span className="ml-2 text-amber-600">{problems}</span>
						)}
					</span>
					<button
						type="button"
						onClick={() => setLogs([])}
						className="uppercase hover:text-zinc-900 dark:hover:text-zinc-100"
					>
						Clear
					</button>
				</div>
				<ol
					className="h-[10rem] overflow-auto font-mono text-xs lg:h-(--console)"
					style={{ "--console": consoleSize.value }}
				>
					{logs.map((l) => (
						<li
							key={l.id}
							className={`whitespace-pre-wrap border-b border-zinc-100 px-3 py-1 dark:border-zinc-900 ${
								l.level === "error"
									? "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"
									: l.level === "warn"
										? "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
										: ""
							}`}
						>
							{l.text}
						</li>
					))}
				</ol>
			</div>
		</div>
	);
}

/**
 * The level's mockup: the model answer, rendered with an inspector. Like a
 * Figma frame, it shows what to build, not how.
 */
function Mockup({ runId }: { runId: number }) {
	const frame = useRef<HTMLIFrameElement>(null);
	const [html, setHtml] = useState<string | null>(null);
	const [failed, setFailed] = useState(false);
	const [inspecting, setInspecting] = useState(true);
	const [picked, setPicked] = useState<InspectMessage | null>(null);

	useEffect(() => {
		let cancelled = false;
		(async () => {
			const files = await getMockup({ data: { runId } });
			const [{ buildPreview }, { withInspector }] = await Promise.all([
				import("#/lib/preview"),
				import("#/lib/inspect"),
			]);
			if (cancelled) return;
			const build = files ? buildPreview(files) : null;
			if (build?.ok) setHtml(withInspector(build.html));
			else setFailed(true);
		})().catch(() => !cancelled && setFailed(true));
		return () => {
			cancelled = true;
		};
	}, [runId]);

	useEffect(() => {
		function onMessage(e: MessageEvent) {
			const data = e.data as InspectMessage | undefined;
			if (
				e.source === frame.current?.contentWindow &&
				data?.source === "coding-inspect"
			)
				setPicked(data);
		}
		window.addEventListener("message", onMessage);
		return () => window.removeEventListener("message", onMessage);
	}, []);

	function toggle() {
		const on = !inspecting;
		setInspecting(on);
		const message: InspectToggle = { source: "coding-inspect-toggle", on };
		frame.current?.contentWindow?.postMessage(message, "*");
	}

	return (
		<>
			<div className="h-[24rem] overflow-hidden rounded-md border border-zinc-200 bg-white lg:h-auto lg:min-h-0 lg:flex-1 dark:border-zinc-800">
				{html ? (
					<iframe
						ref={frame}
						title="Mockup"
						srcDoc={html}
						className="h-full w-full"
					/>
				) : (
					<p className="p-4 font-mono text-xs text-zinc-400">
						{failed ? "The mockup didn't load." : "Loading the mockup…"}
					</p>
				)}
			</div>
			<div className="flex min-h-0 flex-col rounded-md border border-zinc-200 dark:border-zinc-800">
				<div className="flex items-center justify-between border-b border-zinc-200 px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-zinc-400 dark:border-zinc-800">
					<span>
						Inspect
						{picked && (
							<span className="ml-2 normal-case tracking-normal text-zinc-600 dark:text-zinc-300">
								{picked.name} · {picked.size}
							</span>
						)}
					</span>
					<button
						type="button"
						onClick={toggle}
						className="uppercase hover:text-zinc-900 dark:hover:text-zinc-100"
						title={
							inspecting
								? "Let clicks through, to try hover and selected states"
								: "Click elements to inspect them"
						}
					>
						{inspecting ? "Interact" : "Inspect"}
					</button>
				</div>
				<div className="h-[10rem] overflow-auto px-3 py-1 font-mono text-xs">
					{picked ? (
						<dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1">
							{picked.styles.map((row) => (
								<Fragment key={row.label}>
									<dt className="text-zinc-400">{row.label}</dt>
									<dd>
										{row.token && (
											<span className="mr-2 text-sky-600 dark:text-sky-400">
												{row.token}
											</span>
										)}
										<span className="text-zinc-500">{row.value}</span>
									</dd>
								</Fragment>
							))}
						</dl>
					) : (
						<p className="py-1 text-zinc-400">
							{inspecting
								? "Click an element to see its styles. Then hover another to measure the distance between them."
								: "Interacting: clicks go to the mockup. Turn Inspect back on to measure."}
						</p>
					)}
				</div>
			</div>
		</>
	);
}

/** Folders first, then files, by name at each level, as in VS Code. */
function byTree(a: string, b: string): number {
	const x = a.split("/");
	const y = b.split("/");
	for (let i = 0; ; i++) {
		const xFile = i === x.length - 1;
		const yFile = i === y.length - 1;
		if (x[i] !== y[i] || xFile || yFile) {
			if (xFile !== yFile) return xFile ? 1 : -1;
			return x[i].localeCompare(y[i]);
		}
	}
}

/** The files as a tree of folders, like an IDE's explorer. */
function FileTree(props: {
	paths: string[];
	active: string;
	changed: Set<string>;
	onOpen: (path: string) => void;
	onAdd: (name: string) => boolean;
}) {
	const rows: ReactNode[] = [];
	let open: string[] = [];
	for (const path of [...props.paths].sort(byTree)) {
		const parts = path.split("/");
		const dirs = parts.slice(0, -1);
		let same = 0;
		while (same < dirs.length && dirs[same] === open[same]) same++;
		for (let i = same; i < dirs.length; i++) {
			rows.push(
				<li
					key={`${dirs.slice(0, i + 1).join("/")}/`}
					className="flex items-center gap-1.5 py-0.5 text-zinc-400"
					style={{ paddingLeft: `${i * 0.75 + 0.5}rem` }}
				>
					<Folder className="size-3.5" aria-hidden />
					{dirs[i]}
				</li>,
			);
		}
		open = dirs;
		rows.push(
			<li key={path}>
				<button
					type="button"
					onClick={() => props.onOpen(path)}
					aria-current={path === props.active ? "true" : undefined}
					className={`flex w-full items-center gap-1.5 py-0.5 pr-2 text-left focus-visible:rounded focus-visible:-outline-offset-2 ${
						path === props.active
							? "bg-zinc-200 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
							: "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
					}`}
					style={{ paddingLeft: `${dirs.length * 0.75 + 0.5}rem` }}
				>
					<span className="truncate">{parts.at(-1)}</span>
					{props.changed.has(path) && (
						<>
							<span
								className="ml-auto inline-block size-1.5 shrink-0 rounded-full bg-amber-500 dark:bg-amber-400"
								aria-hidden
							/>
							<span className="sr-only"> (changed)</span>
						</>
					)}
				</button>
			</li>,
		);
	}
	return (
		<nav
			aria-label="Files"
			className="overflow-auto rounded-md border border-zinc-200 py-1 font-mono text-xs dark:border-zinc-800"
		>
			<ul>{rows}</ul>
			<NewFile onAdd={props.onAdd} />
		</nav>
	);
}

/** ⌘P: type part of a file's name, then Enter to open it. */
function QuickOpen(props: {
	paths: string[];
	onOpen: (path: string) => void;
	onClose: () => void;
}) {
	const [query, setQuery] = useState("");
	const [index, setIndex] = useState(0);
	// Letters in order, not necessarily together: "stp" finds SettingsPage.tsx.
	const pattern = new RegExp(
		[...query.toLowerCase()]
			.map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
			.join(".*"),
	);
	const matches = props.paths.filter((p) => pattern.test(p.toLowerCase()));
	const current = Math.min(index, matches.length - 1);

	return (
		<div className="absolute inset-x-4 top-2 z-10 rounded-md border border-zinc-300 bg-white font-mono text-xs shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
			<input
				// biome-ignore lint/a11y/noAutofocus: it opens on ⌘P, so typing goes here.
				autoFocus
				value={query}
				onChange={(e) => {
					setQuery(e.target.value);
					setIndex(0);
				}}
				onBlur={props.onClose}
				onKeyDown={(e) => {
					if (e.key === "Escape") props.onClose();
					else if (e.key === "ArrowDown")
						setIndex((i) => Math.min(i + 1, matches.length - 1));
					else if (e.key === "ArrowUp") setIndex((i) => Math.max(i - 1, 0));
					else if (e.key === "Enter" && matches[current])
						props.onOpen(matches[current]);
					else return;
					e.preventDefault();
				}}
				placeholder="Go to file"
				aria-label="Go to file"
				className="w-full border-b border-zinc-200 bg-transparent px-3 py-2 outline-none dark:border-zinc-800"
			/>
			<ul>
				{matches.map((p, i) => (
					<li key={p}>
						<button
							type="button"
							// Keep focus in the field, so its blur doesn't close the list first.
							onMouseDown={(e) => e.preventDefault()}
							onClick={() => props.onOpen(p)}
							className={`block w-full px-3 py-1 text-left ${
								i === current ? "bg-zinc-200 dark:bg-zinc-800" : ""
							}`}
						>
							{p}
						</button>
					</li>
				))}
			</ul>
		</div>
	);
}

/**
 * A size you set by dragging a handle, kept per browser. `unit` is "%" for
 * a share of the handle's parent, or "px". `grow` says which way of moving
 * the pointer makes the panel bigger: "after" for a panel before the handle
 * (left or above), "before" for one after it (the console, below).
 */
function useResizable(opts: {
	key: string;
	initial: number;
	min: number;
	max: number;
	unit: "%" | "px";
	axis: "x" | "y";
	grow: "after" | "before";
}) {
	const storageKey = `coding:size:${opts.key}`;
	const [size, setSize] = useState(opts.initial);
	// Read after mount: localStorage isn't there during server rendering.
	useEffect(() => {
		const saved = Number(localStorage.getItem(storageKey));
		if (saved) setSize(Math.min(opts.max, Math.max(opts.min, saved)));
	}, [storageKey, opts.min, opts.max]);

	const clamp = (n: number) => Math.min(opts.max, Math.max(opts.min, n));
	// From the latest size, so key presses between renders add up.
	const save = (change: (n: number) => number) =>
		setSize((n) => {
			const next = clamp(change(n));
			localStorage.setItem(storageKey, String(next));
			return next;
		});

	function onPointerDown(event: React.PointerEvent<HTMLElement>) {
		if (event.button !== 0) return;
		event.preventDefault();
		const handle = event.currentTarget;
		const parent = handle.parentElement;
		if (!parent) return;
		const total =
			opts.axis === "x"
				? parent.getBoundingClientRect().width
				: parent.getBoundingClientRect().height;
		const start = opts.axis === "x" ? event.clientX : event.clientY;
		const from = size;
		const root = document.documentElement;
		root.classList.add(opts.axis === "x" ? "resizing-x" : "resizing-y");
		handle.setPointerCapture(event.pointerId);
		const onMove = (e: PointerEvent) => {
			const moved = (opts.axis === "x" ? e.clientX : e.clientY) - start;
			const px = opts.grow === "after" ? moved : -moved;
			setSize(clamp(from + (opts.unit === "%" ? (px / total) * 100 : px)));
		};
		const onUp = (e: PointerEvent) => {
			onMove(e);
			root.classList.remove("resizing-x", "resizing-y");
			handle.removeEventListener("pointermove", onMove);
			handle.removeEventListener("pointerup", onUp);
			handle.removeEventListener("pointercancel", onUp);
			save((n) => n);
		};
		handle.addEventListener("pointermove", onMove);
		handle.addEventListener("pointerup", onUp);
		handle.addEventListener("pointercancel", onUp);
	}

	function onKeyDown(event: React.KeyboardEvent<HTMLElement>) {
		const keys =
			opts.axis === "x"
				? { less: "ArrowLeft", more: "ArrowRight" }
				: { less: "ArrowUp", more: "ArrowDown" };
		const step = (opts.unit === "%" ? 2 : 16) * (event.shiftKey ? 4 : 1);
		const sign = opts.grow === "after" ? 1 : -1;
		if (event.key === keys.more) save((n) => n + step * sign);
		else if (event.key === keys.less) save((n) => n - step * sign);
		else if (event.key === "Home") save(() => opts.initial);
		else return;
		event.preventDefault();
	}

	return {
		size,
		value: `${size}${opts.unit}`,
		handle: {
			tabIndex: 0,
			"aria-orientation":
				opts.axis === "x" ? ("vertical" as const) : ("horizontal" as const),
			"aria-valuenow": Math.round(size),
			"aria-valuemin": opts.min,
			"aria-valuemax": opts.max,
			onPointerDown,
			onKeyDown,
			onDoubleClick: () => save(() => opts.initial),
		},
	};
}

/** The bar you drag. A thin line that shows on hover, focus or drag. */
function Handle(props: {
	axis: "x" | "y";
	label: string;
	className?: string;
	hidden?: boolean;
	handle: ReturnType<typeof useResizable>["handle"];
}) {
	return (
		// biome-ignore lint/a11y/useSemanticElements: a focusable splitter you drag; an <hr> can't take focus or keys.
		<div
			{...props.handle}
			role="separator"
			hidden={props.hidden}
			aria-label={props.label}
			title="Drag to resize. Double-click to reset."
			className={`group relative flex touch-none items-center justify-center outline-none ${
				props.axis === "x"
					? "cursor-col-resize self-stretch"
					: "cursor-row-resize"
			} ${props.className ?? ""}`}
		>
			<span
				className={`rounded-full bg-zinc-300 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:bg-amber-500 group-focus-visible:opacity-100 dark:group-focus-visible:bg-amber-400 group-active:opacity-100 dark:bg-zinc-600 ${
					props.axis === "x" ? "h-8 w-1" : "h-1 w-8"
				}`}
				aria-hidden
			/>
		</div>
	);
}
