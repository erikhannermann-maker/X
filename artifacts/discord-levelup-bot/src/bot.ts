import {
  Client,
  GatewayIntentBits,
  Partials,
  Events,
  ChannelType,
  EmbedBuilder,
  Colors,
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
const LEVELUP_PATTERNS = [
  /advanced to \*\*level \d+\*\*/i,
  /reached level \d+/i,
  /just leveled up/i,
  /level up.*level \d+/i,
  /🎉.*level \d+/i,
  /level \d+.*🎉/i,
];

interface ProBotEntry {
  user_id: string;
  xp: number;
  level: number;
  rank?: number;
}

interface ProBotResponse {
  data: ProBotEntry[];
}

/** Fetch the Pro Bot leaderboard for a guild (top 10). */
async function fetchLeaderboard(guildId: string): Promise<ProBotEntry[] | null> {
  try {
    const url = `https://probot.io/api/v1/levels/?guild_id=${guildId}&sort=desc&page=1`;
    const res = await fetch(url, {
      headers: { "Accept": "application/json", "User-Agent": "DiscordBot" },
    });
    if (!res.ok) {
      console.warn(`Pro Bot API returned ${res.status} for guild ${guildId}`);
      return null;
    }
    const json = await res.json() as ProBotResponse;
    return Array.isArray(json.data) ? json.data.slice(0, 10) : null;
  } catch (err) {
    console.error("Fehler beim Abrufen des Leaderboards:", err);
    return null;
  }
}

/** Resolve a Discord user tag from ID using the bot client. */
async function resolveUsername(client: Client, userId: string): Promise<string> {
  try {
    const user = await client.users.fetch(userId);
    return user.username;
  } catch {
    return `<@${userId}>`;
  }
}

const MEDALS = ["🥇", "🥈", "🥉"];

/** Build and post a leaderboard embed in the channel. */
async function postLeaderboard(client: Client, channel: TextChannel, guildName: string, guildId: string) {
  const entries = await fetchLeaderboard(guildId);

  if (!entries || entries.length === 0) {
    // Fallback: API nicht erreichbar
    await channel.send("📊 Leaderboard konnte nicht geladen werden. Bitte `/leaderboard` manuell aufrufen.");
    return;
  }

  // Resolve usernames in parallel
  const names = await Promise.all(entries.map((e) => resolveUsername(client, e.user_id)));

  const lines = entries.map((e, i) => {
    const medal = MEDALS[i] ?? `**${i + 1}.**`;
    const xpStr = e.xp.toLocaleString("de-DE");
    return `${medal} ${names[i]} — Level **${e.level}** · ${xpStr} XP`;
  });

  const embed = new EmbedBuilder()
    .setTitle(`🏆 Leaderboard — ${guildName}`)
    .setDescription(lines.join("\n"))
    .setColor(Colors.Gold)
    .setFooter({ text: "Powered by Pro Bot · Aktualisiert bei Level-Up" })
    .setTimestamp();

  await channel.send({ embeds: [embed] });
}

function isLevelUpMessage(message: Message): boolean {
  if (!message.author.bot) return false;
  return LEVELUP_PATTERNS.some((p) => p.test(message.content));
}

function createClient(): Client {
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

  client.on(Events.MessageCreate, async (message: Message) => {
    if (!isLevelUpMessage(message)) return;
    if (message.channel.type !== ChannelType.GuildText) return;
    if (!message.guild) return;

    const channel = message.channel as TextChannel;
    console.log(`[${new Date().toISOString()}] Level-Up erkannt in #${channel.name} (${message.guild.name}) — lade Leaderboard...`);

    try {
      await postLeaderboard(client, channel, message.guild.name, message.guild.id);
    } catch (err) {
      console.error("Fehler beim Posten des Leaderboards:", err);
    }
  });

  client.on(Events.Error, (err) => {
    console.error(`[${new Date().toISOString()}] Discord Fehler (bot bleibt online):`, err);
  });

  client.on(Events.ShardDisconnect, (event, shardId) => {
    console.warn(`[${new Date().toISOString()}] Shard ${shardId} getrennt (code ${event.code}) — verbindet automatisch neu`);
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
      await client.login(TOKEN!);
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
