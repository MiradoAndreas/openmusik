import { Composer, Songs, Details } from "@/components/workspace";
import { Studio } from "@/components/studio";
import { ScreenDialog } from "@/components/dialogs";
import { Collection } from "@/components/collection";
const screens = [
  "create",
  "custom",
  "import",
  "lyrics",
  "settings",
  "generating",
  "retry",
  "library",
  "studio",
  "replace",
  "history",
  "stems",
  "export",
  "share",
  "workspaces",
  "trash",
  "queue",
];
export const dynamicParams = false;
export function generateStaticParams() {
  return screens.map((screen) => ({ screen }));
}
export default async function Page({
  params,
}: {
  params: Promise<{ screen: string }>;
}) {
  const { screen } = await params;
  const busy = ["generating", "retry"].includes(screen);
  if (["workspaces", "trash"].includes(screen))
    return <Collection trash={screen === "trash"} />;
  if (["library", "queue"].includes(screen))
    return (
      <div className="split library">
        <Songs library />
        <Details queue={screen === "queue"} />
      </div>
    );
  return (
    <>
      {["studio", "replace", "history", "stems", "export", "share"].includes(
        screen,
      ) ? (
        <Studio />
      ) : (
        <div className="split">
          <Composer
            custom={!["create", "import"].includes(screen)}
            busy={busy}
          />
          <Songs busy={busy} />
        </div>
      )}
      <ScreenDialog id={screen} />
    </>
  );
}
