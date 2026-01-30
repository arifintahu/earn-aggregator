import 'dotenv/config';
import { mexcClient } from '../src/clients/mexc-client';

async function main() {
  console.log('Testing Mexc Client...');
  
  // Force enable for testing if not enabled in env
  if (!mexcClient.isEnabled) {
      console.log('Force enabling Mexc client for test...');
      mexcClient.isEnabled = true;
  }
  
  console.log('Mexc Enabled:', mexcClient.isEnabled);
  console.log('Mexc Base URL:', mexcClient.baseUrl);
  console.log('API Key Present:', !!mexcClient.apiKey);
  console.log('API Secret Present:', !!mexcClient.apiSecret);

  try {
    console.log('Fetching earn products...');
    const products = await mexcClient.getEarnProducts();
    console.log(`Fetched ${products.length} products.`);
    
    if (products.length > 0) {
      console.log('First 3 Earn products:', JSON.stringify(products.slice(0, 3), null, 2));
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
