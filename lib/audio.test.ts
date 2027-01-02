import { it, expect } from "vitest";
import { analyze, renderAudio } from "./audio";
import { execFileSync } from "node:child_process";
it.runIf(process.env.TEST_AUDIO === "1")(
  "splices a selection, extends, and exports stereo PCM",
  async () => {
    const clip = execFileSync("ffmpeg", [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "anullsrc=r=48000:cl=stereo",
      "-t",
      "3",
      "-f",
      "mp3",
      "pipe:1",
    ]);
    const take = await renderAudio(clip, "mp3");
    for (const extend of [false, true]) {
      const track = await renderAudio(take, "mp3", {
        extend,
        from: 1,
        to: 2,
        take,
      });
      const wav = await renderAudio(track, "wav");
      expect(Math.round(wav.length / 288000)).toBe(extend ? 6 : 3);
    }
  },
);

it.runIf(process.env.TEST_AUDIO === "1")(
  "renders beatbox hits and repeats them over a silent take",
  async () => {
    const fixture = (expr: string) =>
      execFileSync("ffmpeg", [
        "-v",
        "error",
        "-f",
        "lavfi",
        "-i",
        "aevalsrc=" + expr + ":d=4",
        "-f",
        "mp3",
        "pipe:1",
      ]);
    const silence = await renderAudio(fixture("0"), "mp3");
    await expect(analyze(silence, "drums")).rejects.toThrow();
    const hits = await renderAudio(
      fixture("sin(2*PI*110*t)*lt(mod(t\\,0.5)\\,0.07)"),
      "mp3",
    );
    const loop = await analyze(hits, "drums");
    expect(loop.description).toBe("Beatbox drums · 120 BPM");
    expect(loop.cover?.length).toBeGreaterThan(0);
    const short = await analyze(
      await renderAudio(fixture("sin(2*PI*110*t)*lt(t\\,0.07)"), "mp3"),
      "drums",
    );
    const mix = await renderAudio(silence, "mp3", undefined, short.cover);
    const wav = await renderAudio(mix, "wav");
    expect(Math.round(wav.length / 288000)).toBe(4);
    expect(wav.slice(-288000).some((v) => v !== 0)).toBe(true);
  },
  15000,
);

it.runIf(process.env.TEST_STUDIO === "1")(
  "renders four aligned Demucs tracks and transcribes a reference tone with Basic Pitch",
  async () => {
    const { unzipSync } = await import("fflate");
    const { createRequire } = await import("node:module");
    const { parseMidiFile }: typeof import("@dawcore/midi") = createRequire(
      import.meta.url,
    )("@dawcore/midi");
    const source = execFileSync("ffmpeg", [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:duration=5",
      "-ac",
      "2",
      "-f",
      "mp3",
      "pipe:1",
    ]);
    const stems = unzipSync(await renderAudio(source, "4"));
    expect(Object.keys(stems).sort()).toEqual([
      "Bass.wav",
      "Drums.wav",
      "Other.wav",
      "Vocals.wav",
    ]);
    const sizes = Object.values(stems).map((wav) => wav.length);
    expect(new Set(sizes).size).toBe(1);
    expect(sizes[0]).toBeGreaterThan(400000);
    const midi = await renderAudio(source, "midi");
    const parsed = parseMidiFile(new Uint8Array(midi).buffer);
    expect(parsed.tracks.some((track) => track.notes.length > 0)).toBe(true);
  },
  180000,
);
