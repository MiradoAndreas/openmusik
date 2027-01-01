"use client";
import { Slider } from "./ui/slider";
import { ToolDialog } from "./tool-dialog";
import { Upload, SlidersHorizontal } from "lucide-react";
import { useAuth } from "@clerk/nextjs";
import { useState, useRef, useEffect } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
function Options({
  items,
  value,
  choose,
}: {
  items: string[];
  value: string;
  choose: (next: string) => void;
}) {
  return (
    <div className="row flex-wrap">
      {items.map((item) => (
        <Button
          key={item}
          type="button"
          variant={value === item ? "default" : "secondary"}
          aria-pressed={value === item}
          onClick={() => choose(item)}
        >
          {item}
        </Button>
      ))}
    </div>
  );
}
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
      <div className="grid gap-6">
        <div>Vocal preference</div>
        <Options
          items={["Auto", "Female", "Male"]}
          value={config.voice}
          choose={(voice) => set({ ...config, voice })}
        />
        {(["style", "weird"] as const).map((k) => (
          <div className="grid gap-3" key={k}>
            <header>
              {k === "style" ? "Style influence" : "Weirdness"}{" "}
              <strong>{config[k]}%</strong>
            </header>
            <Slider
              aria-label={k === "style" ? "Style influence" : "Weirdness"}
              value={[config[k]]}
              onValueChange={([v]) => set({ ...config, [k]: v })}
            />
          </div>
        ))}
        <b>Exclude styles</b>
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
      <div className="lyrics">
        <Textarea
          required
          className="min-h-80"
          aria-label="Lyrics"
          placeholder="Enter original lyrics"
          maxLength={2000}
          value={lyrics}
          onChange={(e) => change(e.target.value)}
        />
        <div className="grid content-start gap-4">
          <b>Song structure</b>
          {lyrics.match(/\[[^\]\n]+\]/g)?.map((part, i) => (
            <span key={i}>{part.slice(1, -1)}</span>
          ))}
          <Button
            type="button"
            variant="secondary"
            onClick={() => change(lyrics + "\n[Bridge]\n")}
          >
            + Add bridge
          </Button>
        </div>
      </div>
      <div className="flex gap-2 flex-wrap">
        <Button
          type="button"
          disabled={!prompt.trim() && !lyrics.trim()}
          onClick={write}
        >
          {busy ? "Writing…" : lyrics ? "Rewrite" : "Write with AI"} · up to 12
          credits
        </Button>
        {["Add section"].map((t) => (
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
      <div className="grid gap-5">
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
        <b>Use as</b>
        <Options
          items={["Inspiration", "Extend", "Cover"]}
          value={mode}
          choose={select}
        />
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
