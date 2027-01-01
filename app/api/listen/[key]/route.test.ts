import { it, expect, vi } from "vitest";
import { GET } from "./route";
const { shared, streamSong } = vi.hoisted(() => ({
  shared: vi.fn(),
  streamSong: vi.fn(),
}));
vi.mock("@/lib/share", () => ({ shared }));
vi.mock("@/lib/stream", () => ({ streamSong }));
const context = { params: Promise.resolve({ key: "test-token" }) };
it("denies missing and revoked links and enforces download preference", async () => {
  const download = new Request(
    "https://example.org/api/listen/test-token?download=1",
  );
  shared
    .mockResolvedValueOnce(undefined)
    .mockResolvedValueOnce({ id: "private", downloads: false });
  for (let i = 0; i < 2; i++)
    expect((await GET(download, context)).status).toBe(404);
  expect(streamSong).not.toHaveBeenCalled();
  shared.mockResolvedValueOnce({ id: "allowed", downloads: true });
  streamSong.mockResolvedValueOnce(new Response("fixture"));
  expect((await GET(download, context)).status).toBe(200);
  expect(streamSong).toHaveBeenCalledWith(download, "allowed");
});
