import { useId } from "react";
import { cn } from "@/lib/utils";

// The compass mark. src/assets/favicon.svg holds the same shapes; keep the two in step.
function Mark({ className }) {
  const ring = useId();
  return (
    <svg viewBox="0 0 52 48" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={ring} x1="14" y1="30" x2="50" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0.45" className="[stop-color:#5a0fae] dark:[stop-color:#a884ff]" />
          <stop offset="0.8" className="[stop-color:#17215c] dark:[stop-color:#7f8cf5]" />
          <stop offset="1" className="[stop-color:#5a0fae] dark:[stop-color:#a884ff]" />
        </linearGradient>
      </defs>
      <path d="M10.3 28.5A20 20 0 1 1 36 41" stroke={`url(#${ring})`} strokeWidth="3.4" strokeLinecap="round" />
      <path
        d="M2 33h11c.3 3.3 2.4 5.2 5.3 5.2 3.4 0 5.5-2.1 5.5-5.9v-5.6l8.7-1.2v7.3C32.5 41.5 26.7 46.5 18 46.5 8.7 46.5 2.2 41.4 2 33Z"
        className="fill-[#4b0a9b] dark:fill-[#a884ff]"
      />
      <path d="M50 7 17.5 18.6l15.7 3.7L37.5 34 50 7Z" fill="#1fdc97" />
    </svg>
  );
}

export default function Logo({ className, markClassName, showWord = true, subtitle = false }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <span className="sr-only">JobPilot</span>
      <Mark className={cn("h-9 w-auto shrink-0", markClassName)} />
      {showWord ? (
        <span className="flex flex-col leading-none" aria-hidden="true">
          <span className="text-[19px] font-extrabold tracking-[-0.045em] text-[#141c33] dark:text-white">
            Job
            <span className="text-[#4b0a9b] dark:text-[#a884ff]">
              p
              {/* A dotless i, so its dot can take the compass green. */}
              <span className="relative">
                ı<span className="absolute left-1/2 top-[0.2em] h-[0.2em] w-[0.2em] -translate-x-1/2 rounded-full bg-[#1fdc97]" />
              </span>
              lot
            </span>
          </span>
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
