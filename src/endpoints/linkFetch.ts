import { OpenAPIRoute } from "chanfana";
import { z } from "zod";
import { asLink } from "../types";
import { getOwnedLink } from "../storage";

const LinkResponse = z.object({
	code: z.string(),
	url: z.string().url(),
	expiresAt: z.string().nullable(),
	createdAt: z.string(),
	updatedAt: z.string(),
});

export class LinkFetchRoute extends OpenAPIRoute {
	schema = {
		tags: ["Links"],
		summary: "Get a short link by code",
		request: { params: z.object({ code: z.string() }) },
		responses: {
			"200": {
				description: "The requested link",
				content: { "application/json": { schema: z.object({ success: z.boolean(), link: LinkResponse }) } },
			},
			"404": { description: "Link not found" },
		},
	};

	async handle(c) {
		const { params } = await this.getValidatedData<typeof this.schema>();
		const link = await getOwnedLink(c.env, c.get("userId"), params.code);
		if (!link) return c.json({ success: false, error: "Link not found" }, 404);
		return c.json({ success: true, link: asLink(link) });
	}
}
