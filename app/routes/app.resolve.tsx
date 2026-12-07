// POST { ids: string[] } -> live product/collection cards for the editor canvas.
import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { resolveIds } from "../lib/shopify-data.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin } = await authenticate.admin(request);
  const body = (await request.json().catch(() => ({}))) as { ids?: unknown };
  const ids = Array.isArray(body.ids) ? body.ids.filter((x): x is string => typeof x === "string").slice(0, 250) : [];
  return Response.json(await resolveIds(admin, ids));
};
