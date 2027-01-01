"use client";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Music2,
  Library,
  SlidersHorizontal,
  Folders,
  Trash2,
  Heart,
  Shuffle,
  SkipBack,
  Pause,
  SkipForward,
  Repeat,
  Volume2,
  ListMusic,
} from "lucide-react";
import { Art, Action, tracks } from "./shared";
import { Slider } from "./ui/slider";
const links = [
  { title: "Create", path: "create", icon: Music2 },
  { title: "Library", path: "library", icon: Library },
  { title: "Studio", path: "studio", icon: SlidersHorizontal },
  { title: "Workspaces", path: "workspaces", icon: Folders },
  { title: "Trash", path: "trash", icon: Trash2 },
];
export function Navigation() {
  const path = usePathname().slice(1);
  const active = [
    "studio",
    "replace",
    "history",
    "stems",
    "export",
    "share",
  ].includes(path)
    ? "studio"
    : path === "queue"
      ? "library"
      : ["library", "workspaces", "trash"].includes(path)
        ? path
        : "create";
  return (
    <aside>
      <Link href="/" className="logo" aria-label="OpenMusic home">
        <span>
          {[14, 26, 19, 30, 12].map((height) => (
            <i key={height} style={{ height }} />
          ))}
        </span>
        <strong>OpenMusic</strong>
      </Link>
      <nav>
        {links.map(({ title, path, icon: Icon }) => (
          <Link
            href={"/" + path}
            key={path}
            aria-current={active === path ? "page" : undefined}
          >
            <Icon />
            {title}
          </Link>
        ))}
      </nav>
      <section className="recent">
        <small>RECENT</small>
        {[0, 3, 4].map((id) => (
          <Link key={id} href="/library">
            <Art id={id} />
            {tracks[id]}
          </Link>
        ))}
      </section>
      <div className="sidebar-account flex flex-wrap items-center justify-center gap-2 py-3 text-xs max-[1100px]:text-[11px]">
        <Show when="signed-out">
          <SignInButton mode="modal">
            <button className="cursor-pointer whitespace-nowrap hover:underline">Sign in</button>
          </SignInButton>
          <SignUpButton mode="modal">
            <button className="cursor-pointer rounded-full bg-white px-2 py-1.5 text-black max-[700px]:hidden">Sign up</button>
          </SignUpButton>
        </Show>
        <Show when="signed-in">
          <UserButton />
        </Show>
      </div>
    </aside>
  );
}
export function Player() {
  return (
    <footer>
      <div className="row">
        <Art />
        <Link href="/library">
          <b>Amber Tide</b>
          <small>Indie pop</small>
        </Link>
        <span className="liked">
          <Heart />
        </span>
      </div>
      <section>
        <div className="row justify-center">
          <Action compact icon={Shuffle} label="Shuffle" />
          <Action compact icon={SkipBack} label="Previous" />
          <button aria-label="Pause" className="pause">
            <Pause />
          </button>
          <Action compact icon={SkipForward} label="Next" />
          <Action compact icon={Repeat} label="Repeat" />
        </div>
        <div className="row">
          <small>1:08</small>
          <Slider aria-label="Playback position" defaultValue={[33]} />
          <small>3:24</small>
        </div>
      </section>
      <div className="row justify-end">
        <Volume2 />
        <Slider aria-label="Volume" defaultValue={[74]} className="max-w-24" />
        <Action compact icon={ListMusic} label="Play queue" to="/queue" />
      </div>
    </footer>
  );
}
