import { MAX_FILTER_DATE, MIN_FILTER_DATE } from "@/lib/dates";

type DateRangeFilterProps = {
  startDate: string;
  endDate: string;
  error?: string;
  onStartChange: (value: string) => void;
  onEndChange: (value: string) => void;
  onClear: () => void;
};

const inputClass =
  "block w-full rounded-lg border bg-white px-3 py-2.5 text-base text-ink focus:border-orange-700 focus:outline-none focus:ring-2 focus:ring-orange-700/30 sm:text-sm";

/**
 * "From" and "To" date pickers plus a "Clear dates" button.
 * Mobile: stacked full-width controls. Tablet and up: one row.
 */
export function DateRangeFilter({
  startDate,
  endDate,
  error,
  onStartChange,
  onEndChange,
  onClear,
}: DateRangeFilterProps) {
  const hasDates = startDate !== "" || endDate !== "";
  const borderClass = error ? "border-red-600" : "border-stone-300";

  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium text-stone-800">Order date</legend>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label htmlFor="filter-start-date" className="mb-1 block text-xs font-medium text-stone-700">
            From
          </label>
          <input
            id="filter-start-date"
            type="date"
            value={startDate}
            min={MIN_FILTER_DATE}
            max={endDate || MAX_FILTER_DATE}
            onChange={(e) => onStartChange(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "date-filter-error" : undefined}
            className={`${inputClass} ${borderClass}`}
          />
        </div>
        <div>
          <label htmlFor="filter-end-date" className="mb-1 block text-xs font-medium text-stone-700">
            To
          </label>
          <input
            id="filter-end-date"
            type="date"
            value={endDate}
            min={startDate || MIN_FILTER_DATE}
            max={MAX_FILTER_DATE}
            onChange={(e) => onEndChange(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "date-filter-error" : undefined}
            className={`${inputClass} ${borderClass}`}
          />
        </div>
        <button
          type="button"
          onClick={onClear}
          disabled={!hasDates}
          className="rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium text-stone-800 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Clear dates
        </button>
      </div>
      {error && (
        <p id="date-filter-error" role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </fieldset>
  );
}
