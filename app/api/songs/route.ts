import { listSongs } from "@/lib/song-db";
import { auth } from "@clerk/nextjs/server";
import { tasks } from "@trigger.dev/sdk";
import type { createSong } from "@/src/trigger/create-song";
import { isSongRequest } from "@/lib/music";

function failure(error: string, status: number) {
  return Response.json({ error }, { status });
}

export async function GET() {
  const { userId } = await auth();
  if (!userId) return failure("Sign in to view songs.", 401);
  try {
    return Response.json(await listSongs(userId), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return failure("Could not load saved songs.", 503);
  }
}

export async function POST(request: Request) {
  const { userId } = await auth();
  if (!userId) return failure("Sign in to create a song.", 401);

  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return failure("Send a JSON song description.", 415);
  const body = await request.json().catch(() => null);
  if (!isSongRequest(body))
    return failure(
      "Check your description, duration and instrumental setting.",
      400,
    );

  try {
    const { id, publicAccessToken } = await tasks.trigger<typeof createSong>(
      "create-song",
      {
        userId,
        name: ("title" in body && typeof body.title === "string" && body.title.trim().slice(0, 200))
          || body.prompt.trim().split("\n")[0].slice(0, 52),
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
