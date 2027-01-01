import { it, expect } from "vitest";
import { renderAudio } from "./audio";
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
