# Earn Aggregator API

A high-performance, serverless-ready API that aggregates flexible earn product APYs from major crypto exchanges. Built with Fastify, TypeScript, and Upstash Redis.

## Features

- **Framework**: Fastify + TypeScript for speed and type safety.
- **Caching**: Upstash Redis for serverless-compatible, persistent caching (7-day TTL).
- **Aggregated Data**: Fetches flexible earn APYs from:
  - Binance
  - Bybit
  - Bitget
  - MEXC
  - Gate.io
- **Serverless**: Optimized for Vercel Serverless Functions.
- **Scheduled Updates**: Automated cache refreshing via Vercel Cron.
- **Rate Limiting**: Built-in protection using `@fastify/rate-limit`.

## Supported Assets

| Asset | Type |
|-------|------|
| USDT | Stablecoin |
| USDC | Stablecoin |
| BTC | Bitcoin |
| ETH | Ethereum |
| SOL | Solana |

## API Endpoints

### Public Endpoints

- `GET /`
  - Returns an HTML homepage with API documentation.

- `GET /health`
  - Returns system status, timestamp, and last cache update time.

- `GET /api/v1/earn-products`
  - Returns the aggregated list of earn products.
  - Automatically triggers a cache refresh for missing exchange data if enabled.

### Internal Endpoints

- `GET /api/cron`
  - Secured endpoint triggered by Vercel Cron to refresh data every 6 hours.
  - Requires `Authorization: Bearer <CRON_SECRET>`.

## Configuration

Create a `.env` file in the root directory:

```env
# Server
PORT=3030

# Redis (Upstash / Vercel KV)
KV_REST_API_URL=your_upstash_url
KV_REST_API_TOKEN=your_upstash_token

# Security
CRON_SECRET=your_cron_secret

# Exchange Configuration (Optional - Defaults available)
# Set ENABLED=true/false to toggle specific exchanges
```

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```

2. Run in development mode:
   ```bash
   npm run dev
   ```

3. Build for production:
   ```bash
   npm run build
   ```

## Vercel Deployment

This project is configured for seamless Vercel deployment.

1. **Push to GitHub/GitLab/Bitbucket**.
2. **Import Project** in Vercel.
3. **Set Environment Variables**:
   - `KV_REST_API_URL`
   - `KV_REST_API_TOKEN`
   - `CRON_SECRET`
4. **Deploy**.

Vercel will automatically detect `vercel.json` and configure the cron job to run every 6 hours.
