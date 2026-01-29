# Earn Aggregator API

Minimal Fastify API with TypeScript, In-Memory Caching (node-cache), and Rate Limiting.
Ready for Vercel deployment.

## Features

- **Framework**: Fastify + TypeScript
- **Caching**: Local in-memory caching using `node-cache` (simulates Redis-like key-value store).
- **Rate Limiting**: `@fastify/rate-limit`.
- **Deployment**: Vercel Serverless Functions.

## API Endpoints

- `GET /health`: Returns service status and timestamp.
- `GET /api/v1/earns`: Returns earn opportunities list (cached).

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

This project is configured for "Zero Config" deployment on Vercel.

1. Install Vercel CLI (optional) or connect your Git repo to Vercel.
2. Deploy:
   ```bash
   vercel
   ```
   
   The `src/app.ts` is automatically detected as the entry point.
