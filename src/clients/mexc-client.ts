import { config } from "../config";
import { EarnItem } from "../types";
import { Client } from "./client";
import { WHITELIST_ASSETS } from '../constants';
import { app } from '../app';

class MexcClient implements Client {
  isEnabled: boolean;
  baseUrl: string;
  apiKey?: string;
  apiSecret?: string;

  constructor() {
    this.isEnabled = config.client.mexc.enabled;
    this.baseUrl = config.client.mexc.baseUrl;
    this.apiKey = config.client.mexc.apiKey;
    this.apiSecret = config.client.mexc.apiSecret;
  }

  async getEarnProducts(): Promise<EarnItem[]> {
    if (!this.isEnabled) {
      app.log.info('Mexc client disabled, skipping fetch');
      return [];
    }

    try {
      app.log.info('Fetching Mexc earn products...');
      const products = await this.fetchFinancialProducts();
      const productsByAsset = new Map<string, EarnItem>();

      for (const product of products) {
        // product is the top level item (asset)
        const asset = product.currency;
        
        if (!asset || !WHITELIST_ASSETS.includes(asset)) continue;

        if (!productsByAsset.has(asset)) {
          productsByAsset.set(asset, {
            name: 'mexc',
            asset: asset,
            subscriptions: [],
            updatedAt: new Date()
          });
        }

        const item = productsByAsset.get(asset)!;

        // Iterate over financialProductList to find FLEXIBLE products
        if (Array.isArray(product.financialProductList)) {
            for (const p of product.financialProductList) {
                if (p.financialType !== 'FLEXIBLE') continue;

                const baseApr = parseFloat(p.baseApr || '0');

                // Check for tiered subsidy
                if (Array.isArray(p.tieredSubsidyApr) && p.tieredSubsidyApr.length > 0) {
                    for (const tier of p.tieredSubsidyApr) {
                        const tierSubsidy = parseFloat(tier.apr || '0');
                        // Assuming total APR = Base + Subsidy
                        const totalApr = (baseApr + tierSubsidy) / 100;
                        const min = parseFloat(tier.startQuantity || '0');
                        const max = tier.endQuantity ? parseFloat(tier.endQuantity) : -1;

                        item.subscriptions.push({
                            type: max === -1 ? 'base' : 'bonus',
                            apr: totalApr,
                            tier: {
                                min: min,
                                max: max
                            }
                        });
                    }
                } else {
                    // Single tier
                    const showApr = parseFloat(p.showApr || p.rate || '0') / 100;
                    const min = parseFloat(p.minPledgeQuantity || '0');
                    const max = parseFloat(p.perPledgeMaxQuantity || '-1');

                    item.subscriptions.push({
                        type: max === -1 ? 'base' : 'bonus',
                        apr: showApr,
                        tier: {
                            min: min,
                            max: max
                        }
                    });
                }
            }
        }
      }

      return Array.from(productsByAsset.values());
    } catch (error) {
      app.log.error(`Failed to fetch Mexc earn products: ${error}`);
      return [];
    }
  }

  private async fetchFinancialProducts(): Promise<any[]> {
    const endpoint = '/api/financialactivity/financial/products/list/V2';
    const query = new URLSearchParams({
      financialType: 'FLEXIBLE'
    });

    // Use full browser headers to bypass WAF on www.mexc.com
    const headers: Record<string, string> = {
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Cache-Control': 'max-age=0',
        'Priority': 'u=0, i',
        'Sec-Ch-Ua': '"Not(A:Brand";v="8", "Chromium";v="144", "Brave";v="144"',
        'Sec-Ch-Ua-Mobile': '?0',
        'Sec-Ch-Ua-Platform': '"Windows"',
        'Sec-Fetch-Dest': 'empty',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'same-origin',
        'Sec-Gpc': '1',
        'Upgrade-Insecure-Requests': '1',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36',
        'Referer': 'https://www.mexc.com/earn/savings',
        'Origin': 'https://www.mexc.com'
    };

    const url = `${this.baseUrl}${endpoint}?${query.toString()}`;

    const response = await fetch(url, {
      method: 'GET',
      headers: headers
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Mexc API Error: ${response.status} ${text}`);
    }

    const data = await response.json();
    
    if (data.code && String(data.code) !== '200' && String(data.code) !== '0') {
        app.log.warn(`Mexc API returned code ${data.code}: ${data.msg || JSON.stringify(data)}`);
    }

    return data.data || [];
  }
}

export const mexcClient = new MexcClient();
