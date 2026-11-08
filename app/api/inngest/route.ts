import { serve } from "inngest/next";
import { inngest } from "@/lib/inngest/client";
import { modernizationFunctions } from "@/lib/inngest/functions/modernization";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: modernizationFunctions,
});
