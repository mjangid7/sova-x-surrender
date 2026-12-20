export interface SseEvent {
  event: string;
  data: unknown;
}

/**
 * Splits a server-sent event stream into events. Feed it text as it arrives; it returns
 * the complete events so far and keeps any partial one for the next chunk.
 */
export function sseParser() {
  let buffer = "";
  return (chunk: string): SseEvent[] => {
    buffer += chunk.replace(/\r\n/g, "\n");
    const events: SseEvent[] = [];
    let end: number;
    while ((end = buffer.indexOf("\n\n")) !== -1) {
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      let event = "message";
      const data: string[] = [];
      for (const line of block.split("\n")) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
      }
      if (!data.length) continue;
      try {
        events.push({ event, data: JSON.parse(data.join("\n")) });
      } catch {
        // A malformed event is skipped rather than breaking the conversation.
      }
    }
    return events;
  };
}
