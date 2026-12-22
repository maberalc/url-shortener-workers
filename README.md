# AddingForge URL shortener

This Cloudflare Worker uses Hono and Chanfana to provide a URL shortener. D1 stores links and KV caches resolved destinations.

## Get started

1. Install dependencies with `npm install`.
2. Apply the schema to the local D1 database with `npx wrangler d1 migrations apply shortener --local`.
3. Run `npm run dev` to start a local Worker.

## Tests

Run the complete local suite with `npm test`. Vitest runs the Worker with Cloudflare's `@cloudflare/vitest-plugin`. The integration tests use the separate `wrangler.test.jsonc` configuration, local D1 and KV bindings, and the repository migrations; they do not use the production bindings or require a deployed Worker. The suite applies migrations and creates its authentication user in the isolated test database. Install the development dependencies with `npm install` before running the suite.

Run `npm run typecheck` to check the Worker types with TypeScript without emitting files.

Set `BETTER_AUTH_URL` to the Worker origin (for local development, `http://localhost:8787`) and set `BETTER_AUTH_SECRET` to a random secret of at least 32 characters. Store the secret with `npx wrangler secret put BETTER_AUTH_SECRET`; configure the URL as a Wrangler variable for each environment. BetterAuth provides email and password registration and sign-in under `/api/auth/*`.

Before deploying, create a D1 database and KV namespace, then replace the example identifiers in `wrangler.json` with their Cloudflare IDs. Apply the migration remotely with `npx wrangler d1 migrations apply shortener --remote`.

## API

- `POST /api/links` creates a link with `{ "url": "https://example.com", "alias": "docs", "expiresAt": "2030-01-01T00:00:00Z" }`. `alias` and `expiresAt` are optional. All `/api/links` operations require a valid BetterAuth session.
- `GET /api/links` lists the authenticated user's links, including expired links.
- `GET /api/links/:code` retrieves one of the authenticated user's links.
- `PATCH /api/links/:code` updates one of the authenticated user's links. Set `expiresAt` to `null` to remove expiry.
- `DELETE /api/links/:code` deletes one of the authenticated user's links.
- `GET /:code` resolves a short code with a temporary redirect; missing and expired codes return 404.

Aliases contain only ASCII letters and digits, have at least four characters, and are case-sensitive. Newly created links belong to the signed-in user. Links created before the ownership migration remain inaccessible through the CRUD API until assigned to a user. Open `http://localhost:8787/` for the generated OpenAPI documentation.
