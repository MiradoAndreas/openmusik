import { auth } from "@clerk/nextjs/server";
import { database, ownsSong } from "@/lib/song-db";
import { streamSong } from "@/lib/stream";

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

  return streamSong(request, id);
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
  const workspace = typeof data?.workspace === "string" ? data.workspace : null;
  const share = typeof data?.share === "boolean" ? data.share : null;
  const downloads =
    typeof data?.downloads === "boolean" ? data.downloads : null;
  if (
    !workspace &&
    share === null &&
    downloads === null &&
    !name &&
    favorite === null &&
    trashed === null
  )
    return new Response(null, { status: 400 });
  const rows = await database()`UPDATE songs SET
    workspace=coalesce((select name from workspaces where org_id=${orgId} and name=${workspace}),workspace),
    share_key=case when ${trashed}::boolean or ${share}::boolean=false then null when ${share}::boolean then coalesce(share_key,gen_random_uuid()) else share_key end,
    downloads=coalesce(${downloads},downloads),
    removed_at=case when ${trashed}::boolean then coalesce(removed_at,now()) when ${trashed}::boolean=false then null else removed_at end,
    name=coalesce(${name},name),favorite=coalesce(${favorite},favorite),trashed=coalesce(${trashed},trashed) WHERE owner_id=${orgId} AND id::text=${id} AND (removed_at IS NULL OR removed_at>now()-interval '30 days') RETURNING id`;
  return new Response(null, { status: rows.length ? 204 : 404 });
}
