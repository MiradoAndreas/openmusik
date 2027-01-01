"use client";
import { Workspaces, Share, useEnqueue } from "./library-tools";
import { Studio } from "./studio";
import { useAuth } from "@clerk/nextjs";
import { useEffect, useState, useEffectEvent } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import type { SongRequest } from "@/lib/music";

export type SavedSong = SongRequest & {
  id: string;
  name: string;
  favorite: boolean;
  trashed: boolean;
  family: string;
  workspace: string;
  created_at: string;
  share_key?: string;
  share?: boolean;
  downloads: boolean;
  days: number;
};
type Props = {
  latest?: SavedSong;
  busy?: boolean;
  reuse?: (song: SavedSong) => void;
};
export function SavedSongs(props: Props) {
  const { orgId } = useAuth();
  return orgId ? <History key={orgId} {...props} /> : null;
}
function History({ latest, busy, reuse }: Props) {
  const [spaces, setSpaces] = useState<
    React.ComponentProps<typeof Workspaces>["spaces"]
  >([]);
  const [space, setSpace] = useState("");
  const enqueue = useEnqueue();
  const [studio, openStudio] = useState("");
  const [songs, setSongs] = useState<SavedSong[]>([]);
  const [failed, setFailed] = useState(false);
  const [sort, order] = useState("Newest");
  const [kind, filterKind] = useState("All songs");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [revision, refresh] = useState(0);
  useEffect(() => {
    const update = () => refresh((n) => n + 1);
    window.addEventListener("songs-changed", update);
    return () => window.removeEventListener("songs-changed", update);
  }, []);
  const reuseSong = useEffectEvent((song: SavedSong) => reuse?.(song));
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/workspaces", { signal: controller.signal })
      .then((r) => r.json())
      .then(setSpaces)
      .catch(() => {});
    fetch("/api/songs", { signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const rows = await r.json();
        const extend = new URL(location.href).searchParams.get("extend");
        if (extend && !controller.signal.aborted) openStudio(extend);
        const id = new URL(location.href).searchParams.get("reuse");
        const match = rows.find((s: SavedSong) => s.id === id);
        if (match && !controller.signal.aborted) {
          history.replaceState(null, "", "/create");
          reuseSong(match);
        }
        if (!controller.signal.aborted) {
          setSongs(rows);
          setFailed(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [latest, busy, revision]);
  async function edit(id: string, change: Partial<SavedSong>) {
    try {
      const response = await fetch("/api/songs/" + id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(change),
      });
      if (!response.ok) throw Error();
      refresh((n) => n + 1);
    } catch {
      setFailed(true);
    }
  }
  return (
    <section className="grid gap-4 mt-6" aria-label="Team library">
      <h2>Team library</h2>

      <Workspaces
        spaces={spaces}
        setSpaces={setSpaces}
        select={setSpace}
        active={space}
      />
      {filter === "Trash" && <p>Deleted songs stay here for 30 days.</p>}
      <Input
        aria-label="Search songs"
        placeholder="Search songs"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        <select
          aria-label="Sort songs"
          value={sort}
          onChange={(e) => order(e.target.value)}
        >
          {["Newest", "Oldest", "Title"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <select
          aria-label="Filters"
          value={kind}
          onChange={(e) => filterKind(e.target.value)}
        >
          {["All songs", "Instrumental", "Vocals"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        {["All", "Favorites", "Trash"].map((f) => (
          <Button
            key={f}
            variant={filter === f ? "default" : "secondary"}
            onClick={() => setFilter(f)}
          >
            {f}
          </Button>
        ))}
      </div>
      {failed && (
        <p role="alert">Could not update the library. Refresh to retry.</p>
      )}
      {songs
        .filter(
          (s) =>
            (!space || s.workspace === space) &&
            s.trashed === (filter === "Trash") &&
            (filter !== "Favorites" || s.favorite) &&
            (kind === "All songs" ||
              s.instrumental === (kind === "Instrumental")) &&
            (s.name + " " + s.prompt)
              .toLowerCase()
              .includes(query.toLowerCase()),
        )
        .sort((a, b) =>
          sort === "Title"
            ? a.name.localeCompare(b.name)
            : a.created_at.localeCompare(b.created_at) *
              (sort === "Newest" ? -1 : 1),
        )
        .map((s) => (
          <article key={s.id} className="grid gap-3 rounded-2xl bg-white/5 p-4">
            <header>
              <b className="break-all">{s.name}</b>
              <small>
                {Math.floor(s.seconds / 60)}:
                {String(s.seconds % 60).padStart(2, "0")}
              </small>
            </header>
            {s.trashed ? (
              <Button onClick={() => edit(s.id, { trashed: false })}>
                {s.workspace} · {s.days} days left · Restore
              </Button>
            ) : (
              <>
                <div className="flex flex-wrap gap-3 items-center">
                  <select
                    aria-label="Move to workspace"
                    value={s.workspace}
                    onChange={(e) => edit(s.id, { workspace: e.target.value })}
                  >
                    {spaces.map((w) => (
                      <option key={w.name}>{w.name}</option>
                    ))}
                  </select>
                  <Button variant="secondary" onClick={() => enqueue(s)}>
                    Add to play queue
                  </Button>
                  <Button
                    onClick={() => openStudio(studio === s.id ? "" : s.id)}
                  >
                    {studio === s.id ? "Close Studio" : "Open in Studio"}
                  </Button>
                </div>
                <details>
                  <summary>Styles and lyrics</summary>
                  <p className="whitespace-pre-wrap">{s.prompt}</p>
                </details>
                <Share song={s} change={(change) => edit(s.id, change)} />
                {studio === s.id && (
                  <Studio
                    song={s}
                    versions={songs.filter(
                      (v) => v.family === s.family && !v.trashed,
                    )}
                    refresh={() => refresh((n) => n + 1)}
                  />
                )}
                <audio
                  className="w-full"
                  controls
                  preload="none"
                  src={"/api/songs/" + s.id}
                />
                <div className="flex gap-2 flex-wrap items-center">
                  <a href={"/api/songs/" + s.id} download={s.name + ".mp3"}>
                    MP3
                  </a>
                  <Button
                    variant="secondary"
                    onClick={() => edit(s.id, { favorite: !s.favorite })}
                  >
                    {s.favorite ? "Unfavorite" : "Favorite"}
                  </Button>
                  {reuse ? (
                    <Button
                      variant="secondary"
                      disabled={busy}
                      onClick={() => reuse(s)}
                    >
                      Reuse prompt
                    </Button>
                  ) : (
                    <a href={"/create?reuse=" + s.id}>Reuse prompt</a>
                  )}
                  <Button
                    variant="secondary"
                    onClick={() => {
                      const name = window.prompt("Rename", s.name)?.trim();
                      if (name) void edit(s.id, { name });
                    }}
                  >
                    Rename
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => edit(s.id, { trashed: true })}
                  >
                    Move to trash
                  </Button>
                </div>
              </>
            )}
          </article>
        ))}
    </section>
  );
}
