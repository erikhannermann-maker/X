/**
 * Railway / Production launcher — starts all Discord bots permanently.
 * Auto-restarts any bot that crashes.
 */
import { spawn } from "node:child_process";

const ts = () => new Date().toISOString();

const BOTS = [
  {
    name: "Mod Bot (Zensor)",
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

function launch(bot) {
  const proc = spawn(bot.cmd, bot.args, {
    cwd: process.cwd(),
    env: { ...process.env, ...bot.env },
    stdio: "inherit",
  });

  proc.on("exit", (code, signal) => {
    const why = signal ?? `code ${code}`;
    console.warn(`[${ts()}] ⚠️  ${bot.name} beendet (${why}) — Neustart in 5s...`);
    setTimeout(() => launch(bot), 5000);
  });

  proc.on("error", (err) => {
    console.error(`[${ts()}] ❌ ${bot.name} Fehler: ${err.message} — Neustart in 5s...`);
    setTimeout(() => launch(bot), 5000);
  });

  console.log(`[${ts()}] ✅ ${bot.name} gestartet`);
}

console.log(`[${ts()}] ══════════════════════════════════════`);
console.log(`[${ts()}]   Discord Bots — Railway 24/7 Runner  `);
console.log(`[${ts()}] ══════════════════════════════════════`);

for (const bot of BOTS) launch(bot);

process.on("SIGTERM", () => {
  console.log(`[${ts()}] SIGTERM — beende gracefully...`);
  process.exit(0);
});
