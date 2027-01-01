import { teamCredits } from "@/lib/team";
import { price } from "@/lib/music";
import { listSongs } from "@/lib/song-db";
import { auth } from "@clerk/nextjs/server";
import { tasks } from "@trigger.dev/sdk";
import type { createSong } from "@/src/trigger/create-song";
import { isSongRequest } from "@/lib/music";

function failure(error: string, status: number) {
  return Response.json({ error }, { status });
}

export async function GET() {
  const { userId, orgId } = await auth();
  if (!userId) return failure("Sign in to view songs.", 401);
  if (!orgId) return failure("Choose an organization.", 403);
  try {
    return Response.json(await listSongs(orgId), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return failure("Could not load saved songs.", 503);
  }
}

export async function POST(request: Request) {
  const { userId, orgId } = await auth();
  if (!userId) return failure("Sign in to create a song.", 401);
  if (!orgId) return failure("Choose an organization.", 403);

  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return failure("Send a JSON song description.", 415);
  const body = await request.json().catch(() => null);
  if (!isSongRequest(body))
    return failure(
      "Check your description, duration and instrumental setting.",
      400,
    );

  try {
    const credits = await teamCredits(orgId);
    if (credits === null || credits < price(body.seconds, body.pair))
      return failure(
        "A Team plan with sufficient credits is required. See Billing.",
        402,
      );
    const { id, publicAccessToken } = await tasks.trigger<typeof createSong>(
      "create-song",
      {
        orgId,
        pair: body.pair,
        edit: body.edit,
        drumId: body.drumId,
        name:
          ("title" in body &&
            typeof body.title === "string" &&
            body.title.trim().slice(0, 200)) ||
          body.prompt.trim().split("\n")[0].slice(0, 52),
        prompt: body.prompt.trim(),
        seconds: body.seconds,
        instrumental: body.instrumental,
      },
    );
    return Response.json(
      { id, publicAccessToken },
      { status: 202, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return failure("Could not start song generation. Check Trigger.dev.", 503);
  }
}
