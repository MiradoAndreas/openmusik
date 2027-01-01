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
  run: async (body: SongRequest, { signal }) => {
    if (!isSongRequest(body)) throw new Error("Invalid song request.");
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
      const mp3 = audio.base64;
      // Leave room for JSON framing within Trigger.dev's 10 MB output limit.
      if (!mp3 || mp3.length > 9_999_900) {
        throw new Error("Invalid song output size.");
      }
      return { mp3 };
    } catch (error) {
      const message = generationError(error);
      metadata.set("songError", message);
      throw new Error(message);
    }
  },
});
