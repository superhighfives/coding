/**
 * Verifies the Cloudflare Access JWT on web requests. Access sits in front of
 * the web view; this checks the token anyway, so a request that reaches the
 * Worker some other way (workers.dev, a misconfigured policy) gets nothing.
 */

export interface AccessConfig {
	teamDomain: string; // "<team>.cloudflareaccess.com"
	aud: string;
	owner: string;
}

interface Jwk extends JsonWebKey {
	kid: string;
}

let certCache: { domain: string; keys: Jwk[]; at: number } | null = null;

async function certs(domain: string, fetcher: typeof fetch): Promise<Jwk[]> {
	if (
		certCache &&
		certCache.domain === domain &&
		Date.now() - certCache.at < 3600_000
	)
		return certCache.keys;
	const res = await fetcher(`https://${domain}/cdn-cgi/access/certs`);
	if (!res.ok) throw new Error(`Access certs: ${res.status}`);
	const { keys } = (await res.json()) as { keys: Jwk[] };
	certCache = { domain, keys, at: Date.now() };
	return keys;
}

function b64url(s: string): Uint8Array<ArrayBuffer> {
	const bin = atob(
		s
			.replace(/-/g, "+")
			.replace(/_/g, "/")
			.padEnd(Math.ceil(s.length / 4) * 4, "="),
	);
	return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** The verified email, or null. Never throws. */
export async function verifyAccess(
	token: string | null,
	config: AccessConfig,
	fetcher: typeof fetch = fetch,
	nowSeconds = Math.floor(Date.now() / 1000),
): Promise<string | null> {
	if (!token || !config.teamDomain || !config.aud) return null;
	try {
		const [h, p, s] = token.split(".");
		if (!h || !p || !s) return null;
		const header = JSON.parse(new TextDecoder().decode(b64url(h))) as {
			kid?: string;
			alg?: string;
		};
		if (header.alg !== "RS256") return null;
		const jwk = (await certs(config.teamDomain, fetcher)).find(
			(k) => k.kid === header.kid,
		);
		if (!jwk) return null;
		const key = await crypto.subtle.importKey(
			"jwk",
			jwk,
			{ name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
			false,
			["verify"],
		);
		const ok = await crypto.subtle.verify(
			"RSASSA-PKCS1-v1_5",
			key,
			b64url(s),
			new TextEncoder().encode(`${h}.${p}`),
		);
		if (!ok) return null;
		const claims = JSON.parse(new TextDecoder().decode(b64url(p))) as {
			aud?: string | string[];
			iss?: string;
			exp?: number;
			email?: string;
		};
		const auds = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
		if (!auds.includes(config.aud)) return null;
		if (claims.iss !== `https://${config.teamDomain}`) return null;
		if (!claims.exp || claims.exp < nowSeconds) return null;
		if (
			!claims.email ||
			claims.email.toLowerCase() !== config.owner.toLowerCase()
		)
			return null;
		return claims.email;
	} catch {
		return null;
	}
}

/** For tests. */
export function resetAccessCache() {
	certCache = null;
}
