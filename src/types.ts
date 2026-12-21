import { z } from "zod";

const httpUrl = z
	.string()
	.url()
	.refine((value) => {
		const protocol = new URL(value).protocol;
		return protocol === "http:" || protocol === "https:";
	}, "URL must use HTTP or HTTPS");

const utcDateTime = z.string().datetime({ offset: false }).refine((value) => !/\s/.test(value));

export const LinkCreate = z.object({
	url: httpUrl,
	alias: z
		.string()
		.min(4, "Alias must be at least 4 characters")
		.refine((value) => !/[^A-Za-z0-9]/.test(value), "Alias must contain only letters and digits")
		.optional(),
	expiresAt: utcDateTime.optional(),
});

export const LinkUpdate = z
	.object({
		url: httpUrl.optional(),
		expiresAt: utcDateTime.nullable().optional(),
	})
	.refine((value) => value.url !== undefined || value.expiresAt !== undefined, {
		message: "At least one of url or expiresAt must be provided",
	});

export interface LinkRecord {
	code: string;
	url: string;
	user_id: string | null;
	expires_at: string | null;
	created_at: string;
	updated_at: string;
	visits: number;
}

export interface Env {
	LINKS_DB: D1Database;
	LINKS_CACHE: KVNamespace;
	BETTER_AUTH_SECRET: string;
	BETTER_AUTH_URL: string;
}

export function asLink(record: LinkRecord) {
	return {
		code: record.code,
		url: record.url,
		expiresAt: record.expires_at,
		createdAt: record.created_at,
		updatedAt: record.updated_at,
	};
}
