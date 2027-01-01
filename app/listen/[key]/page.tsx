import { shared } from "@/lib/share";
import { notFound } from "next/navigation";
export default async function Listen({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  const song = await shared(key);
  if (!song) notFound();
  const src = "/api/listen/" + key;
  return (
    <section className="wide grid gap-5">
      <h1>{song.name}</h1>
      <audio
        controls
        controlsList={song.downloads ? "" : "nodownload"}
        src={src}
      />
      {song.downloads && (
        <a href={src + "?download=1"} download>
          Download MP3
        </a>
      )}
    </section>
  );
}
