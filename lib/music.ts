export const durations = [15, 30, 60, 120, 180];
export const model = "elevenlabs/music-v2.5";
export const promptLimit = 2000;

export type SongRequest = {
  prompt: string;
  seconds: number;
  instrumental: boolean;
};

export function isSongRequest(value: unknown): value is SongRequest {
  if (!value || typeof value !== "object") return false;
  const song = value as Partial<SongRequest>;
  return (
    typeof song.prompt === "string" &&
    song.prompt.trim().length > 0 &&
    song.prompt.length <= promptLimit &&
    typeof song.seconds === "number" &&
    durations.includes(song.seconds) &&
    typeof song.instrumental === "boolean"
  );
}
