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
