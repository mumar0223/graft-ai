/**
 * Client-safe GitHub links. No environment access here, so client components
 * can import these freely.
 */

/** Connect or reconnect GitHub. Always the authorization flow, which always returns to Graft. */
export const GITHUB_CONNECT_PATH = "/api/auth/github";

/**
 * Opens the Graft GitHub App's install page on GitHub (a fresh install, or the
 * existing install's Configure page to add repositories). Open it in a new tab:
 * GitHub does not redirect back after the Configure page, so the user returns
 * to the Graft tab and refreshes the list.
 */
export const GITHUB_APP_INSTALL_PATH = "/api/github/install";
