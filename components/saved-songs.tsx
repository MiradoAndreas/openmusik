"use client";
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
  const [songs, setSongs] = useState<SavedSong[]>([]);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [revision, refresh] = useState(0);
  const reuseSong = useEffectEvent((song: SavedSong) => reuse?.(song));
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/songs", { signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const rows = await r.json();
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
      <Input
        aria-label="Search songs"
        placeholder="Search songs"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="flex gap-2">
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
            s.trashed === (filter === "Trash") &&
            (filter !== "Favorites" || s.favorite) &&
            s.name.toLowerCase().includes(query.toLowerCase()),
        )
        .map((s) => (
          <article key={s.id} className="grid gap-3 rounded-2xl bg-white/5 p-4">
            <b className="break-all">{s.name}</b>
            {s.trashed ? (
              <Button onClick={() => edit(s.id, { trashed: false })}>
                Restore
              </Button>
            ) : (
              <>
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
