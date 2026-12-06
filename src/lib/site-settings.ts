import { useQuery } from "@tanstack/react-query";
import { ADMIN } from "@/site.config";
import {
  DEFAULT_SITE_SETTINGS,
  isValidResumeUrl,
  normalizeSiteSettings,
  serializeSiteSettings,
  type SiteSettings,
} from "@/lib/site-settings-model";
import bundledSettings from "../../content/site.json";

export type { SiteSettings } from "@/lib/site-settings-model";
export { isValidResumeUrl } from "@/lib/site-settings-model";

/**
 * Site settings live in `content/site.json` in the content repo so the manual
 * editor and the MCP authoring server edit the same file. The site reads the
 * live copy from the raw CDN and falls back to the bundled one.
 */
export const SITE_SETTINGS_PATH = "content/site.json";
/** Fallback used when the live file cannot be read. Mirrors content/site.json. */
export const BUNDLED_SETTINGS: SiteSettings = normalizeSiteSettings(bundledSettings);

const RAW_URL = `https://raw.githubusercontent.com/${ADMIN.repo.owner}/${ADMIN.repo.name}/${ADMIN.repo.branch}/${SITE_SETTINGS_PATH}`;

async function fetchSiteSettings(): Promise<SiteSettings> {
  try {
    const response = await fetch(`${RAW_URL}?t=${Date.now()}`, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`Settings unavailable (${response.status})`);
    return normalizeSiteSettings(await response.json());
  } catch (error) {
    console.error("Using bundled site settings", { request_id: crypto.randomUUID(), error });
    return BUNDLED_SETTINGS;
  }
}

export const useSiteSettings = () =>
  useQuery({
    queryKey: ["site-settings"],
    queryFn: fetchSiteSettings,
    staleTime: 5 * 60_000,
    placeholderData: BUNDLED_SETTINGS,
    meta: { silent: true },
  });

export const serializeSettings = serializeSiteSettings;
