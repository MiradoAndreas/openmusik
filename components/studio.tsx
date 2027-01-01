"use client";
import { ScrollArea } from "./ui/scroll-area";

import { DurationSelect } from "./music-select";
import { Choices, SongCard, ToolDialog } from "./tool-dialog";
import { useState, useRef, useEffect } from "react";
import { unzipSync } from "fflate";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { durations, price } from "@/lib/music";
import type { SavedSong } from "./saved-songs";
import { SongProgress, type SongRun } from "./song-progress";

function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function StemWave({ url }: { url: string }) {
  const [bars, setBars] = useState<number[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    async function decode() {
      const data = await (
        await fetch(url, { signal: controller.signal })
      ).arrayBuffer();
      const buffer = await new OfflineAudioContext(1, 1, 12000).decodeAudioData(
        data,
      );
      if (controller.signal.aborted) return;
      const channel = buffer.getChannelData(0);
      const stride = Math.ceil(channel.length / 480);
      setBars(
        Array.from({ length: 480 }, (_, i) => {
          let peak = 0;
          for (
            let j = i * stride;
            j < Math.min(channel.length, (i + 1) * stride);
            j += 8
          )
            peak = Math.max(peak, Math.abs(channel[j]));
          return Math.sqrt(peak) * 100;
        }),
      );
    }
    decode().catch(() => {});
    return () => controller.abort();
  }, [url]);
  return (
    <div className="stem-wave" aria-hidden>
      {bars.map((height, i) => (
        <i key={i} style={{ height: height + "%" }} />
      ))}
    </div>
  );
}
const trackOrder = [
  "Lead vocal",
  "Backing vocals",
  "Drums",
  "Bass",
  "Guitar",
  "Keys and synths",
];
type Track = { name: string; url: string; mute: boolean; solo: boolean };
function Mixer({ archive }: { archive: Blob }) {
  const [tracks, set] = useState<Track[]>([]);
  const audio = useRef<(HTMLAudioElement | null)[]>([]);
  useEffect(() => {
    let closed = false;
    const urls: string[] = [];
    archive.arrayBuffer().then((data) => {
      if (closed) return;
      set(
        Object.entries(unzipSync(new Uint8Array(data)))
          .map(([name, bytes]) => {
            const url = URL.createObjectURL(
              new Blob([new Uint8Array(bytes)], { type: "audio/wav" }),
            );
            urls.push(url);
            return {
              name: name.replace(".wav", ""),
              url,
              mute: false,
              solo: false,
            };
          })
          .sort(
            (a, b) => trackOrder.indexOf(a.name) - trackOrder.indexOf(b.name),
          ),
      );
    });
    return () => {
      closed = true;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [archive]);
  return (
    <div className="grid gap-2">
      <div>
        <Button
          onClick={() =>
            audio.current.forEach((a) => {
              if (a) {
                a.currentTime = 0;
                void a.play();
              }
            })
          }
        >
          Play mix
        </Button>
        <Button
          variant="secondary"
          onClick={() => audio.current.forEach((a) => a?.pause())}
        >
          Pause
        </Button>
      </div>
      {tracks.map((t, i) => (
        <div key={t.url} className="stem-row">
          <div className="grid gap-2 min-w-0">
            <a className="truncate" href={t.url} download={t.name + ".wav"}>
              {t.name}
            </a>
            <input
              type="range"
              className="w-full min-w-0"
              min={0}
              max={1}
              step={0.01}
              defaultValue={1}
              aria-label={t.name + " volume"}
              onChange={(e) => {
                const a = audio.current[i];
                if (a) a.volume = Number(e.target.value);
              }}
            />
          </div>
          <audio
            ref={(a) => {
              audio.current[i] = a;
            }}
            preload="auto"
            muted={t.mute || (tracks.some((x) => x.solo) && !t.solo)}
            src={t.url}
          />
          {(["mute", "solo"] as const).map((k) => (
            <Button
              key={k}
              aria-label={k + " " + t.name}
              aria-pressed={t[k]}
              variant={t[k] ? "default" : "secondary"}
              onClick={() =>
                set(tracks.map((x) => (x === t ? { ...x, [k]: !x[k] } : x)))
              }
            >
              {k === "mute" ? "M" : "S"}
            </Button>
          ))}
          <StemWave url={t.url} />
        </div>
      ))}
    </div>
  );
}

export function Studio({
  song,
  versions,
  selector,
  share,
  refresh,
}: {
  song: SavedSong;
  versions: SavedSong[];
  selector: React.ReactNode;
  share: React.ReactNode;
  refresh: () => void;
}) {
  const [from, start] = useState(0),
    [to, end] = useState(Math.min(15, song.seconds));
  const [extend, mode] = useState(
      () => new URL(location.href).searchParams.get("extend") === song.id,
    ),
    [length, duration] = useState(15);
  const [format, pickFormat] = useState("wav");
  const [stems, pickStems] = useState("6");
  const [editing, showEditor] = useState(false);
  const [prompt, describe] = useState("");
  const [archive, save] = useState<Blob>();
  const [job, setJob] = useState<SongRun>();
  const [busy, wait] = useState(false),
    [error, report] = useState("");
  const [peaks, setPeaks] = useState<number[]>([]);
  const [info, setInfo] = useState("");
  useEffect(() => {
    const c = new AbortController();
    fetch("/api/studio?mode=info&id=" + song.id, {
      method: "POST",
      signal: c.signal,
    })
      .then((r) => r.json())
      .then((d) => {
        setInfo(d.description);
        setPeaks(d.peaks ?? []);
      })
      .catch(() => {});
    return () => c.abort();
  }, [song.id]);
  const labels = Array.from(
    song.prompt.matchAll(/\[([^\]\n]{1,32})\]/g),
    (match) => match[1],
  ).slice(0, Math.min(12, song.seconds));
  const sections = labels.length
    ? labels
    : Array.from(
        { length: Math.ceil(song.seconds / 15) },
        (_, i) => "Section " + (i + 1),
      );
  const player = useRef<HTMLAudioElement>(null);
  const seconds = extend ? length : durations.find((d) => d >= to - from);
  async function action(kind: string, id = song.id) {
    wait(true);
    report("");
    try {
      const r = await fetch("/api/studio?mode=" + kind + "&id=" + id, {
        method: "POST",
      });
      if (!r.ok) throw Error();
      if (kind === "restore") refresh();
      else if (kind === "2" || kind === "6") save(await r.blob());
      else download(await r.blob(), song.name + "." + kind);
    } catch {
      report("Audio processing failed. Check FFmpeg and the stem worker.");
    } finally {
      wait(false);
    }
  }
  async function generate() {
    showEditor(false);
    wait(true);
    report("");
    try {
      const r = await fetch("/api/songs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: song.name + " · " + (extend ? "Extension" : "Replacement"),
          prompt: [song.prompt.slice(0, 900), prompt].join("\n"),
          seconds,
          pair: true,
          instrumental: song.instrumental,
          edit: { id: song.id, from, to, extend },
        }),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error);
      setJob(data);
    } catch (e) {
      report(String(e));
      wait(false);
    }
  }
  return (
    <fieldset disabled={busy} className="studio-editor grid gap-4 min-w-0">
      <header>
        <div className="min-w-0">
          {selector}
          <small>
            Studio / Version{" "}
            {versions.length - versions.findIndex((v) => v.id === song.id)} ·
            Saved
          </small>
        </div>
        <div className="row flex-wrap">
          {" "}
          <ToolDialog title="Version history" label="History">
            {versions.map((v, i) => (
              <header key={v.id}>
                <SongCard song={v} subtitle={"V" + (versions.length - i)} />
                <audio
                  controls
                  preload="none"
                  className="w-28"
                  src={"/api/songs/" + v.id}
                />
                {v.id === song.id ? (
                  "Current"
                ) : (
                  <Button
                    disabled={busy}
                    onClick={() => action("restore", v.id)}
                  >
                    Restore as copy
                  </Button>
                )}
              </header>
            ))}
          </ToolDialog>
          <ToolDialog title="Stem separation" label="Stems">
            <SongCard song={song} subtitle="Studio" />
            <Choices
              items={{
                "2": "Vocals and instrumental",
                "6": "Separate all six tracks",
              }}
              value={stems}
              onChange={pickStems}
            />
            <small>
              Six tracks estimate lead and backing from stereo position. Keys
              include other instruments.
            </small>
            <Button disabled={busy} onClick={() => action(stems)}>
              {busy ? "Separating…" : "Separate stems"}
            </Button>
            {archive && <p>Stems ready in the mixer.</p>}
            {error && <p role="alert">{error}</p>}
          </ToolDialog>
          {share}
          <ToolDialog title="Export">
            <SongCard song={song} subtitle="Studio" />
            <Choices
              items={{
                wav: "WAV · 24-bit, 48 kHz",
                mp3: "MP3 · 320 kbps",
                ...(archive ? { zip: "Stems · ZIP archive" } : {}),
              }}
              value={format}
              onChange={pickFormat}
            />
            <small>
              {song.name}.{format}
            </small>
            <Button
              disabled={busy}
              onClick={() =>
                format === "zip" && archive
                  ? download(archive, song.name + ".zip")
                  : action(format)
              }
            >
              Download {format.toUpperCase()}
            </Button>
            {error && <p role="alert">{error}</p>}
          </ToolDialog>
        </div>
      </header>
      <small>
        {info && "Estimated " + info + " · "}
        {song.seconds}s · {versions.length}{" "}
        {versions.length === 1 ? "version" : "versions"}
      </small>
      <audio
        controls
        ref={player}
        src={"/api/songs/" + song.id}
        className="w-full"
        onTimeUpdate={(e) => {
          if (!extend && e.currentTarget.currentTime >= to)
            e.currentTarget.pause();
        }}
      />
      <div className="relative h-20 rounded-lg bg-zinc-800 overflow-hidden flex items-center gap-px">
        {peaks.map((v, i) => (
          <span
            key={i}
            className="flex-1 bg-orange-100/70"
            style={{ height: v + "%" }}
          />
        ))}
        <div
          className="absolute inset-y-0 bg-orange-500/60"
          style={{
            left: (from / song.seconds) * 100 + "%",
            width: ((to - from) / song.seconds) * 100 + "%",
          }}
        />
      </div>
      <div className="flex justify-between">
        {Array.from({ length: 6 }, (_, i) =>
          Math.floor((song.seconds * i) / 5),
        ).map((v, i) => (
          <small key={i}>
            {Math.floor(v / 60)}:{String(v % 60).padStart(2, "0")}
          </small>
        ))}
      </div>
      <ScrollArea orientation="horizontal">
        <div className="flex gap-1 pb-2">
          {sections.map((name, i) => (
            <Button
              key={i}
              variant="secondary"
              onClick={() => {
                mode(false);
                start(Math.floor((song.seconds * i) / sections.length));
                end(Math.floor((song.seconds * (i + 1)) / sections.length));
              }}
            >
              {name}
            </Button>
          ))}
        </div>
      </ScrollArea>
      {archive && <Mixer key={archive.size} archive={archive} />}
      {labels.length > 0 && (
        <small>
          Section boundaries are evenly spaced estimates. Adjust the selection
          to match the recording.
        </small>
      )}
      <div className="flex gap-3 flex-wrap">
        <Button
          variant={extend ? "secondary" : "default"}
          onClick={() => {
            mode(false);
            showEditor(true);
          }}
        >
          Replace section
        </Button>
        <Button
          variant={extend ? "default" : "secondary"}
          onClick={() => {
            mode(true);
            showEditor(true);
          }}
        >
          Extend
        </Button>
        <ToolDialog
          title={extend ? "Extend" : "Replace section"}
          label={null}
          open={editing}
          onOpenChange={showEditor}
        >
          <div className="grid gap-4">
            {!extend && (
              <>
                <strong>
                  {from}s – {to}s
                </strong>
                <div className="stem-wave">
                  {peaks
                    .slice(
                      Math.floor((from / song.seconds) * peaks.length),
                      Math.ceil((to / song.seconds) * peaks.length),
                    )
                    .map((height, i) => (
                      <i key={i} style={{ height: height + "%" }} />
                    ))}
                </div>
              </>
            )}
            {extend ? (
              <DurationSelect
                label="Extension duration"
                seconds={length}
                onChange={duration}
                disabled={busy}
              />
            ) : (
              <>
                <label>
                  From {from}s
                  <Input
                    type="range"
                    min={0}
                    max={to - 1}
                    value={from}
                    onChange={(e) => start(+e.target.value)}
                  />
                </label>
                <label>
                  To {to}s
                  <Input
                    type="range"
                    min={from + 1}
                    max={song.seconds}
                    value={to}
                    onChange={(e) => end(+e.target.value)}
                  />
                </label>
                <Button
                  variant="secondary"
                  onClick={() => {
                    if (player.current) {
                      player.current.currentTime = from;
                      void player.current.play();
                    }
                  }}
                >
                  Preview
                </Button>
              </>
            )}
          </div>
          <Textarea
            placeholder="Describe the change"
            value={prompt}
            onChange={(e) => describe(e.target.value)}
            maxLength={1000}
          />
          <small>
            New audio follows the text prompt. Your original stays in history.
          </small>
          <Button
            disabled={
              !seconds ||
              !prompt.trim() ||
              (extend && song.seconds + length > 600)
            }
            onClick={generate}
          >
            Generate takes{" "}
            {seconds
              ? "· " + price(seconds, true) + " credits"
              : "· Select up to 180 seconds"}
          </Button>
        </ToolDialog>
      </div>
      {job ? (
        <SongProgress
          job={job}
          finish={(result) => {
            setJob(undefined);
            wait(false);
            refresh();
            window.dispatchEvent(new Event("songs-changed"));
            if (typeof result === "string") report(result);
          }}
        />
      ) : (
        busy && <span>Processing audio…</span>
      )}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}
