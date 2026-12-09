"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { apiRequest, ApiError, type CustomerDetailResponse } from "@/lib/api";
import { formatCurrency, formatDate, formatPhone, initials } from "@/lib/format";
import { StatusBadge } from "@/components/StatusBadge";

function BackLink() {
  return (
    <Link href="/dashboard#customers" className="inline-flex items-center gap-1.5 text-sm font-medium text-orange-800 hover:underline">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m15 18-6-6 6-6" />
      </svg>
      Back to customers
    </Link>
  );
}

export default function CustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [data, setData] = useState<CustomerDetailResponse | null>(null);
  const [error, setError] = useState<{ message: string; status: number } | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await apiRequest<CustomerDetailResponse>(`/api/customers/${encodeURIComponent(id)}`));
    } catch (err) {
      const apiError = err as ApiError;
      setError({ message: apiError.message, status: apiError.status ?? 0 });
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading customer">
        <div className="h-5 w-40 animate-pulse rounded bg-stone-200" />
        <div className="h-40 animate-pulse rounded-xl bg-stone-200" />
        <div className="h-64 animate-pulse rounded-xl bg-stone-200" />
      </div>
    );
  }

  if (error || !data) {
    const notFound = error?.status === 404 || error?.status === 400;
    return (
      <div className="space-y-6">
        <BackLink />
        <div role="alert" className="rounded-xl border border-stone-200 bg-white px-6 py-12 text-center">
          <h1 className="text-xl font-semibold">{notFound ? "Customer not found" : "Could not load customer"}</h1>
          <p className="mt-2 text-stone-600">{error?.message}</p>
          {!notFound && (
            <button type="button" onClick={load} className="mt-5 rounded-lg bg-orange-700 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-800">
              Retry
            </button>
          )}
        </div>
      </div>
    );
  }

  const { customer, stats, orders } = data;
  const statItems = [
    { label: "Total orders", value: String(stats.totalOrders) },
    { label: "Pending", value: String(stats.pendingOrders) },
    { label: "Delivered", value: String(stats.deliveredOrders) },
    { label: "Cancelled", value: String(stats.cancelledOrders) },
    { label: "Total spent", value: formatCurrency(stats.totalSpent) },
  ];

  return (
    <div className="space-y-6">
      <BackLink />

      <section aria-labelledby="profile-heading" className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-4">
          <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-orange-100 text-lg font-semibold text-orange-800">
            {initials(customer.name)}
          </span>
          <div className="min-w-0">
            <h1 id="profile-heading" className="truncate text-2xl font-semibold tracking-tight">{customer.name}</h1>
            <p className="text-sm text-stone-600">Customer since {formatDate(customer.joinedAt)}</p>
          </div>
        </div>
        <dl className="mt-6 grid gap-5 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-stone-600">Phone</dt>
            <dd className="mt-1 text-sm">{formatPhone(customer.phone)}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs font-semibold uppercase tracking-wide text-stone-600">Email</dt>
            <dd className="mt-1 break-words text-sm">{customer.email}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-stone-600">Address</dt>
            <dd className="mt-1 text-sm">{customer.address ?? "—"}</dd>
          </div>
        </dl>
      </section>

      <section aria-label="Order statistics" className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {statItems.map((item) => (
          <div key={item.label} className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-stone-600">{item.label}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{item.value}</p>
          </div>
        ))}
      </section>

      <section aria-labelledby="history-heading" className="rounded-xl border border-stone-200 bg-white shadow-sm">
        <h2 id="history-heading" className="border-b border-stone-200 px-5 py-4 text-lg font-semibold">Order history</h2>
        {orders.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="font-medium">No orders yet</p>
            <p className="mt-1 text-sm text-stone-600">This customer has not placed an order.</p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Orders placed by {customer.name}, newest first</caption>
                <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-600">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-semibold">Order</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Date</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Items</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Status</th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="px-5 py-3.5 font-medium">{o.orderNumber}</td>
                      <td className="px-5 py-3.5">{formatDate(o.placedAt)}</td>
                      <td className="px-5 py-3.5 text-stone-700">{o.itemsSummary}</td>
                      <td className="px-5 py-3.5"><StatusBadge status={o.status} /></td>
                      <td className="px-5 py-3.5 text-right tabular-nums">{formatCurrency(o.totalAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-stone-100 md:hidden">
              {orders.map((o) => (
                <li key={o.id} className="px-4 py-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-medium">{o.orderNumber}</p>
                    <StatusBadge status={o.status} />
                  </div>
                  <p className="mt-1 text-sm text-stone-700">{o.itemsSummary}</p>
                  <div className="mt-1 flex justify-between text-sm text-stone-600">
                    <span>{formatDate(o.placedAt)}</span>
                    <span className="font-medium tabular-nums text-ink">{formatCurrency(o.totalAmount)}</span>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
