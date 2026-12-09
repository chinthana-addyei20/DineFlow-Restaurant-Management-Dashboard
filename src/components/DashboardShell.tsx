"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Logo } from "./Logo";
import { initials } from "@/lib/format";
import { logoutAndRedirect } from "@/lib/logout";

type User = { name: string; email: string };

const NAV = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: "M3 3h8v8H3V3Zm10 0h8v5h-8V3ZM3 13h8v8H3v-8Zm10-3h8v11h-8V10Z",
  },
  {
    href: "/dashboard#customers",
    label: "Customers",
    icon: "M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0ZM4 21a8 8 0 0 1 16 0H4Z",
  },
];

/**
 * "Home" takes the user to the login page. It does NOT log out and does not touch the session cookie
 * (the middleware allows logged-in users to open /login). Only the separate "Log out" button signs the user out.
 */
function HomeButton({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label="Home – go to the login page"
      title="Home – go to the login page"
      className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2 text-sm font-medium text-stone-800 hover:bg-stone-50 disabled:opacity-60"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 11.5 12 4l9 7.5" />
        <path d="M5.5 10v9.5h4.5v-5h4v5h4.5V10" />
      </svg>
      <span>Home</span>
    </button>
  );
}

function SidebarContent({
  user,
  onNavigate,
  onHome,
  onLogout,
  loggingOut,
  showHome = false,
}: {
  user: User;
  onNavigate?: () => void;
  onHome: () => void;
  onLogout: () => void;
  loggingOut: boolean;
  /** Desktop only: the mobile/tablet header has its own Home button. */
  showHome?: boolean;
}) {
  const pathname = usePathname();
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 px-5 py-5">
        <Logo />
        {showHome && <HomeButton onClick={onHome} disabled={loggingOut} />}
      </div>
      <nav aria-label="Main" className="flex-1 px-3">
        <ul className="space-y-1">
          {NAV.map((item, index) => {
            // "Dashboard" is highlighted on the dashboard and on customer detail pages.
            const active = index === 0 ? pathname.startsWith("/dashboard") : false;
            return (
              <li key={item.label}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                    active
                      ? "bg-orange-50 text-orange-800"
                      : "text-stone-700 hover:bg-stone-100"
                  }`}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d={item.icon} />
                  </svg>
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="border-t border-stone-200 p-4">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-100 text-sm font-semibold text-orange-800"
          >
            {initials(user.name)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-stone-600">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          disabled={loggingOut}
          className="mt-3 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-800 hover:bg-stone-50 disabled:opacity-60"
        >
          {loggingOut ? "Logging out…" : "Log out"}
        </button>
      </div>
    </div>
  );
}

export function DashboardShell({ user, children }: { user: User; children: React.ReactNode }) {
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    menuButtonRef.current?.focus(); // give focus back to the menu button
  }, []);

  function handleHome() {
    router.push("/login"); // plain navigation: the session cookie is left untouched
  }

  async function handleLogout() {
    setLoggingOut(true);
    await logoutAndRedirect(router); // clears the session cookie, then goes to /login
  }

  // While the drawer is open: lock page scroll, move focus inside, close on Escape,
  // and keep Tab focus inside the drawer.
  useEffect(() => {
    if (!drawerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const drawer = drawerRef.current;
    const focusable = () =>
      Array.from(
        drawer?.querySelectorAll<HTMLElement>("a[href], button:not([disabled])") ?? []
      );
    focusable()[0]?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeDrawer();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [drawerOpen, closeDrawer]);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[16rem_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen border-r border-stone-200 bg-white lg:block">
        <SidebarContent user={user} onHome={handleHome} onLogout={handleLogout} loggingOut={loggingOut} showHome />
      </aside>

      <div className="min-w-0">
        {/* Mobile / tablet top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-stone-200 bg-white px-4 py-3 lg:hidden">
          <Logo />
          <div className="flex items-center gap-2">
            <HomeButton onClick={handleHome} disabled={loggingOut} />
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              aria-expanded={drawerOpen}
              aria-controls="mobile-drawer"
              className="rounded-lg border border-stone-300 p-2 text-stone-800 hover:bg-stone-50"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>
        </header>

        {drawerOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-stone-900/50" onClick={closeDrawer} aria-hidden="true" />
            <div
              id="mobile-drawer"
              ref={drawerRef}
              role="dialog"
              aria-modal="true"
              aria-label="Navigation menu"
              className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-white shadow-xl"
            >
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close menu"
                className="absolute right-3 top-4 rounded-lg p-2 text-stone-700 hover:bg-stone-100"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
              <SidebarContent
                user={user}
                onNavigate={() => setDrawerOpen(false)}
                onHome={handleHome}
                onLogout={handleLogout}
                loggingOut={loggingOut}
              />
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}