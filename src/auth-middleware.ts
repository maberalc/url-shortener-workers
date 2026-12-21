import type { MiddlewareHandler } from "hono";
import { createAuth } from "./auth";
import type { Env } from "./types";

type AuthContext = { Bindings: Env; Variables: { userId: string } };

export const requireSession: MiddlewareHandler<AuthContext> = async (c, next) => {
	const session = await createAuth(c.env).api.getSession({ headers: c.req.raw.headers });
	if (!session) return c.json({ success: false, error: "Authentication required" }, 401);
	c.set("userId", session.user.id);
	await next();
};
