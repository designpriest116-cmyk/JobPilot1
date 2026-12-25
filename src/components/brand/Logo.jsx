import { cn } from "@/lib/utils";

export default function Logo({ className, markClassName, showWord = true, subtitle = false }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-violet to-[#6944e9] text-white shadow-glow",
          markClassName,
        )}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" fill="none" className="h-[18px] w-[18px]">
          <path d="M4 17.5 10.2 6.5l5 8.2 2-3.2 2.8 6" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="18.4" cy="6.4" r="2.1" fill="currentColor" />
        </svg>
      </span>
      {showWord ? (
        <span className="flex flex-col leading-none">
          <span className="text-[17px] font-extrabold tracking-[-0.045em]">JobPilot</span>
          {subtitle ? (
            <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Career Command Center
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}