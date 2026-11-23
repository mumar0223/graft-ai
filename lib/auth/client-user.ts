/**
 * The only user shape that may be passed from a Server Component into a client
 * component. Next.js serializes every prop field into the page payload, so passing
 * the full session user would send `githubAccessToken` and other server-only fields
 * to the browser. Build this object instead.
 */
export interface ClientSafeUser {
  id: string;
  name: string | null;
  email: string;
  avatarUrl: string | null;
  githubUsername: string | null;
  isGithubConnected: boolean;
}

/**
 * The only session shape that may leave the server (API responses, client props).
 * It never contains the session row, so the HTTP-only session token and the GitHub
 * token cannot reach browser JavaScript.
 */
export interface ClientSession {
  isAuthenticated: boolean;
  user: ClientSafeUser | null;
}

export function toClientSession(session: {
  isAuthenticated: boolean;
  user: Parameters<typeof toClientSafeUser>[0] | null;
}): ClientSession {
  if (!session.isAuthenticated || !session.user) {
    return { isAuthenticated: false, user: null };
  }
  return { isAuthenticated: true, user: toClientSafeUser(session.user) };
}

export function toClientSafeUser(user: {
  id: string;
  name?: string | null;
  email: string;
  avatarUrl?: string | null;
  githubUsername?: string | null;
  githubAccessToken?: string | null;
}): ClientSafeUser {
  return {
    id: user.id,
    name: user.name ?? null,
    email: user.email,
    avatarUrl: user.avatarUrl ?? null,
    githubUsername: user.githubUsername ?? null,
    isGithubConnected: Boolean(user.githubAccessToken || user.githubUsername),
  };
}
