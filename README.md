# OpenMusic

Next.js App Router starter with TypeScript and ESLint. Tested with Node.js 24.

Run `npm ci` and `npm run dev`, then open http://localhost:3000.
Edit `app/page.tsx` to update the homepage.

Run `npm run lint` and `npm run typecheck` for static checks.
Run `npm run build` followed by `npm start` for production.

## Song generation

Set `TRIGGER_SECRET_KEY` (development) and `AI_GATEWAY_API_KEY` in
`.env.local`. Run `npm run dev` and `npx trigger.dev@latest dev --env-file .env.local`
in separate terminals, then open `/create`. For production, set the production
Trigger key on the Next.js server and the Gateway key in the Trigger.dev
worker environment. Deploy the worker separately with `npx trigger.dev@latest deploy`.

`POST /api/songs` accepts JSON with a nonempty `prompt` (up to 2,000
characters), `instrumental` (boolean), and `seconds` (15, 30, 60, 120,
or 180). It returns HTTP 202 with the run ID and a run-scoped read token,
or a JSON error. The browser subscribes to `create-song` via Trigger.dev
Realtime and turns its base64 output into a playable MP3. Prompts and
audio are part of the Trigger.dev run record. The 10 MB output limit
allows about 7.5 MB of raw MP3 data. Custom lyrics are part
of the prompt, so exact wording is not guaranteed. Download results
before leaving the page.

Each submit sends one Eleven Music v2.5 request with SDK retries disabled.
The displayed estimate uses $0.0025 per second. Check current Gateway
pricing and available credits before generating. Stopping the browser
subscription leaves the task running and does not prevent billing. Protect the deployment or add user
authentication and usage limits before public release. The route uses
the project's shared Gateway allowance and has no per-user quota.
