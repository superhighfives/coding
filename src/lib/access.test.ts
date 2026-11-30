import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { resetAccessCache, verifyAccess } from "./access";

const config = {
	teamDomain: "team.cloudflareaccess.com",
	aud: "aud123",
	owner: "me@example.com",
};
const now = 1_800_000_000;
let keys: CryptoKeyPair;
let certsFetch: typeof fetch;

const b64url = (b: ArrayBuffer | Uint8Array) =>
	Buffer.from(b instanceof Uint8Array ? b : new Uint8Array(b)).toString(
		"base64url",
	);

async function sign(claims: Record<string, unknown>, kid = "k1") {
	const h = b64url(
		new TextEncoder().encode(JSON.stringify({ alg: "RS256", kid })),
	);
	const p = b64url(new TextEncoder().encode(JSON.stringify(claims)));
	const sig = await crypto.subtle.sign(
		"RSASSA-PKCS1-v1_5",
		keys.privateKey,
		new TextEncoder().encode(`${h}.${p}`),
	);
	return `${h}.${p}.${b64url(sig)}`;
}

const good = {
	aud: ["aud123"],
	iss: "https://team.cloudflareaccess.com",
	exp: now + 60,
	email: "Me@example.com",
};

beforeAll(async () => {
	keys = (await crypto.subtle.generateKey(
		{
			name: "RSASSA-PKCS1-v1_5",
			modulusLength: 2048,
			publicExponent: new Uint8Array([1, 0, 1]),
			hash: "SHA-256",
		},
		true,
		["sign", "verify"],
	)) as CryptoKeyPair;
	const jwk = await crypto.subtle.exportKey("jwk", keys.publicKey);
	certsFetch = (async () =>
		Response.json({
			keys: [{ ...jwk, kid: "k1" }],
		})) as unknown as typeof fetch;
});
beforeEach(() => resetAccessCache());

describe("verifyAccess", () => {
	it("accepts a valid token for the owner", async () => {
		expect(await verifyAccess(await sign(good), config, certsFetch, now)).toBe(
			"Me@example.com",
		);
	});

	it("rejects wrong audience, issuer, expiry, email, key or signature", async () => {
		const cases = [
			{ ...good, aud: ["other"] },
			{ ...good, iss: "https://evil.cloudflareaccess.com" },
			{ ...good, exp: now - 1 },
			{ ...good, email: "someone@else.com" },
		];
		for (const c of cases)
			expect(
				await verifyAccess(await sign(c), config, certsFetch, now),
			).toBeNull();
		expect(
			await verifyAccess(await sign(good, "unknown"), config, certsFetch, now),
		).toBeNull();
		const token = await sign(good);
		expect(
			await verifyAccess(`${token.slice(0, -4)}AAAA`, config, certsFetch, now),
		).toBeNull();
	});

	it("refuses everyone until configured", async () => {
		expect(
			await verifyAccess(
				await sign(good),
				{ ...config, aud: "" },
				certsFetch,
				now,
			),
		).toBeNull();
		expect(await verifyAccess(null, config, certsFetch, now)).toBeNull();
	});
});
