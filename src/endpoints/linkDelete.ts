import { OpenAPIRoute } from "chanfana";
import { z } from "zod";
import { asLink } from "../types";
import { deleteLink } from "../storage";

const LinkResponse = z.object({
	code: z.string(),
	url: z.string().url(),
	expiresAt: z.string().nullable(),
	createdAt: z.string(),
	updatedAt: z.string(),
});

export class LinkDeleteRoute extends OpenAPIRoute {
	schema = {
		tags: ["Links"],
		summary: "Delete a short link",
		request: { params: z.object({ code: z.string() }) },
		responses: {
			"200": {
				description: "The deleted link",
				content: { "application/json": { schema: z.object({ success: z.boolean(), link: LinkResponse }) } },
			},
			"404": { description: "Link not found" },
		},
	};

	async handle(c) {
		const { params } = await this.getValidatedData<typeof this.schema>();
		const link = await deleteLink(c.env, c.get("userId"), params.code);
		if (!link) return c.json({ success: false, error: "Link not found" }, 404);
		return c.json({ success: true, link: asLink(link) });
	}
}
