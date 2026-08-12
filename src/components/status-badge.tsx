import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
  DRAFT: "bg-slate-200 text-slate-700",
  PENDING: "bg-amber-100 text-amber-800",
  APPROVED: "bg-sky-100 text-sky-800",
  SCHEDULED: "bg-emerald-100 text-emerald-800",
  STARTED: "bg-teal-100 text-teal-900",
  ENDED: "bg-stone-200 text-stone-700",
  CANCELLED: "bg-rose-100 text-rose-800",
  REJECTED: "bg-rose-100 text-rose-800",
  FAILED: "bg-red-100 text-red-800",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={cn("status-pill", STATUS_STYLES[status] ?? "bg-slate-100 text-slate-700")}>
      {status}
    </span>
  );
}
