import { SongCreator } from "@/components/song-creator";
import { SavedSongs } from "@/components/saved-songs";

import { auth } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";
export default async function Page({
  params,
  searchParams,
}: {
  searchParams: Promise<{ song?: string }>;
  params: Promise<{ screen: string }>;
}) {
  const { screen } = await params;
  if (screen === "create" || screen === "custom")
    return <SongCreator custom={screen === "custom"} />;
  if (!["library", "studio", "trash", "workspaces"].includes(screen))
    notFound();
  const { userId, orgId, redirectToSignIn } = await auth();
  if (!userId) return redirectToSignIn();
  if (!orgId) return null;
  return (
    <section
      className={
        screen === "studio"
          ? "studio-page"
          : screen === "library"
            ? "h-full"
            : "wide"
      }
    >
      <SavedSongs screen={screen} selected={(await searchParams).song} />
    </section>
  );
}
