"use client";
import { drumTempo } from "@/lib/music";
import { NameDialog } from "./tool-dialog";
import { ScrollArea } from "./ui/scroll-area";

import { MusicSelect } from "./music-select";
import {
  Workspaces,
  Share,
  useEnqueue,
  useSongPlayback,
} from "./library-tools";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "./ui/dropdown-menu";
import {
  Heart,
  Download,
  Ellipsis,
  Search,
  Play,
  Pause,
  ListPlus,
  Pencil,
  Trash2,
  Repeat,
  SlidersHorizontal,
  Folder,
  Copy,
} from "lucide-react";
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
  const { playingId, toggleSong } = useSongPlayback();
  const [copied, setCopied] = useState("");
  function playback(s: SavedSong, cover = false) {
    const playing = playingId === s.id;
    const Icon = playing ? Pause : Play;
    return (
      <Button
        variant="ghost"
        size="icon"
        className={cover ? "cover-play" : ""}
        aria-label={(playing ? "Pause " : "Play ") + s.name}
        onClick={() => {
          if (library) openStudio(s.id);
          toggleSong(s);
        }}
      >
        <Icon fill={cover ? "currentColor" : "none"} />
      </Button>
    );
  }
  const [renaming, setRenaming] = useState<SavedSong | null>(null);
  function actions(s: SavedSong) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label={"More actions for " + s.name}
          >
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52 rounded-xl p-1.5">
          <DropdownMenuItem onSelect={() => enqueue(s)}>
            <ListPlus />
            Add to play queue
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setRenaming(s)}>
            <Pencil />
            Rename
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => edit(s.id, { trashed: true })}
          >
            <Trash2 />
            Move to trash
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }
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
              <MusicSelect
                label="Studio song"
                value={current.id}
                onChange={openStudio}
                options={available.map((song) => ({
                  value: song.id,
                  label: song.name,
                }))}
              />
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
      {renaming && (
        <NameDialog
          title="Rename"
          initialName={renaming.name}
          action="Rename"
          onSave={(name) => void edit(renaming.id, { name })}
          onClose={() => setRenaming(null)}
        />
      )}
      {workspace && tools}
      {trash ? (
        <>
          <h1>Trash</h1>
          <p className="my-6">Deleted songs stay here for 30 days.</p>
        </>
      ) : (
        <>
          <header className={workspace ? "mt-6 sm:mt-10" : undefined}>
            <h2>{library ? "Library" : space || "My Workspace"}</h2>
            <MusicSelect
              label="Sort songs"
              value={sort}
              onChange={order}
              options={["Newest", "Oldest", "Title"]}
            />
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
            <MusicSelect
              label="Filters"
              value={kind}
              onChange={filterKind}
              options={["All songs", "Instrumental", "Vocals"]}
            />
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
                {playback(s)}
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
                {actions(s)}
              </div>
            </>
          )}
        </article>
      ))}
      {loaded && !visible.length && <p className="py-6">No songs here yet.</p>}
    </section>
  );
  const details = (s: SavedSong) => {
    const [description, lyrics] = s.prompt.split("Sing these lyrics:");
    return (
      <section className="details song-inspector" key={s.id}>
        <ScrollArea className="song-scroll">
          <div className="song-content">
            <div className="song-art">
              <Art id={visible.indexOf(s) % 7} />
              {playback(s, true)}
              <span>
                {Math.floor(s.seconds / 60)}:
                {String(s.seconds % 60).padStart(2, "0")}
              </span>
            </div>
            <div>
              <header>
                <h2>{s.name}</h2>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={s.favorite ? "Unfavorite" : "Favorite"}
                  aria-pressed={s.favorite}
                  onClick={() => edit(s.id, { favorite: !s.favorite })}
                >
                  <Heart
                    className={s.favorite ? "liked" : ""}
                    fill={s.favorite ? "currentColor" : "none"}
                  />
                </Button>
              </header>
              <p className="mt-2 whitespace-pre-wrap">{description.trim()}</p>
            </div>
            <div className="row song-tools">
              <Button asChild variant="ghost" size="sm">
                <a href={"/api/songs/" + s.id} download={s.name + ".mp3"}>
                  <Download />
                  Download
                </a>
              </Button>
              {reuse ? (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => reuse(s)}
                >
                  <Repeat />
                  {s.instrumental && drumTempo(s.prompt)
                    ? "Use drum loop"
                    : "Reuse prompt"}
                </Button>
              ) : (
                <Button asChild variant="ghost" size="sm">
                  <Link href={"/create?reuse=" + s.id}>
                    <Repeat />
                    {s.instrumental && drumTempo(s.prompt)
                      ? "Use drum loop"
                      : "Reuse prompt"}
                  </Link>
                </Button>
              )}
              {actions(s)}
            </div>
            <div className="row workspace-picker">
              <Folder />
              <span>Workspace</span>
              <MusicSelect
                label="Move to workspace"
                value={s.workspace}
                onChange={(workspace) => edit(s.id, { workspace })}
                options={spaces.map((w) => w.name)}
              />
            </div>
            {lyrics && (
              <div>
                <header>
                  <h3>Lyrics</h3>
                  <Button
                    aria-label="Copy lyrics"
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      await navigator.clipboard.writeText(lyrics.trim());
                      setCopied(s.id);
                      setTimeout(() => setCopied(""), 2000);
                    }}
                  >
                    {copied === s.id ? "Copied" : <Copy />}
                  </Button>
                </header>
                <p className="whitespace-pre-wrap">{lyrics.trim()}</p>
              </div>
            )}
          </div>
        </ScrollArea>
        <div className="row song-primary">
          <Button asChild>
            <Link href={"/studio?song=" + s.id}>
              <SlidersHorizontal />
              Open in Studio
            </Link>
          </Button>
          <Share song={s} change={(change) => edit(s.id, change)} />
        </div>
      </section>
    );
  };
  if (library)
    return (
      <div className="split library">
        <ScrollArea>{list}</ScrollArea>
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
