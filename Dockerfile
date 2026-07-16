FROM node:20-slim

# Install pnpm
RUN npm install -g pnpm@10

WORKDIR /app

# Copy workspace config first (better layer caching)
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY tsconfig.base.json ./

# Copy only the bot packages
COPY artifacts/discord-mod-bot ./artifacts/discord-mod-bot
COPY artifacts/discord-levelup-bot ./artifacts/discord-levelup-bot
COPY start-bots.mjs ./

# Install dependencies
RUN pnpm install --frozen-lockfile

CMD ["node", "start-bots.mjs"]
