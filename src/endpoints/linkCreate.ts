import { OpenAPIRoute } from "chanfana";
import { z } from "zod";
import { LinkCreate, asLink } from "../types";
import { createLink } from "../storage";

const LinkResponse = z.object({
	code: z.string(),
	url: z.string().url(),
	expiresAt: z.string().nullable(),
	createdAt: z.string(),
	updatedAt: z.string(),
});

export class LinkCreateRoute extends OpenAPIRoute {
	schema = {
		tags: ["Links"],
		summary: "Create a short link",
		request: {
			body: {
				content: {
					"application/json": { schema: LinkCreate },
				},
			},
		},
		responses: {
			"201": {
				description: "The created link",
				content: { "application/json": { schema: z.object({ success: z.boolean(), link: LinkResponse }) } },
			},
			"409": { description: "The alias is already in use" },
		},
	};

	async handle(c) {
		const { body } = await this.getValidatedData<typeof this.schema>();
		try {
			const link = await createLink(c.env, c.get("userId"), body.url, body.alias, body.expiresAt);
			if (!link) return c.json({ success: false, error: "Could not retrieve the created link" }, 500);
			return c.json({ success: true, link: asLink(link) }, 201);
		} catch (error) {
			if (body.alias && error instanceof Error && /unique constraint failed/i.test(error.message)) {
				return c.json({ success: false, error: "Alias is already in use" }, 409);
			}
			throw error;
		}
	}
}
