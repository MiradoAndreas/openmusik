import { credit, debit } from "@/lib/ledger";
import { price, drumTempo } from "@/lib/music";
import { renderAudio } from "@/lib/audio";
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
  maxDuration: 900,
  // Replaying a generation may incur a second provider charge.
  retry: { maxAttempts: 1 },
  run: async (
    body: SongRequest & { orgId: string; name: string },
    { signal, ctx },
  ) => {
    if (!body?.orgId || !body.name || !isSongRequest(body))
      throw new Error("Invalid song request.");

    const storage = songStorage();
    let drums: Uint8Array | undefined;
    let tempo: string | undefined;
    if (body.drumId) {
      const [loop] =
        await database()`select prompt from songs where owner_id=${body.orgId} and id::text=${body.drumId} and not trashed and instrumental`;
      tempo = loop && drumTempo(loop.prompt);
      if (!tempo) throw Error("Drum loop unavailable");
      drums = await (
        await storage.get(body.drumId, null)
      ).Body?.transformToByteArray();
      if (!drums?.length) throw Error("Missing drums");
    }
    const edit = body.edit;
    const source = edit
      ? (
          await database()`select * from songs where owner_id=${body.orgId} and id::text=${edit.id} and not trashed`
        )[0]
      : undefined;
    if (
      edit &&
      (!source ||
        (edit.extend
          ? source.seconds + body.seconds > 600
          : edit.to > source.seconds))
    )
      throw Error("Invalid edit");
    const original = source
      ? await (await storage.get(source.id, null)).Body?.transformToByteArray()
      : undefined;
    if (edit && !original) throw Error("Source unavailable");
    const total = price(body.seconds, body.pair);
    if (!(await debit(body.orgId, ctx.run.id, total))) {
      metadata.set("songError", "Insufficient credits or duplicate run.");
      throw new Error("Debit refused");
    }
    let remaining = total;
    let saving = false;
    try {
      const takes = body.pair ? 2 : 1;
      let last;
      for (let i = 1; i <= takes; i++) {
        if (
          (
            await database()`select 1 from stopped_runs where org_id=${body.orgId} and run_id=${ctx.run.id}`
          ).length
        )
          throw Error("Stopped");
        saving = false;
        metadata.set("step", "Composing take " + i + " of " + takes);
        const { audio } = await generateSpeech({
          model,
          text:
            body.prompt.trim() +
            (tempo
              ? "\nStart on beat one at " +
                tempo +
                " BPM. Leave out percussion."
              : ""),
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
        remaining -= price(body.seconds);
        const bytes = drums
          ? await renderAudio(audio.uint8Array, "mp3", undefined, drums)
          : edit && original
            ? await renderAudio(original, "mp3", {
                ...edit,
                take: audio.uint8Array,
              })
            : audio.uint8Array;
        await storage.put(id, bytes);
        const { orgId, name, seconds, instrumental } = body;
        last = await saveSong({
          id,
          orgId,
          name: body.pair ? name + " · Take " + i : name,
          seconds: source
            ? source.seconds + (edit?.extend ? seconds : 0)
            : seconds,
          family: source?.family ?? source?.id,
          workspace: source?.workspace,
          instrumental,
          prompt: body.prompt,
        });
      }
      return last!;
    } catch (error) {
      if (remaining)
        await credit(body.orgId, "refund:" + ctx.run.id, remaining);
      const message =
        error instanceof Error && error.message === "Stopped"
          ? "Generation stopped."
          : saving
            ? "Could not save your song. Check your library before retrying."
            : generationError(error);
      metadata.set("songError", message);
      throw new Error(message);
    }
  },
});
