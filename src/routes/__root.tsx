import {
	createRootRoute,
	HeadContent,
	Link,
	Outlet,
	Scripts,
} from "@tanstack/react-router";
import type { ReactNode } from "react";
import appCss from "../styles.css?url";

export const Route = createRootRoute({
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{ name: "viewport", content: "width=device-width, initial-scale=1" },
			{ title: "coding/ · Charlie Gleason" },
			{ name: "robots", content: "noindex" },
		],
		links: [{ rel: "stylesheet", href: appCss }],
	}),
	shellComponent: Shell,
	component: () => <Outlet />,
	errorComponent: ({ error }) => (
		<p className="py-20 text-center font-mono text-sm text-red-600">
			{error instanceof Error ? error.message : String(error)}
		</p>
	),
});

function Shell({ children }: { children: ReactNode }) {
	return (
		<html lang="en">
			<head>
				<HeadContent />
			</head>
			<body className="bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
				<div className="mx-auto max-w-4xl px-5 pb-24">
					<header className="flex items-center justify-between py-6 font-mono text-sm">
						<Link to="/" className="font-semibold tracking-tight">
							coding<span className="text-zinc-400">/</span>
						</Link>
						<span className="text-zinc-400 text-sm">
							one typescript problem a day
						</span>
					</header>
					{children}
				</div>
				<Scripts />
			</body>
		</html>
	);
}
