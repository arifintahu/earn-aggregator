import 'dotenv/config';
import { bybitClient } from '../src/clients/bybit-client';

async function main() {
  console.log('Testing Bybit Client...');
  
  // Check if enabled
  console.log('Bybit Enabled:', process.env.BYBIT_ENABLED);
  console.log('Bybit Base URL:', process.env.BYBIT_BASE_URL || 'default');
  console.log('API Key Present:', !!process.env.BYBIT_API_KEY);
  console.log('API Secret Present:', !!process.env.BYBIT_API_SECRET);

  try {
    console.log('Fetching earn products...');
    const products = await bybitClient.getEarnProducts();
    console.log(`Fetched ${products.length} products.`);
    if (products.length > 0) {
      console.log('Earn products:', JSON.stringify(products, null, 2));
    } else {
      console.log('No products returned.');
    }
  } catch (error) {
    console.error('Error fetching earn products:', error);
  }
}

main().catch(console.error).finally(() => {
  process.exit(0);
});
