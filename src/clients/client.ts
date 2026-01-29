import { EarnItem } from "../types";

export interface Client {
  getEarnProducts(): Promise<EarnItem[]>;
}