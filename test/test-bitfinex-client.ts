import 'dotenv/config';
import { bitfinexClient } from '../src/clients/bitfinex-client';

async function main() {
  console.log('Testing Bitfinex Client...');

  // Force enable for testing if not enabled in env
  if (!bitfinexClient.isEnabled) {
    console.log('Force enabling Bitfinex client for test...');
    bitfinexClient.isEnabled = true;
  }

  console.log('Bitfinex Enabled:', bitfinexClient.isEnabled);
  console.log('Bitfinex Base URL:', bitfinexClient.baseUrl);

  try {
    console.log('Fetching earn products...');
    const products = await bitfinexClient.getEarnProducts();
    console.log(`Fetched ${products.length} products.`);

    if (products.length > 0) {
      console.log('Earn products:', JSON.stringify(products, null, 2));
    } else {
      console.log('No products returned.');
    }
  } catch (error) {
    console.error('Error fetching earn products:', error);
    if (error instanceof Error && error.stack) {
      console.error(error.stack);
    }
  }
}

main().catch(console.error).finally(() => {
  process.exit(0);
});
