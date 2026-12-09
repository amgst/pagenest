import type { ActionFunctionArgs, HeadersFunction, LinksFunction, LoaderFunctionArgs, MetaFunction } from "react-router";
import { useLoaderData, useRouteError } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import { Editor, type PageMeta } from "../editor/Editor";
import { EMPTY_DATA, type ResolvedData } from "../editor/render";
import { parseDoc, toHandle } from "../editor/schema";
import { ACCESS_DENIED_MESSAGE, getShopInfo, isAccessDenied, resolveDoc } from "../lib/shopify-data.server";
import { publishPage, PublishError, unpublishPage } from "../lib/publish.server";
import { getGlobalStyles } from "../lib/styles.server";
import editorStyles from "../editor/editor.css?url";

export const links: LinksFunction = () => [
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&display=swap" },
  { rel: "stylesheet", href: editorStyles },
];

export const meta: MetaFunction<typeof loader> = ({ data }) => [{ title: `${data?.title ?? "Page"} · PageNest` }];

const MAX_CONTENT = 1_000_000;

const toMeta = (p: { id: string; isPublished: boolean; hasChanges: boolean; shopifyPageId: string | null }): PageMeta => ({
  id: p.id,
  isPublished: p.isPublished,
  hasChanges: p.hasChanges,
  shopifyPageId: p.shopifyPageId,
});

export const loader = async ({ request, params }: LoaderFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  const page = await prisma.page.findFirst({ where: { id: params.id, shop: session.shop } });
  if (!page) throw new Response("Page not found", { status: 404 });

  const doc = parseDoc(page.content);
  const globalStyles = await getGlobalStyles(session.shop);
  let data: ResolvedData = EMPTY_DATA;
  let shop = { name: session.shop.replace(".myshopify.com", ""), url: `https://${session.shop}` };
  let loadWarning: string | null = null;
  try {
    [data, shop] = await Promise.all([resolveDoc(admin, doc), getShopInfo(admin)]);
  } catch (err) {
    console.error("PageNest: loading catalog data failed", err);
    loadWarning = "Couldn't load live product data from Shopify. Product sections may look empty until you reload.";
  }

  return {
    title: page.title,
    handle: page.handle ?? "",
    doc,
    data,
    meta: toMeta(page),
    shopUrl: shop.url,
    shopName: shop.name,
    loadWarning,
    globalStyles,
  };
};

export const action = async ({ request, params }: ActionFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  const page = await prisma.page.findFirst({ where: { id: params.id, shop: session.shop } });
  if (!page) return { ok: false as const, intent: "", error: "This page no longer exists." };

  const body = (await request.json().catch(() => null)) as {
    intent?: string;
    title?: unknown;
    handle?: unknown;
    content?: unknown;
  } | null;
  const intent = body?.intent ?? "";

  try {
    if (intent === "unpublish") {
      const updated = await unpublishPage(admin, page);
      return { ok: true as const, intent, meta: toMeta(updated), handle: updated.handle ?? "", savedAt: Date.now() };
    }

    if (intent !== "save" && intent !== "publish") {
      return { ok: false as const, intent, error: "Unknown action." };
    }

    const title = typeof body?.title === "string" ? body.title.trim().slice(0, 255) : "";
    if (!title) return { ok: false as const, intent, error: "Give the page a title." };
    const content = typeof body?.content === "string" ? body.content : "";
    if (content.length > MAX_CONTENT) {
      return { ok: false as const, intent, error: "This page is too large. Try removing some sections or custom HTML." };
    }
    // Re-serialise through the parser so only well-formed documents are stored.
    const doc = parseDoc(content);
    const handle = typeof body?.handle === "string" ? toHandle(body.handle) : "";

    const changed =
      JSON.stringify(doc) !== JSON.stringify(parseDoc(page.content)) || title !== page.title || (handle || null) !== page.handle;

    let updated = await prisma.page.update({
      where: { id: page.id },
      data: {
        title,
        handle: handle || null,
        content: JSON.stringify(doc),
        hasChanges: page.hasChanges || changed,
      },
    });

    if (intent === "publish") {
      updated = await publishPage(admin, updated);
    }
    return { ok: true as const, intent, meta: toMeta(updated), handle: updated.handle ?? "", savedAt: Date.now() };
  } catch (err) {
    if (err instanceof PublishError) {
      return { ok: false as const, intent, error: err.message };
    }
    console.error(`PageNest: ${intent} failed for ${page.id}`, err);
    if (isAccessDenied(err)) return { ok: false as const, intent, error: ACCESS_DENIED_MESSAGE };
    return { ok: false as const, intent, error: "Something went wrong talking to Shopify. Please try again." };
  }
};

export default function EditPage() {
  const d = useLoaderData<typeof loader>();
  return (
    <Editor
      key={d.meta.id}
      initialDoc={d.doc}
      initialTitle={d.title}
      initialHandle={d.handle}
      initialData={d.data}
      initialMeta={d.meta}
      shopUrl={d.shopUrl}
      shopName={d.shopName}
      loadWarning={d.loadWarning}
      initialStyles={d.globalStyles}
    />
  );
}

export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
