export const SEASONS = ["spring", "summer", "autumn", "winter"] as const;
export type SeasonName = (typeof SEASONS)[number];
