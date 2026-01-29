export interface Subscription {
  type: string;
  apr: string;
  limit: number | null;
}

export interface EarnItem {
  name: string;
  ticker: string;
  subscriptions: Subscription[];
}
