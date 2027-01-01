import { expect, it, vi } from "vitest";
import { GET } from "./route";

const { auth, ownsSong, get } = vi.hoisted(() => ({
  auth: vi.fn(),
  ownsSong: vi.fn(),
  get: vi.fn(),
}));
vi.mock("@clerk/nextjs/server", () => ({ auth }));
vi.mock("@/lib/song-db", () => ({ ownsSong }));
vi.mock("@/lib/song-storage", () => ({ songStorage: () => ({ get }) }));

const id = "b9c31cf3-0330-4abc-8309-e1ef89f09f38";
const request = new Request("https://example.com/api/songs/" + id, {
  headers: { Range: "bytes=1-2" },
});
const context = { params: Promise.resolve({ id }) };

it("denies signed-out requests and other owners before accessing storage", async () => {
  auth
    .mockResolvedValueOnce({ userId: null })
    .mockResolvedValueOnce({ userId: "u", orgId: "other" });
  ownsSong.mockResolvedValueOnce(false);
  expect((await GET(request, context)).status).toBe(401);
  expect((await GET(request, context)).status).toBe(404);
  expect(ownsSong).toHaveBeenCalledWith("other", id);
  expect(get).not.toHaveBeenCalled();
});

it("streams a private byte range to the owner", async () => {
  auth.mockResolvedValueOnce({ userId: "u", orgId: "owner" });
  ownsSong.mockResolvedValueOnce(true);
  get.mockResolvedValueOnce({
    Body: { transformToWebStream: () => new Response("ab").body },
    ContentRange: "bytes 1-2/3",
    ContentLength: 2,
  });
  const result = await GET(request, context);
  expect(get).toHaveBeenCalledWith(id, "bytes=1-2");
  expect(result.status).toBe(206);
  expect(result.headers.get("content-range")).toBe("bytes 1-2/3");
  expect(result.headers.get("cache-control")).toBe("private, no-store");
  expect(await result.text()).toBe("ab");
});
