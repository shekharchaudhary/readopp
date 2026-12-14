export type ExportFormat = "square" | "vertical" | "landscape";

export const EXPORT_DIMENSIONS: Record<
  ExportFormat,
  { w: number; h: number; label: string }
> = {
  square: { w: 1080, h: 1080, label: "Instagram feed" },
  vertical: { w: 1080, h: 1920, label: "TikTok / Reels / Stories" },
  landscape: { w: 1200, h: 627, label: "LinkedIn" },
};

export function isExportFormat(s: string): s is ExportFormat {
  return s === "square" || s === "vertical" || s === "landscape";
}

/** Per-format dimensions and typography for video output. */
export type VideoFormat = "vertical" | "square";
export type VideoPreset = "native" | "cinematic";

export const VIDEO_DIMENSIONS: Record<
  VideoFormat,
  { w: number; h: number; label: string }
> = {
  vertical: { w: 1080, h: 1920, label: "TikTok / Reels / Shorts / LinkedIn" },
  square: { w: 1080, h: 1080, label: "LinkedIn / Instagram feed" },
};

export function isVideoFormat(s: string): s is VideoFormat {
  return s === "vertical" || s === "square";
}
