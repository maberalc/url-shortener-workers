import { applyD1Migrations, SELF } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import authMigration from "../migrations/0002_auth_and_link_ownership.sql?raw";
import visitsMigration from "../migrations/0003_link_visits.sql?raw";
import linksMigration from "../migrations/0001_create_links.sql?raw";

const migrations = [
	["0001_create_links.sql", linksMigration],
	["0002_auth_and_link_ownership.sql", authMigration],
	["0003_link_visits.sql", visitsMigration],
].map(([name, sql]) => ({
	name,
	queries: sql.split(";").map((query) => query.trim()).filter(Boolean),
}));

beforeAll(async () => {
	await applyD1Migrations(env.LINKS_DB, migrations);
});

beforeEach(async () => {
	await env.LINKS_DB.exec("DELETE FROM session; DELETE FROM account; DELETE FROM verification; DELETE FROM user; DELETE FROM links;");
	let cursor: string | undefined;
	do {
		const page = await env.LINKS_CACHE.list({ cursor });
		await Promise.all(page.keys.map(({ name }) => env.LINKS_CACHE.delete(name)));
		cursor = page.list_complete ? undefined : page.cursor;
	} while (cursor);
});

async function signInTestUser() {
	const response = await SELF.fetch("http://example.com/api/auth/sign-up/email", {
		method: "POST",
		headers: {
			"content-type": "application/json",
			origin: "http://example.com",
		},
		body: JSON.stringify({
			name: "Local Test User",
			email: "local-test@example.com",
			password: "local-test-password-123",
		}),
	});
	expect(response.status).toBe(200);
	return response.headers.getSetCookie().map((cookie) => cookie.split(";", 1)[0]).join("; ");
}

describe("local link routes, D1 and KV", () => {
	it("creates and retrieves links, keeps aliases case-sensitive, and invalidates resolved cache on update", async () => {
		const cookie = await signInTestUser();
		const headers = { cookie, "content-type": "application/json" };

		const createResponse = await SELF.fetch("http://example.com/api/links", {
			method: "POST",
			headers,
			body: JSON.stringify({ url: "https://first.example/path", alias: "Case" }),
		});
		expect(createResponse.status).toBe(201);
		const created = (await createResponse.json()) as { link: { code: string; url: string } };
		expect(created.link.code).toBe("Case");
		expect(created.link.url).toBe("https://first.example/path");
		await expect(
			env.LINKS_DB.prepare("SELECT url FROM links WHERE code = ?").bind("Case").first("url"),
		).resolves.toBe("https://first.example/path");

		const lowerCaseResponse = await SELF.fetch("http://example.com/api/links", {
			method: "POST",
			headers,
			body: JSON.stringify({ url: "https://lower.example/path", alias: "case" }),
		});
		expect(lowerCaseResponse.status).toBe(201);

		const getResponse = await SELF.fetch("http://example.com/api/links/Case", { headers: { cookie } });
		expect(getResponse.status).toBe(200);
		expect(await getResponse.json()).toMatchObject({
			success: true,
			link: { code: "Case", url: "https://first.example/path" },
		});

		const redirectResponse = await SELF.fetch("http://example.com/Case", { redirect: "manual" });
		expect(redirectResponse.status).toBe(302);
		expect(redirectResponse.headers.get("location")).toBe("https://first.example/path");
		expect(await env.LINKS_CACHE.get("link:Case", "json")).toEqual({
			url: "https://first.example/path",
			expiresAt: null,
		});

		const updateResponse = await SELF.fetch("http://example.com/api/links/Case", {
			method: "PATCH",
			headers,
			body: JSON.stringify({ url: "https://updated.example/path" }),
		});
		expect(updateResponse.status).toBe(200);
		expect(await env.LINKS_CACHE.get("link:Case")).toBeNull();

		const updatedRecord = await SELF.fetch("http://example.com/api/links/Case", { headers: { cookie } });
		expect(await updatedRecord.json()).toMatchObject({
			success: true,
			link: { code: "Case", url: "https://updated.example/path" },
		});
		const updatedRedirect = await SELF.fetch("http://example.com/Case", { redirect: "manual" });
		expect(updatedRedirect.status).toBe(302);
		expect(updatedRedirect.headers.get("location")).toBe("https://updated.example/path");
	});

	it("does not resolve expired D1 records or expired cached destinations", async () => {
		const cookie = await signInTestUser();
		const createResponse = await SELF.fetch("http://example.com/api/links", {
			method: "POST",
			headers: { cookie, "content-type": "application/json" },
			body: JSON.stringify({
				url: "https://expired.example/path",
				alias: "old1",
				expiresAt: "2000-01-01T00:00:00Z",
			}),
		});
		expect(createResponse.status).toBe(201);
		const expiredResponse = await SELF.fetch("http://example.com/old1");
		expect(expiredResponse.status).toBe(404);
		expect(await env.LINKS_CACHE.get("link:old1")).toBeNull();

		const activeResponse = await SELF.fetch("http://example.com/api/links", {
			method: "POST",
			headers: { cookie, "content-type": "application/json" },
			body: JSON.stringify({ url: "https://active.example/path", alias: "live1" }),
		});
		expect(activeResponse.status).toBe(201);
		await env.LINKS_CACHE.put(
			"link:live1",
			JSON.stringify({ url: "https://stale.example/path", expiresAt: "2000-01-01T00:00:00Z" }),
		);
		const expiredCacheResponse = await SELF.fetch("http://example.com/live1");
		expect(expiredCacheResponse.status).toBe(404);
		expect(await env.LINKS_CACHE.get("link:live1")).toBeNull();

		const d1FallbackResponse = await SELF.fetch("http://example.com/live1", { redirect: "manual" });
		expect(d1FallbackResponse.status).toBe(302);
		expect(d1FallbackResponse.headers.get("location")).toBe("https://active.example/path");
	});
});
