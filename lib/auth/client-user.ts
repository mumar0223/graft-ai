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
