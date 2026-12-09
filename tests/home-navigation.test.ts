import { describe, it, expect, vi, afterEach } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { logoutAndRedirect, LOGIN_PATH } from "@/lib/logout";
import { POST as logoutRoute } from "@/app/api/auth/logout/route";
import { middleware } from "@/middleware";
import { signSession, SESSION_COOKIE } from "@/lib/auth";

// DashboardShell uses Next.js navigation hooks, which only work inside the running app.
vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
import { DashboardShell } from "@/components/DashboardShell";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("logoutAndRedirect (used by the Log out button)", () => {
  it("calls POST /api/auth/logout first, then goes to /login and refreshes", async () => {
    const calls: string[] = [];
    const doFetch = vi.fn(async () => {
      calls.push("fetch");
      return new Response("{}");
    }) as unknown as typeof fetch;
    const router = {
      push: vi.fn((href: string) => calls.push(`push:${href}`)),
      refresh: vi.fn(() => calls.push("refresh")),
    };

    await logoutAndRedirect(router, doFetch);

    expect(doFetch).toHaveBeenCalledWith("/api/auth/logout", { method: "POST" });
    expect(LOGIN_PATH).toBe("/login");
    expect(calls).toEqual(["fetch", "push:/login", "refresh"]);
  });

  it("still redirects to /login when the logout request fails", async () => {
    const doFetch = vi.fn(async () => {
      throw new Error("network down");
    }) as unknown as typeof fetch;
    const router = { push: vi.fn(), refresh: vi.fn() };

    await logoutAndRedirect(router, doFetch).catch(() => {});

    expect(router.push).toHaveBeenCalledWith("/login");
    expect(router.refresh).toHaveBeenCalled();
  });
});

describe("POST /api/auth/logout (used by the Log out button)", () => {
  it("expires the session cookie immediately", async () => {
    const response = await logoutRoute();
    expect(response.status).toBe(200);
    const cookie = response.cookies.get(SESSION_COOKIE);
    expect(cookie?.value).toBe("");
    expect(cookie?.maxAge).toBe(0);
    expect(cookie?.path).toBe("/");
  });

  it("removes the cookie with the same secure flags it was set with", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const cookie = (await logoutRoute()).cookies.get(SESSION_COOKIE);
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe("lax");
    expect(cookie?.secure).toBe(true);
  });
});

describe("protected pages and the login page", () => {
  const url = (path: string) => `http://localhost:3000${path}`;

  it("redirects a visitor with no session cookie from /dashboard to /login", async () => {
    const response = await middleware(new NextRequest(url("/dashboard")));
    expect(response.status).toBe(307);
    const location = new URL(response.headers.get("location")!);
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("next")).toBe("/dashboard");
  });

  it("also protects customer detail pages", async () => {
    const response = await middleware(new NextRequest(url("/dashboard/customers/5")));
    expect(new URL(response.headers.get("location")!).pathname).toBe("/login");
  });

  it("lets a logged-out visitor open /login (no redirect loop)", async () => {
    const response = await middleware(new NextRequest(url("/login")));
    expect(response.headers.get("location")).toBeNull();
  });

  it("lets a still-logged-in user open /login (this is what the Home button relies on)", async () => {
    const token = await signSession({ userId: 1, email: "a@b.com", name: "A" });
    const request = new NextRequest(url("/login"), { headers: { cookie: `${SESSION_COOKIE}=${token}` } });
    const response = await middleware(request);
    expect(response.headers.get("location")).toBeNull();
  });

  it("still sends a logged-in user from /signup to /dashboard", async () => {
    const token = await signSession({ userId: 1, email: "a@b.com", name: "A" });
    const request = new NextRequest(url("/signup"), { headers: { cookie: `${SESSION_COOKIE}=${token}` } });
    const response = await middleware(request);
    expect(new URL(response.headers.get("location")!).pathname).toBe("/dashboard");
  });
});

describe("Home button in DashboardShell", () => {
  const html = renderToStaticMarkup(
    createElement(DashboardShell, { user: { name: "Test User", email: "test@example.com" }, children: null })
  );
  const homeButtons = html.match(/<button[^>]*aria-label="Home[^"]*"[^>]*>/g) ?? [];

  it("renders a Home button for the desktop sidebar and one for the mobile/tablet header", () => {
    expect(homeButtons).toHaveLength(2);
  });

  it("is a real, labelled button with a home icon and visible 'Home' text", () => {
    for (const button of homeButtons) {
      expect(button).toContain('type="button"');
      expect(button).toContain("go to the login page");
      expect(button).not.toContain("sign out");
    }
    expect(html).toContain("<span>Home</span>");
    expect(html).toContain("M3 11.5 12 4l9 7.5"); // the house-roof path of the icon
  });

  it("puts one Home button in the desktop sidebar and one in the mobile/tablet header", () => {
    const aside = html.slice(html.indexOf("<aside"), html.indexOf("</aside>"));
    const header = html.slice(html.indexOf("<header"), html.indexOf("</header>"));
    expect(aside).toContain("<span>Home</span>");
    expect(header).toContain("<span>Home</span>");
    expect(header).toContain("lg:hidden"); // the header (and its Home button) is for < lg screens
    expect(aside).toContain("lg:block"); // the sidebar is for lg+ screens
  });

  it("keeps the existing Log out button, menu button and navigation links", () => {
    expect(html).toContain("Log out");
    expect(html).toContain('aria-label="Open menu"');
    expect(html).toContain('href="/dashboard"');
    expect(html).toContain('href="/dashboard#customers"');
  });
});