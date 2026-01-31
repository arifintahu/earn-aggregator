import { config } from "../config";
import { EarnItem } from "../types";
import { Client } from "./client";
import { WHITELIST_ASSETS } from '../constants';
import { app } from '../app';

class GateClient implements Client {
  isEnabled: boolean;
  baseUrl: string;

  constructor() {
    this.isEnabled = config.client.gate.enabled;
    this.baseUrl = config.client.gate.baseUrl;
  }

  async getEarnProducts(): Promise<EarnItem[]> {
    if (!this.isEnabled) {
      app.log.info('Gate client disabled, skipping fetch');
      return [];
    }

    try {
      app.log.info('Fetching Gate earn products...');
      const products = await this.fetchFinancialProducts();
      const items: EarnItem[] = [];

      for (const product of products) {
        const asset = product.asset;
        
        if (!asset || !WHITELIST_ASSETS.includes(asset)) continue;

        // Check if it's a flexible product (usually lock_up_period is 0 or type indicates flexible)
        // Based on previous logs, fixed products had lock_up_period: 7, 30, etc.
        // Flexible ones might be in 'fixable_list' OR 'list' with specific attributes.
        // The user's provided link returns 'list' which contains the main items.
        // Let's inspect if the root item in 'list' is the flexible one or if we need to look into 'fixable_list' property OF the item.
        // Wait, the web reference showed 'fixed_list' inside the item.
        // It's possible the root item is the flexible one.
        
        // Let's assume the root item is the Flexible one.
        // Logic for parsing tiers:
        // User said: "base should be 1.62% with min 500 max -1 and bonus 10.62% with min 0 max 500"
        // This corresponds to:
        // - Base Rate = 1.62% (0.0162)
        // - Bonus Tier (0-500) = 10.62% (0.1062)
        // - Base Tier (500+) = 1.62% (0.0162)
        
        // Looking at the data:
        // year_rate: "0.1062" (This is the Max/Bonus rate)
        // ext_award_rate_year: "0.09" (This is the Bonus part)
        // ladder_apr: [{"left":"0", "right":"500", "apr":"0.09"}]
        
        // So:
        // Base Rate = year_rate - ext_award_rate_year = 0.1062 - 0.09 = 0.0162.
        // OR simply rely on ladder_apr.
        
        // Let's try to find the Base Rate first.
        let baseRate = parseFloat(product.year_rate || '0');
        const bonusRate = parseFloat(product.ext_award_rate_year || '0');
        
        // If bonusRate is present and year_rate seems to include it (which is common in display APIs), subtract it.
        // However, we should be careful.
        // If ladder_apr exists, it explicitly tells us the bonus amount for that tier.
        
        // Let's use the strategy:
        // 1. Identify if there's a bonus (ladder_apr or ext_award_rate_year).
        // 2. If ladder_apr exists, it defines the BONUS TIERS.
        // 3. The BASE RATE is what applies outside the bonus tiers.
        
        // If year_rate is 0.1062 and bonus is 0.09, then Base is 0.0162.
        if (bonusRate > 0 && baseRate > bonusRate) {
             baseRate = baseRate - bonusRate;
        }
        
        // Ensure precision
        baseRate = Math.round(baseRate * 10000) / 10000;

        const minLendAmount = parseFloat(product.min_lend_amount || '0');
        const userMaxLendAmount = parseFloat(product.user_max_lend_amount || '-1');

        const item: EarnItem = {
            name: 'gate',
            asset: asset,
            subscriptions: [],
            updatedAt: new Date()
        };

        // Handle tiered/ladder APR
        if (product.ladder_apr && Array.isArray(product.ladder_apr) && product.ladder_apr.length > 0) {
            let maxTierValue = 0;
            
            // Sort ladder by min value
            const sortedLadder = [...product.ladder_apr].sort((a, b) => parseFloat(a.left) - parseFloat(b.left));

            for (const tier of sortedLadder) {
                const tierMin = parseFloat(tier.left);
                const tierMax = parseFloat(tier.right);
                const tierBonusApr = parseFloat(tier.apr);
                const totalApr = baseRate + tierBonusApr;

                item.subscriptions.push({
                    type: 'bonus', // It's a bonus tier
                    apr: totalApr,
                    tier: {
                        min: tierMin,
                        max: tierMax
                    }
                });
                
                if (tierMax > maxTierValue) {
                    maxTierValue = tierMax;
                }
            }

            // Add the remaining base tier
            item.subscriptions.push({
                type: 'base',
                apr: baseRate,
                tier: {
                    min: maxTierValue,
                    max: userMaxLendAmount > 0 ? userMaxLendAmount : -1
                }
            });

        } else if (bonusRate > 0) {
             // Bonus but no ladder (maybe flat bonus?)
             const totalApr = baseRate + bonusRate;
             item.subscriptions.push({
                type: 'bonus',
                apr: totalApr,
                tier: {
                    min: minLendAmount,
                    max: userMaxLendAmount > 0 ? userMaxLendAmount : -1
                }
            });
        } else {
            // Simple base rate
             item.subscriptions.push({
                type: 'base',
                apr: baseRate,
                tier: {
                    min: minLendAmount,
                    max: userMaxLendAmount > 0 ? userMaxLendAmount : -1
                }
            });
        }

        items.push(item);
      }

      return items;
    } catch (error) {
      app.log.error(`Failed to fetch Gate earn products: ${error}`);
      return [];
    }
  }

  private async fetchFinancialProducts(): Promise<any[]> {
    const requests = WHITELIST_ASSETS.map(asset => this.fetchFinancialProductsForAsset(asset));
    const results = await Promise.all(requests);
    return results.flat();
  }

  private async fetchFinancialProductsForAsset(asset: string): Promise<any[]> {
    const endpoint = '/apiw/v2/uni-loan/earn/market/list';
    const query = new URLSearchParams({
      available: 'false',
      limit: '100',
      have_balance: '2',
      have_award: '0',
      is_subscribed: '0',
      sort_business: '1',
      search_type: '0',
      page: '1',
      search_coin: asset
    });

    const headers: Record<string, string> = {
        'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
        'accept-language': 'en-US,en;q=0.9',
        'cache-control': 'max-age=0',
        'priority': 'u=0, i',
        'sec-ch-ua': '"Not(A:Brand";v="8", "Chromium";v="144", "Microsoft Edge";v="144"',
        'sec-ch-ua-mobile': '?0',
        'sec-ch-ua-platform': '"Windows"',
        'sec-fetch-dest': 'document',
        'sec-fetch-mode': 'navigate',
        'sec-fetch-site': 'none',
        'sec-fetch-user': '?1',
        'upgrade-insecure-requests': '1',
        'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36 Edg/144.0.0.0'
    };

    const url = `${this.baseUrl}${endpoint}?${query.toString()}`;

    const response = await fetch(url, {
      method: 'GET',
      headers: headers
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Gate API Error: ${response.status} ${text}`);
    }

    const data = await response.json();
    
    if (data.code !== 0) {
        app.log.warn(`Gate API returned code ${data.code}: ${data.message || JSON.stringify(data)}`);
    }

    // The response data structure based on user input and web reference is:
    // data.list[] -> contains items.
    
    return data.data?.list || [];
  }
}

export const gateClient = new GateClient();
