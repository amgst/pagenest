// Finds the Neon/Postgres connection strings, whatever the integration named them.
//
// Neon's Vercel integration can add a custom prefix (e.g. PAGENEXT_DATABASE_URL), and
// other setups use POSTGRES_PRISMA_URL / DIRECT_URL. Prisma reads DATABASE_URL and
// DATABASE_URL_UNPOOLED (see prisma/schema.prisma), so this copies the right values
// into those names. Plain JS so both the app (db.server.ts) and scripts/db.mjs can use it.

const POOLED = ["DATABASE_URL", "POSTGRES_PRISMA_URL", "POSTGRES_URL"];
const DIRECT = ["DATABASE_URL_UNPOOLED", "DIRECT_URL", "POSTGRES_URL_NON_POOLING"];

/**
 * @param {Record<string, string | undefined>} env
 * @param {string} name e.g. "DATABASE_URL"
 * @returns {{ key: string, prefix: string } | null}
 */
function find(env, name) {
  if (env[name]) return { key: name, prefix: "" };
  const keys = Object.keys(env)
    .filter((k) => k.endsWith(`_${name}`) && env[k])
    .sort();
  return keys.length ? { key: keys[0], prefix: keys[0].slice(0, -name.length) } : null;
}

/**
 * Sets env.DATABASE_URL and env.DATABASE_URL_UNPOOLED if they are missing.
 * @param {Record<string, string | undefined>} env
 * @returns {{ pooledFrom: string | null, directFrom: string | null }}
 */
export function applyDatabaseEnv(env) {
  let pooledFrom = env.DATABASE_URL ? "DATABASE_URL" : null;
  let prefix = "";

  if (!pooledFrom) {
    for (const name of POOLED) {
      const hit = find(env, name);
      if (hit) {
        env.DATABASE_URL = env[hit.key];
        pooledFrom = hit.key;
        prefix = hit.prefix;
        break;
      }
    }
  }

  let directFrom = env.DATABASE_URL_UNPOOLED ? "DATABASE_URL_UNPOOLED" : null;
  if (!directFrom) {
    // Prefer the direct URL that belongs to the same database (same prefix).
    const sameDb = DIRECT.map((n) => prefix + n).find((k) => env[k]);
    const anyDb = sameDb ? null : DIRECT.map((n) => find(env, n)).find(Boolean);
    const key = sameDb ?? anyDb?.key;
    if (key) {
      env.DATABASE_URL_UNPOOLED = env[key];
      directFrom = key;
    } else if (env.DATABASE_URL) {
      // Neon: the direct host is the pooled host without "-pooler".
      env.DATABASE_URL_UNPOOLED = env.DATABASE_URL.replace(/-pooler(?=\.)/, "");
      directFrom = `${pooledFrom} (without -pooler)`;
    }
  }

  return { pooledFrom, directFrom };
}
