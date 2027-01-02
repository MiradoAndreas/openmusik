import { auth } from "@clerk/nextjs/server";
import { database } from "@/lib/song-db";

export async function GET() {
  const { orgId } = await auth();
  if (!orgId) return new Response(null, { status: 403 });
  const rows =
    await database()`SELECT id, revision, document FROM studio_projects WHERE owner_id=${orgId} ORDER BY updated_at DESC`;
  return Response.json(
    {
      orgId,
      projects: rows.map(({ id, revision, document }) => ({
        ...document,
        id,
        revision,
      })),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function PUT(request: Request) {
  const { orgId } = await auth();
  if (!orgId || request.headers.get("x-organization") !== orgId)
    return new Response(null, { status: 403 });
  if (Number(request.headers.get("content-length")) > 5_000_000)
    return new Response(null, { status: 413 });
  const { id, revision, name, tracks, musicalTime, echo } =
    (await request.json().catch(() => null)) ?? {};
  if (
    typeof id !== "string" ||
    !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id) ||
    !Number.isSafeInteger(revision) ||
    revision < 0 ||
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 500 ||
    !Array.isArray(tracks) ||
    !tracks.every(
      (track) =>
        Array.isArray(track?.clips) &&
        track.clips.every(
          (clip: { src?: unknown; midiNotes?: unknown }) =>
            clip &&
            (clip.src === undefined
              ? Array.isArray(clip.midiNotes)
              : typeof clip.src === "string" &&
                /^\/api\/(songs\/|projects\/audio\?id=)[a-f0-9-]{36}$/.test(
                  clip.src,
                )),
        ),
    )
  )
    return new Response(null, { status: 400 });
  const sql = database();
  const document = sql.json({ name, tracks, musicalTime, echo: !!echo });
  const [saved] =
    revision === 0
      ? await sql`INSERT INTO studio_projects(owner_id,id,document) VALUES(${orgId},${id},${document}) ON CONFLICT DO NOTHING RETURNING revision`
      : await sql`UPDATE studio_projects SET document=${document},revision=revision+1,updated_at=now() WHERE owner_id=${orgId} AND id=${id} AND revision=${revision} RETURNING revision`;
  return saved ? Response.json(saved) : new Response(null, { status: 409 });
}
