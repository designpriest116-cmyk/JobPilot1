// Prepares the browser extension for one JobPilot address:
//   npm run build:extension -- https://your-app-address
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

let url;
try {
  url = new URL(process.argv[2]);
} catch {
  url = null;
}
const local = url?.hostname === "localhost";
if (!url || (url.protocol !== "https:" && !local)) {
  console.error("Give the address of your live app, for example:\n  npm run build:extension -- https://your-app.example.com");
  process.exit(1);
}

const source = fileURLToPath(new URL("../extension/", import.meta.url));
const out = `${source}dist/`;
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const name of readdirSync(source)) if (name !== "dist") cpSync(source + name, out + name);

// Match patterns cannot hold a port, so a local address covers every port on this machine.
const origin = local ? `${url.protocol}//localhost` : url.origin;
writeFileSync(`${out}manifest.json`, readFileSync(`${source}manifest.json`, "utf8").replaceAll("__APP_ORIGIN__", origin));
console.log(`Extension for ${url.origin} is ready in extension/dist`);
