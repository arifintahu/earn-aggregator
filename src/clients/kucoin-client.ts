import crypto from 'crypto';
import { config } from "../config";
import { EarnItem } from "../types";
import { Client } from "./client";
import { WHITELIST_ASSETS } from '../constants';
import { app } from '../app';

class KucoinClient implements Client {
  isEnabled: boolean;
  baseUrl: string;
  apiKey: string;
  apiSecret: string;
  passphrase: string;

  constructor() {
    this.isEnabled = config.client.kucoin.enabled;
    this.apiKey = config.client.kucoin.apiKey || '';
    this.apiSecret = config.client.kucoin.apiSecret || '';
    this.passphrase = config.client.kucoin.passphrase || '';
    this.baseUrl = config.client.kucoin.baseUrl;

    if (this.isEnabled && (!this.apiKey || !this.apiSecret || !this.passphrase)) {
      console.error('KuCoin API key, secret, and passphrase must be provided when enabled');
    }
  }

  async getEarnProducts(): Promise<EarnItem[]> {
    if (!this.isEnabled) {
      app.log.info('KuCoin client disabled, skipping fetch');
      return [];
    }

    if (!this.apiKey || !this.apiSecret || !this.passphrase) {
      app.log.error('KuCoin client enabled but keys missing');
      return [];
    }

    try {
      app.log.info('Fetching KuCoin earn products...');
      const products = await this.fetchSavingsProducts();
      const productsByAsset = new Map<string, EarnItem>();

      for (const product of products) {
        const asset = product.currency;
        if (!asset || !WHITELIST_ASSETS.includes(asset)) continue;

        // Only include flexible (DEMAND) products
        if (product.category !== 'DEMAND') continue;

        if (!productsByAsset.has(asset)) {
          productsByAsset.set(asset, {
            name: 'kucoin',
            asset: asset,
            subscriptions: [],
            updatedAt: new Date()
          });
        }

        const item = productsByAsset.get(asset)!;

        // returnRate is the annual return rate as a decimal string (e.g., "0.0125" for 1.25%)
        const apr = parseFloat(product.returnRate || '0');
        const minAmount = parseFloat(product.userLowerLimit || '0');
        const maxAmount = parseFloat(product.userUpperLimit || '-1');

        if (apr <= 0) continue;

        item.subscriptions.push({
          type: 'base',
          apr: apr,
          tier: {
            min: minAmount,
            max: maxAmount > 0 ? maxAmount : -1
          }
        });
      }

      return Array.from(productsByAsset.values());
    } catch (error) {
      app.log.error(`Failed to fetch KuCoin earn products: ${error}`);
      return [];
    }
  }

  private async fetchSavingsProducts(): Promise<any[]> {
    const endpoint = '/api/v1/earn/saving/products';

    const requests = WHITELIST_ASSETS.map(asset => {
      const query = new URLSearchParams({ currency: asset });
      return this.makeRequest(endpoint, query);
    });

    const results = await Promise.all(requests);
    return results.flat();
  }

  private async makeRequest(endpoint: string, query: URLSearchParams): Promise<any> {
    const timestamp = Date.now().toString();
    const queryString = query.toString();
    const requestPath = `${endpoint}?${queryString}`;
    const method = 'GET';

    // KuCoin signature: base64(HMAC-SHA256(timestamp + method + requestPath + body, secret))
    const strToSign = `${timestamp}${method}${requestPath}`;
    const signature = crypto
      .createHmac('sha256', this.apiSecret)
      .update(strToSign)
      .digest('base64');

    // KuCoin API v2 passphrase: base64(HMAC-SHA256(passphrase, secret))
    const signedPassphrase = crypto
      .createHmac('sha256', this.apiSecret)
      .update(this.passphrase)
      .digest('base64');

    const url = `${this.baseUrl}${requestPath}`;

    const response = await fetch(url, {
      method: method,
      headers: {
        'KC-API-KEY': this.apiKey,
        'KC-API-SIGN': signature,
        'KC-API-TIMESTAMP': timestamp,
        'KC-API-PASSPHRASE': signedPassphrase,
        'KC-API-KEY-VERSION': '2',
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`KuCoin API Error: ${response.status} ${text}`);
    }

    const data = await response.json();

    if (data.code !== '200000') {
      throw new Error(`KuCoin API Error: ${data.code} ${data.msg}`);
    }

    return data.data || [];
  }
}

export const kucoinClient = new KucoinClient();
