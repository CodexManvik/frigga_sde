FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY scripts ./scripts
EXPOSE 3000
# Load the demo platform, then serve. The seed replaces existing data.
CMD ["sh", "-c", "node scripts/seed.js && node src/server.js"]
