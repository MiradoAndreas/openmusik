import { it, expect } from "vitest";
import { balance, credit, debit } from "./ledger";
import { price, isSongRequest } from "./music";
import { database } from "./song-db";

it("charges per take and rejects ambiguous take counts", () => {
  expect(price(30)).toBe(90);
  expect(price(30, true)).toBe(180);
  expect(
    isSongRequest({
      seconds: 30,
      prompt: "pop",
      instrumental: true,
      pair: "yes",
    }),
  ).toBe(false);
});
it.runIf(process.env.TEST_LEDGER === "1")(
  "grants once and serializes simultaneous spending",
  async () => {
    const org = "test_" + crypto.randomUUID();
    try {
      await Promise.all([credit(org, "period", 90), credit(org, "period", 90)]);
      expect(await balance(org)).toBe(90);
      expect(
        (await Promise.all([debit(org, "a", 90), debit(org, "b", 90)])).sort(),
      ).toEqual([false, true]);
      expect(await balance(org)).toBe(0);
      await credit(org, "refund", 90);
      expect(await balance(org)).toBe(90);
    } finally {
      await database().end();
    }
  },
  30000,
);
