import { EarnItem } from "../types";

export interface Client {
  isEnabled: boolean;
  baseUrl: string;
  getEarnProducts(): Promise<EarnItem[]>;
}