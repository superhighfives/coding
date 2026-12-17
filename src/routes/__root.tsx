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
					<header className="flex items-center justify-between pt-6 pb-12 font-mono text-sm">
						<div className="flex items-baseline gap-3">
							<Link to="/" className="font-semibold tracking-tight">
								coding<span className="text-zinc-400">/</span>
							</Link>
							<span className="hidden text-zinc-400 sm:inline dark:text-zinc-500">
								(daily typescript and react practice)
							</span>
						</div>
						<nav className="flex items-center gap-4">
							<Link
								to="/"
								activeOptions={{ exact: true }}
								className="text-zinc-500 hover:text-zinc-900 data-[status=active]:text-zinc-900 dark:hover:text-zinc-100 dark:data-[status=active]:text-zinc-100"
							>
								lessons
							</Link>
							<Link
								to="/essays"
								className="text-zinc-500 hover:text-zinc-900 data-[status=active]:text-zinc-900 dark:hover:text-zinc-100 dark:data-[status=active]:text-zinc-100"
							>
								essays
							</Link>
							<Link
								to="/read"
								className="text-zinc-500 hover:text-zinc-900 data-[status=active]:text-zinc-900 dark:hover:text-zinc-100 dark:data-[status=active]:text-zinc-100"
							>
								concepts
							</Link>
							<Link
								to="/email"
								className="text-zinc-500 hover:text-zinc-900 data-[status=active]:text-zinc-900 dark:hover:text-zinc-100 dark:data-[status=active]:text-zinc-100"
							>
								email
							</Link>
						</nav>
					</header>
					{children}
				</div>
				<Scripts />
			</body>
		</html>
	);
}
