import 'dotenv/config';
import { krakenClient } from '../src/clients/kraken-client';

async function main() {
  console.log('Testing Kraken Client...');

  console.log('Kraken Enabled:', krakenClient.isEnabled);
  console.log('Kraken Base URL:', krakenClient.baseUrl);

  try {
    console.log('Fetching earn products...');
    const products = await krakenClient.getEarnProducts();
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
