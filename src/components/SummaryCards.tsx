import type { Summary } from "@/lib/api";

const CARDS: { key: keyof Summary; label: string; icon: string }[] = [
  { key: "totalOrders", label: "Total Orders", icon: "M6 2h12v20l-3-2-3 2-3-2-3 2V2Zm3 5h6v2H9V7Zm0 4h6v2H9v-2Z" },
  { key: "pendingOrders", label: "Pending Orders", icon: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 5v5.4l3.5 2.1-1 1.6L11 13V7h2Z" },
  { key: "deliveredOrders", label: "Delivered Orders", icon: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-1.2 14.2-3.9-3.9 1.4-1.4 2.5 2.5 5.1-5.1 1.4 1.4-6.5 6.5Z" },
  { key: "totalCustomers", label: "Total Customers", icon: "M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0ZM4 21a8 8 0 0 1 16 0H4Z" },
];

export function SummaryCards({
  summary,
  loading,
  error,
  onRetry,
}: {
  summary: Summary | null;
  loading: boolean;
  error: string;
  onRetry: () => void;
}) {
  if (error) {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        <span>{error}</span>
        <button type="button" onClick={onRetry} className="rounded-md border border-red-300 bg-white px-3 py-1 font-medium hover:bg-red-100">
          Retry
        </button>
      </div>
    );
  }

  return (
    <section aria-label="Summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {CARDS.map((card) => (
        <div key={card.key} className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-stone-700">{card.label}</h2>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-orange-700">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d={card.icon} />
              </svg>
            </span>
          </div>
          {loading || !summary ? (
            <div className="mt-4 h-9 w-20 animate-pulse rounded bg-stone-200" aria-label="Loading" />
          ) : (
            <p className="mt-3 text-3xl font-semibold tabular-nums tracking-tight">
              {summary[card.key].toLocaleString("en-IN")}
            </p>
          )}
        </div>
      ))}
    </section>
  );
}
