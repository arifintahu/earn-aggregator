import Fastify, { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import NodeCache from 'node-cache';
import rateLimit from '@fastify/rate-limit';
import dotenv from 'dotenv';
import { EarnItem } from './types';

// Load environment variables
dotenv.config();

const app: FastifyInstance = Fastify({
  logger: true
});

// Initialize in-memory cache with a default TTL of 60 seconds
const cache = new NodeCache({ stdTTL: 60 });

// Register Rate Limiter
app.register(rateLimit, {
  max: 100,
  timeWindow: '1 minute'
});

// Mock Data
const MOCK_EARNS: EarnItem[] = [
  {
    name: 'binance',
    asset: 'USDT',
    subscriptions: [
      { type: 'main', apr: 0.207, tier: { min: 0, max: 500 } },
      { type: 'bonus', apr: 0.207, tier: { min: 500, max: -1 } }
    ],
    updatedAt: new Date()
  }
];

// Homepage
app.get('/', async (request: FastifyRequest, reply: FastifyReply) => {
  return 'Earn Aggregator API';
});

// Health Check Endpoint
app.get('/health', async (request: FastifyRequest, reply: FastifyReply) => {
  return {
    status: 'ok',
    timestamp: new Date().toISOString()
  };
});

// Earns Endpoint
app.get('/api/v1/earns', async (request: FastifyRequest, reply: FastifyReply) => {
  const cacheKey = 'earns_data';
  
  // Try to get data from cache
  const cachedData = cache.get<EarnItem[]>(cacheKey);
  
  if (cachedData) {
    app.log.info('Serving from cache');
    return cachedData;
  }

  // Simulate data fetching (using mock data)
  app.log.info('Cache miss, fetching data');
  const data = MOCK_EARNS;

  // Store in cache
  cache.set(cacheKey, data);

  return data;
});

// Vercel Serverless Function Handler
export default async function handler(req: any, res: any) {
  await app.ready();
  app.server.emit('request', req, res);
}

// Local Development
if (require.main === module) {
  app.listen({ port: 3000 }, (err, address) => {
    if (err) {
      app.log.error(err);
      process.exit(1);
    }
    console.log(`Server listening at ${address}`);
  });
}
