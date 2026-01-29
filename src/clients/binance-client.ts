import { config } from "../config";
import { EarnItem } from "../types";
import { Client } from "./client";

class BinanceClient implements Client {
  isEnabled: boolean;
  apiKey: string;
  apiSecret: string;
  constructor() {
    this.isEnabled = config.binance.enabled;
    this.apiKey = config.binance.apiKey || '';
    this.apiSecret = config.binance.apiSecret || '';

    if (this.isEnabled && (!this.apiKey || !this.apiSecret)) {
      throw new Error('Binance API key and secret must be provided when enabled');
    }
  }

  async getEarnProducts(): Promise<EarnItem[]> {
    if (!this.isEnabled) {
      return [];
    }
    
    // TODO: Implement Binance API call to fetch earn products
    return [];
  }
}

export const binanceClient = new BinanceClient();
