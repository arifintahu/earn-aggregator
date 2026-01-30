import { Redis } from '@upstash/redis';
import { config } from './config';

// Initialize Upstash Redis client
const redis = new Redis({
    url: config.redis.url || '',
    token: config.redis.token || '',
});

const CACHE_PREFIX_APP = 'egg-app';
const CACHE_PREFIX_PRODUCT = 'egg-products';

const DEFAULT_CACHE_EXPIRATION = 3600 * 24 * 7; // 7 days

export const cache = {
    /**
     * Generate cache key for a product
     */
    getKey(name: string, asset: string): string {
        return `${CACHE_PREFIX_PRODUCT}:${name}:${asset}`;
    },

    /**
     * Get a single product from cache
     */
    async get(name: string, asset: string): Promise<any | null> {
        try {
            const key = this.getKey(name, asset);
            return await redis.get(key);
        } catch (error) {
            console.error('Redis get error:', error);
            return null;
        }
    },

    /**
     * Set a single product in cache
     */
    async set(name: string, asset: string, product: any): Promise<void> {
        try {
            const key = this.getKey(name, asset);
            await redis.set(key, product, { ex: DEFAULT_CACHE_EXPIRATION });
        } catch (error) {
            console.error('Redis set error:', error);
        }
    },

    /**
     * Set multiple products in cache
     */
    async setMany(products: any[]): Promise<void> {
        try {
            const pipeline = redis.pipeline();
            for (const product of products) {
                const key = this.getKey(product.name, product.asset);
                pipeline.set(key, product, { ex: DEFAULT_CACHE_EXPIRATION });
            }
            await pipeline.exec();
        } catch (error) {
            console.error('Redis setMany error:', error);
        }
    },

    /**
     * Get all earn products from cache
     */
    async getAll(): Promise<any[]> {
        try {
            // Scan for all keys with the prefix
            const keys: string[] = [];
            let cursor: string = '0';

            do {
                const result = await redis.scan(cursor, { match: `${CACHE_PREFIX_PRODUCT}:*`, count: 100 });
                cursor = String(result[0]);
                keys.push(...result[1]);
            } while (cursor !== '0');

            if (keys.length === 0) {
                return [];
            }

            // Get all values for the keys
            const values = await redis.mget<any[]>(...keys);
            return values.filter((v): v is any => v !== null);
        } catch (error) {
            console.error('Redis getAll error:', error);
            return [];
        }
    },

    /**
     * Check if cache has any data
     */
    async hasData(): Promise<boolean> {
        try {
            const result = await redis.scan('0', { match: `${CACHE_PREFIX_PRODUCT}:*`, count: 1 });
            return result[1].length > 0;
        } catch (error) {
            console.error('Redis hasData error:', error);
            return false;
        }
    },

    /**
     * Check if cache has data for a specific client
     */
    async hasClientData(clientName: string): Promise<boolean> {
        try {
            const result = await redis.scan('0', { match: `${CACHE_PREFIX_PRODUCT}:${clientName}:*`, count: 1 });
            return result[1].length > 0;
        } catch (error) {
            console.error(`Redis hasClientData(${clientName}) error:`, error);
            return false;
        }
    },

    /**
     * Set the last cron trigger timestamp
     */
    async setLastCronUpdate(timestamp: number): Promise<void> {
        try {
            await redis.set(`${CACHE_PREFIX_APP}:metadata:last-cron`, timestamp, { ex: DEFAULT_CACHE_EXPIRATION });
        } catch (error) {
            console.error('Redis setLastCronUpdate error:', error);
        }
    },

    /**
     * Get the last cron trigger timestamp
     */
    async getLastCronUpdate(): Promise<number | null> {
        try {
            return await redis.get(`${CACHE_PREFIX_APP}:metadata:last-cron`);
        } catch (error) {
            console.error('Redis getLastCronUpdate error:', error);
            return null;
        }
    },

    /**
     * Clear all cached products
     */
    async clear(): Promise<void> {
        try {
            const keys: string[] = [];
            let cursor: string = '0';

            do {
                const result = await redis.scan(cursor, { match: `${CACHE_PREFIX_PRODUCT}:*`, count: 100 });
                cursor = String(result[0]);
                keys.push(...result[1]);
            } while (cursor !== '0');

            if (keys.length > 0) {
                await redis.del(...keys);
            }
        } catch (error) {
            console.error('Redis clear error:', error);
        }
    }
};
