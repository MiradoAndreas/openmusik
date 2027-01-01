"use client";
import { useEffect } from "react";
import type { SavedSong } from "./saved-songs";
import { useRealtimeRun } from "@trigger.dev/react-hooks";
import type { createSong } from "@/src/trigger/create-song";
export type SongRun = { id: string; publicAccessToken: string };

export function SongProgress({
  job,
  finish,
}: {
  job: SongRun;
  finish: (result: SavedSong | string) => void;
}) {
  const { run, error } = useRealtimeRun<typeof createSong>(job.id, {
    accessToken: job.publicAccessToken,
    onComplete(completed) {
      if (completed.status !== "COMPLETED" || !completed.output?.id) {
        const message = completed.metadata?.songError;
        finish(
          typeof message === "string"
            ? message
            : "Generation failed. Check Gateway usage before retrying.",
        );
        return;
      }
      finish(completed.output as SavedSong);
    },
  });

  useEffect(() => {
    if (error)
      finish(
        "Lost connection to Trigger.dev. Your song may still be generating.",
      );
  }, [error, finish]);

  return run?.status === "EXECUTING"
    ? String(run.metadata?.step ?? "Composing your song.")
    : "Waiting for your song.";
}
