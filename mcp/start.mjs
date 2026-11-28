// Launcher for VoiceOS: works from any folder, needs only `node` on PATH (no npx, no cwd assumptions).
// VoiceOS command:  node C:/path/to/maestro-voiceos/mcp/start.mjs
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tsx = join(root, "node_modules", "tsx", "dist", "cli.mjs");

// stdio is inherited so the MCP messages pass straight through to VoiceOS.
const child = spawn(process.execPath, [tsx, join(root, "mcp", "server.ts")], { stdio: "inherit", cwd: root });
child.on("exit", (code) => process.exit(code ?? 0));
child.on("error", (err) => {
  console.error("Maestro MCP failed to start:", err.message);
  process.exit(1);
});
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => child.kill(sig));
