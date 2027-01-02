import { auth } from "@clerk/nextjs/server";
import { database, saveSong } from "@/lib/song-db";
import { songStorage } from "@/lib/song-storage";
import { analyze, renderAudio } from "@/lib/audio";
export const maxDuration = 900;
export async function POST(req: Request) {
  const { orgId } = await auth();
  if (!orgId) return new Response(null, { status: 403 });
  const url = new URL(req.url);
  const mode = url.searchParams.get("mode");
  const id = url.searchParams.get("id");
  const storage = songStorage();
  try {
    if (mode === "import") {
      if (
        !req.headers.get("content-length") ||
        Number(req.headers.get("content-length")) > 30_000_000
      )
        return new Response(null, { status: 413 });
      const audio = await renderAudio(
        new Uint8Array(await req.arrayBuffer()),
        "mp3",
      );
      const key = crypto.randomUUID();
      const drums = url.searchParams.has("drums");
      const analysis = await analyze(
        audio,
        drums ? "drums" : url.searchParams.has("cover"),
      );
      await storage.put(key, analysis.cover ?? audio);
      return Response.json(
        await saveSong({
          orgId,
          id: key,
          name:
            (url.searchParams.get("name")?.slice(0, 120) || "Recording") +
            (drums ? " · Drums" : analysis.cover ? " · Piano cover" : ""),
          prompt: analysis.description,
          seconds: Math.max(
            1,
            Math.round(analysis.seconds ?? audio.length / 40000),
          ),
          instrumental: drums,
        }),
      );
    }
    const [song] =
      await database()`select * from songs where owner_id=${orgId} and id::text=${id} and not trashed`;
    if (!song) return new Response(null, { status: 404 });
    const audio = await (
      await storage.get(song.id, null)
    ).Body?.transformToByteArray();
    if (!audio) throw Error();
    if (mode === "info") return Response.json(await analyze(audio));
    if (mode === "restore") {
      const key = crypto.randomUUID();
      await storage.put(key, audio);
      return Response.json(
        await saveSong({
          prompt: song.prompt,
          workspace: song.workspace,
          seconds: song.seconds,
          instrumental: song.instrumental,
          orgId,
          id: key,
          family: song.family || song.id,
          name: song.name + " · Restored",
        }),
      );
    }
    if (
      mode !== "wav" &&
      mode !== "mp3" &&
      mode !== "2" &&
      mode !== "4" &&
      mode !== "6" &&
      mode !== "midi"
    )
      return new Response(null, { status: 400 });
    const result = await renderAudio(audio, mode);
    return new Response(new Blob([new Uint8Array(result)]), {
      headers: {
        "Content-Type":
          mode === "wav"
            ? "audio/wav"
            : mode === "mp3"
              ? "audio/mpeg"
              : mode === "midi"
                ? "audio/midi"
                : "application/zip",
      },
    });
  } catch {
    return new Response(null, { status: 422 });
  }
}
