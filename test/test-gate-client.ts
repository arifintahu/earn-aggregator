
import { gateClient } from '../src/clients/gate-client';

async function main() {
    try {
        console.log('Testing Gate client...');
        const products = await gateClient.getEarnProducts();
        console.log(`Fetched ${products.length} products`);
        
        if (products.length > 0) {
            console.log('Earn products:', JSON.stringify(products, null, 2));
        } else {
            console.log('No products returned.');
        }

    } catch (error) {
        console.error('Test failed:', error);
    }
}

main().catch(console.error).finally(() => {
    process.exit(0);
});
