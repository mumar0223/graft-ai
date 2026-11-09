import { createVertex } from "@ai-sdk/google-vertex";

/**
 * Instantiates the Google Vertex AI language model provider.
 * Exclusively uses Vertex AI with zero external fallbacks.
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

  const vertex = createVertex({
    project,
    location,
    googleAuthOptions:
      clientEmail && privateKey
        ? {
            credentials: {
              client_email: clientEmail,
              private_key: privateKey,
            },
          }
        : undefined,
  });

  return vertex(selectedModel);
}

