import 'dotenv/config';
import { bitgetClient } from '../src/clients/bitget-client';

async function main() {
  console.log('Testing Bitget Client...');
  
  // Check if enabled
  console.log('Bitget Enabled:', process.env.BITGET_ENABLED);
  console.log('Bitget Base URL:', process.env.BITGET_BASE_URL || 'default');
  console.log('API Key Present:', !!process.env.BITGET_API_KEY);
  console.log('API Secret Present:', !!process.env.BITGET_API_SECRET);

  try {
    console.log('Fetching earn products...');
    const products = await bitgetClient.getEarnProducts();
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
