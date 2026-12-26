import { cn } from "@/lib/utils";
import { matchBand } from "@/lib/constants";

export default function ScoreRing({ score = 0, size = 96, label }) {
  const value = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
  const band = matchBand(value);
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;

  return (
    <div className="flex items-center gap-4">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={radius} stroke="hsl(var(--border))" strokeWidth={stroke} fill="none" />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="hsl(var(--brand-violet))"
            strokeWidth={stroke}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="absolute inset-0 grid place-items-center">
          <span className="text-[20px] font-extrabold tracking-tight">{value}</span>
        </div>
      </div>
      <div>
        <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-[10.5px] font-semibold", band.className)}>
          {band.label}
        </span>
        <p className="mt-1.5 text-[11px] text-muted-foreground">{label || "Match score out of 100"}</p>
      </div>
    </div>
  );
}