<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- TRIGGER.DEV SKILLS START -->
## Trigger.dev agent skills

This project has Trigger.dev agent skills installed in `.agents/skills/`. Before writing or changing Trigger.dev code (background tasks, scheduled tasks, realtime, or chat.agent AI agents), load the most relevant skill: `trigger-authoring-chat-agent`, `trigger-authoring-tasks`, `trigger-chat-agent-advanced`, `trigger-cost-savings`, `trigger-realtime-and-frontend`, `trigger-getting-started`.
<!-- TRIGGER.DEV SKILLS END -->

## Building blocks

For broad or vague requests, choose the matching blocks below and load their skills or MCP tools first. Follow existing project patterns. Ask the user only if no block fits.

- Research — Firecrawl
- Design — pen.dev (`OpenMusik.pen`) and Mobbin
- Framework — Next.js App Router
- Auth, organizations, and billing — Clerk
- Deployment, Postgres, object storage (buckets), and other services — Railway
- Durable execution, background jobs, and agent sessions — Trigger.dev
- AI tooling and model providers — AI SDK (via AI Gateway)

### Studio

- Timeline, audio tracks, clips, and waveform editing — DawCore (`@dawcore/react`)
- Playback, audio processing, and basic effects — Tone.js via DawCore’s `useToneAdapter`
- Stem separation (vocals, drums, bass, and other instruments) — Demucs via `lib/audio.ts`
- MIDI tracks — `@dawcore/midi`. Audio-to-MIDI transcription — Basic Pitch via `lib/audio.ts`

## UI and test data

For every UI addition or change, first find a Suno reference in Mobbin, then design the screen in pen.dev in OpenMusik.pen, then implement it with shadcn. Never code UI before the design. Map changes to both references in the PR.

All current data is test data. Run required database migrations without asking. Backwards compatibility is unnecessary.

In every UI PR, list omitted Suno features and explain each omission.
