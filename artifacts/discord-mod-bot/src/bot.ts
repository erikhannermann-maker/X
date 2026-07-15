import {
  Client,
  GatewayIntentBits,
  Partials,
  Events,
  WebhookClient,
  ChannelType,
  type TextChannel,
  type Message,
} from "discord.js";
import { buildFilter, censorText } from "./wordlist.js";

const TOKEN = process.env.DISCORD_MOD_BOT_TOKEN;

if (!TOKEN) {
  console.error("ERROR: DISCORD_MOD_BOT_TOKEN environment variable is not set.");
  process.exit(1);
}

const filter = buildFilter();

// Cache webhooks per channel so we don't recreate them on every message
const webhookCache = new Map<string, WebhookClient>();

async function getOrCreateWebhook(channel: TextChannel): Promise<WebhookClient | null> {
  if (webhookCache.has(channel.id)) return webhookCache.get(channel.id)!;

  try {
    const webhooks = await channel.fetchWebhooks();
    let wh = webhooks.find((w) => w.name === "AutoMod Censor" && w.token);

    if (!wh) {
      wh = await channel.createWebhook({ name: "AutoMod Censor" });
    }

    if (!wh.token) return null;

    const client = new WebhookClient({ id: wh.id, token: wh.token });
    webhookCache.set(channel.id, client);
    return client;
  } catch (err) {
    console.error(`Could not create webhook in #${channel.name}:`, err);
    return null;
  }
}

async function handleMessage(message: Message) {
  // Ignore bots (including ourselves)
  if (message.author.bot) return;
  if (message.channel.type !== ChannelType.GuildText) return;

  const original = message.content;
  filter.lastIndex = 0;
  if (!filter.test(original)) return;

  filter.lastIndex = 0;
  const censored = censorText(original, filter);

  const channel = message.channel as TextChannel;
  const displayName = message.member?.displayName ?? message.author.username;

  try {
    // Delete the original message
    try {
      await message.delete();
    } catch {
      // No delete permission — skip silently
    }

    // DM the user with the censored version so they know what was removed
    try {
      await message.author.send(
        `⚠️ Your message in **${(message.guild?.name ?? "the server")}** (#${channel.name}) was removed for containing inappropriate language.\n\nYour message: ${censored}`
      );
    } catch {
      // User may have DMs disabled — ignore
    }

    console.log(
      `[${new Date().toISOString()}] Censored message from ${message.author.tag} in #${channel.name}`
    );
  } catch (err) {
    console.error("Failed to censor message:", err);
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
  console.log(`✅ AutoMod bot ready — logged in as ${c.user.tag}`);
  console.log(`Monitoring ${c.guilds.cache.size} server(s)`);
});

client.on(Events.MessageCreate, handleMessage);

client.on(Events.Error, (err) => {
  console.error("Discord client error:", err);
});

client.login(TOKEN);
