import { ReactNode, useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { SiteNav } from "./SiteNav";
import { useLocation } from "react-router-dom";
import { BUNDLED_SETTINGS, useSiteSettings } from "@/lib/site-settings";
import { hexToHslChannels } from "@/lib/site-settings-model";

export const SiteLayout = ({ children }: { children: ReactNode }) => {
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const { data } = useSiteSettings();
  const theme = data?.theme ?? BUNDLED_SETTINGS.theme;

  useEffect(() => {
    const root = document.documentElement;
    const primary = hexToHslChannels(theme.primary);
    const secondary = hexToHslChannels(theme.secondary);
    root.style.setProperty("--accent", primary);
    root.style.setProperty("--accent-secondary", secondary);
    root.style.setProperty(
      "--gradient-accent",
      theme.mode === "gradient"
        ? `linear-gradient(135deg, hsl(${primary}) 0%, hsl(${secondary}) 100%)`
        : `hsl(${primary})`,
    );
    root.dataset.siteThemeMode = theme.mode;
  }, [theme.mode, theme.primary, theme.secondary]);

  return (
    <>
      {/* Ambient site-wide smoke — sits behind all content */}
      <div className="ambient-smoke" aria-hidden>
        <span />
      </div>
      <a
        href="#content"
        className="fixed left-3 top-3 z-[60] -translate-y-16 rounded-md border border-border bg-background px-3 py-2 text-sm font-medium text-foreground shadow-elev-md transition-transform focus:translate-y-0"
      >
        Skip to content
      </a>
      {/* `vaul-drawer-wrapper` opts the whole page into vaul's 3D pushback:
          when a BottomSheet opens with shouldScaleBackground, this element
          gets scaled + translated so the sheet visibly floats above it. */}
      <div vaul-drawer-wrapper="" className="relative z-[1] flex min-h-screen flex-col">
        <SiteNav />
        {/* pt offset to clear the floating pill */}
        <main id="content" className="relative grid flex-1 grid-cols-1 content-start pt-16 sm:pt-20">
          <AnimatePresence initial={false} mode="sync">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: shouldReduceMotion ? 0.12 : 0.32, ease: "easeInOut" }}
              className="[grid-area:1/1]"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </>
  );
};
