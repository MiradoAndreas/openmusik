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

The schema in `db/songs.sql` and `db/projects.sql` has already been applied. For a new database,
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

## Studio development

Install FFmpeg on both the Next.js server and Trigger.dev worker. The web
server also needs Python 3.11 and the separator model. On Linux CPU use

```sh
uv venv .venv --python 3.11
uv pip install --python .venv/bin/python -r scripts/requirements.txt
uv pip install --python .venv/bin/python --no-deps basic-pitch==0.4.0
.venv/bin/python -c 'from demucs.pretrained import get_model; get_model("htdemucs_6s")'
```

Set DEMUCS_PYTHON for an alternate virtual environment. Include the scripts
directory in your server image. Run the worker from the current checkout with
the environment file and restart older dev workers before testing. The production
worker build includes FFmpeg for drum mixing, Extend and Replace. Separation is CPU-intensive
and synchronous, with temporary local files. Use a long-running server with
enough memory for decoded audio, model weights and the returned ZIP.

### Beatbox drums

In Create, choose Import audio → Beatbox drums. Record a steady pattern or
upload a clip, then choose Generate drums. Preview the synthesized loop in
Create and enter a song description. Remove detaches the loop without deleting
it. Choose Use drum loop in the library to attach it again.

The renderer estimates a pulse and maps distinct attacks to kick, snare or
hi-hat. The worker requests a backing track at that tempo and mixes the loop
into each take. The provider may drift from the requested tempo. Run
`TEST_AUDIO=1 npm test` to exercise the renderer and mixer locally.

### Design coverage

Frame Z0Inw in OpenMusik.pen maps the import and preview controls to the
Suno creation and playback flow below. This change covers percussion only.
Voice cloning and full-song style transfer are outside the beatbox workflow.


The implementation map is frame dusPl in OpenMusik.pen. Public Mobbin
references describe the surrounding Suno flows, not each individual editor.
See [creation and playback](https://mobbin.com/explore/flows/3e982415-d814-4251-946e-2c6c502a75da),
[browse](https://mobbin.com/screens/0975dbab-db13-4b7a-a788-4ffa1eb956dc),
[profile](https://mobbin.com/screens/609c2ee8-97c6-4fe1-9694-458d29aa6180)
and [sign-in](https://mobbin.com/explore/flows/7add9a4e-d1cd-4374-a856-9f2e6c057f64).

| Screens | Shared implementation |
| --- | --- |
| 01 IT2WO, 02 DNFNb, 03 YNhY1, Team Create XqrYn | Composer with presets, instrumental mode, custom lyrics and paired takes |
| 04 TcTpN, 05 siEr1, 06 FrOmE | File and microphone input, permission check, lyrics editing, AI writing, prompt settings |
| 07 G4V0Sj, 08 O98Gd | Realtime progress, stop before next take, retry or edit |
| 09 vUgD9, Team Library dopL8 | Shared search, sorting, filters, favorites, playback, reuse, download |
| 10 LoaIJ, 11 s0cgA8, 12 qq2ha | Inline Studio, waveform, selection, text-generated replacement/extension, version copies |
| 13 gD1fH, 14 AEEyr | Two or six stems, mute/solo, ZIP, WAV and MP3 exports |
| 15 QAR09, Team Access bsXkd | Revocable link, download preference, organization and billing controls |
| 16 x9haua, 17 l81bbk, 18 Dva43 | Workspace pins and moves, 30-day trash, persistent player across navigation |

Settings are prompt instructions. Imported inspiration uses estimated BPM and
key. Cover renders a local piano interpretation of prominent pitches. Studio
edits use a newly generated clip and FFmpeg splicing without audio conditioning.
Section markers use approximate spacing. The six-channel mix splits vocal
center and sides and combines piano and remaining accompaniment. Export
transcodes the stored MP3. Disabling downloads hides the download action and
rejects download requests, but cannot prevent capture of streamed audio.
Trash expires after 30 days and the daily task removes up to 500 expired
objects per run. The lyrics editor meters GPT-4.1 mini from token usage with
the same 20% markup rounded up to whole credits, reserving 12 per request.

Run all tests including FFmpeg and database integration with
`TEST_AUDIO=1 TEST_LEDGER=1 node --env-file=.env.local node_modules/vitest/vitest.mjs run`.

### Studio workspace

Open /studio to resume the latest project. Choose New Project for a blank
arrangement or Open in Studio to start from a saved song.
Use Add new track to load local audio or MIDI, or pick a saved song from
Library to layer it into the arrangement. Set the project name for the WAV
filename. Select a clip header and seek inside it to split. Drag the header
to move the clip or its edges to trim. Echo affects the master mix.
Wait for Saved before leaving. Studio stores arrangement edits in Railway
Postgres for the active Clerk organization. Imported audio (up to 30 MB per
file) lives in the private Railway bucket. MIDI notes are stored in the
project. Library tracks reference the original songs and require those songs
to remain available. Stale writes are rejected if another tab saves first.
Run `TEST_PROJECTS=1 node --env-file=.env.local node_modules/vitest/vitest.mjs run app/api/projects/route.test.ts`
to check both storage services.

The [Suno creation and playback reference](https://mobbin.com/explore/flows/3e982415-d814-4251-946e-2c6c502a75da)
and the supplied Suno Studio screenshot inform OpenMusik.pen → Studio MVP →
jFOhe. The top transport, left track column and timeline map to
components/arrangement.tsx. Studio hides site navigation and pauses the
global player. The Library menu replaces a permanent side panel.

AI actions are intentionally absent. The existing Demucs and Basic Pitch
server handlers remain available for other workflows. Install Basic Pitch
separately as shown above for ONNX inference without TensorFlow.
Run `TEST_AUDIO=1 TEST_STUDIO=1 npm test` after caching the Demucs model.
Recording, video, automation and tempo warping are omitted because this
editor only supports importing and arranging existing clips. Billing and preview
controls from Suno are specific to its subscription workflow.

The project title opens the menu in OpenMusik.pen frame x8742D. New Project
opens the searchable song picker in PRTyx. Both use the supplied Suno
references and the [Suno browsing screen](https://mobbin.com/screens/0975dbab-db13-4b7a-a788-4ffa1eb956dc).
Open Project maps to frame iwth6 in components/studio-projects.tsx.
Open and Duplicate retain tracks, mixer values, timing and echo across
sessions. Switching projects starts fresh undo history. Share Project
is omitted until external access permissions are defined. Model labels, comments
and vote counts are absent because the song library does not supply them.
