import dotenv from 'dotenv';
import path from 'path';

// Load environment variables from the root .env file
const result = dotenv.config({ path: path.resolve(__dirname, '../.env') });

if (result.error) {
  console.warn('Warning: .env file not found or could not be loaded.');
} else {
  console.log('.env loaded successfully.');
}

import { binanceClient } from '../src/clients';

async function main() {
  console.log('Testing Binance Client...');
  
  // Check if enabled
  console.log('Binance Enabled:', process.env.BINANCE_ENABLED);
  console.log('Binance Base URL:', process.env.BINANCE_BASE_URL || 'default (https://api.binance.com)');
  // Do not log secrets!
  console.log('API Key Present:', !!process.env.BINANCE_API_KEY);
  console.log('API Secret Present:', !!process.env.BINANCE_API_SECRET);

  try {
    console.log('Fetching earn products...');
    const products = await binanceClient.getEarnProducts();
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
