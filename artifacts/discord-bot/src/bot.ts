import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DISCORD_TOKEN = process.env.DISCORD_BOT_TOKEN;
const CHANNEL_ID = process.env.DISCORD_CHANNEL_ID;
const START = 43740;
const END = 1_000_000;
const PROGRESS_FILE = path.join(__dirname, "..", "progress.json");

if (!DISCORD_TOKEN) {
  console.error("ERROR: DISCORD_BOT_TOKEN environment variable is not set.");
  process.exit(1);
}
if (!CHANNEL_ID) {
  console.error("ERROR: DISCORD_CHANNEL_ID environment variable is not set.");
  process.exit(1);
}

function loadProgress(): number {
  try {
    if (fs.existsSync(PROGRESS_FILE)) {
      const data = JSON.parse(fs.readFileSync(PROGRESS_FILE, "utf-8"));
      if (typeof data.current === "number" && data.current >= START) {
        console.log(`Resuming from ${data.current}`);
        return data.current;
      }
    }
  } catch {
    // ignore and start fresh
  }
  return START;
}

function saveProgress(current: number) {
  fs.writeFileSync(
    PROGRESS_FILE,
    JSON.stringify({ current, updatedAt: new Date().toISOString() }, null, 2)
  );
}

async function sendMessage(content: string): Promise<{ retryAfter?: number; delayMs?: number }> {
  const res = await fetch(
    `https://discord.com/api/v10/channels/${CHANNEL_ID}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bot ${DISCORD_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ content }),
    }
  );

  if (res.status === 429) {
    const body = await res.json() as { retry_after?: number };
    const retryAfter = (body.retry_after ?? 1) * 1000;
    return { retryAfter };
  }

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Discord API error ${res.status}: ${body}`);
  }

  const remaining = parseInt(res.headers.get("x-ratelimit-remaining") ?? "1");
  const resetAfter = parseFloat(res.headers.get("x-ratelimit-reset-after") ?? "0");

  if (remaining === 0) {
    // Bucket exhausted — wait for reset
    return { delayMs: Math.ceil(resetAfter * 1000) + 50 };
  }

  // Still have quota — minimal delay
  return { delayMs: 50 };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  let current = loadProgress();

  console.log(`Discord Counting Bot`);
  console.log(`Counting from ${current} to ${END}`);
  console.log(`Total remaining: ${END - current + 1} messages`);
  console.log(`Estimated time: ~${Math.ceil((END - current) / 3600)} hours`);
  console.log(`---`);

  let messagesSent = 0;

  // Graceful shutdown: save progress on exit
  process.on("SIGTERM", () => {
    console.log(`\nShutting down. Progress saved at ${current}.`);
    saveProgress(current);
    process.exit(0);
  });
  process.on("SIGINT", () => {
    console.log(`\nInterrupted. Progress saved at ${current}.`);
    saveProgress(current);
    process.exit(0);
  });

  while (current <= END) {
    try {
      const result = await sendMessage(String(current));

      if (result.retryAfter !== undefined) {
        console.log(`Rate limited. Waiting ${result.retryAfter}ms...`);
        await sleep(result.retryAfter);
        // Retry the same number
        continue;
      }

      messagesSent++;

      if (messagesSent % 100 === 0) {
        const pct = (((current - START) / (END - START)) * 100).toFixed(2);
        console.log(
          `[${new Date().toISOString()}] Sent: ${current} | Progress: ${pct}% | Total sent: ${messagesSent}`
        );
        saveProgress(current);
      }

      current++;

      // Adaptive delay — use bucket reset time when exhausted, minimal otherwise
      await sleep(result.delayMs ?? 50);
    } catch (err) {
      console.error(`Error sending ${current}:`, err);
      saveProgress(current);
      console.log(`Retrying in 5 seconds...`);
      await sleep(5000);
    }
  }

  saveProgress(END + 1);
  console.log(`Done! Counted from ${START} to ${END}.`);
}

main();
