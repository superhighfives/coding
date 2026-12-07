import { defineConfig } from "vitest/config";
import { bankPlugin } from "./src/lib/bank-plugin";

export default defineConfig({
	resolve: { tsconfigPaths: true },
	plugins: [bankPlugin()],
	test: {
		include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
		environment: "node",
		testTimeout: 30_000,
	},
});
