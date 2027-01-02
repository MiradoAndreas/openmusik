import { expect, it, vi } from "vitest";
import { GET, PUT } from "./route";
import { GET as read, POST as upload } from "./audio/route";
import { songStorage } from "@/lib/song-storage";
import { database } from "@/lib/song-db";
import { audioTrack } from "@waveform-playlist/core";

let orgId = "test_" + crypto.randomUUID();
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ orgId }) }));
const project = {
  id: crypto.randomUUID(),
  name: "Demo",
  revision: 0,
  tracks: [],
  echo: true,
};
function write(data: unknown, owner = orgId) {
  return PUT(
    new Request("http://localhost/api/projects", {
      method: "PUT",
      headers: { "x-organization": owner },
      body: JSON.stringify(data),
    }),
  );
}
it("rejects stale organization and external audio references", async () => {
  expect((await write(project, "other")).status).toBe(403);
  expect(
    (
      await write({
        ...project,
        tracks: [audioTrack({ src: "https://example.com" })],
      })
    ).status,
  ).toBe(400);
});
it.runIf(process.env.TEST_PROJECTS === "1")(
  "round trips uploaded bytes and projects, isolating organizations and rejecting stale writes",
  async () => {
    const owner = orgId;
    const bytes = new Uint8Array([1, 2, 3]);
    const response = await upload(
      new Request("http://localhost/api/projects/audio", {
        method: "POST",
        headers: { "content-length": "3", "x-organization": owner },
        body: bytes,
      }),
    );
    const { src } = await response.json();
    const request = new Request("http://localhost" + src);
    try {
      expect(new Uint8Array(await (await read(request)).arrayBuffer())).toEqual(
        bytes,
      );
      const tracks = [audioTrack({ src, name: "Import" })];
      expect((await write({ ...project, tracks })).status).toBe(200);
      const edited = { ...project, tracks, revision: 1, name: "Updated" };
      expect((await write(edited)).status).toBe(200);
      expect((await write(edited)).status).toBe(409);
      expect((await (await GET()).json()).projects).toEqual([
        { ...edited, revision: 2 },
      ]);
      orgId = "test_" + crypto.randomUUID();
      expect((await (await GET()).json()).projects).toEqual([]);
      expect((await write({ ...edited, revision: 2 })).status).toBe(409);
    } finally {
      orgId = owner;
      await songStorage(owner).remove(
        new URL(request.url).searchParams.get("id")!,
      );
      await database().end();
    }
  },
  60000,
);
