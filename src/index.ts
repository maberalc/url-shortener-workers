import { fromHono } from "chanfana";
import { Hono } from "hono";
import { LinkCreateRoute } from "./endpoints/linkCreate";
import { LinkDeleteRoute } from "./endpoints/linkDelete";
import { LinkFetchRoute } from "./endpoints/linkFetch";
import { LinkListRoute } from "./endpoints/linkList";
import { LinkUpdateRoute } from "./endpoints/linkUpdate";
import { resolveLink } from "./storage";
import type { Env } from "./types";

const app = new Hono<{ Bindings: Env }>();
const openapi = fromHono(app, { docs_url: "/" });

openapi.get("/api/links", LinkListRoute);
openapi.post("/api/links", LinkCreateRoute);
openapi.get("/api/links/:code", LinkFetchRoute);
openapi.patch("/api/links/:code", LinkUpdateRoute);
openapi.delete("/api/links/:code", LinkDeleteRoute);

app.get("/:code", async (c) => {
	const destination = await resolveLink(c.env, c.req.param("code"));
	if (!destination) return c.json({ success: false, error: "Link not found" }, 404);
	return c.redirect(destination, 302);
});

export default app;
