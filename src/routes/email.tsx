import { createFileRoute } from "@tanstack/react-router";
import { DailyEmail } from "#/components/daily-email";
import { getDailyEmail } from "#/lib/api";

export const Route = createFileRoute("/email")({
	loader: () => getDailyEmail(),
	head: () => ({ meta: [{ title: "Daily email · coding" }] }),
	component: EmailPage,
});

function EmailPage() {
	const { daily, focus, nextEssay, now } = Route.useLoaderData();
	return (
		<main>
			<DailyEmail choice={{ daily, focus }} nextEssay={nextEssay} now={now} />
		</main>
	);
}
