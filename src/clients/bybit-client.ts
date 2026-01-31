import crypto from 'crypto';
import { config } from "../config";
import { EarnItem } from "../types";
import { Client } from "./client";
import { WHITELIST_ASSETS } from '../constants';
import { app } from '../app';

class BybitClient implements Client {
  isEnabled: boolean;
  baseUrl: string;
  apiKey: string;
  apiSecret: string;

  constructor() {
    this.isEnabled = config.client.bybit.enabled;
    this.apiKey = config.client.bybit.apiKey || '';
    this.apiSecret = config.client.bybit.apiSecret || '';
    this.baseUrl = config.client.bybit.baseUrl;

    if (this.isEnabled && (!this.apiKey || !this.apiSecret)) {
      console.error('Bybit API key and secret must be provided when enabled');
    }
  }

  async getEarnProducts(): Promise<EarnItem[]> {
    if (!this.isEnabled) {
      app.log.info('Bybit client disabled, skipping fetch');
      return [];
    }

    if (!this.apiKey || !this.apiSecret) {
      app.log.error('Bybit client enabled but keys missing');
      return [];
    }

    try {
      app.log.info('Fetching Bybit earn products...');
      const flexibleProducts = await this.fetchFlexibleSavingProducts();
      const productsByAsset = new Map<string, EarnItem>();

      for (const product of flexibleProducts) {
        // Filter by whitelist just in case, though we request by whitelist
        if (!WHITELIST_ASSETS.includes(product.coin)) continue;

        if (!productsByAsset.has(product.coin)) {
          productsByAsset.set(product.coin, {
            name: 'bybit',
            asset: product.coin,
            subscriptions: [],
            updatedAt: new Date()
          });
        }

        const item = productsByAsset.get(product.coin)!;

        // Parse tiers if available
        if (product.hasTieredApr && product.tierAprDetails && product.tierAprDetails.length > 0) {
          product.tierAprDetails.forEach((tier: any) => {
            const apr = this.parseApr(tier.estimateApr);
            item.subscriptions.push({
              type: tier.max === '-1' ? 'base' : 'bonus',
              apr: apr,
              tier: {
                min: parseFloat(tier.min),
                max: parseFloat(tier.max)
              }
            });
          });
        } else {
          // No tiers, just main APR
          const apr = this.parseApr(product.estimateApr || product.apr || '0');
          const min = parseFloat(product.minStakeAmount || '0');
          const max = parseFloat(product.maxStakeAmount || '-1');

          item.subscriptions.push({
            type: 'base',
            apr: apr,
            tier: {
              min: min,
              max: max
            }
          });
        }
      }

      return Array.from(productsByAsset.values());
    } catch (error) {
      app.log.error(`Failed to fetch Bybit earn products: ${error}`);
      return [];
    }
  }

  private parseApr(aprString: string): number {
    if (!aprString) return 0;
    // Remove % and convert to decimal
    const cleanApr = aprString.replace('%', '');
    return parseFloat(cleanApr) / 100;
  }

  private async fetchFlexibleSavingProducts(): Promise<any[]> {
    // Endpoint for Bybit Earn Product Info
    // Based on user provided link: https://bybit-exchange.github.io/docs/v5/earn/product-info
    // Likely /v5/earn/product or /v5/earn/product-info
    // Common pattern in V5 is /v5/earn/product
    const endpoint = '/v5/earn/product';

    const requests = WHITELIST_ASSETS.map(asset => {
      const query = new URLSearchParams({
        category: 'FlexibleSaving',
        coin: asset
      });
      return this.makeRequest(endpoint, query);
    });

    const results = await Promise.all(requests);
    return results.flat();
  }

  private async makeRequest(endpoint: string, query: URLSearchParams): Promise<any> {
    const timestamp = Date.now().toString();
    const recvWindow = '5000';
    const queryString = query.toString();

    // Bybit V5 Signature Generation
    // sign = HMAC_SHA256(secret, timestamp + apiKey + recvWindow + queryString)
    const signString = timestamp + this.apiKey + recvWindow + queryString;

    const signature = crypto
      .createHmac('sha256', this.apiSecret)
      .update(signString)
      .digest('hex');

    const url = `${this.baseUrl}${endpoint}?${queryString}`;
    // console.log('Fetching URL:', url); // Debug log

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'X-BAPI-API-KEY': this.apiKey,
        'X-BAPI-TIMESTAMP': timestamp,
        'X-BAPI-RECV-WINDOW': recvWindow,
        'X-BAPI-SIGN': signature,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Bybit API Error: ${response.status} ${text}`);
    }

    const data = await response.json();

    if (data.retCode !== 0) {
      throw new Error(`Bybit API Error: ${data.retCode} ${data.retMsg}`);
    }

    return data.result?.list || [];
  }
}

export const bybitClient = new BybitClient();
