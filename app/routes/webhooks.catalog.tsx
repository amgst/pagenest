// products/* and collections/* webhooks: refresh published pages that show the changed item,
// so prices, images and stock on the storefront stay current.
import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { republishPagesFor } from "../lib/publish.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, topic, admin, payload } = await authenticate.webhook(request);
  if (!admin) return new Response(); // app uninstalled; nothing to refresh

  const body = payload as { id?: number | string; admin_graphql_api_id?: string };
  const type = topic.startsWith("COLLECTIONS") ? "Collection" : "Product";
  const gid = body.admin_graphql_api_id || (body.id ? `gid://shopify/${type}/${body.id}` : null);
  if (!gid) return new Response();

  const count = await republishPagesFor(admin, shop, [gid]);
  if (count) console.log(`PageNest: ${topic} ${gid} refreshed ${count} page(s) on ${shop}`);
  return new Response();
};
