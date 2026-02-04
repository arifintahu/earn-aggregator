import 'dotenv/config';
import { kucoinClient } from '../src/clients/kucoin-client';

async function main() {
  console.log('Testing KuCoin Client...');

  console.log('KuCoin Enabled:', kucoinClient.isEnabled);
  console.log('KuCoin Base URL:', kucoinClient.baseUrl);

  try {
    console.log('Fetching earn products...');
    const products = await kucoinClient.getEarnProducts();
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
