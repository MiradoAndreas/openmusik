"use client";
import { Slider } from "./ui/slider";
import { NameDialog, ToolDialog } from "./tool-dialog";
import { Plus, Undo2, Upload, SlidersHorizontal } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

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
  writing,
  write,
  lyrics,
  save,
  prompt,
}: {
  writing: boolean;
  write: (
    change: (text: string) => void,
    report: (message: string) => void,
  ) => Promise<void>;
  lyrics: string;
  save: (text: string) => void;
  prompt: string;
}) {
  const editor = useRef<HTMLTextAreaElement>(null);
  const [addingSection, setAddingSection] = useState(false);
  const [past, history] = useState<string[]>([]);
  const [message, report] = useState("");
  function change(text: string) {
    history([...past.slice(-29), lyrics]);
    save(text);
  }
  function addSection(name: string) {
    const next =
      lyrics.trimEnd() + (lyrics.trim() ? "\n\n" : "") + "[" + name + "]\n";
    if (next.length > 2000) {
      report("This section would exceed 2,000 characters.");
      return;
    }
    change(next);
    report("");
    requestAnimationFrame(() => {
      const field = editor.current;
      if (!field) return;
      field.focus();
      field.setSelectionRange(next.length, next.length);
      field.scrollTop = field.scrollHeight;
    });
  }
  return (
    <fieldset disabled={writing} className="grid min-w-0 gap-3">
      <div className="flex items-center gap-2 overflow-x-auto">
        {["Verse", "Chorus", "Bridge"].map((name) => (
          <Button
            key={name}
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => addSection(name)}
          >
            {name}
          </Button>
        ))}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => setAddingSection(true)}
        >
          <Plus /> Section
        </Button>
      </div>
      {addingSection && (
        <NameDialog
          title="Section name"
          initialName=""
          action="Add section"
          onSave={addSection}
          onClose={() => setAddingSection(false)}
        />
      )}
      <textarea
        ref={editor}
        className="lyrics-input"
        aria-label="Lyrics"
        placeholder="Enter original lyrics"
        maxLength={2000}
        value={lyrics}
        onChange={(e) => change(e.target.value)}
      />
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-muted-foreground tabular-nums">
          {lyrics.length} / 2,000
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={!past.length}
          onClick={() => {
            save(past[past.length - 1]);
            history(past.slice(0, -1));
          }}
        >
          <Undo2 /> Undo
        </Button>
      </div>
      <Button
        type="button"
        disabled={!prompt.trim() && !lyrics.trim()}
        onClick={() => write(change, report)}
      >
        {writing ? "Writing…" : lyrics ? "Rewrite" : "Write with AI"} · up to 12
        credits
      </Button>
      {message && <p role="status">{message}</p>}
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
  const [mode, select] = useState("Beatbox drums");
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
          (mode === "Beatbox drums"
            ? "&drums=1"
            : mode === "Cover"
              ? "&cover=1"
              : "") +
          "&name=" +
          encodeURIComponent(file instanceof File ? file.name : "Recording"),
        { method: "POST", body: file },
      );
      if (!r.ok) throw Error();
      const song = await r.json();
      done(mode, song.id, song.prompt);
      if (mode === "Beatbox drums") {
        show(false);
        report("");
        return;
      }
      report(
        "Saved in your library. " +
          (mode === "Extend"
            ? "Open Studio to extend the recording."
            : "Your piano cover is ready."),
      );
    } catch {
      report(
        mode === "Beatbox drums"
          ? "Try a clearer beat with distinct hits under 30 MB."
          : "Unable to import. Use audio under 30 MB.",
      );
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
          items={["Beatbox drums", "Extend", "Cover"]}
          value={mode}
          choose={select}
        />
        {mode === "Beatbox drums" && (
          <small>
            Beatbox a short, steady rhythm. Turn your hits into a kick, snare
            and hi-hat loop for your song.
          </small>
        )}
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
          {busy
            ? "Importing…"
            : mode === "Beatbox drums"
              ? "Generate drums"
              : "Add audio"}
        </Button>
        {message}
      </div>
    </ToolDialog>
  );
}
