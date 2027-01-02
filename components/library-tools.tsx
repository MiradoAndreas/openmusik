"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { flushSync } from "react-dom";
import { ScrollArea } from "./ui/scroll-area";

import { Choices, SongCard, ToolDialog } from "./tool-dialog";
import { useAuth } from "@clerk/nextjs";
import { Art } from "./shared";
import {
  ListMusic,
  Share2,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  X,
} from "lucide-react";
import { createContext, useRef, useContext, useState } from "react";
import type { SavedSong } from "./saved-songs";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
type Space = { name: string; pinned: boolean; edited: string; count: number };
export function Workspaces({
  spaces,
  setSpaces,
  select,
  active,
}: {
  spaces: Space[];
  setSpaces: (s: Space[]) => void;
  select: (s: string) => void;
  active: string;
}) {
  const [open, show] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState(false);
  async function update(name: string, pinned = false) {
    try {
      const r = await fetch("/api/workspaces", {
        method: "POST",
        body: JSON.stringify({ name, pinned }),
      });
      if (!r.ok) throw Error();
      setSpaces(await r.json());
      setName("");
      show(false);
      setError(false);
    } catch {
      setError(true);
    }
  }
  return (
    <section className="spaces">
      <header>
        <h1>Workspaces</h1>
        <ToolDialog title="New workspace" open={open} onOpenChange={show}>
          <div className="flex gap-2 my-4">
            <Input
              maxLength={64}
              placeholder="Workspace name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Button
              disabled={
                !name.trim() || spaces.some((s) => s.name === name.trim())
              }
              onClick={() => update(name)}
            >
              New workspace
            </Button>
          </div>
          {error && <p role="alert">Could not save workspace.</p>}
        </ToolDialog>
      </header>
      {spaces.some((s) => s.pinned) && (
        <>
          <h2>Pinned</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 my-5">
            {spaces
              .filter((s) => s.pinned)
              .map((s, i) => (
                <button
                  key={s.name}
                  className="text-left"
                  onClick={() => select(s.name)}
                >
                  <Art id={[3, 0, 1][i % 3]} />
                  <b>{s.name}</b>
                  <small>
                    {s.count} {s.count === 1 ? "song" : "songs"}
                  </small>
                </button>
              ))}
          </div>
        </>
      )}
      <Button variant="ghost" onClick={() => select("")}>
        All workspaces
      </Button>
      {spaces.map((s) => (
        <div key={s.name} className="workspace-row">
          <Button
            variant={active === s.name ? "default" : "secondary"}
            onClick={() => select(s.name)}
          >
            {s.name} · {s.count} {s.count === 1 ? "song" : "songs"}
          </Button>
          <small>Last edited {new Date(s.edited).toLocaleString()}</small>
          <Button variant="ghost" onClick={() => update(s.name, !s.pinned)}>
            {s.pinned ? "Unpin" : "Pin"}
          </Button>
        </div>
      ))}
    </section>
  );
}
export function Share({
  song,
  change,
}: {
  song: SavedSong;
  change: (data: Partial<SavedSong>) => void;
}) {
  const [copied, set] = useState(false);
  return (
    <ToolDialog
      title="Share"
      label={
        <>
          <Share2 />
          Share
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-3 py-3">
        <SongCard song={song} subtitle="Studio" />
        <Choices
          items={{ private: "Private", link: "Anyone with the link" }}
          value={song.share_key ? "link" : "private"}
          onChange={(value) => {
            set(false);
            change({ share: value === "link" });
          }}
        />
        <>
          <label>
            <input
              type="checkbox"
              disabled={!song.share_key}
              checked={song.downloads}
              onChange={(e) => change({ downloads: e.target.checked })}
            />{" "}
            Allow downloads
          </label>
          <Button
            disabled={!song.share_key}
            onClick={async () => {
              await navigator.clipboard.writeText(
                location.origin + "/listen/" + song.share_key,
              );
              set(true);
            }}
          >
            {copied ? "Copied" : "Copy link"}
          </Button>
        </>
      </div>
    </ToolDialog>
  );
}
export const RecentContext = createContext<(song?: SavedSong) => void>(
  () => {},
);
const PlaybackContext = createContext<{
  toggleSong: (song: SavedSong) => void;
  playingId?: string;
}>({ toggleSong: () => {} });
export function useSongPlayback() {
  return useContext(PlaybackContext);
}
const QueueContext = createContext<(song: SavedSong) => void>(() => {});
export function useEnqueue() {
  return useContext(QueueContext);
}
export function Playback({ children }: { children: React.ReactNode }) {
  const { orgId } = useAuth();
  return <Player key={orgId}>{children}</Player>;
}
function Player({ children }: { children: React.ReactNode }) {
  const [items, set] = useState<SavedSong[]>([]);
  const [recent, cache] = useState<SavedSong>();
  const preview = !items.length;
  const tracks = preview && recent ? [recent] : items;
  const [error, report] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const inStudio = usePathname() === "/studio";
  useEffect(() => {
    if (inStudio) audio.current?.pause();
  }, [inStudio]);
  // At the end, wait at the next slot but keep the last song available for replay.
  const [cursor, choose] = useState(0);
  const index = Math.min(cursor, tracks.length - 1);
  const [playing, play] = useState(false);
  const [open, show] = useState(false);
  const [repeat, loop] = useState(false);
  const [shuffle, random] = useState(false);
  const [position, seek] = useState(0);
  const [volume, adjust] = useState(1);
  const current = tracks[index];
  function startAudio() {
    const element = audio.current;
    if (!element) return;
    report(false);
    void element.play().catch((error) => {
      if (audio.current === element && error.name !== "AbortError")
        report(true);
    });
  }
  function toggleSong(song: SavedSong) {
    if (current?.id === song.id && playing) {
      audio.current?.pause();
      return;
    }
    if (preview || current?.id !== song.id) {
      // Commit the new source before play() while the click still grants playback.
      flushSync(() => {
        const before = items.slice(0, index + 1);
        const after = items.slice(index + 1);
        const queued = after.findIndex((item) => item.id === song.id);
        if (queued >= 0) after.splice(queued, 1);
        set([...before, song, ...after]);
        choose(before.length);
        play(false);
      });
    }
    startAudio();
  }
  const clock = (n: number) =>
    Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
  function next() {
    if (shuffle && items.length > 1)
      choose(
        (index + 1 + Math.floor(Math.random() * (items.length - 1))) %
          items.length,
      );
    else if (index + 1 < tracks.length) choose(index + 1);
    else if (audio.current) {
      choose(tracks.length);
      play(false);
      audio.current.pause();
      audio.current.currentTime = 0;
    }
  }
  return (
    <QueueContext.Provider value={(song) => set((prev) => [...prev, song])}>
      <PlaybackContext.Provider
        value={{ toggleSong, playingId: playing ? current?.id : undefined }}
      >
        <RecentContext.Provider value={cache}>
          {children}
        </RecentContext.Provider>
      </PlaybackContext.Provider>
      {current && (
        <footer hidden={inStudio} className="min-h-[84px]">
          <div className="row min-w-0">
            <Art id={index % 7} />
            <div className="truncate">
              <b>{current.name}</b>
              {error ? (
                <small role="alert">Could not play this song. Try again.</small>
              ) : (
                <small className="block truncate">{current.prompt}</small>
              )}
            </div>
          </div>
          <section>
            <audio
              key={(preview ? "preview" : "queue") + index + current.id}
              ref={audio}
              preload="none"
              autoPlay={!preview}
              loop={repeat}
              src={"/api/songs/" + current.id}
              onLoadedMetadata={(e) => {
                e.currentTarget.volume = volume;
                seek(0);
              }}
              onError={() => report(true)}
              onPlay={() => {
                report(false);
                choose(index);
                play(true);
              }}
              onPause={() => play(false)}
              onTimeUpdate={(e) => seek(e.currentTarget.currentTime)}
              onEnded={next}
            />
            <div className="row justify-center">
              <button
                aria-label="Shuffle"
                aria-pressed={shuffle}
                onClick={() => random(!shuffle)}
              >
                <Shuffle />
              </button>
              <button
                aria-label="Previous"
                onClick={() => {
                  if (index) choose(index - 1);
                  else if (audio.current) audio.current.currentTime = 0;
                }}
              >
                <SkipBack />
              </button>
              <button
                className="pause"
                aria-label={playing ? "Pause" : "Play"}
                onClick={() => {
                  if (playing) audio.current?.pause();
                  else if (preview) toggleSong(current);
                  else startAudio();
                }}
              >
                {playing ? <Pause /> : <Play />}
              </button>
              <button aria-label="Next" onClick={next}>
                <SkipForward />
              </button>
              <button
                aria-label="Repeat"
                aria-pressed={repeat}
                onClick={() => loop(!repeat)}
              >
                <Repeat />
              </button>
            </div>
            <div className="row">
              <small>{clock(position)}</small>
              <input
                type="range"
                aria-label="Seek"
                className="grow"
                max={current.seconds}
                value={position}
                onChange={(e) => {
                  if (audio.current)
                    audio.current.currentTime = +e.target.value;
                }}
              />
              <small>{clock(current.seconds)}</small>
            </div>
          </section>
          <div className="row justify-end">
            <Volume2 />
            <input
              aria-label="Volume"
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              onChange={(e) => {
                adjust(+e.target.value);
                if (audio.current) audio.current.volume = +e.target.value;
              }}
            />
            <button aria-label="Play queue" onClick={() => show(!open)}>
              <ListMusic />
            </button>
          </div>
          {open && (
            <div className="queue-panel">
              <ScrollArea className="h-full">
                <section className="details">
                  <header>
                    <h2>Play queue</h2>
                    <button
                      aria-label="Close queue"
                      onClick={() => show(false)}
                    >
                      <X />
                    </button>
                  </header>
                  <h3>Playing now</h3>
                  <SongCard song={current} subtitle="Playing" />
                  <header>
                    <h3>Up next</h3>
                    <Button
                      variant="ghost"
                      disabled={index + 1 === tracks.length}
                      onClick={() => set(items.slice(0, index + 1))}
                    >
                      Clear
                    </Button>
                  </header>
                  {items.slice(index + 1).map((song, i) => (
                    <button
                      className="row"
                      key={i}
                      onClick={() => choose(index + i + 1)}
                    >
                      <Art id={(index + i + 1) % 7} />
                      {song.name}
                      <small>{clock(song.seconds)}</small>
                    </button>
                  ))}
                </section>
              </ScrollArea>
            </div>
          )}
        </footer>
      )}
    </QueueContext.Provider>
  );
}
