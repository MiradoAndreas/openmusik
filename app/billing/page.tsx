import { PricingTable } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
export default async function Billing() {
  const { userId, orgId, redirectToSignIn } = await auth();
  if (!userId) return redirectToSignIn();
  if (!orgId) return null;
  return (
    <section className="wide">
      <h1 className="pb-6">Team billing</h1>
      <PricingTable for="organization" />
    </section>
  );
}
