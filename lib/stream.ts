import { songStorage } from "./song-storage";
export async function streamSong(request: Request, id: string) {
  const range = request.headers.get("range");
  if (range && !/^bytes=(?:\d+-\d*|-\d+)$/.test(range))
    return new Response(null, { status: 416 });
  try {
    const audio = await songStorage().get(id, range);
    const headers = new Headers({
      "Content-Type": "audio/mpeg",
      "Cache-Control": "private, no-store",
      "Accept-Ranges": "bytes",
    });
    if (audio.ContentRange) headers.set("Content-Range", audio.ContentRange);
    if (audio.ContentLength != null)
      headers.set("Content-Length", String(audio.ContentLength));
    return new Response(audio.Body?.transformToWebStream(), {
      headers,
      status: audio.ContentRange ? 206 : 200,
    });
  } catch (error) {
    const status = (error as { $metadata?: { httpStatusCode?: number } })
      .$metadata?.httpStatusCode;
    return new Response(null, {
      status: status === 416 || status === 404 ? status : 502,
    });
  }
}
