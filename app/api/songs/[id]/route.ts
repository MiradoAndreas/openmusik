import { auth } from "@clerk/nextjs/server";
import { database, ownsSong } from "@/lib/song-db";
import { songStorage } from "@/lib/song-storage";

export async function GET(
  request: Request,
  context: RouteContext<"/api/songs/[id]">,
) {
  const { userId, orgId } = await auth();
  if (!userId) return new Response(null, { status: 401 });
  if (!orgId) return new Response(null, { status: 403 });
  const { id } = await context.params;
  if (
    !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id) ||
    !(await ownsSong(orgId, id))
  )
    return new Response(null, { status: 404 });

  const range = request.headers.get("range");
  if (range && !/^bytes=(?:\d+-\d*|-\d+)$/.test(range))
    return new Response(null, { status: 416 });
  try {
    const audio = await songStorage().get(id, range);
    const headers = new Headers({
      "Content-Type": "audio/mpeg",
      "Cache-Control": "private, no-store",
      "Accept-Ranges": "bytes",
    });
    if (audio.ContentRange) headers.set("Content-Range", audio.ContentRange);
    if (audio.ContentLength != null)
      headers.set("Content-Length", String(audio.ContentLength));
    return new Response(audio.Body?.transformToWebStream(), {
      headers,
      status: audio.ContentRange ? 206 : 200,
    });
  } catch (error) {
    const status = (error as { $metadata?: { httpStatusCode?: number } })
      .$metadata?.httpStatusCode;
    return new Response(null, {
      status: status === 416 || status === 404 ? status : 502,
    });
  }
}

export async function PATCH(
  request: Request,
  context: RouteContext<"/api/songs/[id]">,
) {
  const { orgId } = await auth();
  if (!orgId) return new Response(null, { status: 403 });
  const { id } = await context.params;
  const data = await request.json().catch(() => null);
  const name =
    typeof data?.name === "string"
      ? data.name.trim().slice(0, 200) || null
      : null;
  const favorite = typeof data?.favorite === "boolean" ? data.favorite : null;
  const trashed = typeof data?.trashed === "boolean" ? data.trashed : null;
  if (!name && favorite === null && trashed === null)
    return new Response(null, { status: 400 });
  const rows =
    await database()`UPDATE songs SET name=coalesce(${name},name),favorite=coalesce(${favorite},favorite),trashed=coalesce(${trashed},trashed) WHERE owner_id=${orgId} AND id::text=${id} RETURNING id`;
  return new Response(null, { status: rows.length ? 204 : 404 });
}
