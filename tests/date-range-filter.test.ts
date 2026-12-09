import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DateRangeFilter } from "@/components/DateRangeFilter";

const noop = () => {};

function render(props: Partial<Parameters<typeof DateRangeFilter>[0]> = {}) {
  return renderToStaticMarkup(
    createElement(DateRangeFilter, {
      startDate: "",
      endDate: "",
      onStartChange: noop,
      onEndChange: noop,
      onClear: noop,
      ...props,
    })
  );
}

describe("DateRangeFilter component", () => {
  it("renders labelled From and To date inputs and a Clear button", () => {
    const html = render();
    expect(html).toContain('for="filter-start-date"');
    expect(html).toContain('for="filter-end-date"');
    expect(html).toContain('type="date"');
    expect(html).toContain("Clear dates");
  });

  it("disables 'Clear dates' when no dates are chosen, enables it when one is", () => {
    // React writes the real attribute as disabled="" (the Tailwind class "disabled:..." is different).
    const isDisabled = (html: string) => /<button[^>]* disabled=""/.test(html);
    expect(isDisabled(render())).toBe(true);
    expect(isDisabled(render({ startDate: "2026-03-01" }))).toBe(false);
    expect(isDisabled(render({ endDate: "2026-03-31" }))).toBe(false);
    expect(isDisabled(render({ startDate: "2026-03-01", endDate: "2026-03-31" }))).toBe(false);
  });

  it("links the two pickers (From max = To, To min = From)", () => {
    const html = render({ startDate: "2026-03-01", endDate: "2026-03-31" });
    expect(html).toContain('max="2026-03-31"');
    expect(html).toContain('min="2026-03-01"');
  });

  it("shows an accessible error message when the range is invalid", () => {
    const html = render({ error: "End date must be on or after the start date." });
    expect(html).toContain('role="alert"');
    expect(html).toContain("End date must be on or after the start date.");
    expect(html).toContain('aria-invalid="true"');
  });

  it("shows no error markup when the range is valid", () => {
    const html = render({ startDate: "2026-03-01" });
    expect(html).not.toContain('role="alert"');
    expect(html).not.toContain("aria-invalid");
  });

  it("uses a mobile-first responsive layout (stacked, then one row on sm+)", () => {
    const html = render();
    expect(html).toContain("grid-cols-1");
    expect(html).toContain("sm:grid-cols-[1fr_1fr_auto]");
  });
});
