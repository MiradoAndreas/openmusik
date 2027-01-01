"use client";
import { useAuth } from "@clerk/nextjs";
import { createContext, useContext, useState } from "react";
import type { SavedSong } from "./saved-songs";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
type Space = { name: string; pinned: boolean; edited: string; count: number };
export function Workspaces({
  spaces,
  setSpaces,
  select,
  active,
  expanded,
}: {
  spaces: Space[];
  setSpaces: (s: Space[]) => void;
  select: (s: string) => void;
  active: string;
  expanded?: boolean;
}) {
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
      setError(false);
    } catch {
      setError(true);
    }
  }
  return (
    <details open={expanded} className="rounded-xl bg-white/5 p-4">
      <summary>Workspaces · {active || "All workspaces"}</summary>
      <div className="flex gap-2 my-4">
        <Input
          maxLength={64}
          placeholder="Workspace name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Button
          disabled={!name.trim() || spaces.some((s) => s.name === name.trim())}
          onClick={() => update(name)}
        >
          New workspace
        </Button>
      </div>
      {error && <p role="alert">Could not save workspace.</p>}
      <Button variant="ghost" onClick={() => select("")}>
        All workspaces
      </Button>
      {spaces.map((s) => (
        <div key={s.name} className="flex items-center flex-wrap gap-2">
          <Button
            variant={active === s.name ? "default" : "secondary"}
            onClick={() => select(s.name)}
          >
            {s.name} · {s.count} songs
          </Button>
          <small>Last edited {new Date(s.edited).toLocaleString()}</small>
          <Button variant="ghost" onClick={() => update(s.name, !s.pinned)}>
            {s.pinned ? "Unpin" : "Pin"}
          </Button>
        </div>
      ))}
    </details>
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
    <details>
      <summary>Share</summary>
      <div className="flex flex-wrap items-center gap-3 py-3">
        <select
          aria-label="Link visibility"
          value={song.share_key ? "link" : "private"}
          onChange={(e) => {
            set(false);
            change({ share: e.target.value === "link" });
          }}
        >
          <option value="private">Private</option>
          <option value="link">Anyone with the link</option>
        </select>
        {song.share_key && (
          <>
            <label>
              <input
                type="checkbox"
                checked={song.downloads}
                onChange={(e) => change({ downloads: e.target.checked })}
              />{" "}
              Allow downloads
            </label>
            <Button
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
        )}
      </div>
    </details>
  );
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
  return (
    <QueueContext.Provider value={(song) => set((prev) => [...prev, song])}>
      {children}
      <Queue items={items} set={set} />
    </QueueContext.Provider>
  );
}
function Queue({
  items,
  set,
}: {
  items: SavedSong[];
  set: (songs: SavedSong[]) => void;
}) {
  if (!items.length) return null;
  return (
    <section className="play-queue sticky bottom-0 max-h-64 overflow-auto z-10 bg-zinc-900 rounded-xl p-4 grid gap-3">
      <header>
        <b>Playing now · {items[0].name}</b>
        <Button variant="ghost" onClick={() => set([])}>
          Clear
        </Button>
      </header>
      <audio
        controls
        autoPlay
        key={items[0].id}
        className="w-full"
        src={"/api/songs/" + items[0].id}
        onEnded={() => set(items.slice(1))}
      />
      {items.length > 1 && (
        <div>
          Up next{" "}
          {items.slice(1).map((s, i) => (
            <Button
              variant="ghost"
              key={i}
              onClick={() => set(items.slice(i + 1))}
            >
              {s.name} · {Math.floor(s.seconds / 60)}:{String(s.seconds % 60).padStart(2, "0")}
            </Button>
          ))}
        </div>
      )}
    </section>
  );
}
