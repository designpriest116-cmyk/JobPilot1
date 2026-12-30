import { MARK_GREEN, MARK_PURPLE, WORD_GREEN, WORD_NAVY, WORD_PURPLE } from "@/components/brand/logo-paths";
import { cn } from "@/lib/utils";

// The artwork's purple and navy vanish on a dark background, so the dark theme lightens them.
const PURPLE = "fill-[#4e059c] dark:fill-[#a884ff]";
const NAVY = "fill-[#101324] dark:fill-white";
const GREEN = "fill-[#05e195]";

export default function Logo({ className, markClassName, showWord = true, subtitle = false }) {
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      <span className="sr-only">JobPilot</span>
      <svg viewBox="140 98 194 176" fillRule="evenodd" className={cn("h-9 w-auto shrink-0", markClassName)} aria-hidden="true">
        <path d={MARK_PURPLE} className={PURPLE} />
        <path d={MARK_GREEN} className={GREEN} />
      </svg>
      {showWord ? (
        <span className={cn("flex flex-col leading-none", !subtitle && "mt-1")} aria-hidden="true">
          {/* 28px keeps the artwork's proportions beside the 36px mark. */}
          <svg viewBox="340 130 545 138" fillRule="evenodd" className="h-7 w-auto self-start">
            <path d={WORD_NAVY} className={NAVY} />
            <path d={WORD_PURPLE} className={PURPLE} />
            <path d={WORD_GREEN} className={GREEN} />
          </svg>
          {subtitle ? (
            <span className="mt-0.5 whitespace-nowrap text-[8.5px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              Career Command Center
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}
