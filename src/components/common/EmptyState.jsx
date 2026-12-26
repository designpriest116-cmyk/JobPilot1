import { cn } from "@/lib/utils";

export default function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/50 px-6 py-12 text-center",
        className,
      )}
    >
      {Icon ? (
        <span className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-brand-violet/10 text-brand-violet">
          <Icon className="h-5 w-5" />
        </span>
      ) : null}
      <p className="text-[14px] font-semibold">{title}</p>
      {description ? <p className="mt-1.5 max-w-[420px] text-[12.5px] leading-relaxed text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}