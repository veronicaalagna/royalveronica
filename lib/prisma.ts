// /lib/prisma.ts
import { PrismaClient } from "@prisma/client";

/**
 * Evita múltiples instancias en dev/hot-reload.
 * En prod (Vercel) queda una sola instancia por lambda.
 */
declare global {
  // eslint-disable-next-line no-var
  var __prisma__: PrismaClient | undefined;
}

const makeClient = () =>
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "warn", "error"]
        : ["error"],
  });

export const prisma: PrismaClient = global.__prisma__ ?? makeClient();

if (process.env.NODE_ENV !== "production") {
  global.__prisma__ = prisma;
}

export default prisma;
