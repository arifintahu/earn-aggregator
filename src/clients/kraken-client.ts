import crypto from 'crypto';
import { config } from "../config";
import { EarnItem } from "../types";
import { Client } from "./client";
import { WHITELIST_ASSETS } from '../constants';
import { app } from '../app';

class KrakenClient implements Client {
  isEnabled: boolean;
  baseUrl: string;
  apiKey: string;
  apiSecret: string;

  constructor() {
    this.isEnabled = config.client.kraken.enabled;
    this.apiKey = config.client.kraken.apiKey || '';
    this.apiSecret = config.client.kraken.apiSecret || '';
    this.baseUrl = config.client.kraken.baseUrl;

    if (this.isEnabled && (!this.apiKey || !this.apiSecret)) {
      console.error('Kraken API key and secret must be provided when enabled');
    }
  }

  async getEarnProducts(): Promise<EarnItem[]> {
    if (!this.isEnabled) {
      app.log.info('Kraken client disabled, skipping fetch');
      return [];
    }

    if (!this.apiKey || !this.apiSecret) {
      app.log.error('Kraken client enabled but keys missing');
      return [];
    }

    try {
      app.log.info('Fetching Kraken earn products...');
      const strategies = await this.fetchEarnStrategies();
      const productsByAsset = new Map<string, EarnItem>();

      for (const strategy of strategies) {
        const asset = this.normalizeAsset(strategy.asset);
        if (!asset || !WHITELIST_ASSETS.includes(asset)) continue;

        // Only include flexible (instant lock_type) strategies
        if (strategy.lock_type?.type !== 'instant') continue;

        if (!productsByAsset.has(asset)) {
          productsByAsset.set(asset, {
            name: 'kraken',
            asset: asset,
            subscriptions: [],
            updatedAt: new Date()
          });
        }

        const item = productsByAsset.get(asset)!;

        // apr_estimate has low and high values (as percentages like "0.05" for 5%)
        const aprLow = parseFloat(strategy.apr_estimate?.low || '0') / 100;
        const aprHigh = parseFloat(strategy.apr_estimate?.high || '0') / 100;
        // Use the high estimate as the representative APR
        const apr = aprHigh > 0 ? aprHigh : aprLow;

        if (apr <= 0) continue;

        const minAllocation = parseFloat(strategy.allocation_restriction_info?.minimum?.amount || '0');

        item.subscriptions.push({
          type: 'base',
          apr: apr,
          tier: {
            min: minAllocation,
            max: -1
          }
        });
      }

      return Array.from(productsByAsset.values());
    } catch (error) {
      app.log.error(`Failed to fetch Kraken earn products: ${error}`);
      return [];
    }
  }

  private normalizeAsset(krakenAsset: string): string | null {
    // Kraken uses its own asset names, normalize to standard
    const mapping: Record<string, string> = {
      'USDT': 'USDT',
      'USDC': 'USDC',
      'USD.T': 'USDT',
      'USD.C': 'USDC',
    };
    return mapping[krakenAsset] || (WHITELIST_ASSETS.includes(krakenAsset) ? krakenAsset : null);
  }

  private async fetchEarnStrategies(): Promise<any[]> {
    const endpoint = '/0/private/Earn/Strategies';
    const nonce = Date.now().toString();
    const postData = `nonce=${nonce}`;

    const signature = this.generateSignature(endpoint, nonce, postData);

    const url = `${this.baseUrl}${endpoint}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'API-Key': this.apiKey,
        'API-Sign': signature,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: postData
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Kraken API Error: ${response.status} ${text}`);
    }

    const data = await response.json();

    if (data.error && data.error.length > 0) {
      throw new Error(`Kraken API Error: ${data.error.join(', ')}`);
    }

    return data.result?.items || [];
  }

  private generateSignature(urlPath: string, nonce: string, postData: string): string {
    // Kraken signature: HMAC-SHA512(urlPath + SHA256(nonce + postData), base64_decode(secret))
    const sha256Hash = crypto
      .createHash('sha256')
      .update(nonce + postData)
      .digest();

    const hmac = crypto
      .createHmac('sha512', Buffer.from(this.apiSecret, 'base64'))
      .update(Buffer.concat([Buffer.from(urlPath), sha256Hash]))
      .digest('base64');

    return hmac;
  }
}

export const krakenClient = new KrakenClient();
