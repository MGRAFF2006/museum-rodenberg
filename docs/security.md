# Logins, content writes and drafts

## Authenticated content writes

Editor saves, deletes, asset metadata, and bulk translation saves use the existing
Express login session through `/api/content-write`. Visitor Convex queries remain
public. Direct Convex mutations require a separate server-only `CONVEX_WRITE_SECRET`.

Before deploying this change, generate a strong random credential and set the same
`CONVEX_WRITE_SECRET` in the museum Express runtime and the target Convex deployment
environment. For local Vite development put it in ignored `.env` together with
`ADMIN_PASSWORD` and `CONVEX_SELF_HOSTED_URL`; Vite uses the same authenticated API.
Docker Compose passes `.env`'s credential to the museum service. Set the Convex
**deployment** variable through its Dashboard environment settings, or supply its
value to `npx convex env set CONVEX_WRITE_SECRET` through stdin, using the existing
CLI credentials to select the target. This CLI command does not prompt for a missing value.
Keep secret values out of command arguments and shell history.
Setting an environment variable on the backend container alone does not configure
Convex functions. For production use the target deployment's CLI environment or
Dashboard environment settings, and the museum host's runtime environment settings.

Deploy the Convex mutation guards and museum application together. Missing or
mismatched credentials deliberately reject writes. Never use a `VITE_` variable,
Docker build argument, or browser-side credential. The trusted migration CLI also
requires `CONVEX_WRITE_SECRET` in ignored `.env`/`.env.local` or its process environment.
No deployed service is modified by the regression tests.

## Login, drafts and hidden fields

A login lasts 24 hours. Express signs it with `CONVEX_WRITE_SECRET`, so it survives a restart
and Convex can check it before it returns drafts. A new `ADMIN_PASSWORD` ends all logins on the
website. To also stop old logins from reading drafts during their last hours, change
`CONVEX_WRITE_SECRET`.

Ten wrong passwords block an address for up to 15 minutes. Behind reverse proxies, set
`TRUSTED_PROXIES` to their number. Otherwise all visitors count as one address.

New exhibitions and objects start as drafts, which only logged-in people see. Everything
saved before drafts existed stays public. The public queries leave out drafts and fields a
curator switched off. Uploaded files stay reachable for anyone who knows their address.
Changes to a published item are public as soon as they are saved.
