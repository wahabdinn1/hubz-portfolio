# hubz-portfolio

Personal portfolio and public API legal portal for **Wahabdin Sangadji**, published at [wahabdinn.my.id](https://wahabdinn.my.id).

- **Repository:** [github.com/wahabdinn1/hubz-portfolio](https://github.com/wahabdinn1/hubz-portfolio)
- **Live domain:** `https://wahabdinn.my.id`
- **Contact:** `wahabdinn@gmail.com`

## Stack & Design

- **Framework:** Next.js 16 (App Router, `output: "export"` static frontend) + Cloudflare Worker (`src/worker.ts`) + React 19 + TypeScript
- **Styling & UI:** Tailwind CSS v4, custom Neobrutalism components (`cva`, `cn`), `lucide-react`, custom GitHub SVG icon
- **Typography:** `Archivo` (variable display & body) and `JetBrains Mono` (OAuth scope codes & ticket IDs)
- **Accessibility & polish:** `prefers-reduced-motion` support, pause/play control and hover/focus pause on the marquee, explicit `:focus-visible` and `:active` states, single-row desktop footer, responsive mobile cards for platform specs

## Routes & Client i18n

Every public route exports static English HTML by default (`<html lang="en">`) so crawlers and developer-portal reviewers (TikTok, Google/YouTube, Meta) read full English content without JavaScript. Visitors can toggle between **EN** and **ID** in place from the header via `I18nProvider` (`localStorage`-persisted, zero duplicate `/id/*` URLs).

| Route | Exported file | Purpose |
| --- | --- | --- |
| `/` | `out/index.html` | Portfolio overview, selected work (`Hubz Publisher`, `Hubz Video`), platform API table, roles, and stack |
| `/works` | `out/works.html` | Works index listing production projects (`Hubz Publisher`, `Hubz Video`) |
| `/works/hubz-publisher` | `out/works/hubz-publisher.html` | Product specification, 4-step workflow, OAuth scopes, and local security architecture |
| `/terms` | `out/terms.html` | Terms of Service for `wahabdinn.my.id` and `Hubz Publisher` |
| `/privacy` | `out/privacy.html` | Privacy Policy for `wahabdinn.my.id` and `Hubz Publisher` |
| `/oauth/tiktok/callback` | `out/oauth/tiktok/callback.html` | Static OAuth relay forwarding TikTok authorization codes to local `Hubz Publisher` |
| `/bug-sheets` | `out/bug-sheets.html` | Private `noindex` bug-triage viewer backed by `/api/bug-sheets` and `/api/auth/*` Worker endpoints |
| `/404` | `out/404.html` | Custom static 404 page |

Legacy `/apps/hubz-publisher` permanently redirects (`301`) to `/works/hubz-publisher` via `public/_redirects`. `public/hubz-publisher-icon.png` (1024x1024) is hosted for external developer portal app icon URLs.

## Bug Sheets Worker API (`/api/*`)

- `GET /api/auth/login`: redirects to Google OAuth 2.0 with PKCE `S256` and `access_type=offline`.
- `GET /api/auth/callback`: verifies OAuth state, checks `ALLOWED_EMAILS`, and stores a 24-hour AES-GCM encrypted `HttpOnly` cookie (`bug_sheets_session`).
- `POST /api/auth/logout`: revokes the Google token best-effort and clears the session cookie.
- `POST /api/bug-sheets`: validates the session cookie and `ALLOWED_EMAILS`, refreshes expired 1-hour Google access tokens transparently, reads `BUG_SHEET_ID` and `BUG_SHEET_TAB` (or optional post-login browser overrides), and serves the 2-minute silent auto-refresh dashboard.

## Local Development & Verification

```bash
pnpm install
pnpm dev
```

`pnpm dev` runs the Next.js static frontend only. To test `/bug-sheets` and `/api/*` locally, add your Worker secrets to a gitignored `.dev.vars` file (matching the Cloudflare Secrets below), set the local redirect URI in Google Cloud Console if needed, and run:

```bash
pnpm build
pnpm exec wrangler dev
```

Run checks before pushing or deploying:

```bash
pnpm lint
pnpm build
pnpm test
pnpm exec wrangler deploy --dry-run
```

## Deploy to Cloudflare

Zero `NEXT_PUBLIC_*` build variables are required; all OAuth and spreadsheet credentials live on the Worker.

1. Configure Google Cloud Console OAuth Client with Authorized redirect URI `https://wahabdinn.my.id/api/auth/callback`.
2. Configure `wrangler.jsonc` (`main: "src/worker.ts"`, `assets.directory: "./out"`, `assets.run_worker_first: ["/api/*"]`).
3. Add encrypted runtime **Secrets** on the `hubz-portfolio` Worker in Cloudflare (`Settings > Variables and Secrets`):
   - `BUG_SHEET_ID` and `BUG_SHEET_TAB`
   - `ALLOWED_EMAILS` (comma-separated allowed Google accounts)
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `SESSION_SECRET` (32-byte random secret for AES-GCM `HttpOnly` 24h session cookies)
4. Optional zero-trust gate: if enabling Cloudflare Access (Self-hosted), scope hostnames specifically to path `/bug-sheets` and path `/api/bug-sheets` on `wahabdinn.my.id` so the public portfolio remains open.
5. Deploy via Cloudflare Git integration (`pnpm build`) or directly:
```bash
pnpm build
npx wrangler deploy
```

## Developer Portal URLs (TikTok / Google / Meta)

- **App Name:** `Hubz Publisher`
- **Website URL:** `https://wahabdinn.my.id/works/hubz-publisher`
- **App Icon URL:** `https://wahabdinn.my.id/hubz-publisher-icon.png`
- **TikTok OAuth Redirect URI:** `https://wahabdinn.my.id/oauth/tiktok/callback`
- **Terms of Service URL:** `https://wahabdinn.my.id/terms`
- **Privacy Policy URL:** `https://wahabdinn.my.id/privacy`
- **TikTok Domain Verification:** Add the `TXT` record issued by TikTok for Developers directly in Cloudflare DNS for `wahabdinn.my.id`.
