import { auth } from "@clerk/nextjs/server";
import { database } from "@/lib/song-db";
export async function GET() {
  const { orgId } = await auth();
  if (!orgId) return new Response(null, { status: 403 });
  const sql = database();
  await sql`insert into workspaces(org_id,name) values(${orgId},'My Workspace') on conflict do nothing`;
  return Response.json(
    await sql`select w.name,w.pinned,greatest(w.edited,max(s.created_at)) as edited,count(s.id)::int as count from workspaces w left join songs s on s.owner_id=w.org_id and s.workspace=w.name and not trashed where w.org_id=${orgId} group by w.org_id,w.name order by pinned desc,edited desc`,
  );
}
export async function POST(req: Request) {
  const { orgId } = await auth();
  if (!orgId) return new Response(null, { status: 403 });
  const data = await req.json();
  const name = typeof data?.name === "string" ? data.name.trim() : "";
  if (!name || name.length > 64) return new Response(null, { status: 400 });
  await database()`insert into workspaces(org_id,name,pinned) values(${orgId},${name},${!!data.pinned}) on conflict(org_id,name) do update set pinned=excluded.pinned,edited=now()`;
  return GET();
}
