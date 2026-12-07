// Runs a database command (e.g. `prisma migrate deploy`) with Neon's connection
// variables resolved, so builds work whether Neon was added through the Vercel
// integration or by hand.
//
//   DATABASE_URL            pooled connection (the app uses this)
//   DATABASE_URL_UNPOOLED   direct connection (migrations need this)
//
// If DATABASE_URL_UNPOOLED is missing it falls back to DIRECT_URL /
// POSTGRES_URL_NON_POOLING, or derives it from DATABASE_URL by dropping Neon's
// "-pooler" host suffix.
import { spawnSync } from "node:child_process";

try {
  process.loadEnvFile(); // local .env; does not override variables already set
} catch {
  // no .env file (e.g. on Vercel)
}

const env = process.env;

if (!env.DATABASE_URL) {
  console.error(
    "\n✖ DATABASE_URL is not set.\n" +
      "  Add your Neon pooled connection string as DATABASE_URL\n" +
      "  (locally in .env; on Vercel in Project Settings › Environment Variables, or via the Neon integration).\n",
  );
  process.exit(1);
}

if (!env.DATABASE_URL_UNPOOLED) {
  const fallback =
    env.DIRECT_URL || env.POSTGRES_URL_NON_POOLING || env.DATABASE_URL.replace(/-pooler(?=\.)/, "");
  env.DATABASE_URL_UNPOOLED = fallback;
  const source = env.DIRECT_URL
    ? "DIRECT_URL"
    : env.POSTGRES_URL_NON_POOLING
      ? "POSTGRES_URL_NON_POOLING"
      : "DATABASE_URL (without -pooler)";
  console.warn(`ℹ DATABASE_URL_UNPOOLED not set; using ${source} for migrations.`);
}

const command = process.argv.slice(2).join(" ");
if (!command) {
  console.error("Usage: node scripts/db.mjs <command>");
  process.exit(1);
}
const result = spawnSync(command, { stdio: "inherit", shell: true, env });
process.exit(result.status ?? 1);
