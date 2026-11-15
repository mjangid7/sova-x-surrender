export const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, content-type, x-client-info, apikey",
  "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS",
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}

export const errors = {
  unauthorised: () => json({ error: "unauthorised" }, 401),
  invalid: (detail?: unknown) => json({ error: "invalid", detail }, 400),
  notFound: () => json({ error: "not_found" }, 404),
  conflict: (error: string) => json({ error }, 409),
};

/** A server-sent event stream: `send` writes one event, `close` ends it. */
export function eventStream() {
  const encoder = new TextEncoder();
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
    },
  });
  return {
    response: new Response(stream, {
      headers: {
        ...corsHeaders,
        "content-type": "text/event-stream",
        "cache-control": "no-cache",
        connection: "keep-alive",
      },
    }),
    send(event: string, data: unknown) {
      controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
    },
    close() {
      controller.close();
    },
  };
}

/** The path after the function name, e.g. "/coach" from "/functions/v1/me/coach". */
export function routePath(url: URL, name: string): string {
  const index = url.pathname.indexOf(`/${name}`);
  const rest = index === -1 ? url.pathname : url.pathname.slice(index + name.length + 1);
  return rest.replace(/\/+$/, "") || "/";
}
