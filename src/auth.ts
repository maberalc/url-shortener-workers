import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./auth-schema";
import type { Env } from "./types";

export function createAuth(env: Env) {
	return betterAuth({
		database: drizzleAdapter(drizzle(env.LINKS_DB, { schema }), { provider: "sqlite" }),
		secret: env.BETTER_AUTH_SECRET,
		baseURL: env.BETTER_AUTH_URL,
		emailAndPassword: { enabled: true },
	});
}
