import 'dotenv/config'; // Load environment variables first
import Fastify, { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import rateLimit from '@fastify/rate-limit';
import cors from '@fastify/cors';
import { binanceClient, bybitClient, bitgetClient, mexcClient, gateClient, bitfinexClient, krakenClient, kucoinClient } from './clients';
import { config } from './config';
import { cache } from './cache';

export const app: FastifyInstance = Fastify({
  logger: true
});

// Register Rate Limiter
app.register(rateLimit, {
  max: 60,
  timeWindow: '1 minute'
});

// Register CORS
app.register(cors, {
  origin: (origin: string | undefined, cb: (err: Error | null, allow: boolean) => void) => {
    if (!origin) return cb(null, false);

    if (config.cors.allowedOrigins.includes(origin)) {
      return cb(null, true);
    }

    cb(new Error("Not allowed by CORS"), false);
  }
});


const clientsMap: Record<string, any> = {
  binance: binanceClient,
  bybit: bybitClient,
  bitget: bitgetClient,
  mexc: mexcClient,
  gate: gateClient,
  bitfinex: bitfinexClient,
  kraken: krakenClient,
  kucoin: kucoinClient
};

async function refreshEarnProductsCache(clientNames?: string[]) {
  const targetClients = clientNames 
    ? clientNames.filter(name => clientsMap[name]) 
    : Object.keys(clientsMap);

  if (targetClients.length === 0) {
      app.log.info('No valid clients to refresh');
      return;
  }

  app.log.info(`Refreshing earn products cache for: ${targetClients.join(', ')}...`);

  try {
    const promises = targetClients.map(name => clientsMap[name].getEarnProducts());
    const results = await Promise.allSettled(promises);

    const products: any[] = [];

    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        products.push(...result.value);
      } else {
        const clientName = targetClients[index];
        app.log.error(`Failed to fetch from ${clientName}: ${result.reason}`);
      }
    });

    // Store each product with individual key (earn_products:name:asset)
    // Failed API products are not touched, preserving their cached data
    if (products.length > 0) {
      await cache.setMany(products);
    }

    app.log.info(`Cache refreshed with ${products.length} items.`);
  } catch (error) {
    app.log.error(`Failed to refresh earn products cache: ${error}`);
  }
}

// Vercel Cron Handler
app.get('/api/cron', async (request: FastifyRequest, reply: FastifyReply) => {
  const authHeader = request.headers['authorization'];
  
  // Verify CRON_SECRET if it exists (highly recommended for production)
  // Vercel sends this automatically
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return reply.code(401).send('Unauthorized');
  }

  app.log.info('Executing cron job via API...');
  await refreshEarnProductsCache();
  await cache.setLastCronUpdate(Date.now());
  
  return { status: 'ok', message: 'Cron job executed successfully' };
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
  const lastCron = await cache.getLastCronUpdate();
  return {
    status: 'ok',
    timestamp: new Date().toISOString(),
    lastCronUpdate: lastCron ? new Date(lastCron).toISOString() : null
  };
});

// Earns Endpoint
app.get('/api/v1/earn-products', async (request: FastifyRequest, reply: FastifyReply) => {
  // Check enabled clients for missing cache data
  const enabledClients = Object.entries(config.client)
    .filter(([_, cfg]: [string, any]) => cfg.enabled)
    .map(([name]) => name);

  const missingClients: string[] = [];
  for (const clientName of enabledClients) {
      if (!(await cache.hasClientData(clientName))) {
          missingClients.push(clientName);
      }
  }

  if (missingClients.length > 0) {
    app.log.info(`Cache missing for ${missingClients.join(', ')}, triggering refresh`);
    await refreshEarnProductsCache(missingClients);
  } else {
    app.log.info('Serving from cache');
  }

  const products = await cache.getAll();
  return products;
});

// Vercel Serverless Function Handler
export default async function handler(req: any, res: any) {
  await app.ready();
  app.server.emit('request', req, res);
}

// Local Development
if (require.main === module) {
  const PORT = parseInt(process.env.PORT || '3030');
  app.listen({ port: PORT }, (err: Error | null, address: string) => {
    if (err) {
      app.log.error(err);
      process.exit(1);
    }
    console.log(`Server listening at ${address}`);
  });
}
