import {
  Client,
  GatewayIntentBits,
  Partials,
  Events,
  ChannelType,
  type Message,
  type TextChannel,
} from "discord.js";

const TOKEN = process.env.DISCORD_LEVELUP_BOT_TOKEN;

if (!TOKEN) {
  console.error("ERROR: DISCORD_LEVELUP_BOT_TOKEN is not set.");
  process.exit(1);
}

// ── Crash-Resistenz ──────────────────────────────────────────────────────────
process.on("uncaughtException", (err) => {
  console.error(`[${new Date().toISOString()}] Uncaught exception (bot bleibt online):`, err);
});
process.on("unhandledRejection", (reason) => {
  console.error(`[${new Date().toISOString()}] Unhandled rejection (bot bleibt online):`, reason);
});
// ─────────────────────────────────────────────────────────────────────────────

// Pro Bot's level-up messages look like:
//   "GG <@123>, you just advanced to **level 5**! 🎉"
// We match any bot message that mentions a level advancement.
const LEVELUP_PATTERNS = [
  /advanced to \*\*level \d+\*\*/i,
  /reached level \d+/i,
  /just leveled up/i,
  /level up.*level \d+/i,
  /🎉.*level \d+/i,
  /level \d+.*🎉/i,
];

function isLevelUpMessage(message: Message): boolean {
  if (!message.author.bot) return false;
  const content = message.content;
  return LEVELUP_PATTERNS.some((pattern) => pattern.test(content));
}

async function handleMessage(message: Message) {
  if (!isLevelUpMessage(message)) return;
  if (message.channel.type !== ChannelType.GuildText) return;

  const channel = message.channel as TextChannel;

  try {
    await channel.send(
      `📊 **Leaderboard aktualisiert!** Schau wer gerade oben steht:\n/leaderboard`
    );
    console.log(
      `[${new Date().toISOString()}] Level-up erkannt in #${channel.name} (${message.guild?.name}), Leaderboard gepostet.`
    );
  } catch (err) {
    console.error("Fehler beim Senden der Leaderboard-Nachricht:", err);
  }
}

function createClient() {
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
    ],
    partials: [Partials.Message, Partials.Channel],
  });

  client.once(Events.ClientReady, (c) => {
    console.log(`[${new Date().toISOString()}] ✅ Level-Up Bot online — ${c.user.tag} | ${c.guilds.cache.size} Server`);
  });

  client.on(Events.MessageCreate, handleMessage);

  client.on(Events.Error, (err) => {
    console.error(`[${new Date().toISOString()}] Discord Fehler (bot bleibt online):`, err);
  });

  client.on(Events.ShardDisconnect, (event, shardId) => {
    console.warn(`[${new Date().toISOString()}] Shard ${shardId} getrennt (code ${event.code}) — discord.js verbindet automatisch neu`);
  });

  client.on(Events.ShardReconnecting, (shardId) => {
    console.log(`[${new Date().toISOString()}] Shard ${shardId} verbindet neu...`);
  });

  client.on(Events.ShardResume, (shardId) => {
    console.log(`[${new Date().toISOString()}] Shard ${shardId} wieder verbunden ✅`);
  });

  return client;
}

async function start() {
  let retryDelay = 5000;
  while (true) {
    const client = createClient();
    try {
      await client.login(TOKEN);
      await new Promise<void>((_, reject) => {
        client.once(Events.Error, reject);
      });
    } catch (err) {
      console.error(`[${new Date().toISOString()}] Login fehlgeschlagen, versuche in ${retryDelay / 1000}s erneut:`, err);
    } finally {
      try { client.destroy(); } catch {}
    }
    await new Promise((r) => setTimeout(r, retryDelay));
    retryDelay = Math.min(retryDelay * 2, 60_000);
  }
}

start();
