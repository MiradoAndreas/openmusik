# OpenMusik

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
Realtime. The worker uploads the MP3 to the private Railway songs bucket,
then records its UUID, Clerk organization, name, duration and instrumental flag in
Postgres. Trigger returns the final take metadata. Custom lyrics are included
in the prompt sent to Trigger and the model.

Signed-in users can reopen Create or Library to retrieve their songs.
`GET /api/songs` lists the current organization’s tracks and `GET /api/songs/[id]`
streams the matching private MP3 with byte-range support. Object keys use
`songs/<uuid>.mp3`. No expiring URL is stored.

### Railway and Trigger.dev configuration

Set these server-only variables on both the app and the worker. Copy the
seven values from the ignored `.env.local` to Trigger.dev before deploying.
Local development shares production storage. Use the public TCP proxy URL
for local and Trigger, and the private Postgres hostname on Railway.

- `DATABASE_URL` uses the restricted `openmusik_songs` login.
- `DATABASE_CA_BASE64` is the database's PEM root certificate encoded in base64.
  Update it if the Railway database CA rotates.
- `S3_BUCKET`, `S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY_ID` and
  `S3_SECRET_ACCESS_KEY` come from Railway bucket credentials.

The schema in `db/songs.sql` has already been applied. For a new database,
create the login first, then run the SQL as the database owner.
Deploy the app and worker together since the task payload and result changed.

## Team billing

Enable mandatory organizations in Clerk and configure the monthly organization
plan with slug `team` at $30. Organization selection and billing are configured
on OpenMusik development. The server checks the subscription on balance reads
and generation requests. The first such request in each active paid period
grants 30,000 shared credits. Unused credits carry over but spending requires
an active subscription. Periods without a request are not backfilled.

The worker debits 3 credits per second per take ($0.0025/s plus 20%).
Set `pair: true` for two sequential generations with individual saves.
A caught error refunds takes that have not produced audio. Terminated workers
may require manual reconciliation by Trigger run ID. Browser disconnects do
not stop execution. Prompt text including custom lyrics is shared with the team.
The songs.owner_id column stores Clerk organization IDs. Legacy personal tracks
are inaccessible. Run the optional concurrency test against a test database with
`TEST_LEDGER=1 node --env-file=.env.local node_modules/vitest/vitest.mjs run lib/ledger.test.ts`.
