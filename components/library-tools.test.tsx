// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Playback, useEnqueue, useSongPlayback } from "./library-tools";
import type { SavedSong } from "./saved-songs";

vi.mock("@clerk/nextjs", () => ({ useAuth: () => ({ orgId: "team" }) }));

function Songs() {
  const enqueue = useEnqueue();
  const { toggleSong } = useSongPlayback();
  return (
    <>
      <button
        onClick={() =>
          toggleSong({
            id: "two",
            name: "two",
            prompt: "",
            seconds: 30,
          } as SavedSong)
        }
      >
        Play two
      </button>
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

it("plays a selection immediately, toggles pause and keeps upcoming songs", () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  const { add, audio } = setup();
  fireEvent.play(audio());
  add("three");
  add("two");
  const toggle = () => fireEvent.click(screen.getByText("Play two"));
  toggle();
  const second = audio();
  expect(second.getAttribute("src")).toBe("/api/songs/two");
  expect(play.mock.instances[0]).toBe(second);
  fireEvent.play(second);
  toggle();
  expect(second.pause).toHaveBeenCalled();
  fireEvent.pause(second);
  toggle();
  expect(play.mock.instances[1]).toBe(second);
  fireEvent.ended(second);
  expect(audio().getAttribute("src")).toBe("/api/songs/three");
  fireEvent.ended(audio());
  expect(audio().getAttribute("src")).toBe("/api/songs/three");
});
