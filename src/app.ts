import 'dotenv/config'; // Load environment variables first
import Fastify, { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import NodeCache from 'node-cache';
import rateLimit from '@fastify/rate-limit';
import cors from '@fastify/cors';
import cron from 'node-cron';
import { binanceClient, bybitClient, bitgetClient } from './clients';
import { config } from './config';

export const app: FastifyInstance = Fastify({
  logger: true
});

// Initialize in-memory cache
// Default TTL 0 (unlimited) because we manage updates via cron
const cache = new NodeCache({ stdTTL: 0 });

// Register Rate Limiter
app.register(rateLimit, {
  max: 60,
  timeWindow: '1 minute'
});

// Register CORS
app.register(cors, {
  origin: (origin, cb) => {
    if (!origin) return cb(null, false);

    if (config.cors.allowedOrigins.includes(origin)) {
      return cb(null, true);
    }

    // cb(new Error("Not allowed by CORS"), false);
    // Allow all for now if strict mode is not required, but user asked for specific allowed list.
    // However, failing strictly might break things if user forgot something.
    // Given the prompt "setup cors with env urls allowed localhost, and ...", strictly following means blocking others.
    cb(new Error("Not allowed by CORS"), false);
  }
});

async function refreshEarnProductsCache() {
  app.log.info('Refreshing earn products cache...');
  try {
    const results = await Promise.allSettled([
      binanceClient.getEarnProducts(),
      bybitClient.getEarnProducts(),
      bitgetClient.getEarnProducts()
    ]);
    
    const products: any[] = [];
    
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        products.push(...result.value);
      } else {
        const clientName = ['Binance', 'Bybit', 'Bitget'][index];
        app.log.error(`Failed to fetch from ${clientName}: ${result.reason}`);
      }
    });
    
    products.forEach(product => {
      const key = `${product.name}-${product.asset}`;
      cache.set(key, product);
    });
    
    app.log.info(`Cache refreshed with ${products.length} items.`);
  } catch (error) {
    app.log.error(`Failed to refresh earn products cache: ${error}`);
  }
}

// Cron job to run every 12 hours
// '0 */12 * * *' = at minute 0 past every 12th hour
cron.schedule('0 */12 * * *', () => {
  refreshEarnProductsCache();
});

// Homepage
app.get('/', async (request: FastifyRequest, reply: FastifyReply) => {
  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Earn Aggregator API</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 800px; margin: 0 auto; padding: 2rem; line-height: 1.5; color: #333; }
    h1 { margin-bottom: 1rem; }
    ul { list-style: none; padding: 0; }
    li { margin-bottom: 1rem; padding: 1rem; border: 1px solid #eaeaea; border-radius: 8px; transition: border-color 0.15s ease; }
    li:hover { border-color: #0070f3; }
    a { text-decoration: none; color: inherit; display: block; }
    .method { display: inline-block; background: #0070f3; color: white; padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.8rem; font-weight: bold; margin-right: 0.5rem; }
    .path { font-family: monospace; font-size: 1.1rem; font-weight: 600; color: #0070f3; }
    .desc { display: block; margin-top: 0.5rem; color: #666; font-size: 0.9rem; }
  </style>
</head>
<body>
  <h1>Earn Aggregator API</h1>
  <p>Available endpoints:</p>
  <ul>
    <li>
      <a href="/health">
        <div><span class="method">GET</span><span class="path">/health</span></div>
        <span class="desc">Check API system status and timestamp</span>
      </a>
    </li>
    <li>
      <a href="/api/v1/earn-products">
        <div><span class="method">GET</span><span class="path">/api/v1/earn-products</span></div>
        <span class="desc">Get aggregated earn products from Binance, Bybit, and Bitget</span>
      </a>
    </li>
  </ul>
</body>
</html>`;
  
  reply.type('text/html');
  return html;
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
