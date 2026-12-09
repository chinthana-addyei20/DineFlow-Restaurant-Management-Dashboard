/**
 * The one place that knows how to log out from the browser.
 * Both the "Log out" button and the "Home" button in the dashboard call this,
 * so there is no duplicated logout logic.
 */

export const LOGIN_PATH = "/login";

/** Only the two router methods we use (keeps this easy to test). */
export type LogoutRouter = {
  push: (href: string) => void;
  refresh: () => void;
};

/**
 * 1) Calls the existing POST /api/auth/logout, which expires the HTTP-only session cookie.
 * 2) Then sends the user to the login page and refreshes, so no protected page data stays on screen.
 *
 * The redirect runs even if the request fails (for example, the network dropped),
 * exactly like the original "Log out" button did.
 */
export async function logoutAndRedirect(
  router: LogoutRouter,
  doFetch: typeof fetch = fetch
): Promise<void> {
  try {
    await doFetch("/api/auth/logout", { method: "POST" });
  } finally {
    router.push(LOGIN_PATH);
    router.refresh();
  }
}
