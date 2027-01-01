"use client";
import {
  OrganizationSwitcher,
  OrganizationList,
  UserButton,
  useAuth,
  useUser,
  useOrganization,
} from "@clerk/nextjs";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "./ui/dropdown-menu";
import { Button } from "./ui/button";
import { RecentContext } from "./library-tools";
import { useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  Music2,
  ChevronRight,
  ChevronDown,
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
  const { user } = useUser();
  const { organization } = useOrganization();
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
  const current = ["/create", "/custom"].includes(path) ? "/" : path;
  const title =
    destinations.find(([href]) => href === current)?.[1] ??
    (path === "/billing" ? "Billing" : "Menu");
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
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="mobile-navigation"
            aria-label={`Navigation, ${title}`}
          >
            <span className="truncate">{title}</span>
            <ChevronDown />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-52 rounded-xl p-1.5">
          {destinations.map(([href, label, Icon]) => (
            <DropdownMenuItem
              asChild
              key={href}
              className="h-11 gap-3 rounded-lg px-3 aria-[current=page]:bg-primary/10 aria-[current=page]:text-primary"
            >
              <Link
                href={href}
                aria-current={current === href ? "page" : undefined}
              >
                <Icon />
                {label}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <ScrollArea className="sidebar-links">
        <nav aria-label="Workspace">
          {destinations.map(([href, label, Icon]) => (
            <Link
              key={href}
              href={href}
              aria-current={current === href ? "page" : undefined}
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
      </ScrollArea>
      <div className="sidebar-account">
        <Button asChild variant="ghost">
          <Link href="/billing" title="Billing and credits">
            <span className="credit-icon">
              <Music2 />
            </span>
            <span>
              {orgId && account?.org === orgId ? (
                account.credits === null ? (
                  "Free plan"
                ) : (
                  <>
                    {account.credits.toLocaleString("en-US")}
                    <span className="credit-unit"> credits</span>
                  </>
                )
              ) : (
                "Billing"
              )}
            </span>
            <ChevronRight />
          </Link>
        </Button>
        {isSignedIn ? (
          <>
            <div className="account-menu" title={organization?.name}>
              <OrganizationSwitcher hidePersonal />
            </div>
            <div
              className="account-menu"
              title={user?.fullName || user?.username || "Profile"}
            >
              <UserButton showName />
            </div>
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
