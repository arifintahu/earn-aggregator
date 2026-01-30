import { Redis } from '@upstash/redis';
import { config } from './config';

// Initialize Upstash Redis client
const redis = new Redis({
    url: config.redis.url || '',
    token: config.redis.token || '',
});

const CACHE_KEY = 'earn-products';

export const cache = {
    /**
     * Get all earn products from cache
     */
    async getAll(): Promise<any[]> {
        try {
            const data = await redis.get<any[]>(CACHE_KEY);
            return data || [];
        } catch (error) {
            console.error('Redis get error:', error);
            return [];
        }
    },

    /**
     * Set all earn products in cache
     */
    async setAll(products: any[]): Promise<void> {
        try {
            // Store products as a single JSON array - no TTL (persistent)
            await redis.set(CACHE_KEY, products);
        } catch (error) {
            console.error('Redis set error:', error);
        }
    },

    /**
     * Check if cache has data
     */
    async hasData(): Promise<boolean> {
        try {
            const exists = await redis.exists(CACHE_KEY);
            return exists === 1;
        } catch (error) {
            console.error('Redis exists error:', error);
            return false;
        }
    },

    /**
     * Clear cache
     */
    async clear(): Promise<void> {
        try {
            await redis.del(CACHE_KEY);
        } catch (error) {
            console.error('Redis del error:', error);
        }
    }
};
