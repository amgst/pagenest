// Runs a database command (e.g. `prisma migrate deploy`) with the Neon connection
// strings mapped onto the names Prisma reads (DATABASE_URL, DATABASE_URL_UNPOOLED).
// Works with Neon's Vercel integration, including a custom prefix such as
// PAGENEXT_DATABASE_URL, and with variables added by hand.
import { spawnSync } from "node:child_process";
import { applyDatabaseEnv } from "../app/lib/database-env.js";

try {
  process.loadEnvFile(); // local .env; does not override variables already set
} catch {
  // no .env file (e.g. on Vercel)
}

const { pooledFrom, directFrom } = applyDatabaseEnv(process.env);

if (!pooledFrom) {
  console.error(
    "\n✖ No database connection string found.\n" +
      "  Set DATABASE_URL to your Neon pooled connection string (locally in .env), or connect\n" +
      "  Neon to the Vercel project (Storage › Neon). Prefixed names like MYAPP_DATABASE_URL also work.\n",
  );
  process.exit(1);
}
if (pooledFrom !== "DATABASE_URL" || directFrom !== "DATABASE_URL_UNPOOLED") {
  console.log(`ℹ Database: app uses ${pooledFrom}; migrations use ${directFrom}.`);
}

const command = process.argv.slice(2).join(" ");
if (!command) {
  console.error("Usage: node scripts/db.mjs <command>");
  process.exit(1);
}
const result = spawnSync(command, { stdio: "inherit", shell: true, env: process.env });
process.exit(result.status ?? 1);
