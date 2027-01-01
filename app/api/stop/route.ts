import { auth } from "@clerk/nextjs/server";
import { database } from "@/lib/song-db";
export async function POST(req: Request) {
  const { orgId } = await auth();
  const { id } = await req.json();
  if (!orgId || typeof id !== "string" || !/^run_[a-z0-9]{10,60}$/i.test(id))
    return new Response(null, { status: 400 });
  await database()`insert into stopped_runs(org_id,run_id) values(${orgId},${id}) on conflict do nothing`;
  return new Response(null, { status: 204 });
}
