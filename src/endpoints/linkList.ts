import { OpenAPIRoute } from "chanfana";
import { z } from "zod";
import { asLink } from "../types";
import { listLinks } from "../storage";

const LinkResponse = z.object({
	code: z.string(),
	url: z.string().url(),
	expiresAt: z.string().nullable(),
	createdAt: z.string(),
	updatedAt: z.string(),
});

export class LinkListRoute extends OpenAPIRoute {
	schema = {
		tags: ["Links"],
		summary: "List short links",
		responses: {
			"200": {
				description: "All stored links, including expired links",
				content: { "application/json": { schema: z.object({ success: z.boolean(), links: LinkResponse.array() }) } },
			},
		},
	};

	async handle(c) {
		const links = await listLinks(c.env, c.get("userId"));
		return c.json({ success: true, links: links.map(asLink) });
	}
}
