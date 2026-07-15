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

// Pro Bot's level-up messages look like:
//   "GG <@123>, you just advanced to **level 5**! 🎉"
// We match any bot message that mentions a level advancement.
const LEVELUP_PATTERNS = [
  /advanced to \*\*level \d+\*\*/i,   // Pro Bot default
  /reached level \d+/i,               // common variant
  /just leveled up/i,                 // generic variant
  /level up.*level \d+/i,             // another variant
  /🎉.*level \d+/i,                   // emoji variant
  /level \d+.*🎉/i,
];

function isLevelUpMessage(message: Message): boolean {
  // Only react to other bots (Pro Bot sends the level-up as a bot)
  if (!message.author.bot) return false;
  const content = message.content;
  return LEVELUP_PATTERNS.some((pattern) => pattern.test(content));
}

async function handleMessage(message: Message) {
  if (!isLevelUpMessage(message)) return;
  if (message.channel.type !== ChannelType.GuildText) return;

  const channel = message.channel as TextChannel;

  try {
    // Post leaderboard prompt right after the level-up message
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

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Message, Partials.Channel],
});

client.once(Events.ClientReady, (c) => {
  console.log(`✅ Level-Up Bot bereit — eingeloggt als ${c.user.tag}`);
  console.log(`Überwacht ${c.guilds.cache.size} Server`);
});

client.on(Events.MessageCreate, handleMessage);

client.on(Events.Error, (err) => {
  console.error("Discord Fehler:", err);
});

client.login(TOKEN);
