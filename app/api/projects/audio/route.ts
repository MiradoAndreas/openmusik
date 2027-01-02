import { database } from "@/lib/song-db";
import { auth } from "@clerk/nextjs/server";
import { songStorage } from "@/lib/song-storage";
import { streamSong } from "@/lib/stream";

export async function POST(request: Request) {
  const { orgId } = await auth();
  if (!orgId || request.headers.get("x-organization") !== orgId)
    return new Response(null, { status: 403 });
  const length = Number(request.headers.get("content-length"));
  if (!(length > 0 && length <= 30_000_000))
    return new Response(null, { status: 413 });
  const id = crypto.randomUUID();
  await database()`INSERT INTO studio_audio(owner_id,id) VALUES(${orgId},${id})`;
  await songStorage(orgId).put(id, new Uint8Array(await request.arrayBuffer()));
  return Response.json({ src: "/api/projects/audio?id=" + id });
}

export async function GET(request: Request) {
  const { orgId } = await auth();
  if (!orgId) return new Response(null, { status: 403 });
  const id = new URL(request.url).searchParams.get("id");
  if (!id || !/^[a-f0-9-]{36}$/.test(id))
    return new Response(null, { status: 404 });
  return streamSong(request, id, orgId);
}

export async function PATCH(request: Request) {
  const { orgId } = await auth();
  if (!orgId || request.headers.get("x-organization") !== orgId)
    return new Response(null, { status: 403 });
  const ids = request.headers.get("x-imports")?.split(",");
  if (
    !ids ||
    ids.length > 100 ||
    !ids.every((id) => /^[a-f0-9-]{36}$/.test(id))
  )
    return new Response(null, { status: 400 });
  const sql = database();
  await sql`UPDATE studio_audio SET expires_at=now()+interval '7 days' WHERE owner_id=${orgId} AND id IN ${sql(ids)} AND NOT deleting`;
  return new Response(null, { status: 204 });
}
