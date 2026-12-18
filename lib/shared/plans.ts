export const STORY_LIMITS = { free: 2, pro: 60 } as const;
export const PRO_PRICES = { monthly: 999, yearly: 8988 } as const;
export type Interval = keyof typeof PRO_PRICES;
export const dollars = (cents: number) => "$" + (cents / 100).toFixed(2);
export const annualSavings = 12 * PRO_PRICES.monthly - PRO_PRICES.yearly;
export const discountPercent = Math.round(100 * annualSavings / (12 * PRO_PRICES.monthly));
