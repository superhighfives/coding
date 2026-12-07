declare module "virtual:bank" {
	import type { QuestionMeta } from "#/lib/bank";
	import type { ParsedQuestion } from "#/lib/questions-md";
	export const index: QuestionMeta[];
	export const loaders: Record<
		string,
		() => Promise<{ default: ParsedQuestion }>
	>;
}
