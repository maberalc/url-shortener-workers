import type { Env, LinkRecord } from "./types";

const cacheKey = (code: string) => `link:${code}`;

export async function createLink(env: Env, userId: string, url: string, alias?: string, expiresAt?: string) {
	const createdAt = new Date().toISOString();
	const codesToTry = alias ? [alias] : Array.from({ length: 5 }, () => crypto.randomUUID().replaceAll("-", ""));

	for (const code of codesToTry) {
		try {
			await env.LINKS_DB.prepare(
				"INSERT INTO links (code, url, user_id, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
			)
				.bind(code, url, userId, expiresAt ?? null, createdAt, createdAt)
				.run();
			return getLink(env, code);
		} catch (error) {
			if (alias || !isUniqueConstraintError(error)) throw error;
		}
	}

	throw new Error("Could not generate a unique link code");
}

export async function getLink(env: Env, code: string) {
	return env.LINKS_DB.prepare("SELECT code, url, user_id, expires_at, created_at, updated_at, visits FROM links WHERE code = ?")
		.bind(code)
		.first<LinkRecord>();
}

export async function getOwnedLink(env: Env, userId: string, code: string) {
	return env.LINKS_DB.prepare(
		"SELECT code, url, user_id, expires_at, created_at, updated_at, visits FROM links WHERE code = ? AND user_id = ?",
	)
		.bind(code, userId)
		.first<LinkRecord>();
}

export async function listLinks(env: Env, userId: string) {
	const result = await env.LINKS_DB.prepare(
		"SELECT code, url, user_id, expires_at, created_at, updated_at, visits FROM links WHERE user_id = ? ORDER BY created_at DESC, code COLLATE BINARY",
	).bind(userId).all<LinkRecord>();
	return result.results;
}

export async function updateLink(
	env: Env,
	userId: string,
	code: string,
	changes: { url?: string; expiresAt?: string | null },
) {
	const current = await getOwnedLink(env, userId, code);
	if (!current) return null;

	const url = changes.url ?? current.url;
	const expiresAt = changes.expiresAt !== undefined ? changes.expiresAt : current.expires_at;
	const updatedAt = new Date().toISOString();
	await env.LINKS_DB.prepare("UPDATE links SET url = ?, expires_at = ?, updated_at = ? WHERE code = ? AND user_id = ?")
		.bind(url, expiresAt, updatedAt, code, userId)
		.run();
	await env.LINKS_CACHE.delete(cacheKey(code));
	return getOwnedLink(env, userId, code);
}

export async function deleteLink(env: Env, userId: string, code: string) {
	const existing = await getOwnedLink(env, userId, code);
	if (!existing) return null;
	await env.LINKS_DB.prepare("DELETE FROM links WHERE code = ? AND user_id = ?").bind(code, userId).run();
	await env.LINKS_CACHE.delete(cacheKey(code));
	return existing;
}

export async function resolveLink(env: Env, code: string) {
	const key = cacheKey(code);
	const cached = await env.LINKS_CACHE.get<{ url: string; expiresAt: string | null }>(key, "json");
	if (cached) {
		if (isExpired(cached.expiresAt)) {
			await env.LINKS_CACHE.delete(key);
			return null;
		}
		return cached.url;
	}

	const record = await getLink(env, code);
	if (!record || isExpired(record.expires_at)) {
		if (record) await env.LINKS_CACHE.delete(key);
		return null;
	}

	await env.LINKS_CACHE.put(key, JSON.stringify({ url: record.url, expiresAt: record.expires_at }));
	return record.url;
}

export async function incrementLinkVisits(env: Env, code: string) {
	const now = new Date().toISOString();
	return env.LINKS_DB.prepare(
		"UPDATE links SET visits = visits + 1 WHERE code = ? AND (expires_at IS NULL OR julianday(expires_at) > julianday(?))",
	)
		.bind(code, now)
		.run();
}

function isExpired(expiresAt: string | null) {
	return expiresAt !== null && Date.parse(expiresAt) <= Date.now();
}

function isUniqueConstraintError(error: unknown) {
	return error instanceof Error && /unique constraint failed/i.test(error.message);
}
