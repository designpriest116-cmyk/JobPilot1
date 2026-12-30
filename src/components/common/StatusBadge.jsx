import { STATUS_META } from "@/lib/constants";
import { cn } from "@/lib/utils";

export default function StatusBadge({ status, className }) {
  const meta = STATUS_META[status] || STATUS_META.saved;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-semibold",
        meta.className,
        className,
      )}
    >
      {meta.label}
    </span>
  );
}