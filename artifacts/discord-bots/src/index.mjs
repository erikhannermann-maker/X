/**
 * Combined Discord Bots launcher.
 * Starts the Mod Bot and Level-Up Bot as child processes
 * and restarts either one automatically if it exits.
 */
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../../..");

const BOTS = [
  {
    name: "Mod Bot",
    cmd: "pnpm",
    args: ["--filter", "@workspace/discord-mod-bot", "run", "dev"],
    env: { DISCORD_MOD_BOT_TOKEN: process.env.DISCORD_MOD_BOT_TOKEN },
  },
  {
    name: "Level-Up Bot",
    cmd: "pnpm",
    args: ["--filter", "@workspace/discord-levelup-bot", "run", "dev"],
    env: { DISCORD_LEVELUP_BOT_TOKEN: process.env.DISCORD_LEVELUP_BOT_TOKEN },
  },
];

function timestamp() {
  return new Date().toISOString();
}

function launchBot(bot) {
  console.log(`[${timestamp()}] 🚀 Starte ${bot.name}...`);

  const proc = spawn(bot.cmd, bot.args, {
    cwd: ROOT,
    env: { ...process.env, ...bot.env },
    stdio: "inherit",
  });

  proc.on("exit", (code, signal) => {
    const reason = signal ? `Signal ${signal}` : `Exit-Code ${code}`;
    console.warn(`[${timestamp()}] ⚠️  ${bot.name} beendet (${reason}) — starte in 5s neu...`);
    setTimeout(() => launchBot(bot), 5000);
  });

  proc.on("error", (err) => {
    console.error(`[${timestamp()}] ❌ Fehler beim Starten von ${bot.name}:`, err.message);
    setTimeout(() => launchBot(bot), 5000);
  });

  return proc;
}

console.log(`[${timestamp()}] ═══════════════════════════════════`);
console.log(`[${timestamp()}]   Discord Bots — Permanent Runner  `);
console.log(`[${timestamp()}] ═══════════════════════════════════`);

for (const bot of BOTS) {
  launchBot(bot);
}

// Keep the process alive
process.on("SIGTERM", () => {
  console.log(`[${timestamp()}] SIGTERM empfangen — Bots werden beendet.`);
  process.exit(0);
});
