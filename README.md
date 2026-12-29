<p align="center">
  <img src="docs/logo.svg" alt="Museum Rodenberg" width="420">
</p>

# Museum Rodenberg

A digital museum guide for the history of Rodenberg in Lower Saxony. Visitors scan a QR code next to an object or browse from home, in seven languages. Curators edit everything in the browser.

![German start page of the museum with search, QR scanner, language menu and the main exhibition on the town's history](docs/images/screenshot.png)

*The app with the sample collection from this repository. Many sample entries still show stock photos instead of the real objects.*

## What it does

For visitors:

- Exhibitions and objects with pictures, audio, video and longer texts, and a full-text search
- A QR scanner that finds the object in front of you
- German, English, French, Spanish, Italian, Dutch and Polish, with the German original beside a translation
- Text-to-speech, display settings for easier reading, and a personal list of remembered objects

For curators:

- An editor for exhibitions, objects, uploads and translations, with drafts that only logged-in people see
- Optional machine translation through LibreTranslate
- [QR labels to print](docs/qr-labels.md)

## Try it

You need Node.js 22.13 or newer, npm 9 or newer, and Docker with Compose.

**1. Get the code and choose two secrets.**

```bash
git clone https://github.com/MGRAFF2006/museum-rodenberg.git
cd museum-rodenberg
npm ci
cp .env.example .env
```

In `.env`, set `ADMIN_PASSWORD` to a strong password and `CONVEX_WRITE_SECRET` to a different random value.

**2. Start the database and create its admin key.**

```bash
docker compose up -d convex-backend
docker compose exec convex-backend ./generate_admin_key.sh
```

Create `.env.local` with the key it prints:

```bash
CONVEX_SELF_HOSTED_URL=http://127.0.0.1:3210
CONVEX_SELF_HOSTED_ADMIN_KEY=paste-the-key-here
```

**3. Load the sample collection and start the app.** Do this only with a fresh local database, because it writes the collection.

```bash
npm run convex:push
grep '^CONVEX_WRITE_SECRET=' .env | cut -d= -f2- | tr -d '\n' | npx convex env set CONVEX_WRITE_SECRET
node scripts/migrate-to-convex.mjs
npm run dev:full
```

Open <http://localhost:5173>. [Content seeding](docs/content-seeding.md) explains each step, and [local Compose](docs/local-compose.md) the full stack with `npm run dev:docker`.

## Status

The app is in active development. [Open work](docs/roadmap.md) lists what waits for photos, texts or decisions from the museum. Merging to `main` deploys nothing; a rollout is a separate, deliberate step.

Before you host it, read [logins, content writes and drafts](docs/security.md) and [backups](docs/backups.md).

## Development

```bash
npm run typecheck
npm test -- --run
npm run test:node
npm run build
```

React and TypeScript in the browser, [Convex](https://www.convex.dev) for the content, Express for the production server and uploads. [docs/checks.md](docs/checks.md) describes the automated checks.

| Path | Contents |
| --- | --- |
| `src/` | Visitor pages, curator area and seed content |
| `convex/` | Database schema and queries |
| `server/` | Production server and upload API |
| `scripts/` | Development, seeding, backup and translation tools |

## License

[GNU General Public License, version 2](LICENSE)
