# AddingForge URL shortener

This Cloudflare Worker uses Hono and Chanfana to provide a URL shortener. D1 stores links and KV caches resolved destinations.

## Get started

1. Install dependencies with `npm install`.
2. Apply the schema to the local D1 database with `npx wrangler d1 migrations apply shortener --local`.
3. Run `npm run dev` to start a local Worker.

Before deploying, create a D1 database and KV namespace, then replace the example identifiers in `wrangler.json` with their Cloudflare IDs. Apply the migration remotely with `npx wrangler d1 migrations apply shortener --remote`.

## API

- `POST /api/links` creates a link with `{ "url": "https://example.com", "alias": "docs", "expiresAt": "2030-01-01T00:00:00Z" }`. `alias` and `expiresAt` are optional.
- `GET /api/links` lists all links, including expired links.
- `GET /api/links/:code` retrieves an administrative record.
- `PATCH /api/links/:code` updates `url` and/or `expiresAt`. Set `expiresAt` to `null` to remove expiry.
- `DELETE /api/links/:code` deletes a link.
- `GET /:code` resolves a short code with a temporary redirect; missing and expired codes return 404.

Aliases contain only ASCII letters and digits, have at least four characters, and are case-sensitive. Administrative endpoints are currently unauthenticated. Open `http://localhost:8787/` for the generated OpenAPI documentation.
