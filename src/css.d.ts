import "react";

// CSS custom properties in a style prop, such as the workspace's panel sizes.
declare module "react" {
	interface CSSProperties {
		[name: `--${string}`]: string | number | undefined;
	}
}
