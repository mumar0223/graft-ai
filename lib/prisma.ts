import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { logSafeError } from "@/lib/http/safe-error";

const LOCAL_DEV_DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/graft";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  pool: Pool | undefined;
};

function createPrismaClient(): PrismaClient {
  const configuredUrl = process.env.DATABASE_URL;
  // Production fails closed; only local development falls back to a local database.
  if (!configuredUrl && process.env.NODE_ENV === "production") {
    throw new Error("DATABASE_URL is not set.");
  }
  const connectionString = configuredUrl || LOCAL_DEV_DATABASE_URL;

  const isNeon = connectionString.includes("neon.tech");

  const pool =
    globalForPrisma.pool ??
    new Pool({
      connectionString,
      ssl: isNeon ? { rejectUnauthorized: false } : undefined,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });

  // Raw pg errors can name the database host, so log only the class and code.
  pool.on("error", (err) => {
    logSafeError("Prisma idle pool client error", err);
  });

  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.pool = pool;
  }

  const adapter = new PrismaPg(pool);

  return new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development"
        ? ["error", "warn"]
        : ["error"],
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
