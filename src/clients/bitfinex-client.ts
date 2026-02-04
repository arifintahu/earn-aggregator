import { config } from "../config";
import { EarnItem } from "../types";
import { Client } from "./client";
import { WHITELIST_ASSETS } from '../constants';
import { app } from '../app';

// Bitfinex uses its own internal currency codes
const ASSET_TO_FUNDING_SYMBOL: Record<string, string> = {
  'USDT': 'fUST',
  'USDC': 'fUDC',
};

class BitfinexClient implements Client {
  isEnabled: boolean;
  baseUrl: string;

  constructor() {
    this.isEnabled = config.client.bitfinex.enabled;
    this.baseUrl = config.client.bitfinex.baseUrl;
  }

  async getEarnProducts(): Promise<EarnItem[]> {
    if (!this.isEnabled) {
      app.log.info('Bitfinex client disabled, skipping fetch');
      return [];
    }

    try {
      app.log.info('Fetching Bitfinex earn products...');
      const tickers = await this.fetchFundingTickers();
      const items: EarnItem[] = [];

      for (const ticker of tickers) {
        // ticker is an array: [SYMBOL, FRR, BID, BID_PERIOD, BID_SIZE, ASK, ASK_PERIOD, ASK_SIZE, ...]
        const symbol = ticker[0];
        const frr = ticker[1]; // Flash Return Rate (daily rate as decimal)

        if (typeof frr !== 'number' || frr <= 0) continue;

        // Map funding symbol back to standard asset name
        const asset = this.fundingSymbolToAsset(symbol);
        if (!asset || !WHITELIST_ASSETS.includes(asset)) continue;

        // FRR is the daily rate, annualize it: APR = FRR * 365
        const apr = frr * 365;

        items.push({
          name: 'bitfinex',
          asset: asset,
          subscriptions: [{
            type: 'base',
            apr: Math.round(apr * 10000) / 10000,
            tier: {
              min: 0,
              max: -1
            }
          }],
          updatedAt: new Date()
        });
      }

      return items;
    } catch (error) {
      app.log.error(`Failed to fetch Bitfinex earn products: ${error}`);
      return [];
    }
  }

  private fundingSymbolToAsset(symbol: string): string | null {
    for (const [asset, fundingSymbol] of Object.entries(ASSET_TO_FUNDING_SYMBOL)) {
      if (fundingSymbol === symbol) return asset;
    }
    return null;
  }

  private async fetchFundingTickers(): Promise<any[]> {
    const symbols = WHITELIST_ASSETS
      .map(asset => ASSET_TO_FUNDING_SYMBOL[asset])
      .filter(Boolean)
      .join(',');

    const endpoint = `/v2/tickers`;
    const query = new URLSearchParams({ symbols });

    const url = `${this.baseUrl}${endpoint}?${query.toString()}`;

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36'
      }
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Bitfinex API Error: ${response.status} ${text}`);
    }

    const data = await response.json();

    // Response is an array of ticker arrays
    if (!Array.isArray(data)) {
      app.log.warn(`Bitfinex API returned unexpected format: ${JSON.stringify(data)}`);
      return [];
    }

    return data;
  }
}

export const bitfinexClient = new BitfinexClient();
