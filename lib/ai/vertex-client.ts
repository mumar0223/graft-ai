import { createVertex } from "@ai-sdk/google-vertex";
import { JWT } from "google-auth-library";

/**
 * Instantiates the Google Vertex AI language model provider.
 * Exclusively uses Vertex AI with zero external fallbacks.
 * Uses JWT authClient constructor to silence deprecated credentials warning.
 */
export function getVertexModel(modelOverride?: string) {
  const project = process.env.GOOGLE_VERTEX_PROJECT || process.env.GCP_PROJECT_ID;
  const location = process.env.GOOGLE_VERTEX_LOCATION || "us-central1";
  const clientEmail = process.env.GOOGLE_CLIENT_EMAIL;
  let privateKey = process.env.GOOGLE_PRIVATE_KEY;

  if (privateKey) {
    privateKey = privateKey.replace(/\\n/g, "\n");
  }

  const selectedModel =
    modelOverride ||
    process.env.GOOGLE_VERTEX_MODEL ||
    process.env.VERTEX_MODEL ||
    "gemini-2.5-flash";

  const authClient =
    clientEmail && privateKey
      ? new JWT({
          email: clientEmail,
          key: privateKey,
          scopes: ["https://www.googleapis.com/auth/cloud-platform"],
        })
      : undefined;

  const vertex = createVertex({
    project,
    location,
    googleAuthOptions: authClient ? { authClient } : undefined,
  });

  return vertex(selectedModel);
}

