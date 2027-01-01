# OpenMusic

Next.js App Router starter with TypeScript and ESLint. Tested with Node.js 24.

Run `npm ci` and `npm run dev`, then open http://localhost:3000.
Edit `app/page.tsx` to update the homepage.

Run `npm run lint` and `npm run typecheck` for static checks.
Run `npm run build` followed by `npm start` for production.

## Song generation

Run `npm ci`, then configure `AI_GATEWAY_API_KEY` in the server's
`.env.local` or use Vercel OIDC on a linked deployment. Start with
`npm run dev` and open `/create`. Never expose the key in client code.

`POST /api/songs` accepts JSON with a nonempty `prompt` (up to 2,000
characters), `instrumental` (boolean), and `seconds` (15, 30, 60, 120,
or 180). It returns MP3 bytes or a JSON error. Custom lyrics are part
of the prompt, so exact wording is not guaranteed. Download results
before leaving the page.

Each submit sends one Eleven Music v2.5 request with SDK retries disabled.
The displayed estimate uses $0.0025 per second. Check current Gateway
pricing and available credits before generating. Stopping the browser
request may not prevent billing. Protect the deployment or add user
authentication and usage limits before public release. The route uses
the project's shared Gateway allowance and has no per-user quota.
