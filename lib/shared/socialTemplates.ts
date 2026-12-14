export const ART_POSTERS = {
  trail: "Last Mile", leap: "Moonlit Leap", journal: "Traveler’s Journal", river: "River at Dusk",
  resolve: "After the Bell", tide: "Midnight Sail", bloom: "Wildflower Letter", city: "Night Train",
  dunes: "Desert Sun", summit: "First Light",
} as const;
export const TYPE_POSTERS = {
  calendar: "Turning Point", checklist: "Daily Practice", memo: "Taped Memo", split: "Two Sides",
  chat: "Self Talk", quote: "Pull Quote", film: "Contact Sheet", vinyl: "On Repeat",
  index: "Big Number", rays: "Daybreak",
} as const;
export const POSTERS = { ...ART_POSTERS, ...TYPE_POSTERS };
export type Poster = keyof typeof POSTERS;
export type Platform = "instagram" | "tiktok";
export type PosterId = `${Platform}-${Poster}`;
export const POSTER_IDS = Object.keys(POSTERS).flatMap(key =>
  [`instagram-${key}`, `tiktok-${key}`] as PosterId[]);
export const SOCIAL_TEMPLATES = ["instagram-carousel", "tiktok-story", ...POSTER_IDS] as const;
export type SocialTemplate = typeof SOCIAL_TEMPLATES[number];

export function preferredFormat(template?: string): "vertical" | "square" {
  return template?.startsWith("tiktok-") ? "vertical" : "square";
}

/** Leave existing automatic designs and their cache keys untouched. */
export function designCacheKey(key: string, template?: SocialTemplate) {
  return template ? `${key}:${template}` : key;
}
