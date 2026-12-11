FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY scripts ./scripts
USER node
EXPOSE 3000
# Load the demo platform on first start only, then serve.
CMD ["sh", "-c", "node scripts/seed.js --if-empty && node src/server.js"]
