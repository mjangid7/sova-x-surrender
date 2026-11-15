// Puts the app's web build (apps/mobile/dist) at /app on the website. Run before
// `next build`; turbo builds the app first. Without a build, the site still builds and
// /app shows Next's not-found page.
import { cpSync, existsSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const from = fileURLToPath(new URL("../../mobile/dist", import.meta.url));
const to = fileURLToPath(new URL("../public/app", import.meta.url));

rmSync(to, { recursive: true, force: true });
if (existsSync(`${from}/index.html`)) {
  cpSync(from, to, { recursive: true });
  console.log("Copied the app's web build to public/app");
} else {
  console.warn("No app web build at apps/mobile/dist; /app will not be served");
}
