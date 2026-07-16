/**
 * Production launcher — starts the API server + all Discord bots.
 * Runs on a Reserved VM so everything stays online 24/7.
 */
import { spawn } from "node:child_process";

const ts = () => new Date().toISOString();

const SERVICES = [
  {
    name: "API Server",
    args: ["node", "--enable-source-maps", "artifacts/api-server/dist/index.mjs"],
    env: { PORT: "8080", NODE_ENV: "production" },
  },
  {
    name: "Mod Bot",
    args: ["pnpm", "--filter", "@workspace/discord-mod-bot", "run", "dev"],
    env: { DISCORD_MOD_BOT_TOKEN: process.env.DISCORD_MOD_BOT_TOKEN },
  },
  {
    name: "Level-Up Bot",
    args: ["pnpm", "--filter", "@workspace/discord-levelup-bot", "run", "dev"],
    env: { DISCORD_LEVELUP_BOT_TOKEN: process.env.DISCORD_LEVELUP_BOT_TOKEN },
  },
];

function launch(service) {
  const [cmd, ...args] = service.args;
  const proc = spawn(cmd, args, {
    cwd: process.cwd(),
    env: { ...process.env, ...service.env },
    stdio: "inherit",
  });

  proc.on("exit", (code, signal) => {
    const why = signal ?? `code ${code}`;
    console.warn(`[${ts()}] ⚠️  ${service.name} beendet (${why}) — Neustart in 5s...`);
    setTimeout(() => launch(service), 5000);
  });

  proc.on("error", (err) => {
    console.error(`[${ts()}] ❌ ${service.name} Fehler: ${err.message} — Neustart in 5s...`);
    setTimeout(() => launch(service), 5000);
  });

  console.log(`[${ts()}] ✅ ${service.name} gestartet`);
}

console.log(`[${ts()}] ══════════════════════════════════`);
console.log(`[${ts()}]   Production Launcher — VM Mode  `);
console.log(`[${ts()}] ══════════════════════════════════`);

for (const svc of SERVICES) launch(svc);

process.on("SIGTERM", () => { console.log(`[${ts()}] SIGTERM — beende...`); process.exit(0); });
