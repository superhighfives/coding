/**
 * An inspector for the mockup frame, like Figma's inspect panel. Hover shows
 * an element's size. Click selects it and sends its styles to the page, with
 * the CSS variables that match each value. With an element selected, hover
 * another to see the distance between them, like Option-hover in Figma.
 */

/** What the frame sends to the page for the selected element. */
export type InspectMessage = {
	source: "coding-inspect";
	name: string;
	size: string;
	styles: { label: string; value: string; token: string | null }[];
};

/** What the page sends to the frame: inspect, or let clicks through. */
export type InspectToggle = { source: "coding-inspect-toggle"; on: boolean };

/** Adds the inspector to a preview document. */
export function withInspector(html: string): string {
	return html.replace(
		"</body>",
		`<script>(${inspector.toString()})();</script>\n</body>`,
	);
}

/**
 * Runs inside the iframe, so it can use only what it defines. It is turned
 * into source with toString(), so keep it free of imports and outer names.
 */
function inspector() {
	let on = true;
	let selected: Element | null = null;

	const layer = document.createElement("div");
	layer.style.cssText =
		"position:fixed;inset:0;pointer-events:none;z-index:2147483647;font:11px/1.2 ui-monospace,monospace";
	const box = (border: string) => {
		const el = document.createElement("div");
		el.style.cssText = `position:fixed;border:${border};display:none`;
		layer.appendChild(el);
		return el;
	};
	const hoverBox = box("1px dashed #0d99ff");
	const selectBox = box("2px solid #0d99ff");
	const label = document.createElement("div");
	label.style.cssText =
		"position:fixed;display:none;background:#0d99ff;color:#fff;padding:2px 4px;border-radius:2px;white-space:nowrap";
	layer.appendChild(label);
	// The script runs at the end of <body>, so the body exists.
	document.body.appendChild(layer);

	const place = (el: HTMLElement, r: DOMRect, inset = 0) => {
		el.style.display = "block";
		el.style.left = `${r.left - inset}px`;
		el.style.top = `${r.top - inset}px`;
		el.style.width = `${r.width + inset * 2}px`;
		el.style.height = `${r.height + inset * 2}px`;
	};
	const px = (n: number) => `${Math.round(n * 10) / 10}`;

	// CSS variables from :root, so a value can show its token.
	const tokens = new Map<string, string>();
	function readTokens() {
		tokens.clear();
		const probe = document.createElement("div");
		document.body.appendChild(probe);
		for (const sheet of Array.from(document.styleSheets)) {
			let rules: CSSRuleList;
			try {
				rules = sheet.cssRules;
			} catch {
				continue;
			}
			for (const rule of Array.from(rules)) {
				if (!(rule instanceof CSSStyleRule) || rule.selectorText !== ":root")
					continue;
				for (const prop of Array.from(rule.style)) {
					if (!prop.startsWith("--")) continue;
					const raw = rule.style.getPropertyValue(prop).trim();
					if (/^-?\d+(\.\d+)?px$/.test(raw)) {
						if (!tokens.has(raw)) tokens.set(raw, prop);
						continue;
					}
					probe.style.color = "";
					probe.style.color = `var(${prop})`;
					const color = getComputedStyle(probe).color;
					if (probe.style.color && !tokens.has(color)) tokens.set(color, prop);
				}
			}
		}
		probe.remove();
	}

	function describe(el: Element) {
		const s = getComputedStyle(el);
		const r = el.getBoundingClientRect();
		const styles: InspectMessage["styles"] = [];
		// Font sizes aren't spacing, so they don't look up tokens.
		const add = (label: string, value: string, lookup = true) => {
			// Each length and color in the value, such as "2px rgb(79, 70, 229)".
			const token = (
				(lookup && value.match(/rgba?\([^)]*\)|-?[\d.]+px/g)) ||
				[]
			)
				.map((part) => tokens.get(part))
				.filter(Boolean)
				.join(" ");
			styles.push({ label, value, token: token || null });
		};
		const sides = (prop: "padding" | "margin") => {
			const v = ["top", "right", "bottom", "left"].map((side) =>
				s.getPropertyValue(`${prop}-${side}`),
			);
			if (v.every((x) => x === "0px")) return;
			const [t, r2, b, l] = v;
			add(
				prop,
				t === b && r2 === l
					? t === r2
						? t
						: `${t} ${r2}`
					: `${t} ${r2} ${b} ${l}`,
			);
		};
		add(
			"font",
			`${s.fontSize} / ${s.lineHeight}, weight ${s.fontWeight}`,
			false,
		);
		add("font-family", s.fontFamily.split(",")[0].replace(/"/g, ""), false);
		add("color", s.color);
		if (s.backgroundColor !== "rgba(0, 0, 0, 0)")
			add("background", s.backgroundColor);
		sides("padding");
		sides("margin");
		if (s.display.includes("flex") || s.display.includes("grid")) {
			add("display", `${s.display}, ${s.flexDirection}`);
			if (s.rowGap !== "normal" && s.rowGap !== "0px") add("gap", s.rowGap);
			if (s.columnGap !== "normal" && s.columnGap !== s.rowGap)
				add("column-gap", s.columnGap);
		}
		for (const side of ["top", "right", "bottom", "left"]) {
			const w = s.getPropertyValue(`border-${side}-width`);
			if (w !== "0px" && s.getPropertyValue(`border-${side}-style`) !== "none")
				add(
					`border-${side}`,
					`${w} ${s.getPropertyValue(`border-${side}-color`)}`,
				);
		}
		if (s.borderRadius !== "0px") add("radius", s.borderRadius);
		if (s.boxShadow !== "none") add("shadow", s.boxShadow);
		if (s.opacity !== "1") add("opacity", s.opacity);
		const cls = el.classList[0] ? `.${el.classList[0]}` : "";
		return {
			name: `${el.tagName.toLowerCase()}${cls}`,
			size: `${px(r.width)} × ${px(r.height)}`,
			styles,
		};
	}

	/** Distance from the selected element to another, as Figma shows it. */
	function distance(a: DOMRect, b: DOMRect) {
		const inside =
			b.left >= a.left &&
			b.right <= a.right &&
			b.top >= a.top &&
			b.bottom <= a.bottom;
		const outside =
			a.left >= b.left &&
			a.right <= b.right &&
			a.top >= b.top &&
			a.bottom <= b.bottom;
		if (inside || outside) {
			const [o, i] = inside ? [a, b] : [b, a];
			return `↑${px(i.top - o.top)} →${px(o.right - i.right)} ↓${px(o.bottom - i.bottom)} ←${px(i.left - o.left)}`;
		}
		const parts = [];
		const h = Math.max(b.left - a.right, a.left - b.right);
		const v = Math.max(b.top - a.bottom, a.top - b.bottom);
		if (h > 0) parts.push(`↔ ${px(h)}`);
		if (v > 0) parts.push(`↕ ${px(v)}`);
		return parts.join("  ") || "overlaps";
	}

	const own = (el: EventTarget | null): el is Element =>
		el instanceof Element &&
		!layer.contains(el) &&
		el !== document.documentElement;

	document.addEventListener(
		"mousemove",
		(e) => {
			if (!on || !own(e.target)) return;
			const r = e.target.getBoundingClientRect();
			place(hoverBox, r);
			label.style.display = "block";
			label.textContent =
				selected && selected !== e.target
					? distance(selected.getBoundingClientRect(), r)
					: `${px(r.width)} × ${px(r.height)}`;
			label.style.left = `${Math.max(0, r.left)}px`;
			label.style.top = `${r.top > 18 ? r.top - 18 : r.bottom + 2}px`;
		},
		true,
	);
	document.addEventListener("mouseleave", () => {
		hoverBox.style.display = "none";
		label.style.display = "none";
	});
	for (const type of ["click", "mousedown", "mouseup", "submit"]) {
		document.addEventListener(
			type,
			(e) => {
				if (!on) return;
				e.preventDefault();
				e.stopPropagation();
				if (type !== "click" || !own(e.target)) return;
				if (!tokens.size) readTokens();
				selected = e.target;
				place(selectBox, selected.getBoundingClientRect());
				parent.postMessage(
					{ source: "coding-inspect", ...describe(selected) },
					"*",
				);
			},
			true,
		);
	}
	window.addEventListener(
		"scroll",
		() => {
			hoverBox.style.display = "none";
			label.style.display = "none";
			if (selected) place(selectBox, selected.getBoundingClientRect());
		},
		true,
	);
	window.addEventListener("message", (e) => {
		if (e.data?.source !== "coding-inspect-toggle") return;
		on = e.data.on;
		layer.style.display = on ? "block" : "none";
	});
}
