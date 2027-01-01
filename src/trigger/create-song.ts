import { database, saveSong } from "@/lib/song-db";
import { songStorage } from "@/lib/song-storage";
import { task, metadata } from "@trigger.dev/sdk";
import { generateSpeech } from "ai";
import { isSongRequest, model, type SongRequest } from "@/lib/music";

function generationError(error: unknown) {
  const status =
    error instanceof Error && "statusCode" in error
      ? error.statusCode
      : undefined;
  if (status === 429)
    return "Gateway rate limit reached. Wait a moment before trying again.";
  if (status === 402)
    return "Insufficient AI Gateway credits. Check your remaining balance.";
  if (
    status === 401 ||
    status === 403 ||
    (error instanceof Error &&
      /authentication|api key|oidc/i.test(error.message))
  )
    return "Check the server’s AI Gateway credentials and model access.";
  if (status === 400 || status === 422)
    return "The model rejected this request. Try a different description or shorter lyrics.";
  return "Generation failed. Check Gateway usage before retrying.";
}

export const createSong = task({
  id: "create-song",
  maxDuration: 300,
  // Replaying a generation may incur a second provider charge.
  retry: { maxAttempts: 1 },
  run: async (body: SongRequest & { userId: string; name: string }, { signal }) => {
    if (!body?.userId || !body.name || !isSongRequest(body)) throw new Error("Invalid song request.");
    await database()`SELECT 1`;
    const storage = songStorage();
    let saving = false;
    try {
      const { audio } = await generateSpeech({
        model,
        text: body.prompt.trim(),
        maxRetries: 0,
        abortSignal: signal,
        providerOptions: {
          elevenlabs: {
            musicLengthMs: body.seconds * 1000,
            forceInstrumental: body.instrumental,
          },
        },
      });
      saving = true;
      const id = crypto.randomUUID();
      if (!audio.uint8Array.length) throw new Error("Empty audio");
      await storage.put(id, audio.uint8Array);
      const { userId, name, seconds, instrumental } = body;
      return await saveSong({ id, userId, name, seconds, instrumental });
    } catch (error) {
      const message = saving
        ? "Could not save your song. Check your library before retrying."
        : generationError(error);
      metadata.set("songError", message);
      throw new Error(message);
    }
  },
});
