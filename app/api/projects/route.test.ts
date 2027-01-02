import { claimUnusedAudio } from "@/lib/studio-audio";
import { PATCH } from "./audio/route";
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
it("cancels oversized chunked bodies before parsing without a size header", async () => {
  const cancel = vi.fn();
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(5_000_000));
      controller.enqueue(new Uint8Array(1));
    },
    cancel,
  });
  const request = new Request("http://localhost/api/projects", {
    method: "PUT",
    headers: { "x-organization": orgId },
    body,
    duplex: "half",
  } as RequestInit);
  expect((await PUT(request)).status).toBe(413);
  expect(cancel).toHaveBeenCalledOnce();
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
      expect(
        (await (await GET(new Request("http://localhost/api/projects"))).json())
          .projects,
      ).toEqual([{ id: project.id, name: edited.name }]);
      const detail = () =>
        GET(new Request("http://localhost/api/projects?id=" + project.id));
      expect((await (await detail()).json()).project).toEqual({
        ...edited,
        revision: 2,
      });
      const duplicate = { ...project, id: crypto.randomUUID(), tracks };
      expect((await write(duplicate)).status).toBe(200);
      expect((await write({ ...project, revision: 2 })).status).toBe(200);
      const sql = database();
      const expire = () =>
        sql`UPDATE studio_audio SET expires_at=now()-interval '1 day' WHERE owner_id=${owner}`;
      await expire();
      expect(await claimUnusedAudio(owner)).toHaveLength(0);
      expect(
        (await write({ ...duplicate, tracks: [], revision: 1 })).status,
      ).toBe(200);
      expect(await claimUnusedAudio(owner)).toHaveLength(0);
      await expire();
      const id = new URL(request.url).searchParams.get("id")!;
      expect(
        (
          await PATCH(
            new Request(request.url, {
              method: "PATCH",
              headers: { "x-organization": owner, "x-imports": id },
            }),
          )
        ).status,
      ).toBe(204);
      expect(await claimUnusedAudio(owner)).toHaveLength(0);
      await expire();
      expect(await claimUnusedAudio(owner)).toMatchObject([{ id }]);
      expect((await write({ ...edited, revision: 3 })).status).toBe(422);
      orgId = "test_" + crypto.randomUUID();
      expect((await detail()).status).toBe(404);
      expect(
        (await (await GET(new Request("http://localhost/api/projects"))).json())
          .projects,
      ).toEqual([]);
      expect((await write({ ...edited, revision: 2 })).status).toBe(409);
    } finally {
      orgId = owner;
      await songStorage(owner).remove(
        new URL(request.url).searchParams.get("id")!,
      );
      await database()`DELETE FROM studio_audio WHERE owner_id=${owner} AND deleting`;
      await database().end();
    }
  },
  60000,
);
