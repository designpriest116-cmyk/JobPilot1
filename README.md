# Base44 App — TanStack Start

A full-stack Base44 app: [TanStack Start](https://tanstack.com/start) (React 19, plain JavaScript) with file-based routes, server functions and server routes, server-rendered and hosted by Base44.

## What is in the starter

| Route | File |
| --- | --- |
| `/` | `src/routes/index.jsx` — a placeholder home page, replaced by the app's own |

## Run locally

```bash
npm ci
base44 login   # one-time per machine
base44 link    # one-time per clone
base44 dev     # local backend + app together
```

## Build and publish

```bash
npm run build         # -> dist/client (assets) + dist/server (the Worker)
base44 deploy --build --git-hash "$(git rev-parse HEAD)"   # or publish from the Base44 builder
```

There is no `index.html`: the HTML document is rendered on the server from `src/routes/__root.jsx`. The build runs through the [Cloudflare Vite plugin](https://developers.cloudflare.com/workers/vite-plugin/), so dev and build both execute server code in `workerd`.

## How the pieces fit

- **Pages** are files in `src/routes/`. A route's `loader` runs on the server for a document request and in the browser for a client navigation; `Route.useLoaderData()` gives the component the resolved data.
- **Server functions** (in `src/lib/server-fns.js`, created with the first one) are RPCs created with `createServerFn`. `src/start.js` runs every one of them through `authMiddleware`, which sends the visitor's token along, so `context.getBase44()` returns a client acting as that visitor and entity access rules apply. `context.getBase44().asServiceRole` bypasses them, so use it only after authenticating the caller (`.middleware([requireUser])`) and checking they may access the records involved: server functions and server routes are public endpoints anyone can call with any input. See **Server Security** in `AGENTS.md`. Call it only in handlers that need Base44: it reads the platform headers, and a handler that never calls it works without them.
- **Secrets** are read in server code with `import { secrets } from "base44:runtime"` → `secrets.get("NAME")`, inside a handler. Never `process.env`.
- **Server routes** (`src/routes/api/*.js`) are raw HTTP endpoints for URLs something other than the app's own code requests (webhooks, downloads, feeds); the app's pages call server functions. `src/start.js` runs every request through `base44RequestMiddleware`, so their `server.handlers` receive the same `context.getBase44()` (`({ request, params, context }) => …`).
- **Server-only code** lives in `*.server.js` files (TanStack refuses to bundle them for the browser).
- **Auth** is resolved client-side after hydration (`useAuth()`); the server is anonymous on a document request, so give per-user pages `ssr: false`.
- **Sign-in and gated pages** are not wired in the starter: `src/components/auth/` holds the pages (login, register, password reset, MCP consent) and a login gate for `src/routes/_authed/`, to add when the app needs them. See **Adding Authentication** in `AGENTS.md`.
- **AI**: TanStack AI is installed and runs on the Base44 AI gateway, with no API key and usage billed to the app's AI credits. `gatewayModel(context.getBase44())` in `src/lib/ai.server.js` builds the adapter; `AGENTS.md` has a streaming chat example (a server function plus `useChat`).
- **Caching**: the platform caches only what a route opts into via `headers()` (`Cache-Control: public, s-maxage=…`). Everything else is served fresh.

## Scheduled job refresh

`base44/functions/refresh-job-catalog` updates the shared job catalogue. In the Base44 editor, create a workflow with a scheduled trigger (every 6 hours) and one step that runs `refresh-job-catalog`. The function declares no schedule itself, because Base44 replaced function automations with workflows. Without the workflow, sources still refresh when a user opens the app or checks for new jobs.

## Web job search

The apply queue searches the web for the role in the user's profile: weekly on Free, daily on Pro, or when the user asks. It uses Base44's `gemini_3_8_flash`, the only model there that can search the web, and each search costs more integration credits than an ordinary AI request. The limits are `webSearches` and `autoSearchDays` in `src/lib/constants.js`.

The AI only suggests links. The server opens each page: missing or closed jobs are dropped, and jobs it cannot check are marked **Not verified** and need the full description before an application can be prepared. Jobs found this way are never emailed without the user's approval.

## Browser extension

`extension/` is a Chrome and Edge extension that fills an employer's application form from an application prepared in JobPilot. The user starts it from the application, clicks the extension's icon on the employer's page, checks the form and submits it. It never submits a form, holds no sign-in, and keeps one application in memory for up to 4 hours.

```bash
npm run build:extension -- https://your-app-address
```

To try it, open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and select `extension/dist`, then reload JobPilot. To offer it to users, zip the contents of `extension/dist` and publish it from a Chrome Web Store developer account. Rebuild it if the app's address changes.

## Before a public launch

- **Privacy policy and terms:** `/privacy` and `/terms` are drafts and say so on the page. Have them reviewed for the countries you serve, then fill in `src/lib/legal.js`.
- **Account deletion:** a user deletes their account in Settings → Account. Their records are removed at once and a request appears on the Admin page. An administrator finishes it in Base44: remove the user, their uploaded files, and their records under **Recently deleted**. AI usage counts and payment records are kept until then.
- **Pilot results:** the Admin page shows activation, weekly use, workflow completion, retention, AI ratings and AI use. They are worked out from records the app already keeps, with no tracking service. A deleted user's activity is no longer counted.
