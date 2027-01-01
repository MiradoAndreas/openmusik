export const durations = [15, 30, 60, 120, 180];
export const model = "elevenlabs/music-v2.5";
export const promptLimit = 2000;

export type SongRequest = {
  drumId?: string;
  edit?: { id: string; from: number; to: number; extend: boolean };
  pair?: boolean;
  prompt: string;
  seconds: number;
  instrumental: boolean;
};

export function isSongRequest(value: unknown): value is SongRequest {
  if (!value || typeof value !== "object") return false;
  const song = value as Partial<SongRequest>;
  return (
    (song.drumId === undefined ||
      (!song.edit &&
        typeof song.drumId === "string" &&
        /^[a-f0-9-]{36}$/.test(song.drumId))) &&
    (song.edit === undefined ||
      (!!song.edit &&
        typeof song.edit.id === "string" &&
        typeof song.edit.extend === "boolean" &&
        Number.isInteger(song.edit.from) &&
        Number.isInteger(song.edit.to) &&
        song.edit.from >= 0 &&
        song.edit.to > song.edit.from &&
        song.edit.to <= 600 &&
        (song.edit.extend ||
          song.edit.to - song.edit.from <= (song.seconds ?? 0)))) &&
    (song.pair === undefined || typeof song.pair === "boolean") &&
    typeof song.prompt === "string" &&
    song.prompt.trim().length > 0 &&
    song.prompt.length <= promptLimit &&
    typeof song.seconds === "number" &&
    durations.includes(song.seconds) &&
    typeof song.instrumental === "boolean"
  );
}

// $0.0025 per second × 1.20 × 1,000 credits per dollar.
export function price(seconds: number, pair = false) {
  return seconds * 3 * (pair ? 2 : 1);
}

export function drumTempo(prompt: string) {
  return /^Beatbox drums · (\d{2,3}) BPM$/.exec(prompt)?.[1];
}
