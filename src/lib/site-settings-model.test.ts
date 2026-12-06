import { describe, expect, it } from "vitest";
import {
  DEFAULT_RESUME_URL,
  DEFAULT_SITE_THEME,
  normalizeSiteSettings,
  parseSiteSettings,
  serializeSiteSettings,
} from "@/lib/site-settings-model";

describe("shared site settings", () => {
  it("round-trips the resume link and solid theme mode together", () => {
    const settings = normalizeSiteSettings({
      resumeUrl: "https://example.com/cv.pdf",
      theme: { mode: "solid", primary: "#2674AA", secondary: "#D6537B" },
    });

    expect(parseSiteSettings(serializeSiteSettings(settings))).toEqual({
      resumeUrl: "https://example.com/cv.pdf",
      theme: { mode: "solid", primary: "#2674aa", secondary: "#d6537b" },
    });
  });

  it("rejects unsafe resume URLs and invalid colors without losing settings", () => {
    expect(normalizeSiteSettings({
      resumeUrl: "http://example.com/cv.pdf",
      theme: { mode: "gradient", primary: "red", secondary: "#d6537b" },
    })).toEqual({
      resumeUrl: DEFAULT_RESUME_URL,
      theme: { ...DEFAULT_SITE_THEME, secondary: "#d6537b" },
    });
  });
});