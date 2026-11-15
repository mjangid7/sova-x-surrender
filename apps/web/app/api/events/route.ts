import { z } from "zod";
import { store } from "@/lib/store";
import { visitor } from "@/lib/visitor";

const body = z.object({
  kind: z.enum(["landing_view", "quiz_start"]),
  variant: z.string().max(4).optional(),
});

/** Records an anonymous funnel event. quiz_complete is recorded by the quiz endpoint. */
export async function POST(request: Request) {
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });
  const v = await visitor(parsed.data.variant);
  await store().recordEvent(parsed.data.kind, v.id, v.variant);
  return new Response(null, { status: 204 });
}
