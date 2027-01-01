import { auth } from "@clerk/nextjs/server";
import { teamCredits } from "@/lib/team";
export async function GET() {
  const { orgId } = await auth();
  if (!orgId) return new Response(null, { status: 403 });
  return Response.json(
    { org: orgId, credits: await teamCredits(orgId) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
