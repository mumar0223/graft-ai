import { auth } from "@/lib/auth";
import { headers } from "next/headers";

/**
 * Retrieve the current authenticated user session in Next.js Server Components.
 * Utilizes Better Auth API with connection/session caching.
 */
export async function getServerSession() {
  try {
    const requestHeaders = await headers();
    const session = await auth.api.getSession({
      headers: requestHeaders,
    });
    return session;
  } catch (error) {
    console.error("Failed to retrieve server session:", error);
    return null;
  }
}
