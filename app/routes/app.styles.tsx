// Saves the store's Global styles (POST JSON { styles }) and re-renders published pages with them.
import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import type { GlobalStyles } from "../editor/globalStyles";
import { republishAll } from "../lib/publish.server";
import { saveGlobalStyles } from "../lib/styles.server";
import { ACCESS_DENIED_MESSAGE, isAccessDenied } from "../lib/shopify-data.server";

export type StylesResult =
  | { ok: true; styles: GlobalStyles; updated: number; failed: number; warning?: string }
  | { ok: false; error: string };

export const action = async ({ request }: ActionFunctionArgs): Promise<StylesResult> => {
  const { admin, session } = await authenticate.admin(request);
  const body = (await request.json().catch(() => null)) as { styles?: unknown } | null;
  if (!body?.styles) return { ok: false, error: "Nothing to save." };

  const styles = await saveGlobalStyles(session.shop, body.styles);
  try {
    const { updated, failed } = await republishAll(admin, session.shop);
    return { ok: true, styles, updated, failed };
  } catch (err) {
    console.error("PageNest: republishing after a styles change failed", err);
    const warning = isAccessDenied(err)
      ? ACCESS_DENIED_MESSAGE
      : "Styles saved, but your live pages couldn't be updated. Publish them again to apply the new styles.";
    return { ok: true, styles, updated: 0, failed: 0, warning };
  }
};
