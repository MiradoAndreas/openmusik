import { auth } from "@clerk/nextjs/server";
import { database } from "@/lib/song-db";

export async function GET(request: Request) {
  const { orgId } = await auth();
  if (!orgId) return new Response(null, { status: 403 });
  const sql = database();
  const headers = { "Cache-Control": "private, no-store" };
  const id = new URL(request.url).searchParams.get("id");
  if (id !== null) {
    if (!projectId.test(id)) return new Response(null, { status: 404 });
    const [row] =
      await sql`SELECT revision, document FROM studio_projects WHERE owner_id=${orgId} AND id=${id}`;
    return row
      ? Response.json(
          { orgId, project: { ...row.document, id, revision: row.revision } },
          { headers },
        )
      : new Response(null, { status: 404 });
  }
  const projects =
    await sql`SELECT id, document->>'name' AS name FROM studio_projects WHERE owner_id=${orgId} ORDER BY updated_at DESC, id LIMIT 100`;
  return Response.json({ orgId, projects }, { headers });
}

const projectId = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
export async function PUT(request: Request) {
  const { orgId } = await auth();
  if (!orgId || request.headers.get("x-organization") !== orgId)
    return new Response(null, { status: 403 });
  const limit = 5_000_000;
  if (Number(request.headers.get("content-length")) > limit)
    return new Response(null, { status: 413 });
  if (!request.body) return new Response(null, { status: 400 });
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0,
    json = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) {
        void reader.cancel().catch(() => {});
        return new Response(null, { status: 413 });
      }
      json += decoder.decode(value, { stream: true });
    }
    json += decoder.decode();
  } catch {
    return new Response(null, { status: 400 });
  }
  let data;
  try {
    data = JSON.parse(json);
  } catch {
    return new Response(null, { status: 400 });
  }
  const { id, revision, name, tracks, musicalTime, echo } = data ?? {};
  if (
    typeof id !== "string" ||
    !projectId.test(id) ||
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
  try {
    const [saved] =
      revision === 0
        ? await sql`INSERT INTO studio_projects(owner_id,id,document) VALUES(${orgId},${id},${document}) ON CONFLICT DO NOTHING RETURNING revision`
        : await sql`UPDATE studio_projects SET document=${document},revision=revision+1,updated_at=now() WHERE owner_id=${orgId} AND id=${id} AND revision=${revision} RETURNING revision`;
    return saved ? Response.json(saved) : new Response(null, { status: 409 });
  } catch (error) {
    if ((error as { code?: string }).code === "23503")
      return new Response(null, { status: 422 });
    throw error;
  }
}
