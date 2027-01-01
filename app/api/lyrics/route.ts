import { auth } from "@clerk/nextjs/server";
import { generateText } from "ai";
import { credit, debit } from "@/lib/ledger";
import { teamCredits } from "@/lib/team";
export async function POST(req: Request) {
  const { orgId } = await auth();
  if (!orgId) return new Response(null, { status: 403 });
  const { prompt } = await req.json();
  if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 5000)
    return new Response(null, { status: 400 });
  const id = crypto.randomUUID();
  const hold = 12;
  if ((await teamCredits(orgId)) === null || !(await debit(orgId, id, hold)))
    return new Response(null, { status: 402 });
  let cost = 0;
  try {
    const { text, usage } = await generateText({
      model: "openai/gpt-4.1-mini",
      maxRetries: 0,
      maxOutputTokens: 1000,
      system:
        "Write original lyrics using bracketed section labels. Rewrite supplied lyrics if present. Return only the lyrics, under 1400 characters.",
      prompt,
    });
    const cached = usage.inputTokenDetails.cacheReadTokens ?? 0;
    cost = Math.max(
      1,
      Math.ceil(
        ((usage.inputTokens ?? 0) * 0.4 -
          cached * 0.3 +
          (usage.outputTokens ?? 0) * 1.6) *
          0.0012,
      ),
    );
    return Response.json({ text, cost });
  } finally {
    if (cost < hold) await credit(orgId, "refund:" + id, hold - cost);
  }
}
