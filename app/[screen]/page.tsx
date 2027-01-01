import { SongCreator } from "@/components/song-creator";
import { SavedSongs } from "@/components/saved-songs";
import { PricingTable } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";
export default async function Page({
  params,
}: {
  params: Promise<{ screen: string }>;
}) {
  const { screen } = await params;
  if (screen === "create" || screen === "custom")
    return <SongCreator custom={screen === "custom"} />;
  if (!["library", "billing"].includes(screen)) notFound();
  const { userId, orgId, redirectToSignIn } = await auth();
  if (!userId) return redirectToSignIn();
  if (!orgId) return null;
  return (
    <section className="wide">
      {screen === "library" ? (
        <SavedSongs />
      ) : (
        <>
          <h1>Team billing</h1>
          <PricingTable for="organization" />
        </>
      )}
    </section>
  );
}
