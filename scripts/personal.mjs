import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
if (process.env.VERCEL || Number(process.versions.node.split(".")[0]) < 24) {
  throw new Error("Run personal Readopp locally with Node.js 24 or newer.");
}
process.umask(0o077);
process.env.READOPP_PERSONAL = "1";
process.env.NEXT_TELEMETRY_DISABLED = "1";
const next = "node_modules/next/dist/bin/next";
function run(args) {
  const result = spawnSync(process.execPath, [next, ...args], { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function newer(path, since) {
  if (!existsSync(path)) return false;
  const stat = statSync(path);
  return stat.mtimeMs > since ||
    (stat.isDirectory() && readdirSync(path).some(name => newer(join(path, name), since)));
}

const manifest = ".next/required-server-files.json";
function personalBuild() {
  if (!existsSync(".next/BUILD_ID") || !existsSync(manifest)) return false;
  return JSON.parse(readFileSync(manifest, "utf8")).config?.env?.NEXT_PUBLIC_READOPP_LOCAL === "1";
}
if (!personalBuild() || ["app", "components", "lib", "middleware.ts", ".env.local", "next.config.mjs", "package-lock.json", "tailwind.config.ts"]
    .some(path => newer(path, statSync(manifest).mtimeMs))) {
  run(["build"]);
}
if (!personalBuild()) throw new Error("Could not confirm a personal build.");
run(["start", "--hostname", "127.0.0.1", "--port", "3218"]);
