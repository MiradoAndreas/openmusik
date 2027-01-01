// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Playback, useEnqueue } from "./library-tools";
import type { SavedSong } from "./saved-songs";

vi.mock("@clerk/nextjs", () => ({ useAuth: () => ({ orgId: "team" }) }));

function Songs() {
  const enqueue = useEnqueue();
  return (
    <>
      {["one", "two", "three"].map((id) => (
        <button
          key={id}
          onClick={() =>
            enqueue({ id, name: id, prompt: "", seconds: 30 } as SavedSong)
          }
        >
          {id}
        </button>
      ))}
    </>
  );
}

function setup() {
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  const { container } = render(
    <Playback>
      <Songs />
    </Playback>,
  );
  const add = (id: string) =>
    fireEvent.click(screen.getByRole("button", { name: id }));
  add("one");
  return { add, audio: () => container.querySelector("audio")! };
}
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("starts the next addition after the queue ends, including repeated songs", () => {
  const { add, audio } = setup();
  const first = audio();
  fireEvent.ended(first);
  add("two");
  expect(audio().getAttribute("src")).toBe("/api/songs/two");
  expect(audio().autoplay).toBe(true);
  const second = audio();
  fireEvent.ended(second);
  add("two");
  expect(audio()).not.toBe(second);
});

it("preserves paused playback and explicit replay when adding songs", () => {
  const { add, audio } = setup();
  const first = audio();
  fireEvent.play(first);
  fireEvent.pause(first);
  add("two");
  expect(audio()).toBe(first);
  fireEvent.ended(first);
  const second = audio();
  expect(second.getAttribute("src")).toBe("/api/songs/two");
  fireEvent.ended(second);
  fireEvent.play(second);
  add("three");
  expect(audio()).toBe(second);
});
