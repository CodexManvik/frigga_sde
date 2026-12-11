import 'dotenv/config';

const config = {
  port: Number(process.env.PORT) || 3000,
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/servicemap',
  // When set, every change (POST, PATCH, DELETE) needs header x-api-key.
  // Reads stay open. The client's dev/preview proxy adds the header itself,
  // so the key never reaches the browser bundle.
  apiKey: process.env.API_KEY || '',
  // Changes allowed per client IP per minute. 0 turns the limit off.
  writeRateLimit: Number(process.env.WRITE_RATE_LIMIT ?? 120),
  // Which proxy hops to trust for the client address (Express 'trust proxy').
  trustProxy: process.env.TRUST_PROXY || 'loopback, linklocal, uniquelocal',
  logRequests: process.env.NODE_ENV !== 'test',
};

export default config;
