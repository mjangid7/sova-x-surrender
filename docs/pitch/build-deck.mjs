// Builds deck.html from deck.src.html by inlining assets/*.jpg as data URIs,
// so the deck is one self-contained file. Run: node docs/pitch/build-deck.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "deck.src.html"), "utf8");
const out = src.replace(/src="(assets\/[^"]+\.jpg)"/g, (_, p) => {
  const b64 = readFileSync(join(here, p)).toString("base64");
  return `src="data:image/jpeg;base64,${b64}"`;
});
writeFileSync(join(here, "deck.html"), out);
console.log(`deck.html written (${Math.round(out.length / 1024)} KB)`);
