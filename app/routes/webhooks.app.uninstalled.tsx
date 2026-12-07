import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, session, topic } = await authenticate.webhook(request);
  console.log(`Received ${topic} webhook for ${shop}`);

  // Webhooks can fire more than once, and after the app is already gone.
  // Pages are kept (merchants may reinstall); shop/redact deletes them 48h after uninstall.
  if (session) {
    await db.session.deleteMany({ where: { shop } });
  }
  return new Response();
};
