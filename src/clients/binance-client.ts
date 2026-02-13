import crypto from 'crypto';
import { config } from "../config";
import { EarnItem } from "../types";
import { Client } from "./client";
import { WHITELIST_ASSETS } from '../constants';
import { app } from '../app';

class BinanceClient implements Client {
  isEnabled: boolean;
  baseUrl: string;
  apiKey: string;
  apiSecret: string;

  constructor() {
    this.isEnabled = config.client.binance.enabled;
    this.apiKey = config.client.binance.apiKey || '';
    this.apiSecret = config.client.binance.apiSecret || '';
    this.baseUrl = config.client.binance.baseUrl;

    if (this.isEnabled && (!this.apiKey || !this.apiSecret)) {
      console.error('Binance client enabled but keys missing');
    }
  }

  async getEarnProducts(): Promise<EarnItem[]> {
    if (!this.isEnabled) {
      app.log.info('Binance client disabled, skipping fetch');
      return [];
    }

    if (!this.apiKey || !this.apiSecret) {
      app.log.error('Binance client enabled but keys missing');
      return [];
    }

    try {
      app.log.info('Fetching Binance earn products...');
      const flexibleProducts = await this.fetchSimpleEarnFlexible();
      const productsByAsset = new Map<string, EarnItem>();

      for (const product of flexibleProducts) {
        if (!productsByAsset.has(product.asset)) {
          productsByAsset.set(product.asset, {
            name: 'binance',
            asset: product.asset,
            subscriptions: [],
            updatedAt: new Date()
          });
        }

        const item = productsByAsset.get(product.asset)!;
        let maxTier = 0;
        if (product.tierAnnualPercentageRate && Object.keys(product.tierAnnualPercentageRate).length > 0) {
          Object.entries(product.tierAnnualPercentageRate).forEach(([tier, rate]) => {
            const { min, max } = this.parseTier(tier);
            maxTier = Math.max(maxTier, max);
            item.subscriptions.push({
              type: 'bonus',
              apr: parseFloat(rate as string) + parseFloat(product.latestAnnualPercentageRate),
              tier: {
                min,
                max
              }
            });
          });
        }

        item.subscriptions.push({
          type: 'base',
          apr: parseFloat(product.latestAnnualPercentageRate),
          tier: {
            min: maxTier,
            max: -1
          },
        });
      }

      return Array.from(productsByAsset.values());
    } catch (error) {
      app.log.error(`Failed to fetch Binance earn products: ${error}`);
      return [];
    }
  }

  private parseTier(tierString: string): { min: number, max: number } {
    const match = tierString.match(/^(\d+)-(\d+)/);
    if (match) {
      return {
        min: parseFloat(match[1]),
        max: parseFloat(match[2])
      };
    }
    return { min: 0, max: 0 };
  }

  private async fetchSimpleEarnFlexible(): Promise<any[]> {
    const endpoint = '/sapi/v1/simple-earn/flexible/list';

    const requests = WHITELIST_ASSETS.map(asset => {
      const query = new URLSearchParams({
        asset,
        size: '1'
      });
      return this.makeRequest(endpoint, query);
    });

    const results = await Promise.all(requests);
    return results.flat();
  }

  private async makeRequest(endpoint: string, query: URLSearchParams): Promise<any> {
    const timestamp = Date.now();
    query.append('timestamp', timestamp.toString());

    const queryString = query.toString();
    const signature = crypto
      .createHmac('sha256', this.apiSecret)
      .update(queryString)
      .digest('hex');

    const url = `${this.baseUrl}${endpoint}?${queryString}&signature=${signature}`;

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'X-MBX-APIKEY': this.apiKey
      }
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Binance API Error: ${response.status} ${text}`);
    }

    const data = await response.json();
    return data.rows || [];
  }
}

export const binanceClient = new BinanceClient();
