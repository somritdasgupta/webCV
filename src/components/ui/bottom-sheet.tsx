/**
 * BottomSheet — responsive dialog with a stable, lightly layered surface:
 *   • Mobile/tablet: bottom sheet that dynamically caps at `maxHeightDvh`
 *     (default 75 % of the *visual* viewport, so it works with iOS Safari's
 *     collapsing chrome, Android nav bars, etc.). Background content stays
 *     still to avoid visual jumps while the sheet opens.
 *   • Desktop (md+): centered modal with a restrained fade.
 *
 * All close affordances are gestural — drag the handle, tap the scrim, or
 * press Esc. No corner X.
 */
import * as React from "react";
import { Drawer as Vaul } from "vaul";
import * as Dialog from "@radix-ui/react-dialog";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";

interface BottomSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  /** Force a layout regardless of viewport. */
  forceMode?: "sheet" | "modal";
  /** Max width on desktop modal. */
  maxWidth?: string;
  /** Max height of the mobile sheet as a percentage of dvh (default 75). */
  maxHeightDvh?: number;
  /** Hide the visual title header bar inside the sheet. */
  hideHeader?: boolean;
  className?: string;
  /** Content wrapper class (applied to the scroll region). */
  contentClassName?: string;
}

export function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  forceMode,
  maxWidth = "440px",
  maxHeightDvh = 75,
  hideHeader,
  className,
  contentClassName,
}: BottomSheetProps) {
  const isMobile = useIsMobile();
  const mode = forceMode ?? (isMobile ? "sheet" : "modal");

  if (mode === "modal") {
    return (
      <Dialog.Root open={open} onOpenChange={onOpenChange}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0" />
          <Dialog.Content
            className={cn(
              "fixed left-1/2 top-1/2 z-50 w-[min(94vw,var(--bs-mw))] -translate-x-1/2 -translate-y-1/2",
              "overflow-hidden rounded-xl border border-border bg-popover shadow-elev-lg",
              "duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0",
              className,
            )}
            style={{ ["--bs-mw" as string]: maxWidth }}
          >
            {!hideHeader && title && (
              <div className="border-b border-border/60 px-4 py-3">
                <Dialog.Title className="text-sm font-medium text-foreground">{title}</Dialog.Title>
                {description && (
                  <Dialog.Description className="mt-0.5 text-xs text-muted-foreground">
                    {description}
                  </Dialog.Description>
                )}
              </div>
            )}
            {hideHeader && (title || description) && (
              <>
                <Dialog.Title className="sr-only">{title}</Dialog.Title>
                {description && <Dialog.Description className="sr-only">{description}</Dialog.Description>}
              </>
            )}
            <div className={cn("max-h-[80vh] overflow-y-auto", contentClassName)}>{children}</div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    );
  }

  // Mobile bottom sheet: dynamic height with a quiet, stable presentation.
  const mh = Math.max(30, Math.min(95, maxHeightDvh));

  return (
    <Vaul.Root open={open} onOpenChange={onOpenChange} shouldScaleBackground={false}>
      <Vaul.Portal>
        <Vaul.Overlay className="fixed inset-0 z-50 bg-background/65 backdrop-blur-sm" />
        <Vaul.Content
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 flex flex-col",
            "rounded-t-xl border border-border/70 bg-popover shadow-elev-lg",
            className,
          )}
          style={{
            paddingBottom: "env(safe-area-inset-bottom, 0px)",
            maxHeight: `${mh}dvh`,
          }}
        >
          {/* Drag handle */}
          <div className="flex shrink-0 items-center justify-center pt-2.5 pb-1.5">
            <div className="h-1.5 w-11 rounded-full bg-border/80" />
          </div>
          {!hideHeader && title && (
            <div className="shrink-0 px-5 pb-2.5 pt-1 text-center">
              <Vaul.Title className="text-sm font-medium text-foreground">{title}</Vaul.Title>
              {description && (
                <Vaul.Description className="mt-0.5 text-xs text-muted-foreground">
                  {description}
                </Vaul.Description>
              )}
            </div>
          )}
          {hideHeader && (title || description) && (
            <>
              <Vaul.Title className="sr-only">{title}</Vaul.Title>
              {description && <Vaul.Description className="sr-only">{description}</Vaul.Description>}
            </>
          )}
          <div
            className={cn(
              "min-h-0 flex-shrink overflow-y-auto overscroll-contain",
              contentClassName,
            )}
          >
            {children}
          </div>
        </Vaul.Content>
      </Vaul.Portal>
    </Vaul.Root>
  );
}
