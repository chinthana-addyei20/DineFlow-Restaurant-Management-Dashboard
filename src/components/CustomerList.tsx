import Link from "next/link";
import type { CustomerRow } from "@/lib/api";
import { formatDate, formatPhone } from "@/lib/format";
import { StatusBadge } from "./StatusBadge";

function LastOrder({ customer }: { customer: CustomerRow }) {
  if (!customer.lastOrder) return <span className="text-stone-600">No orders yet</span>;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span>{formatDate(customer.lastOrder.placedAt)}</span>
      <StatusBadge status={customer.lastOrder.status} />
    </div>
  );
}

export function CustomerList({ customers }: { customers: CustomerRow[] }) {
  return (
    <>
      {/* Tablet / desktop: table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Customers with their contact details, order count and last order</caption>
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-600">
            <tr>
              <th scope="col" className="px-5 py-3 font-semibold">Customer</th>
              <th scope="col" className="px-5 py-3 font-semibold">Contact</th>
              <th scope="col" className="px-5 py-3 text-right font-semibold">Orders</th>
              <th scope="col" className="px-5 py-3 font-semibold">Last order</th>
              <th scope="col" className="px-5 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {customers.map((c) => (
              <tr key={c.id} className="hover:bg-orange-50/40">
                <td className="px-5 py-3.5 font-medium">{c.name}</td>
                <td className="px-5 py-3.5">
                  <div>{formatPhone(c.phone)}</div>
                  <div className="text-xs text-stone-600">{c.email}</div>
                </td>
                <td className="px-5 py-3.5 text-right tabular-nums">{c.orderCount}</td>
                <td className="px-5 py-3.5"><LastOrder customer={c} /></td>
                <td className="px-5 py-3.5 text-right">
                  <Link
                    href={`/dashboard/customers/${c.id}`}
                    className="rounded-md px-2.5 py-1.5 text-sm font-medium text-orange-800 hover:bg-orange-50"
                  >
                    View<span className="sr-only"> {c.name}</span>
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile: cards */}
      <ul className="divide-y divide-stone-100 md:hidden">
        {customers.map((c) => (
          <li key={c.id}>
            <Link href={`/dashboard/customers/${c.id}`} className="block px-4 py-4 hover:bg-orange-50/40">
              <div className="flex items-start justify-between gap-3">
                <p className="font-medium">{c.name}</p>
                <span className="shrink-0 text-sm text-stone-700">
                  {c.orderCount} {c.orderCount === 1 ? "order" : "orders"}
                </span>
              </div>
              <p className="mt-0.5 text-sm text-stone-700">{formatPhone(c.phone)}</p>
              <p className="text-xs text-stone-600">{c.email}</p>
              <div className="mt-2 text-sm"><LastOrder customer={c} /></div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
