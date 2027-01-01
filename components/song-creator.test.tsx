// @vitest-environment jsdom
import { StrictMode } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SongCreator } from "./song-creator";

vi.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ isLoaded: true, isSignedIn: true }),
  useClerk: () => ({}),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(location.search),
}));
vi.mock("@trigger.dev/react-hooks", () => ({ useRealtimeRun: () => ({}) }));

const key = "openmusik.pendingSong";
const draft = {
  prompt: "Soft piano",
  title: "Dawn",
  lyrics: "Test verse",
  useLyrics: true,
  instrumental: false,
  seconds: 60,
};
const pending = { id: "original", draft, expires: Date.now() + 900_000 };

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({ id: "run", publicAccessToken: "test" }, { status: 202 }),
    ),
  );
});

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function returnFromClerk(id = pending.id) {
  history.replaceState(null, "", "/create?tab=new&resumeSong=" + id);
  const view = render(
    <StrictMode>
      <SongCreator />
    </StrictMode>,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(location.search).toBe("?tab=new");
  return view;
}

it("restores the draft and posts once even when the return URL is revisited", async () => {
  sessionStorage.setItem(key, JSON.stringify(pending));
  const view = await returnFromClerk();
  expect(sessionStorage.getItem(key)).toBeNull();
  for (const value of [draft.prompt, draft.title, draft.lyrics]) {
    expect(screen.getByDisplayValue(value)).toBeTruthy();
  }
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledWith(
    "/api/songs",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({
        prompt: "Soft piano\nSing these lyrics:\nTest verse",
        title: "Dawn",
        seconds: 60,
        instrumental: false,
      }),
    }),
  );

  view.unmount();
  await returnFromClerk();
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("preserves a different pending draft for its own return", async () => {
  const saved = JSON.stringify(pending);
  sessionStorage.setItem(key, saved);
  const view = await returnFromClerk("other");
  expect(sessionStorage.getItem(key)).toBe(saved);
  expect(fetch).not.toHaveBeenCalled();
  view.unmount();
  await returnFromClerk();
  expect(fetch).toHaveBeenCalledTimes(1);
});

it.each([
  ["unreadable JSON", "{", "{"],
  ["invalid matching draft", JSON.stringify({ ...pending, draft: {} }), null],
  ["expired return", JSON.stringify({ ...pending, expires: 0 }), null],
])("never posts for %s", async (_, saved, remaining) => {
  sessionStorage.setItem(key, saved!);
  await returnFromClerk();
  expect(sessionStorage.getItem(key)).toBe(remaining);
  expect(fetch).not.toHaveBeenCalled();
});

it.each([
  ["keeps newer inline edits", "newer words", "newer words"],
  ["accepts the draft without edits", null, "AI draft"],
])(
  "%s when a lyrics request finishes after closing the dialog",
  async (_, edit, expected) => {
    vi.useRealTimers();
    let finish!: (response: Response) => void;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            finish = resolve;
          }),
      ),
    );
    render(<SongCreator custom />);
    const inline = screen.getByLabelText("Lyrics");
    fireEvent.change(screen.getByLabelText("Song description"), {
      target: { value: "soft piano" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Expand" }));
    fireEvent.click(screen.getByRole("button", { name: /Write with AI/ }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    if (edit) fireEvent.change(inline, { target: { value: edit } });
    fireEvent.click(screen.getByRole("button", { name: "Expand" }));
    expect(
      screen.getByRole("button", { name: /Writing/ }).matches(":disabled"),
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await act(async () => finish(Response.json({ text: "AI draft", cost: 1 })));
    expect((inline as HTMLTextAreaElement).value).toBe(expected);
  },
);
