import { fromHono } from "chanfana";
import { Hono } from "hono";
import { LinkCreateRoute } from "./endpoints/linkCreate";
import { LinkDeleteRoute } from "./endpoints/linkDelete";
import { LinkFetchRoute } from "./endpoints/linkFetch";
import { LinkListRoute } from "./endpoints/linkList";
import { LinkUpdateRoute } from "./endpoints/linkUpdate";
import { createAuth } from "./auth";
import { requireSession } from "./auth-middleware";
import { incrementLinkVisits, resolveLink } from "./storage";
import type { Env } from "./types";

const app = new Hono<{ Bindings: Env; Variables: { userId: string } }>();

app.all("/api/auth/*", (c) => createAuth(c.env).handler(c.req.raw));
app.use("/api/links", requireSession);
app.use("/api/links/*", requireSession);

const openapi = fromHono(app, { docs_url: "/" });

openapi.get("/api/links", LinkListRoute);
openapi.post("/api/links", LinkCreateRoute);
openapi.get("/api/links/:code", LinkFetchRoute);
openapi.patch("/api/links/:code", LinkUpdateRoute);
openapi.delete("/api/links/:code", LinkDeleteRoute);

app.get("/:code", async (c) => {
	const code = c.req.param("code");
	const destination = await resolveLink(c.env, code);
	if (!destination) return c.json({ success: false, error: "Link not found" }, 404);
	const response = c.redirect(destination, 302);
	c.executionCtx.waitUntil(
		incrementLinkVisits(c.env, code).catch(() => {
			// Visit counts are best-effort and must not block the redirect.
		}),
	);
	return response;
});

export default app;
