import { PrismaClient } from "@prisma/client";
import { applyDatabaseEnv } from "./lib/database-env.js";

// Map prefixed Neon variables (e.g. PAGENEXT_DATABASE_URL) onto the names Prisma reads.
applyDatabaseEnv(process.env);

declare global {
  // eslint-disable-next-line no-var
  var prismaGlobal: PrismaClient;
}

if (process.env.NODE_ENV !== "production") {
  if (!global.prismaGlobal) {
    global.prismaGlobal = new PrismaClient();
  }
}

const prisma = global.prismaGlobal ?? new PrismaClient();

export default prisma;
