"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  apiRequest,
  type CustomerListResponse,
  type Summary,
} from "@/lib/api";
import { useDebounce } from "@/hooks/useDebounce";
import { SummaryCards } from "@/components/SummaryCards";
import { CustomerList } from "@/components/CustomerList";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import { describeFilters, getDateRangeError } from "@/lib/dates";
import type { StatusFilter } from "@/lib/validation";

const TABS: { value: StatusFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "DELIVERED", label: "Delivered" },
  { value: "CANCELLED", label: "Cancelled" },
];

export default function DashboardPage() {
  // ----- summary cards -----
  const [summary, setSummary] = useState<Summary | null>(null);
  const [summaryError, setSummaryError] = useState("");

  const loadSummary = useCallback(async () => {
    setSummaryError("");
    try {
      setSummary(await apiRequest<Summary>("/api/dashboard/summary"));
    } catch (error) {
      setSummaryError((error as Error).message);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  // ----- customer list -----
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<CustomerListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const debouncedSearch = useDebounce(search, 300);
  // Dates are debounced too, so half-typed years (for example "0002") do not flash errors or fire requests.
  const debouncedStart = useDebounce(startDate, 400);
  const debouncedEnd = useDebounce(endDate, 400);
  const dateError = useMemo(
    () => getDateRangeError(debouncedStart, debouncedEnd),
    [debouncedStart, debouncedEnd]
  );

  useEffect(() => {
    const controller = new AbortController();
    // An invalid date range is shown as a message and is not sent to the server.
    if (dateError) {
      setLoading(false);
      return;
    }

    const params = new URLSearchParams({ status, page: String(page), pageSize: "10" });
    if (debouncedSearch.trim()) params.set("q", debouncedSearch.trim());
    if (debouncedStart) params.set("startDate", debouncedStart);
    if (debouncedEnd) params.set("endDate", debouncedEnd);

    setLoading(true);
    setError("");
    apiRequest<CustomerListResponse>(`/api/customers?${params}`, { signal: controller.signal })
      .then((result) => {
        setData(result);
        setLoading(false);
      })
      .catch((err: Error) => {
        if (err.name === "AbortError") return; // a newer request replaced this one
        // Prefer the server's field message (for example about a bad date) over the generic one.
        setError(Object.values((err as { fields?: Record<string, string> }).fields ?? {})[0] ?? err.message);
        setLoading(false);
      });
    return () => controller.abort();
  }, [debouncedSearch, status, debouncedStart, debouncedEnd, dateError, page, reloadKey]);

  const pagination = data?.pagination;
  const hasDateFilter = startDate !== "" || endDate !== "";
  const hasFilters = search.trim() !== "" || status !== "ALL" || hasDateFilter;
  const filterNote = describeFilters({ status, startDate: debouncedStart, endDate: debouncedEnd });

  function clearDates() {
    setStartDate("");
    setEndDate("");
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-stone-600">Orders and customers at a glance.</p>
      </div>

      <SummaryCards summary={summary} loading={!summary && !summaryError} error={summaryError} onRetry={loadSummary} />

      <section id="customers" aria-labelledby="customers-heading" className="scroll-mt-20 rounded-xl border border-stone-200 bg-white shadow-sm">
        <div className="space-y-4 border-b border-stone-200 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 id="customers-heading" className="text-lg font-semibold">Customers</h2>
            <div className="relative w-full sm:max-w-xs">
              <label htmlFor="customer-search" className="sr-only">Search customers by name or phone</label>
              <svg className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                id="customer-search"
                type="search"
                value={search}
                maxLength={100}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by name or phone"
                className="block w-full rounded-lg border border-stone-300 bg-white py-2.5 pl-9 pr-3 text-base placeholder:text-stone-500 focus:border-orange-700 focus:outline-none focus:ring-2 focus:ring-orange-700/30 sm:text-sm"
              />
            </div>
          </div>

          <div role="group" aria-label="Filter customers by order status" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {TABS.map((tab) => {
              const active = status === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setStatus(tab.value);
                    setPage(1);
                  }}
                  className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium ${
                    active
                      ? "border-orange-700 bg-orange-700 text-white"
                      : "border-stone-300 bg-white text-stone-800 hover:bg-stone-50"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <DateRangeFilter
            startDate={startDate}
            endDate={endDate}
            error={dateError}
            onStartChange={(value) => {
              setStartDate(value);
              setPage(1);
            }}
            onEndChange={(value) => {
              setEndDate(value);
              setPage(1);
            }}
            onClear={clearDates}
          />
          {filterNote && !dateError && <p className="text-xs text-stone-600">{filterNote}</p>}
        </div>

        <div aria-live="polite" aria-busy={loading}>
          {dateError ? (
            <div className="px-5 py-14 text-center">
              <p className="font-medium">Choose a valid date range</p>
              <p className="mt-1 text-sm text-stone-600">Fix the dates above to see matching customers.</p>
            </div>
          ) : error ? (
            <div role="alert" className="m-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              <span>{error}</span>
              <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="rounded-md border border-red-300 bg-white px-3 py-1 font-medium hover:bg-red-100">
                Retry
              </button>
            </div>
          ) : !data && loading ? (
            <div className="space-y-3 p-5" aria-label="Loading customers">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded bg-stone-100" />
              ))}
            </div>
          ) : data && data.customers.length === 0 ? (
            <div className="px-5 py-14 text-center">
              <p className="font-medium">No customers found</p>
              <p className="mt-1 text-sm text-stone-600">
                {hasFilters ? "Try a different name, phone number, status or date range." : "There are no customers yet."}
              </p>
              {hasFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setStatus("ALL");
                    setStartDate("");
                    setEndDate("");
                    setPage(1);
                  }}
                  className="mt-4 rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium hover:bg-stone-50"
                >
                  Clear search and filters
                </button>
              )}
            </div>
          ) : data ? (
            <div className={loading ? "opacity-60 transition-opacity" : ""}>
              <CustomerList customers={data.customers} />
            </div>
          ) : null}
        </div>

        {pagination && pagination.total > 0 && !error && !dateError && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 px-4 py-3 text-sm sm:px-5">
            <p className="text-stone-700">
              Showing {(pagination.page - 1) * pagination.pageSize + 1}–
              {Math.min(pagination.page * pagination.pageSize, pagination.total)} of {pagination.total}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={pagination.page <= 1}
                className="rounded-lg border border-stone-300 px-3 py-1.5 font-medium hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previous
              </button>
              <span className="px-1 text-stone-700">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                disabled={pagination.page >= pagination.totalPages}
                className="rounded-lg border border-stone-300 px-3 py-1.5 font-medium hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
