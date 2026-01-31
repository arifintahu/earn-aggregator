import crypto from 'crypto';
import { config } from "../config";
import { EarnItem } from "../types";
import { Client } from "./client";
import { WHITELIST_ASSETS } from '../constants';
import { app } from '../app';

class BitgetClient implements Client {
  isEnabled: boolean;
  baseUrl: string;
  apiKey: string;
  apiSecret: string;
  passphrase?: string;

  constructor() {
    this.isEnabled = config.client.bitget.enabled;
    this.apiKey = config.client.bitget.apiKey || '';
    this.apiSecret = config.client.bitget.apiSecret || '';
    this.passphrase = config.client.bitget.passphrase;
    this.baseUrl = config.client.bitget.baseUrl;

    if (this.isEnabled && (!this.apiKey || !this.apiSecret || !this.passphrase)) {
      console.error('Bitget API key, secret, and passphrase must be provided when enabled');
    }
  }

  async getEarnProducts(): Promise<EarnItem[]> {
    if (!this.isEnabled) {
      app.log.info('Bitget client disabled, skipping fetch');
      return [];
    }

    if (!this.apiKey || !this.apiSecret || !this.passphrase) {
      app.log.error('Bitget client enabled but keys missing');
      return [];
    }

    try {
      app.log.info('Fetching Bitget earn products...');
      const products = await this.fetchSavingsProducts();
      const productsByAsset = new Map<string, EarnItem>();

      for (const product of products) {
        // Map Bitget product to EarnItem
        // Assuming product structure from standard Bitget API
        const asset = product.coin;

        if (!WHITELIST_ASSETS.includes(asset)) continue;

        if (!productsByAsset.has(asset)) {
          productsByAsset.set(asset, {
            name: 'bitget',
            asset: asset,
            subscriptions: [],
            updatedAt: new Date()
          });
        }

        const item = productsByAsset.get(asset)!;

        // Handle apyList which contains tiers or single APR
        if (product.apyList && Array.isArray(product.apyList)) {
          for (const apyItem of product.apyList) {
            const apr = parseFloat(apyItem.currentApy) / 100;
            const min = parseFloat(apyItem.minStepVal || '0');
            const max = parseFloat(apyItem.maxStepVal || '-1'); // Bitget might use high number for max

            // Determine if it's a bonus/tiered rate or main rate
            // User instruction: bonus is for apr with tier max defined, and main is apr witout limit tier max
            // We assume "limit defined" means a relatively small cap (e.g. < 1M) typical for tiered rates.
            // Large limits (e.g. 120M) are effectively "unlimited" (main).

            let type = 'base';
            if (product.periodType === 'fixed' || product.productLevel === 'vip') {
              // Skip fixed period and vip products
              continue;
            } else {
              // For flexible products
              // If max is defined and small (e.g. <= 1000000), it's a bonus tier
              // If max is huge or undefined, it's main
              if (max > 0 && max < 1000000) {
                type = 'bonus';
              }
            }

            item.subscriptions.push({
              type: type,
              apr: apr,
              tier: {
                min: min,
                max: max
              }
            });
          }
        }
      }

      return Array.from(productsByAsset.values());
    } catch (error) {
      app.log.error(`Failed to fetch Bitget earn products: ${error}`);
      return [];
    }
  }

  private parseApr(aprString: string): number {
    if (!aprString) return 0;
    // Check if it's a percentage
    if (aprString.includes('%')) {
      return parseFloat(aprString.replace('%', '')) / 100;
    }
    return parseFloat(aprString);
  }

  private async fetchSavingsProducts(): Promise<any[]> {
    const endpoint = '/api/v2/earn/savings/product';

    // Bitget V2 usually allows filtering by coin
    const requests = WHITELIST_ASSETS.map(asset => {
      const query = new URLSearchParams({
        coin: asset,
        productType: 'flexible' // usually we want flexible
      });
      return this.makeRequest(endpoint, query);
    });

    const results = await Promise.all(requests);
    return results.flat();
  }

  private async makeRequest(endpoint: string, query: URLSearchParams): Promise<any> {
    const timestamp = Date.now().toString();
    const queryString = query.toString();
    const url = `${this.baseUrl}${endpoint}?${queryString}`;

    // Prepare headers
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'ACCESS-KEY': this.apiKey,
      'ACCESS-TIMESTAMP': timestamp,
      'ACCESS-PASSPHRASE': this.passphrase || ''
    };

    // Signature generation
    // sign = HMAC-SHA256(timestamp + method + requestPath + ?queryString + body, secret)
    // method is UPPERCASE
    const method = 'GET';
    const requestPath = endpoint;
    const body = ''; // GET request has no body

    const signString = `${timestamp}${method}${requestPath}?${queryString}${body}`;

    const signature = crypto
      .createHmac('sha256', this.apiSecret)
      .update(signString)
      .digest('base64'); // Bitget usually uses base64

    headers['ACCESS-SIGN'] = signature;

    // console.log('Fetching URL:', url);

    const response = await fetch(url, {
      method: method,
      headers: headers
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Bitget API Error: ${response.status} ${text}`);
    }

    const data = await response.json();

    if (data.code !== '00000') { // Bitget success code is usually '00000'
      throw new Error(`Bitget API Error: ${data.code} ${data.msg}`);
    }

    return data.data || [];
  }
}

export const bitgetClient = new BitgetClient();
