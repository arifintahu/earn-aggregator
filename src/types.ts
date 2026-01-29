export interface Subscription {
  type: string;
  apr: number;
  tier: {
    min: number;
    max: number; // -1 means no max
  };
}

export interface EarnItem {
  name: string;
  asset: string;
  subscriptions: Subscription[];
  updatedAt: Date;
}
