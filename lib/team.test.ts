import { expect, it, vi } from "vitest";
import { teamCredits } from "./team";
import { createSong } from "@/src/trigger/create-song";

const { credit, subscription, speech, save } = vi.hoisted(() => ({
  credit: vi.fn(),
  subscription: vi.fn(),
  speech: vi.fn(),
  save: vi.fn(),
}));
vi.mock("./ledger", () => ({
  credit,
  balance: () => 30000,
  debit: () => true,
}));
vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: () => ({
    billing: { getOrganizationBillingSubscription: subscription },
  }),
}));
vi.mock("@trigger.dev/sdk", () => ({
  task: (config: unknown) => config,
  metadata: { set: vi.fn() },
}));
vi.mock("ai", () => ({ generateSpeech: speech }));
vi.mock("./song-db", () => ({ saveSong: save, database: () => () => [] }));
vi.mock("./song-storage", () => ({ songStorage: () => ({ put: vi.fn() }) }));

it("only credits a current paid Team period", async () => {
  const item = {
    plan: { slug: "team" },
    planPeriod: "month",
    status: "active",
    periodStart: Date.now() - 1000,
    periodEnd: Date.now() + 60000,
  };
  for (const invalid of [
    { status: "past_due" },
    { plan: { slug: "free_org" } },
    { isFreeTrial: true },
    { periodEnd: 1 },
  ]) {
    subscription.mockResolvedValueOnce({
      subscriptionItems: [{ ...item, ...invalid }],
    });
    expect(await teamCredits("org")).toBeNull();
  }
  expect(credit).not.toHaveBeenCalled();
  subscription.mockResolvedValueOnce({ subscriptionItems: [item] });
  expect(await teamCredits("org")).toBe(30000);
  expect(credit).toHaveBeenCalledWith("org", "team:" + item.periodStart, 30000);
});

it("keeps take one and refunds only the failed second generation", async () => {
  speech
    .mockResolvedValueOnce({ audio: { uint8Array: new Uint8Array([1]) } })
    .mockRejectedValueOnce(Error());
  const task = createSong as unknown as {
    run: (input: unknown, context: unknown) => Promise<unknown>;
  };
  await expect(
    task.run(
      {
        orgId: "org",
        prompt: "pop",
        name: "Demo",
        seconds: 30,
        instrumental: true,
        pair: true,
      },
      { ctx: { run: { id: "abc" } } },
    ),
  ).rejects.toThrow();
  expect(save).toHaveBeenCalledTimes(1);
  expect(credit).toHaveBeenCalledWith("org", "refund:abc", 90);
});
