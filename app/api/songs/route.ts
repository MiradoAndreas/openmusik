import { generateSpeech } from "ai";
import { durations, model, promptLimit } from "@/lib/music";

export const maxDuration = 300;

function failure(error: string, status: number) {
  return Response.json({ error }, { status });
}

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return failure("Send a JSON song description.", 415);
  const body = await request.json().catch(() => null);
  if (
    typeof body?.prompt !== "string" ||
    !body.prompt.trim() ||
    body.prompt.length > promptLimit ||
    !durations.includes(body.seconds) ||
    typeof body.instrumental !== "boolean"
  )
    return failure(
      "Check your description, duration and instrumental setting.",
      400,
    );

  try {
    const { audio } = await generateSpeech({
      model,
      text: body.prompt.trim(),
      maxRetries: 0,
      abortSignal: request.signal,
      providerOptions: {
        elevenlabs: {
          musicLengthMs: body.seconds * 1000,
          forceInstrumental: body.instrumental,
        },
      },
    });
    return new Response(new Uint8Array(audio.uint8Array), {
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    const status =
      error instanceof Error && "statusCode" in error
        ? error.statusCode
        : undefined;
    if (status === 429)
      return failure(
        "Gateway rate limit reached. Wait a moment before trying again.",
        429,
      );
    if (status === 402)
      return failure(
        "Insufficient AI Gateway credits. Check your remaining balance.",
        402,
      );
    if (
      status === 401 ||
      status === 403 ||
      (error instanceof Error &&
        /authentication|api key|oidc/i.test(error.message))
    )
      return failure(
        "Check the server’s AI Gateway credentials and model access.",
        503,
      );
    if (status === 400 || status === 422)
      return failure(
        "The model rejected this request. Try a different description or shorter lyrics.",
        422,
      );
    return failure(
      "Generation failed. Check Gateway usage before retrying.",
      502,
    );
  }
}
