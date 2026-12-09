import { statusLabel } from "@/lib/format";

const STYLES: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-900 ring-amber-300",
  DELIVERED: "bg-green-50 text-green-900 ring-green-300",
  CANCELLED: "bg-red-50 text-red-900 ring-red-300",
};

/** Colour + text label, so the status is never shown by colour alone. */
export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
        STYLES[status] ?? "bg-stone-100 text-stone-800 ring-stone-300"
      }`}
    >
      {statusLabel(status)}
    </span>
  );
}
