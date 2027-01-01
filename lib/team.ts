import { clerkClient } from "@clerk/nextjs/server";
import { balance, credit } from "./ledger";

export async function teamCredits(org: string) {
  const clerk = await clerkClient();
  const sub = await clerk.billing.getOrganizationBillingSubscription(org);
  const item = sub.subscriptionItems.find(
    (i) =>
      i.plan?.slug === "team" &&
      i.status === "active" &&
      i.planPeriod === "month" &&
      !i.isFreeTrial &&
      i.periodStart <= Date.now() &&
      i.periodEnd &&
      i.periodEnd > Date.now(),
  );
  if (!item) return null;
  await credit(org, "team:" + item.periodStart, 30000);
  return balance(org);
}
