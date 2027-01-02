"use client";

import { useEffectEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { SavedSong } from "./saved-songs";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "./ui/dropdown-menu";
import { Projects } from "./studio-projects";
import {
  audioTrack,
  type NewTrack,
  type MusicalTime,
} from "@waveform-playlist/core";
import { addMidiTracks, loadMidiTracks } from "@dawcore/midi";
import {
  WaveformViewOptions,
  WaveformTimescale,
  WaveformTracks,
  WaveformGrid,
  WaveformClipHeaders,
  WaveformFades,
  WaveformPlayhead,
  WaveformSelection,
  usePlaybackControls,
  useCurrentTime,
  useIsPlaying,
} from "@dawcore/react";
import {
  WaveformRoot,
  WaveformTrackControls,
  ClipControls,
  useSelectedClipId,
  WebAudioProvider,
  useCreateArrangement,
  useArrangementTracks,
  useArrangementSources,
  ClipInteractionProvider,
  useClipSplitting,
  useEditorControls,
  useUndoRedo,
} from "@dawcore/react/web-audio";
import { darkTheme } from "@dawcore/react/ui";
import { useToneAdapter } from "@dawcore/react/tone-adapter";
import {
  ExportWavButton,
  useDynamicEffects,
  useActiveEffects,
} from "@dawcore/react/tone";
import {
  Play,
  Pause,
  Square,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Scissors,
  Plus,
  Folder,
  AudioLines,
} from "lucide-react";
import { Button } from "./ui/button";

const theme = {
  ...darkTheme,
  waveOutlineColor: "#19191b",
  tracksBackgroundColor: "#19191b",
  timescaleBackgroundColor: "#202023",
  timeColor: "#aaaab3",
  gridMajorLineColor: "#363639",
  gridMinorLineColor: "#262629",
  gridHighlightColor: "transparent",
  backgroundColor: "#1d1d20",
  surfaceColor: "#242427",
  sliderThumbColor: "#fb784d",
  waveFillColor: "#fb9562",
  selectedWaveFillColor: "#ffc399",
  selectedWaveOutlineColor: "#482b23",
  selectedTrackBackground: "#482b23",
  clipHeaderBackgroundColor: "#402b23",
  clipHeaderTextColor: "#ffd5bf",

  playheadColor: "#ff7541",
};
function Clock() {
  const { currentTime: t } = useCurrentTime();
  return (
    <span className="mx-3 font-mono text-sm tabular-nums">
      {Math.floor(t / 60)}:{(t % 60).toFixed(3).padStart(6, "0")}
    </span>
  );
}
function Transport({ report }: { report: (message: string) => void }) {
  const { play, pause, stop } = usePlaybackControls();
  const { isPlaying, isStarting } = useIsPlaying();
  const { undo, redo, zoomIn, zoomOut } = useEditorControls();
  const { canUndo, canRedo } = useUndoRedo();
  const { splitClipAtPlayhead } = useClipSplitting();
  return (
    <>
      <Button
        aria-label={isPlaying ? "Pause" : "Play"}
        disabled={isStarting}
        onClick={() =>
          isPlaying
            ? pause()
            : play().catch(() =>
                report("Playback failed. Check the source audio."),
              )
        }
      >
        {isPlaying ? <Pause /> : <Play />}
      </Button>
      <Button variant="secondary" aria-label="Stop" onClick={() => stop()}>
        <Square />
      </Button>
      <Clock />
      <Button
        variant="ghost"
        onClick={() =>
          report(
            splitClipAtPlayhead()
              ? ""
              : "Select a clip and position the playhead inside it.",
          )
        }
      >
        <Scissors />
        Split
      </Button>
      <Button
        variant="ghost"
        aria-label="Undo"
        disabled={!canUndo}
        onClick={() => undo()}
      >
        <Undo2 />
      </Button>
      <Button
        variant="ghost"
        aria-label="Redo"
        disabled={!canRedo}
        onClick={() => redo()}
      >
        <Redo2 />
      </Button>
      <Button variant="ghost" aria-label="Zoom out" onClick={() => zoomOut()}>
        <ZoomOut />
      </Button>
      <Button variant="ghost" aria-label="Zoom in" onClick={() => zoomIn()}>
        <ZoomIn />
      </Button>
    </>
  );
}

function SelectionTools() {
  const { selectedClipId } = useSelectedClipId();
  return selectedClipId ? (
    <div className="overflow-auto border-t p-2">
      <ClipControls />
    </div>
  ) : null;
}

function libraryTrack(song: SavedSong) {
  return audioTrack({ src: "/api/songs/" + song.id, name: song.name });
}

type Project = {
  id: string;
  revision: number;
  name: string;
  tracks: readonly NewTrack[];
  musicalTime?: MusicalTime;
  echo?: boolean;
};
type Summary = Pick<Project, "id" | "name">;

async function loadProject(id: string, orgId: string): Promise<Project> {
  const response = await fetch("/api/projects?id=" + encodeURIComponent(id));
  if (!response.ok) throw Error();
  const result = await response.json();
  if (result.orgId !== orgId) throw Error();
  return result.project;
}

function newProject(song?: SavedSong): Project {
  return {
    id: crypto.randomUUID(),
    revision: 0,
    name: song?.name ?? "Untitled project",
    tracks: song ? [libraryTrack(song)] : [],
  };
}

export default function Arrangement({
  song,
  songs,
}: {
  song?: SavedSong;
  songs: SavedSong[];
}) {
  const [seed] = useState(song);
  const [session, update] = useState<{
    orgId: string;
    current: Project;
    others: Summary[];
  } | null>(null);
  const [failed, fail] = useState(false);
  const [grid, setGrid] = useState(true);
  useEffect(() => {
    let active = true;
    async function load() {
      const response = await fetch("/api/projects");
      if (!response.ok) throw Error();
      const { orgId, projects }: { orgId: string; projects: Summary[] } =
        await response.json();
      const selected = new URL(location.href).searchParams.get("project");
      const id = selected || (!seed && projects[0]?.id);
      const current = id ? await loadProject(id, orgId) : newProject(seed);
      if (active)
        update({
          orgId,
          current,
          others: projects.filter((p) => p.id !== current.id),
        });
    }
    load().catch(() => {
      if (active) fail(true);
    });
    return () => {
      active = false;
    };
  }, [seed]);
  if (!session)
    return (
      <p role="status">
        {failed
          ? "Could not load projects. Refresh to retry."
          : "Loading projects…"}
      </p>
    );
  return (
    <Editor
      key={session.current.id}
      orgId={session.orgId}
      songs={songs}
      project={session.current}
      others={session.others}
      grid={grid}
      setGrid={setGrid}
      change={(current, others) =>
        update({ orgId: session.orgId, current, others })
      }
    />
  );
}
function Editor({
  orgId,
  project,
  songs,
  others,
  change,
  grid,
  setGrid,
}: {
  orgId: string;
  project: Project;
  songs: SavedSong[];
  others: Summary[];
  change: (current: Project, others: Summary[]) => void;
  grid: boolean;
  setGrid: (value: boolean) => void;
}) {
  const arrangement = useCreateArrangement(() => project.tracks, {
    musicalTime: project.musicalTime,
  });
  const rows = useArrangementTracks(arrangement);
  const { isLoading, failedCount } = useArrangementSources(arrangement);
  const canvas = useRef<HTMLDivElement>(null);
  const [height, resize] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      resize(Math.floor(entry.contentRect.height)),
    );
    observer.observe(canvas.current!);
    return () => observer.disconnect();
  }, []);
  const file = useRef<HTMLInputElement>(null);
  const fx = useDynamicEffects();
  const [echo] = useActiveEffects(fx.effects);
  const restoring = useRef(!!project.echo);
  const adapter = useToneAdapter({ effects: fx.masterEffects });
  const [message, report] = useState("");
  const [name, rename] = useState(project.name);
  const [busy, wait] = useState(false);
  function snapshot(): Project {
    const mixer = arrangement.getMixer();
    return {
      id: project.id,
      revision: revision.current,
      name,
      echo: restoring.current || !!echo,
      musicalTime: arrangement.musicalTime,
      tracks: arrangement
        .getTracks()
        .map((track) => ({ ...track, ...mixer.get(track.id) })),
    };
  }
  const revision = useRef(project.revision);
  const queue = useRef(Promise.resolve(true));
  const [status, setStatus] = useState(project.revision ? "Saved" : "");
  const [importing, setImporting] = useState(false);
  const [switching, switchProject] = useState(false);
  useEffect(() => {
    if (status === "Saved")
      history.replaceState(null, "", "/studio?project=" + project.id);
  }, [status, project.id]);
  const dirty = useRef(!project.revision);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function save(data: Project) {
    clearTimeout(timer.current);
    timer.current = undefined;
    dirty.current = true;
    const task = queue.current.then(async () => {
      setStatus("Saving…");
      try {
        const response = await fetch("/api/projects", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            "x-organization": orgId,
          },
          body: JSON.stringify(
            { ...data, revision: revision.current },
            (key, value) =>
              key === "audioBuffer" || key === "waveformData"
                ? undefined
                : value,
          ),
        });
        if (response.status === 409) {
          setStatus("Newer edits exist. Export your mix before reloading.");
          return false;
        }
        if (!response.ok) throw Error();
        revision.current = (await response.json()).revision;
        if (queue.current === task && timer.current === undefined) {
          dirty.current = false;
          setStatus("Saved");
        }
        return true;
      } catch {
        setStatus("Save failed. Edit again to retry.");
        return false;
      }
    });
    queue.current = task;
    return task;
  }
  const saveLatest = useEffectEvent((data?: Project) =>
    save(data ?? snapshot()),
  );
  useEffect(() => {
    const unsubscribe = arrangement.subscribe(({ type }) => {
      if (type === "load" || type === "recompute") return;
      clearTimeout(timer.current);
      if (type === "mixer") {
        setStatus("Saving…");
        dirty.current = true;
        timer.current = setTimeout(() => void saveLatest(), 250);
      } else void saveLatest();
    });
    return () => {
      unsubscribe();
      clearTimeout(timer.current);
    };
  }, [arrangement]);
  const last = useRef({ name: project.name, echo: !!project.echo });
  const initial = useRef(true);
  useEffect(() => {
    if (initial.current) {
      initial.current = false;
      if (!project.revision) void saveLatest(project);
      return;
    }
    if (echo) restoring.current = false;
    const enabled = restoring.current || !!echo;
    if (name !== last.current.name || enabled !== last.current.echo) {
      last.current = { name, echo: enabled };
      void saveLatest();
    }
  }, [name, echo, project]);
  useEffect(() => {
    function warn(event: BeforeUnloadEvent) {
      if (dirty.current || importing) event.preventDefault();
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [importing]);

  function guardExit(event: { preventDefault: () => void }) {
    if (
      (dirty.current || importing) &&
      !window.confirm("Leave Studio and discard unsaved changes?")
    )
      event.preventDefault();
  }

  async function select(next: Project | Summary) {
    if (switching || importing) return;
    switchProject(true);
    try {
      const target =
        "tracks" in next ? next : await loadProject(next.id, orgId);
      if (dirty.current && !(await save(snapshot()))) return;
      if (!dirty.current)
        change(
          target,
          [
            { id: project.id, name },
            ...others.filter((p) => p.id !== target.id),
          ].slice(0, 99),
        );
    } catch {
      report("Could not load project. Try again.");
    } finally {
      switchProject(false);
    }
  }

  // Keep sources reachable by this editor's undo/redo history leased until unmount.
  const historyAudio = useRef(new Set<string>());
  useEffect(() => {
    const ids = historyAudio.current;
    for (const track of project.tracks)
      for (const clip of track.clips) {
        if (
          "src" in clip &&
          typeof clip.src === "string" &&
          clip.src.startsWith("/api/projects/audio?id=")
        )
          ids.add(clip.src.split("=")[1]);
      }
    const renew = () => {
      const all = [...ids];
      for (let i = 0; i < all.length; i += 100) {
        void fetch("/api/projects/audio", {
          method: "PATCH",
          headers: {
            "x-organization": orgId,
            "x-imports": all.slice(i, i + 100).join(","),
          },
        }).catch(() => {});
      }
    };
    renew();
    const interval = setInterval(renew, 12 * 60 * 60 * 1000);
    return () => clearInterval(interval);
  }, [project, orgId]);
  async function importTrack(source: File) {
    setImporting(true);
    report("");
    try {
      if (/\.midi?$/i.test(source.name)) {
        const loaded = await loadMidiTracks(source);
        if (!loaded.tracks.length) throw Error();
        addMidiTracks(arrangement, loaded, {
          musicalTime: rows.length ? "keep" : "replace",
        });
      } else {
        const uploaded = await fetch("/api/projects/audio", {
          method: "POST",
          headers: { "x-organization": orgId },
          body: source,
        });
        if (!uploaded.ok) {
          report(
            uploaded.status === 413
              ? "Choose audio up to 30 MB."
              : "Audio upload failed. Try again.",
          );
          return;
        }
        const { src } = await uploaded.json();
        historyAudio.current.add(src.split("=")[1]);
        arrangement.addTrack(
          audioTrack({
            src,
            name: source.name.replace(/\.[^.]+$/, ""),
          }),
          { undoable: true },
        );
      }
    } catch {
      report("Could not import this file. Try WAV, MP3 or MIDI.");
    } finally {
      setImporting(false);
    }
  }
  async function toggleEcho() {
    wait(true);
    try {
      if (echo) fx.removeEffect(echo.instanceId);
      else await fx.addEffect("feedbackDelay");
    } catch {
      report("Could not apply echo.");
    } finally {
      wait(false);
    }
  }
  return (
    <WebAudioProvider
      arrangement={arrangement}
      createAdapter={adapter}
      theme={theme}
      samplesPerPixel={2048}
      onReady={() => {
        if (project.echo)
          void fx
            .addEffect("feedbackDelay")
            .catch(() => report("Could not restore echo."));
      }}
      onError={() => report("Could not initialize audio.")}
    >
      <ClipInteractionProvider>
        <section
          inert={switching || importing}
          className="studio-desk"
          aria-label="Studio"
        >
          <div className="studio-bar">
            <Link
              onNavigate={guardExit}
              href="/"
              className="flex items-center gap-2 text-lg font-bold"
              aria-label="OpenMusik"
            >
              <AudioLines className="text-primary" />
              <span>OpenMusik</span>
            </Link>
            <Projects
              name={name}
              rename={rename}
              songs={songs}
              grid={grid}
              setGrid={setGrid}
              projects={[name, ...others.map((p) => p.name)]}
              start={(song) => void select(newProject(song))}
              duplicate={() =>
                void select({
                  ...snapshot(),
                  id: crypto.randomUUID(),
                  revision: 0,
                  name: name + " copy",
                })
              }
              open={(index) => {
                if (index) void select(others[index - 1]);
              }}
            />
            <div className="studio-transport">
              <Transport report={report} />
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="secondary">
                  <Folder />
                  Library
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="max-h-72 max-w-80 overflow-auto"
              >
                {songs.map((s) => (
                  <DropdownMenuItem
                    key={s.id}
                    onSelect={() =>
                      arrangement.addTrack(libraryTrack(s), { undoable: true })
                    }
                  >
                    <Plus />
                    <span className="truncate">{s.name}</span>
                  </DropdownMenuItem>
                ))}
                <DropdownMenuItem asChild>
                  <Link onNavigate={guardExit} href="/library">
                    Open library
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            {rows.length && !isLoading && !failedCount ? (
              <ExportWavButton
                className="studio-export"
                filename={name}
                effectsFunction={fx.createOfflineEffectsFunction()}
                onExportError={(e) => report(e.message)}
              />
            ) : (
              <Button disabled>Export WAV</Button>
            )}
          </div>
          <div ref={canvas} className="studio-canvas" data-empty={!rows.length}>
            <WaveformViewOptions
              waveHeight={72}
              emptyTracksHeight={Math.max(0, height - 46)}
              barWidth={2}
              barGap={1}
            >
              <WaveformRoot>
                <WaveformTimescale />
                <WaveformTrackControls width={216} />
                <WaveformTracks>
                  {grid && <WaveformGrid />}
                  <WaveformClipHeaders />
                  <WaveformFades />
                </WaveformTracks>
                <WaveformSelection />
                <WaveformPlayhead />
              </WaveformRoot>
            </WaveformViewOptions>
            <div className="studio-rest" data-grid={grid}>
              <div className="studio-add">
                <Button variant="ghost" onClick={() => file.current?.click()}>
                  <Plus />
                  Add new track
                </Button>
                <input
                  ref={file}
                  type="file"
                  hidden
                  accept="audio/*,.mid,.midi"
                  onChange={(e) => {
                    const source = e.target.files?.[0];
                    e.target.value = "";
                    if (source) void importTrack(source);
                  }}
                />
              </div>
            </div>
          </div>
          <SelectionTools />
          <div className="flex items-center gap-3 px-2">
            <Button
              variant={echo ? "default" : "secondary"}
              disabled={busy}
              aria-pressed={!!echo}
              onClick={toggleEcho}
            >
              <AudioLines />
              Echo
            </Button>
            {importing ? (
              <small role="status">Importing…</small>
            ) : isLoading ? (
              <small role="status">Loading audio…</small>
            ) : failedCount ? (
              <small role="alert">
                Audio could not be loaded. Undo the import and try another file.
              </small>
            ) : message ? (
              <button role="status" onClick={() => report("")}>
                {message} ×
              </button>
            ) : (
              <small>
                {status ||
                  "Add audio or MIDI from your device, or choose a song from Library."}
              </small>
            )}
          </div>
        </section>
      </ClipInteractionProvider>
    </WebAudioProvider>
  );
}
