"use client";
import { ToolDialog } from "./tool-dialog";
import { Upload, SlidersHorizontal } from "lucide-react";
import { useAuth } from "@clerk/nextjs";
import { useState, useRef, useEffect } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
const defaults = { voice: "Auto", style: 75, weird: 35, exclude: "" };
export function Settings({ apply }: { apply: (text: string) => void }) {
  const [open, show] = useState(false);
  const [config, set] = useState(defaults);
  return (
    <ToolDialog
      title="Generation settings"
      label={
        <>
          <SlidersHorizontal /> Settings
        </>
      }
      open={open}
      onOpenChange={show}
    >
      <div className="grid gap-4 p-4 bg-black/20 rounded-xl">
        <label>
          Vocal preference{" "}
          <select
            value={config.voice}
            onChange={(e) => set({ ...config, voice: e.target.value })}
          >
            {["Auto", "Female", "Male"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        {(["style", "weird"] as const).map((k) => (
          <label key={k}>
            {k === "style" ? "Style influence" : "Weirdness"} · {config[k]}%
            <Input
              type="range"
              value={config[k]}
              onChange={(e) => set({ ...config, [k]: +e.target.value })}
            />
          </label>
        ))}
        <Input
          placeholder="Exclude styles"
          maxLength={150}
          value={config.exclude}
          onChange={(e) => set({ ...config, exclude: e.target.value })}
        />
        <small>Applied as instructions in the song description.</small>
        <div className="flex gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              set(defaults);
              apply("");
            }}
          >
            Reset defaults
          </Button>
          <Button
            type="button"
            onClick={() => {
              apply(
                [
                  config.voice === "Auto" ? "" : config.voice + " vocals",
                  "Style influence " + config.style + "%",
                  "Weirdness " + config.weird + "%",
                  config.exclude && "Avoid " + config.exclude,
                ]
                  .filter(Boolean)
                  .join(". "),
              );
              show(false);
            }}
          >
            Apply
          </Button>
        </div>
      </div>
    </ToolDialog>
  );
}
export function Lyrics({
  lyrics,
  save,
  prompt,
}: {
  lyrics: string;
  save: (text: string) => void;
  prompt: string;
}) {
  const { orgId, userId } = useAuth();
  const draftKey = "lyrics:" + orgId + ":" + userId;
  const [past, history] = useState<string[]>([]);
  const [busy, set] = useState(false);
  const [message, report] = useState("");
  function change(text: string) {
    history([...past.slice(-29), lyrics]);
    save(text);
  }
  async function write() {
    set(true);
    try {
      const r = await fetch("/api/lyrics", {
        method: "POST",
        body: JSON.stringify({ prompt: prompt + "\n" + lyrics }),
      });
      if (!r.ok) throw Error();
      const data = await r.json();
      change(data.text);
      report("Draft · " + data.cost + " credits");
      window.dispatchEvent(new Event("songs-changed"));
    } catch {
      report("Could not write lyrics. Check your plan and credits.");
    } finally {
      set(false);
    }
  }
  return (
    <fieldset disabled={busy} className="grid gap-3">
      <b>Lyrics editor</b>
      <Textarea
        required
        className="min-h-36"
        aria-label="Lyrics"
        placeholder="Enter original lyrics"
        maxLength={2000}
        value={lyrics}
        onChange={(e) => change(e.target.value)}
      />
      <small>
        Song structure · {lyrics.match(/\[[^\]\n]+\]/g)?.join(" → ")}
      </small>
      <div className="flex gap-2 flex-wrap">
        <Button
          type="button"
          disabled={!prompt.trim() && !lyrics.trim()}
          onClick={write}
        >
          {busy ? "Writing…" : lyrics ? "Rewrite" : "Write with AI"} · up to 12
          credits
        </Button>
        {["Add section", "Add bridge"].map((t) => (
          <Button
            type="button"
            variant="secondary"
            key={t}
            onClick={() => {
              const title =
                t === "Add bridge"
                  ? "Bridge"
                  : window.prompt("Section name", "Chorus");
              if (title) change(lyrics + "\n[" + title + "]\n");
            }}
          >
            {t}
          </Button>
        ))}
        <Button
          type="button"
          variant="ghost"
          disabled={!past.length}
          onClick={() => {
            save(past[past.length - 1]);
            history(past.slice(0, -1));
          }}
        >
          Undo
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            localStorage.setItem(draftKey, lyrics);
            report("Saved on this device");
          }}
        >
          Save lyrics
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            const v = localStorage.getItem(draftKey);
            if (v) change(v);
            else report("No saved lyrics");
          }}
        >
          Load lyrics
        </Button>
      </div>
      {message}
    </fieldset>
  );
}
export function ImportAudio({
  done,
}: {
  done: (mode: string, id: string, description: string) => void;
}) {
  const [open, show] = useState(false);
  const [file, set] = useState<Blob>();
  const [mode, select] = useState("Inspiration");
  const [allowed, permit] = useState(false);
  const [message, report] = useState("");
  const [busy, wait] = useState(false);
  const [recording, record] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const player = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    if (!open || !file || !player.current) return;
    const url = URL.createObjectURL(file);
    player.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file, open]);
  useEffect(
    () => () => recorder.current?.stream.getTracks().forEach((t) => t.stop()),
    [],
  );
  async function toggle() {
    if (recording) {
      recorder.current?.stop();
      record(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      recorder.current = r;
      r.ondataavailable = (e) => {
        set(e.data);
        permit(false);
      };
      r.onstop = () => stream.getTracks().forEach((t) => t.stop());
      r.start();
      record(true);
    } catch {
      report("Microphone unavailable. Check browser permissions.");
    }
  }
  async function upload() {
    if (!file || !allowed) return;
    wait(true);
    try {
      const r = await fetch(
        "/api/studio?mode=import" +
          (mode === "Cover" ? "&cover=1" : "") +
          "&name=" +
          encodeURIComponent(file instanceof File ? file.name : "Recording"),
        { method: "POST", body: file },
      );
      if (!r.ok) throw Error();
      const song = await r.json();
      done(mode, song.id, song.prompt);
      report(
        "Saved in your library. " +
          (mode === "Extend"
            ? "Open Studio to extend the recording."
            : "Audio characteristics added to your prompt."),
      );
    } catch {
      report("Unable to import. Use audio under 30 MB.");
    } finally {
      wait(false);
    }
  }
  return (
    <ToolDialog
      title="Import audio"
      label={
        <>
          <Upload /> Import audio
        </>
      }
      open={open}
      onOpenChange={(v) => {
        if (!recording && !busy) show(v);
      }}
    >
      <div className="grid gap-3 p-4 rounded-xl bg-white/5">
        <label>
          Upload file
          <Input
            type="file"
            accept="audio/*"
            onChange={(e) => {
              set(e.target.files?.[0]);
              permit(false);
            }}
          />
        </label>
        <Button type="button" variant="secondary" onClick={toggle}>
          {recording ? "Stop recording" : "Record"}
        </Button>
        <audio ref={player} controls hidden={!file} />
        <label>
          Use as{" "}
          <select value={mode} onChange={(e) => select(e.target.value)}>
            {["Inspiration", "Extend", "Cover"].map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        {mode === "Cover" && (
          <small>
            Render a piano cover from the strongest notes in your recording.
          </small>
        )}
        <label>
          <input
            type="checkbox"
            checked={allowed}
            onChange={(e) => permit(e.target.checked)}
          />{" "}
          I have permission to use this audio.
        </label>
        <Button
          type="button"
          disabled={!allowed || !file || busy || recording}
          onClick={upload}
        >
          {busy ? "Importing…" : "Add audio"}
        </Button>
        {message}
      </div>
    </ToolDialog>
  );
}
