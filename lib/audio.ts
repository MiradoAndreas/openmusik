import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, rm, writeFile, readFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { zipSync } from "fflate";
const run = promisify(execFile);

export async function renderAudio(
  bytes: Uint8Array,
  mode: "wav" | "mp3" | "2" | "4" | "6" | "midi",
  edit?: { take: Uint8Array; from: number; to: number; extend: boolean },
  drums?: Uint8Array,
) {
  const cwd = await mkdtemp(join(tmpdir(), "openmusik-"));
  const path = (name: string) => join(cwd, name);
  try {
    await writeFile(path("source.mp3"), bytes);
    if (mode === "2" || mode === "4" || mode === "6" || mode === "midi") {
      await run(
        process.env.DEMUCS_PYTHON || join(process.cwd(), ".venv/bin/python"),
        [
          mode === "midi"
            ? join(process.cwd(), "scripts/transcribe.py")
            : join(process.cwd(), "scripts/separate.py"),
          mode,
        ],
        { cwd, timeout: 900000 },
      );
      if (mode === "midi") return await readFile(path("notes.mid"));
      const files: Record<string, Uint8Array> = {};
      for (const name of await readdir(cwd))
        if (name.endsWith(".wav")) files[name] = await readFile(path(name));
      if (Object.keys(files).length !== Number(mode))
        throw Error("Separation incomplete");
      return zipSync(files, { level: 0 });
    }
    const args = [
      "-nostdin",
      "-loglevel",
      "error",
      "-protocol_whitelist",
      "file",
      "-format_whitelist",
      "mp3,wav,ogg,flac,matroska,webm,mov,mp4,m4a,3gp,3g2,mj2,aac",
      "-i",
      "source.mp3",
    ];
    if (drums) {
      await writeFile(path("drums.mp3"), drums);
      args.push(
        "-i",
        "drums.mp3",
        "-filter_complex",
        "[1:a]aloop=loop=-1:size=30000000[beat];[0:a][beat]amix=inputs=2:duration=first:weights=1 0.72:normalize=0,alimiter=limit=0.95:latency=1[out]",
        "-map",
        "[out]",
      );
    } else if (edit) {
      await writeFile(path("take.mp3"), edit.take);
      const { from, to, extend } = edit;
      const parts = extend
        ? ["[0:a]anull", "[1:a]anull"]
        : [
            ...(from > 0 ? ["[0:a]atrim=end=" + from] : []),
            "[1:a]atrim=end=" + (to - from),
            "[0:a]atrim=start=" + to,
          ];
      const graph =
        parts.map((v, i) => v + ",asetpts=PTS-STARTPTS[p" + i + "]").join(";") +
        ";" +
        parts.map((_, i) => "[p" + i + "]").join("") +
        "concat=n=" +
        parts.length +
        ":v=0:a=1[out]";
      args.push("-i", "take.mp3", "-filter_complex", graph, "-map", "[out]");
    }
    const file = "out." + mode;
    await run(
      "ffmpeg",
      [
        ...args,
        "-vn",
        "-t",
        "600",
        "-ac",
        "2",
        "-ar",
        "48000",
        ...(mode === "wav"
          ? ["-c:a", "pcm_s24le"]
          : ["-c:a", "libmp3lame", "-b:a", "320k"]),
        file,
      ],
      { cwd, timeout: 90000 },
    );
    return new Uint8Array(await readFile(path(file)));
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}

export async function analyze(
  bytes: Uint8Array,
  cover: boolean | "drums" = false,
) {
  const cwd = await mkdtemp(join(tmpdir(), "openmusik-analysis-"));
  try {
    const input = join(cwd, "input.mp3");
    await writeFile(input, bytes);
    const { stdout } = await run(
      process.env.DEMUCS_PYTHON || join(process.cwd(), ".venv/bin/python"),
      [
        join(process.cwd(), "scripts/analyze.py"),
        cover === "drums" ? "drums" : cover ? "cover" : "info",
        input,
      ],
      { cwd, timeout: 90000 },
    );
    const info = JSON.parse(stdout);
    return {
      seconds: info.seconds,
      peaks: info.peaks,
      description:
        cover === "drums"
          ? "Beatbox drums · " + info.tempo + " BPM"
          : info.tempo + " BPM, " + info.key,
      cover: cover ? await readFile(join(cwd, "cover.mp3")) : undefined,
    };
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}
