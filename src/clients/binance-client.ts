import crypto from 'crypto';
import { config } from "../config";
import { EarnItem } from "../types";
import { Client } from "./client";

class BinanceClient implements Client {
  isEnabled: boolean;
  baseUrl: string;
  apiKey: string;
  apiSecret: string;

  constructor() {
    this.isEnabled = config.binance.enabled;
    this.apiKey = config.binance.apiKey || '';
    this.apiSecret = config.binance.apiSecret || '';
    this.baseUrl = config.binance.baseUrl;

    if (this.isEnabled && (!this.apiKey || !this.apiSecret)) {
      throw new Error('Binance API key and secret must be provided when enabled');
    }
  }

  async getEarnProducts(): Promise<EarnItem[]> {
    if (!this.isEnabled) {
      return [];
    }

    try {
      const flexibleProducts = await this.fetchSimpleEarnFlexible();
      // Group by asset
      const productsByAsset = new Map<string, EarnItem>();

      for (const product of flexibleProducts) {
        if (!productsByAsset.has(product.asset)) {
          productsByAsset.set(product.asset, {
            name: 'binance',
            asset: product.asset,
            subscriptions: []
          });
        }
        
        const item = productsByAsset.get(product.asset)!;
        item.subscriptions.push({
          type: 'flexible',
          apr: product.latestAnnualPercentageRate,
          limit: parseFloat(product.minPurchaseAmount) 
          // API returns 'maxSubscribeAmount' usually, checking docs 'maxSubscribeAmount' might be available or tier limits
        });
      }

      return Array.from(productsByAsset.values());
    } catch (error) {
      console.error('Failed to fetch Binance earn products:', error);
      return [];
    }
  }

  private async fetchSimpleEarnFlexible(): Promise<any[]> {
    const endpoint = '/sapi/v1/simple-earn/flexible/list';
    const query = new URLSearchParams({
      size: '100'
    });
    
    return this.makeRequest(endpoint, query);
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
