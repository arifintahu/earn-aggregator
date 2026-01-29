import 'dotenv/config'; // Load environment variables first
import Fastify, { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import NodeCache from 'node-cache';
import rateLimit from '@fastify/rate-limit';
import cron from 'node-cron';
import { binanceClient, bybitClient } from './clients';

export const app: FastifyInstance = Fastify({
  logger: true
});

// Initialize in-memory cache
// Default TTL 0 (unlimited) because we manage updates via cron
const cache = new NodeCache({ stdTTL: 0 });

// Register Rate Limiter
app.register(rateLimit, {
  max: 100,
  timeWindow: '1 minute'
});

async function refreshEarnProductsCache() {
  app.log.info('Refreshing earn products cache...');
  try {
    const [binanceProducts, bybitProducts] = await Promise.all([
      binanceClient.getEarnProducts(),
      bybitClient.getEarnProducts()
    ]);
    
    const products = [...binanceProducts, ...bybitProducts];

    products.forEach(product => {
      const key = `${product.name}-${product.asset}`;
      cache.set(key, product);
    });
    
    app.log.info(`Cache refreshed with ${products.length} items.`);
  } catch (error) {
    app.log.error(`Failed to refresh earn products cache: ${error}`);
  }
}

// Cron job to run every 24 hours
// '0 0 * * *' = at 00:00 every day
cron.schedule('0 0 * * *', () => {
  refreshEarnProductsCache();
});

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
app.get('/api/v1/earn-products', async (request: FastifyRequest, reply: FastifyReply) => {
  let keys = cache.keys();
  
  if (keys.length === 0) {
    app.log.info('Cache empty, triggering refresh');
    await refreshEarnProductsCache();
    keys = cache.keys();
  } else {
    app.log.info('Serving from cache');
  }

  const cachedData = cache.mget(keys);
  return Object.values(cachedData);
});

// Vercel Serverless Function Handler
export default async function handler(req: any, res: any) {
  await app.ready();
  app.server.emit('request', req, res);
}

// Local Development
if (require.main === module) {
  const PORT = parseInt(process.env.PORT || '3030');
  app.listen({ port: PORT }, (err, address) => {
    if (err) {
      app.log.error(err);
      process.exit(1);
    }
    console.log(`Server listening at ${address}`);
  });
}
