export type SiteThemeMode = "solid" | "gradient";

export interface SiteTheme {
  mode: SiteThemeMode;
  primary: string;
  secondary: string;
}

export interface SiteSettings {
  resumeUrl: string;
  theme: SiteTheme;
}

export const DEFAULT_RESUME_URL = "https://rxresu.me/somritdasgupta/somrits-resume";

export const DEFAULT_SITE_THEME: SiteTheme = {
  mode: "gradient",
  primary: "#e87745",
  secondary: "#d6537b",
};

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  resumeUrl: DEFAULT_RESUME_URL,
  theme: DEFAULT_SITE_THEME,
};

export function isValidResumeUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

export function isValidThemeColor(value: string): boolean {
  return /^#[\da-f]{6}$/i.test(value);
}

export function normalizeSiteSettings(value: unknown): SiteSettings {
  if (typeof value !== "object" || value === null) return DEFAULT_SITE_SETTINGS;
  const candidate = value as Record<string, unknown>;
  const theme = typeof candidate.theme === "object" && candidate.theme !== null
    ? candidate.theme as Record<string, unknown>
    : {};
  const resumeUrl = typeof candidate.resumeUrl === "string" && isValidResumeUrl(candidate.resumeUrl)
    ? candidate.resumeUrl
    : DEFAULT_RESUME_URL;

  return {
    resumeUrl,
    theme: {
      mode: theme.mode === "solid" ? "solid" : "gradient",
      primary: typeof theme.primary === "string" && isValidThemeColor(theme.primary)
        ? theme.primary.toLowerCase()
        : DEFAULT_SITE_THEME.primary,
      secondary: typeof theme.secondary === "string" && isValidThemeColor(theme.secondary)
        ? theme.secondary.toLowerCase()
        : DEFAULT_SITE_THEME.secondary,
    },
  };
}

export function parseSiteSettings(content: string | null | undefined): SiteSettings {
  if (!content) return DEFAULT_SITE_SETTINGS;
  try {
    return normalizeSiteSettings(JSON.parse(content));
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

export function serializeSiteSettings(settings: SiteSettings): string {
  return `${JSON.stringify(normalizeSiteSettings(settings), null, 2)}\n`;
}

export function hexToHslChannels(hex: string): string {
  if (!isValidThemeColor(hex)) return "18 90% 55%";
  const channels = hex.slice(1).match(/.{2}/g);
  if (!channels || channels.length !== 3) return "18 90% 55%";
  const [red, green, blue] = channels.map((channel) => Number.parseInt(channel, 16) / 255);
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  let hue = 0;
  const lightness = (max + min) / 2;
  let saturation = 0;

  if (delta !== 0) {
    saturation = delta / (1 - Math.abs(2 * lightness - 1));
    if (max === red) hue = ((green - blue) / delta) % 6;
    else if (max === green) hue = (blue - red) / delta + 2;
    else hue = (red - green) / delta + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }

  return `${Math.round(hue)} ${Math.round(saturation * 100)}% ${Math.round(lightness * 100)}%`;
}