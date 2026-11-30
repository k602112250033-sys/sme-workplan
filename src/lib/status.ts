export const STATUSES = ["Not started", "In progress", "Pending", "Done", "Delayed", "Closed"] as const;

export const STATUS_STYLES: Record<string, { dot: string; text: string; bg: string }> = {
  "Not started": { dot: "bg-stone-300", text: "text-stone-500", bg: "bg-stone-100" },
  "In progress": { dot: "bg-amber-500", text: "text-amber-700", bg: "bg-amber-50" },
  Pending: { dot: "bg-stone-400", text: "text-stone-600", bg: "bg-stone-100" },
  Done: { dot: "bg-emerald-500", text: "text-emerald-700", bg: "bg-emerald-50" },
  Delayed: { dot: "bg-red-600", text: "text-red-700", bg: "bg-red-50" },
  Closed: { dot: "bg-stone-500", text: "text-stone-500", bg: "bg-stone-100" },
};

export function statusStyle(status: string) {
  return STATUS_STYLES[status] ?? STATUS_STYLES["Not started"];
}
