import { streamSong } from "@/lib/stream";
import { shared } from "@/lib/share";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const song = await shared((await params).key);
  if (
    !song ||
    (!song.downloads && new URL(request.url).searchParams.has("download"))
  )
    return new Response(null, { status: 404 });
  return streamSong(request, song.id);
}
