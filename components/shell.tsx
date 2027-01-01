"use client";
import {
  OrganizationSwitcher,
  OrganizationList,
  UserButton,
  useAuth,
} from "@clerk/nextjs";
import { RecentContext } from "./library-tools";
import { useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  Music2,
  Library,
  SlidersHorizontal,
  Folder,
  Trash2,
} from "lucide-react";
import type { SavedSong } from "./saved-songs";
import { Art } from "./shared";

const destinations = [
  ["/", "Create", Music2],
  ["/library", "Library", Library],
  ["/studio", "Studio", SlidersHorizontal],
  ["/workspaces", "Workspaces", Folder],
  ["/trash", "Trash", Trash2],
] as const;

export function Navigation() {
  const cache = useContext(RecentContext);
  const path = usePathname();
  const { orgId, isSignedIn } = useAuth();
  const [recent, setRecent] = useState<{ org: string; songs: SavedSong[] }>();
  const [account, setAccount] = useState<{
    org: string;
    credits: number | null;
  }>();
  useEffect(() => {
    if (!orgId) return;
    const controller = new AbortController();
    function refresh() {
      fetch("/api/songs", { signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) return;
          const songs: SavedSong[] = await response.json();
          if (!controller.signal.aborted) {
            cache(songs.find((song) => !song.trashed));
            setRecent({
              org: orgId!,
              songs: songs.filter((song) => !song.trashed).slice(0, 3),
            });
          }
        })
        .catch(() => {});
      fetch("/api/credits", { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((a) => setAccount(a))
        .catch(() => {});
    }
    refresh();
    window.addEventListener("songs-changed", refresh);
    return () => {
      controller.abort();
      window.removeEventListener("songs-changed", refresh);
    };
  }, [orgId, path, cache]);
  return (
    <aside>
      <Link className="logo" aria-label="OpenMusik" href="/">
        <span aria-hidden>
          {[14, 26, 19, 30, 12].map((height) => (
            <i key={height} style={{ height }} />
          ))}
        </span>
        <strong>OpenMusik</strong>
      </Link>
      <nav aria-label="Workspace">
        {destinations.map(([href, label, Icon]) => (
          <Link
            key={href}
            href={href}
            aria-current={
              path === href ||
              (href === "/" && ["/create", "/custom"].includes(path))
                ? "page"
                : undefined
            }
          >
            <Icon />
            {label}
          </Link>
        ))}
      </nav>
      {recent && recent.org === orgId && recent.songs.length > 0 && (
        <div className="recent">
          <small>RECENT</small>
          {recent.songs.map((song, i) => (
            <Link
              key={song.id}
              href={"/studio?song=" + encodeURIComponent(song.id)}
            >
              <Art id={i} />
              <span className="truncate">{song.name}</span>
            </Link>
          ))}
        </div>
      )}
      <div className="sidebar-account grid gap-3 py-4 justify-items-center">
        <Link href="/billing">
          Billing ·
          {orgId &&
            account?.org === orgId &&
            (account.credits === null ? "Free" : account.credits + " credits")}
        </Link>
        {isSignedIn ? (
          <>
            <OrganizationSwitcher hidePersonal />
            <UserButton />
          </>
        ) : (
          <Link href="/sign-in">Sign in</Link>
        )}
      </div>
    </aside>
  );
}

export function TeamPicker() {
  const { isSignedIn, orgId } = useAuth();
  return (
    <>
      {isSignedIn && !orgId && (
        <div className="team-picker grid justify-center p-6">
          <OrganizationList
            hidePersonal
            afterSelectOrganizationUrl="/"
            afterCreateOrganizationUrl="/"
          />
        </div>
      )}
    </>
  );
}
