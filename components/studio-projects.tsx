"use client";

import { useState } from "react";
import {
  ChevronDown,
  Copy,
  Ellipsis,
  FileMusic,
  Filter,
  ListFilter,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Settings,
} from "lucide-react";
import { usePlaybackControls } from "@dawcore/react";
import type { SavedSong } from "./saved-songs";
import { Art } from "./shared";
import { NameDialog, ToolDialog } from "./tool-dialog";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
} from "./ui/dropdown-menu";

function SongPicker({
  songs,
  start,
}: {
  songs: SavedSong[];
  start: (song?: SavedSong) => void;
}) {
  const [query, search] = useState("");
  const [favorites, favorite] = useState(false);
  const [instrumental, instruments] = useState(false);
  const [sort, order] = useState("Newest");
  const [preview, listen] = useState("");
  const [error, report] = useState("");
  const count = Number(favorites) + Number(instrumental);
  const visible = songs
    .filter(
      (s) =>
        (!favorites || s.favorite) &&
        (!instrumental || s.instrumental) &&
        [s.name, s.prompt]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Title"
        ? a.name.localeCompare(b.name)
        : (sort === "Newest" ? -1 : 1) *
          a.created_at.localeCompare(b.created_at),
    );
  return (
    <>
      <div>
        <Button
          variant="secondary"
          className="project-blank h-32 w-full flex-col gap-2 rounded-3xl text-lg"
          onClick={() => start()}
        >
          <Plus className="size-6" />
          Empty Project
        </Button>
        <p className="mt-4 text-base font-medium">
          Or start from one of your songs
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <label className="relative min-w-40 flex-1">
          <Search className="pointer-events-none absolute top-3 left-4 z-10 size-5 text-muted-foreground" />
          <Input
            type="search"
            className="h-11 rounded-full border-0 bg-secondary pl-12"
            aria-label="Search songs"
            placeholder="Search"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              className="h-11 rounded-full px-5"
              variant={count ? "default" : "secondary"}
            >
              <Filter />
              Filters{count ? " (" + count + ")" : ""}
              <ChevronDown />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuCheckboxItem
              checked={favorites}
              onCheckedChange={favorite}
            >
              Favorites
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem
              checked={instrumental}
              onCheckedChange={instruments}
            >
              Instrumental
            </DropdownMenuCheckboxItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button className="h-11 rounded-full px-5" variant="secondary">
              <ListFilter />
              {sort}
              <ChevronDown />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {["Newest", "Oldest", "Title"].map((label) => (
              <DropdownMenuItem key={label} onSelect={() => order(label)}>
                {label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {preview && (
        <audio
          key={preview}
          autoPlay
          src={"/api/songs/" + preview}
          onEnded={() => listen("")}
          onError={() => {
            listen("");
            report("Preview unavailable.");
          }}
        />
      )}
      {error && <p role="alert">{error}</p>}
      <div className="grid max-h-[42dvh] gap-6 overflow-y-auto px-1 pb-2 sm:px-3">
        {!visible.length && (
          <p className="py-6 text-center text-muted-foreground">
            {songs.length
              ? "No songs match your search or filters."
              : "Your library is empty."}
          </p>
        )}
        {visible.map((s) => (
          <div key={s.id} className="project-song">
            <div className="relative">
              <Art id={songs.indexOf(s) % 7} />
              <span className="absolute right-1 bottom-1 rounded-full bg-black/75 px-2 py-1 text-xs text-white">
                {Math.floor(s.seconds / 60)}:
                {String(s.seconds % 60).padStart(2, "0")}
              </span>
            </div>
            <div className="min-w-0">
              <div className="truncate font-medium" title={s.name}>
                {s.name}
              </div>
              <div className="truncate text-sm text-muted-foreground">
                {s.prompt}
              </div>
              <Button
                variant="secondary"
                size="sm"
                className="mt-2 rounded-full"
                onClick={() => {
                  report("");
                  listen(preview === s.id ? "" : s.id);
                }}
              >
                {preview === s.id ? (
                  <>
                    <Pause />
                    Pause
                  </>
                ) : (
                  <>
                    <Play />
                    Preview
                  </>
                )}
              </Button>
            </div>
            <Button
              variant="secondary"
              className="bg-foreground text-background hover:bg-foreground/85"
              onClick={() => start(s)}
            >
              Edit in Studio
            </Button>
          </div>
        ))}
      </div>
    </>
  );
}

export function Projects({
  songs,
  name,
  rename,
  start,
  duplicate,
  projects,
  open,
  grid,
  setGrid,
}: {
  songs: SavedSong[];
  name: string;
  rename: (value: string) => void;
  start: (s?: SavedSong) => void;
  duplicate: () => void;
  projects: string[];
  open: (index: number) => void;
  grid: boolean;
  setGrid: (value: boolean) => void;
}) {
  const [panel, show] = useState("");
  const { pause } = usePlaybackControls();
  const close = () => show("");
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" className="studio-name justify-between">
            <span className="truncate">{name}</span>
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          sideOffset={8}
          className="project-menu w-60 rounded-xl p-1"
        >
          <DropdownMenuItem
            onSelect={() => {
              pause();
              show("New Project");
            }}
          >
            <Plus />
            New Project
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => show("Open Project")}>
            <FileMusic />
            Open Project
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => show("Rename")}>
            <Pencil />
            Rename
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={duplicate}>
            <Copy />
            Duplicate Project
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => show("Studio Settings")}>
            <Settings />
            Studio Settings
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {panel === "Rename" ? (
        <NameDialog
          title="Rename project"
          action="Rename"
          initialName={name}
          onSave={rename}
          onClose={close}
        />
      ) : (
        panel && (
          <ToolDialog
            title={panel}
            open
            label={null}
            onOpenChange={(value) => {
              if (!value) close();
            }}
          >
            {panel === "New Project" ? (
              <SongPicker songs={songs} start={start} />
            ) : panel === "Open Project" ? (
              <>
                <p className="text-muted-foreground">
                  Changes save automatically to your organization.
                </p>
                {projects.map((title, i) => (
                  <Button
                    variant="secondary"
                    className="w-full justify-start"
                    key={i}
                    onClick={() => {
                      close();
                      open(i);
                    }}
                  >
                    <FileMusic />
                    <span className="truncate">{title}</span>
                    {i === 0 && " · Current"}
                  </Button>
                ))}
              </>
            ) : (
              <label className="flex items-center justify-between">
                Show timeline grid
                <input
                  type="checkbox"
                  checked={grid}
                  onChange={(e) => setGrid(e.target.checked)}
                />
              </label>
            )}
          </ToolDialog>
        )
      )}
    </>
  );
}
