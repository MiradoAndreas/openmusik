"use client";
import { Workspaces, Share, useEnqueue } from "./library-tools";
import { Heart, Download, Ellipsis, Search, Play } from "lucide-react";
import { Art } from "./shared";
import Link from "next/link";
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
  screen?: string;
  selected?: string;
  latest?: SavedSong;
  busy?: boolean;
  reuse?: (song: SavedSong) => void;
};
export function SavedSongs(props: Props) {
  const { orgId } = useAuth();
  return orgId ? (
    <History
      key={JSON.stringify([orgId, props.screen, props.selected])}
      {...props}
    />
  ) : null;
}
function History({ screen, selected, latest, busy, reuse }: Props) {
  const [spaces, setSpaces] = useState<
    React.ComponentProps<typeof Workspaces>["spaces"]
  >([]);
  const [space, setSpace] = useState("");
  const enqueue = useEnqueue();
  const [studio, openStudio] = useState("");
  const [songs, setSongs] = useState<SavedSong[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [sort, order] = useState("Newest");
  const [kind, filterKind] = useState("All songs");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(screen === "trash" ? "Trash" : "All");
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
      .then(async (r) => {
        if (r.ok && !controller.signal.aborted) setSpaces(await r.json());
      })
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
          setLoaded(true);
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
      window.dispatchEvent(new Event("songs-changed"));
    } catch {
      setFailed(true);
    }
  }
  if (screen === "studio") {
    const available = songs.filter((song) => !song.trashed);
    const current =
      available.find((song) => song.id === (studio || selected)) ??
      available[0];
    if (failed)
      return <p role="alert">Could not load Studio. Refresh to retry.</p>;
    if (!loaded) return <p>Loading Studio…</p>;
    if (!current)
      return (
        <h2>
          Studio · <Link href="/">Create your first song</Link>
        </h2>
      );
    return (
      <section className="grid gap-5 min-w-0">
        <Studio
          selector={
            <div className="row">
              <Art />{" "}
              <select
                aria-label="Studio song"
                value={current.id}
                onChange={(event) => openStudio(event.target.value)}
              >
                {available.map((song) => (
                  <option key={song.id} value={song.id}>
                    {song.name}
                  </option>
                ))}
              </select>
            </div>
          }
          share={
            <Share
              song={current}
              change={(change) => edit(current.id, change)}
            />
          }
          key={current.id}
          song={current}
          versions={available.filter((song) => song.family === current.family)}
          refresh={() => refresh((n) => n + 1)}
        />
      </section>
    );
  }
  const visible = songs
    .filter(
      (s) =>
        (!space || s.workspace === space) &&
        s.trashed === (filter === "Trash") &&
        (filter !== "Favorites" || s.favorite) &&
        (kind === "All songs" ||
          s.instrumental === (kind === "Instrumental")) &&
        (s.name + " " + s.prompt).toLowerCase().includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Title"
        ? a.name.localeCompare(b.name)
        : a.created_at.localeCompare(b.created_at) *
          (sort === "Newest" ? -1 : 1),
    );
  const active =
    visible.find((song) => song.id === (studio || selected)) ?? visible[0];
  const library = screen === "library";
  const trash = filter === "Trash";
  const workspace = screen === "workspaces";
  const tools = (
    <Workspaces
      spaces={spaces}
      setSpaces={setSpaces}
      select={setSpace}
      active={space}
    />
  );
  if (workspace && !space) return tools;
  const list = (
    <section className={library ? "songs" : "min-w-0"}>
      {workspace && <>{tools}</>}
      {trash ? (
        <>
          <h1>Trash</h1>
          <p className="my-6">Deleted songs stay here for 30 days.</p>
        </>
      ) : (
        <>
          <header>
            <h2>{library ? "Library" : space || "My Workspace"}</h2>
            <select
              aria-label="Sort songs"
              value={sort}
              onChange={(e) => order(e.target.value)}
            >
              {["Newest", "Oldest", "Title"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </header>
          <div className="row search">
            <div className="entry">
              <Search />
              <Input
                type="search"
                aria-label="Search songs"
                placeholder="Search songs"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <select
              aria-label="Filters"
              value={kind}
              onChange={(e) => filterKind(e.target.value)}
            >
              {["All songs", "Instrumental", "Vocals"].map((v) => (
                <option key={v} value={v}>
                  {v === "All songs" ? "Filters" : v}
                </option>
              ))}
            </select>
            <Button
              variant={filter === "Favorites" ? "default" : "secondary"}
              onClick={() =>
                setFilter(filter === "Favorites" ? "All" : "Favorites")
              }
            >
              <Heart />
              Liked
            </Button>
          </div>
        </>
      )}
      {failed && (
        <p role="alert">Could not update the library. Refresh to retry.</p>
      )}
      {visible.map((s, i) => (
        <article key={s.id} className="song">
          <button
            disabled={trash}
            className="row min-w-0 flex-1 text-left"
            onClick={() => openStudio(s.id)}
          >
            <Art id={i % 7} />
            <div className="min-w-0">
              <b className="block truncate">{s.name}</b>
              <small className="block truncate">
                {trash ? s.workspace : s.prompt}
              </small>
            </div>
          </button>
          {trash ? (
            <>
              <small>{s.days} days left</small>
              <Button onClick={() => edit(s.id, { trashed: false })}>
                Restore
              </Button>
            </>
          ) : (
            <>
              <small>
                {Math.floor(s.seconds / 60)}:
                {String(s.seconds % 60).padStart(2, "0")}
              </small>
              <div className="row">
                <button aria-label="Play or enqueue" onClick={() => enqueue(s)}>
                  <Play />
                </button>
                <button
                  aria-label="Like"
                  aria-pressed={s.favorite}
                  className={s.favorite ? "liked" : ""}
                  onClick={() => edit(s.id, { favorite: !s.favorite })}
                >
                  <Heart />
                </button>
                <a
                  aria-label="Download"
                  href={"/api/songs/" + s.id}
                  download={s.name + ".mp3"}
                >
                  <Download />
                </a>
                <button
                  aria-label="More"
                  onClick={() => openStudio(studio === s.id ? "" : s.id)}
                >
                  <Ellipsis />
                </button>
              </div>
            </>
          )}
        </article>
      ))}
      {loaded && !visible.length && <p className="py-6">No songs here yet.</p>}
    </section>
  );
  const details = (s: SavedSong) => (
    <section className="details" key={s.id}>
      <Art id={visible.indexOf(s) % 7} />
      <h2>{s.name}</h2>
      <p className="whitespace-pre-wrap break-words">
        {s.prompt.split("Sing these lyrics:")[0]}
      </p>
      <div className="row">
        <Button asChild>
          <Link href={"/studio?song=" + s.id}>Open in Studio</Link>
        </Button>
        <Share song={s} change={(change) => edit(s.id, change)} />
      </div>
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
      </div>
      {s.prompt.includes("Sing these lyrics:") && (
        <>
          <h3>Lyrics</h3>
          <p className="whitespace-pre-wrap">
            {s.prompt.split("Sing these lyrics:")[1]}
          </p>
        </>
      )}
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
          <Button variant="secondary" disabled={busy} onClick={() => reuse(s)}>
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
        <Button variant="ghost" onClick={() => edit(s.id, { trashed: true })}>
          Move to trash
        </Button>
      </div>
    </section>
  );
  if (library)
    return (
      <div className="split library">
        {list}
        {active && details(active)}
      </div>
    );
  return (
    <>
      {list}
      {!trash && active && studio === active.id && details(active)}
    </>
  );
}
