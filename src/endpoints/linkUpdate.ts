import { OpenAPIRoute } from "chanfana";
import { z } from "zod";
import { LinkUpdate, asLink } from "../types";
import { updateLink } from "../storage";

const LinkResponse = z.object({
	code: z.string(),
	url: z.string().url(),
	expiresAt: z.string().nullable(),
	createdAt: z.string(),
	updatedAt: z.string(),
});

export class LinkUpdateRoute extends OpenAPIRoute {
	schema = {
		tags: ["Links"],
		summary: "Update a short link",
		request: {
			params: z.object({ code: z.string() }),
			body: { content: { "application/json": { schema: LinkUpdate } } },
		},
		responses: {
			"200": {
				description: "The updated link",
				content: { "application/json": { schema: z.object({ success: z.boolean(), link: LinkResponse }) } },
			},
			"404": { description: "Link not found" },
		},
	};

	async handle(c) {
		const { params, body } = await this.getValidatedData<typeof this.schema>();
		const link = await updateLink(c.env, c.get("userId"), params.code, body);
		if (!link) return c.json({ success: false, error: "Link not found" }, 404);
		return c.json({ success: true, link: asLink(link) });
	}
}
