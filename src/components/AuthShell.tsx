import Link from "next/link";
import { Logo } from "./Logo";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <aside className="hidden flex-col justify-between bg-orange-700 p-12 text-white lg:flex">
        <Link href="/" className="inline-flex items-center gap-2.5 text-white">
          <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="9" fill="#fff" />
            <circle cx="16" cy="16" r="8" fill="none" stroke="#C2410C" strokeWidth="2" />
            <circle cx="16" cy="16" r="3" fill="#FB923C" />
          </svg>
          <span className="text-lg font-semibold tracking-tight">DineFlow</span>
        </Link>
        <div>
          <p className="max-w-md text-4xl font-semibold leading-tight">
            Every customer, every order, in one clear view.
          </p>
          <p className="mt-4 max-w-md text-orange-100">
            Track pending and delivered orders, find a guest by name or phone, and see their full
            order history in seconds.
          </p>
        </div>
        <p className="text-sm text-orange-100">Restaurant management dashboard</p>
      </aside>

      <main className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <Logo className="mb-8 lg:hidden" />
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-stone-600">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-6 text-sm text-stone-600">{footer}</p>
        </div>
      </main>
    </div>
  );
}
