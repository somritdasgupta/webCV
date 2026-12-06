import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, FileDown, Loader2, Palette } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { commitFile } from "@/lib/admin/githubCommit";
import { BUNDLED_SETTINGS, SITE_SETTINGS_PATH, isValidResumeUrl, serializeSettings, useSiteSettings } from "@/lib/site-settings";
import type { SiteSettings, SiteTheme } from "@/lib/site-settings-model";

/** Edits the shared resume link and appearance values in content/site.json. */
export const ResumeLinkCard = ({ token, canPublish }: { token: string | null; canPublish: boolean }) => {
  const queryClient = useQueryClient();
  const { data } = useSiteSettings();
  const current = data ?? BUNDLED_SETTINGS;
  const [value, setValue] = useState(current.resumeUrl);
  const [theme, setTheme] = useState<SiteTheme>(current.theme);
  const [isSavingLink, setIsSavingLink] = useState(false);
  const [isPushingTheme, setIsPushingTheme] = useState(false);
  const [linkStatus, setLinkStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [themeStatus, setThemeStatus] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setValue(current.resumeUrl);
    setTheme(current.theme);
  }, [current.resumeUrl, current.theme.mode, current.theme.primary, current.theme.secondary]);

  const isValid = isValidResumeUrl(value.trim());
  const isLinkChanged = value.trim() !== current.resumeUrl;
  const isThemeChanged = theme.mode !== current.theme.mode
    || theme.primary !== current.theme.primary
    || theme.secondary !== current.theme.secondary;

  const saveLink = async () => {
    if (!token || !canPublish || !isValid || !isLinkChanged || isSavingLink) return;
    setIsSavingLink(true);
    setLinkStatus(null);
    try {
      const resumeUrl = value.trim();
      const updated: SiteSettings = { ...current, resumeUrl };
      await commitFile({ token, path: SITE_SETTINGS_PATH, content: serializeSettings(updated), message: "content: update CV link" });
      queryClient.setQueryData(["site-settings"], updated);
      setLinkStatus({ ok: true, text: "Saved. Resume links now open this address." });
    } catch (error) {
      console.error("Resume save failed", { request_id: crypto.randomUUID(), error });
      setLinkStatus({ ok: false, text: error instanceof Error ? error.message : "Could not save the link." });
    } finally {
      setIsSavingLink(false);
    }
  };

  const pushTheme = async () => {
    if (!token || !canPublish || !isThemeChanged || isPushingTheme) return;
    setIsPushingTheme(true);
    setThemeStatus(null);
    try {
      const updated: SiteSettings = { ...current, theme };
      await commitFile({ token, path: SITE_SETTINGS_PATH, content: serializeSettings(updated), message: "content: update site appearance" });
      queryClient.setQueryData(["site-settings"], updated);
      setThemeStatus({ ok: true, text: "Theme pushed to the site." });
    } catch (error) {
      console.error("Theme push failed", { request_id: crypto.randomUUID(), error });
      setThemeStatus({ ok: false, text: error instanceof Error ? error.message : "Could not push the theme." });
    } finally {
      setIsPushingTheme(false);
    }
  };

  return (
    <section className="space-y-4 rounded-lg border border-border/60 p-3">
      <div className="space-y-2">
        <label htmlFor="resume-url" className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-muted-foreground">
          <FileDown className="h-3 w-3" /> CV download link
        </label>
        <input
          id="resume-url"
          type="url"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          aria-invalid={!isValid}
        />
        {!isValid && <p className="text-[11px] text-destructive">Enter a full https:// link.</p>}
        <Button type="button" variant="outline" onClick={saveLink} disabled={!canPublish || !isValid || !isLinkChanged || isSavingLink} className="w-full gap-1.5 text-xs">
          {isSavingLink ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />} Save link
        </Button>
        {linkStatus && <p role="status" className={linkStatus.ok ? "text-[11px] text-success" : "text-[11px] text-destructive"}>{linkStatus.text}</p>}
      </div>

      <div className="space-y-3 border-t border-border/60 pt-3">
        <h3 className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-muted-foreground">
          <Palette className="h-3 w-3" /> Site appearance
        </h3>
        <div className="flex items-center justify-between gap-2 text-xs">
          <span>Solid</span>
          <Switch
            checked={theme.mode === "gradient"}
            onCheckedChange={(checked) => setTheme((currentTheme) => ({ ...currentTheme, mode: checked ? "gradient" : "solid" }))}
            aria-label="Use gradient colors"
          />
          <span>Gradient</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex min-w-0 items-center gap-2 rounded-md border border-border/70 bg-background px-2 py-1.5 text-[11px]">
            <input type="color" value={theme.primary} aria-label="Primary theme color" onChange={(event) => setTheme((currentTheme) => ({ ...currentTheme, primary: event.target.value }))} className="h-7 w-8 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0" />
            <span className="truncate">Primary</span>
          </label>
          <label className="flex min-w-0 items-center gap-2 rounded-md border border-border/70 bg-background px-2 py-1.5 text-[11px]">
            <input type="color" value={theme.secondary} aria-label="Secondary theme color" onChange={(event) => setTheme((currentTheme) => ({ ...currentTheme, secondary: event.target.value }))} className="h-7 w-8 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0" />
            <span className="truncate">Secondary</span>
          </label>
        </div>
        <Button type="button" onClick={pushTheme} disabled={!canPublish || !isThemeChanged || isPushingTheme} className="w-full gap-1.5 text-xs">
          {isPushingTheme ? <Loader2 className="h-3 w-3 animate-spin" /> : <Palette className="h-3 w-3" />} Push theme
        </Button>
        {themeStatus && <p role="status" className={themeStatus.ok ? "text-[11px] text-success" : "text-[11px] text-destructive"}>{themeStatus.text}</p>}
      </div>
    </section>
  );
};
