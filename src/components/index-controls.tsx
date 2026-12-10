/** The search box, filter buttons and count above a list of cards. */
export function IndexControls<T extends string>({
	query,
	onQuery,
	placeholder,
	label,
	filters,
	filter,
	onFilter,
	count,
}: {
	query: string;
	onQuery: (query: string) => void;
	placeholder: string;
	/** What the search box searches, for screen readers. */
	label: string;
	/** null is "All". */
	filters: { value: T; label: string }[];
	filter: T | null;
	onFilter: (value: T | null) => void;
	count: string;
}) {
	return (
		<div className="space-y-3">
			<input
				type="search"
				value={query}
				onChange={(e) => onQuery(e.target.value)}
				placeholder={placeholder}
				aria-label={label}
				className="w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 font-mono text-sm placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-amber-500/50 dark:border-zinc-700 dark:focus:ring-amber-400/40"
			/>
			<div className="flex flex-wrap items-center gap-2 font-mono text-xs">
				{[{ value: null, label: "All" }, ...filters].map((f) => (
					<button
						key={f.value ?? "all"}
						type="button"
						aria-pressed={filter === f.value}
						onClick={() => onFilter(f.value)}
						className="rounded-full border border-zinc-300 px-3 py-1 text-zinc-500 transition-colors hover:border-zinc-500 hover:text-zinc-900 aria-pressed:border-zinc-900 aria-pressed:bg-zinc-900 aria-pressed:text-white dark:border-zinc-700 dark:hover:text-zinc-100 dark:aria-pressed:border-zinc-100 dark:aria-pressed:bg-zinc-100 dark:aria-pressed:text-zinc-900"
					>
						{f.label}
					</button>
				))}
				<span className="ml-auto text-zinc-400">{count}</span>
			</div>
		</div>
	);
}

/** True when every word of the query is somewhere in the text. */
export function matches(query: string, text: string): boolean {
	const lower = text.toLowerCase();
	return query
		.toLowerCase()
		.split(/\s+/)
		.filter(Boolean)
		.every((w) => lower.includes(w));
}
