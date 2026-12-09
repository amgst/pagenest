// Publishing PageNest pages to the Online Store as Shopify pages.
import { createHash } from "node:crypto";
import { renderToStaticMarkup } from "react-dom/server";
import type { Page } from "@prisma/client";
import prisma from "../db.server";
import { PageView, type ResolvedData } from "../editor/render";
import { findSampleTestimonial, parseDoc, SAMPLE_TESTIMONIAL_MESSAGE, type PageDoc } from "../editor/schema";
import type { GlobalStyles } from "../editor/globalStyles";
import { themeLayoutCss } from "../editor/styles";
import { getGlobalStyles } from "./styles.server";
import { gql, refsFor, resolveDoc, type Admin } from "./shopify-data.server";

// Shown to anyone who opens the page in Shopify's own page editor, which can strip PageNest's
// styles if the page is saved there.
const EDIT_NOTE =
  "<!-- Built with PageNest. To change this page, edit it in the PageNest app: edits made here are replaced the next time it is published. -->";

export function renderBody(doc: PageDoc, data: ResolvedData, styles: GlobalStyles): string {
  return EDIT_NOTE + renderToStaticMarkup(<PageView doc={doc} data={data} mode="live" styles={styles} />);
}

const hash = (s: string) => createHash("sha256").update(s).digest("hex");

interface UserError {
  field?: string[] | null;
  message: string;
  code?: string | null;
}

/** A publish that failed for a reason the merchant can fix; `message` is shown to them as is. */
export class PublishError extends Error {}

function pageMetafields(doc: PageDoc) {
  const fields = [
    // Read by the PageNest app embed (extensions/pagenest-theme). App-owned and merchant-read-only, as it
    // is output as CSS. Always written, so turning an option off clears it.
    { namespace: "$app", key: "layout", type: "json", value: JSON.stringify({ css: themeLayoutCss(doc) }) },
  ];
  // global.title_tag / global.description_tag are what themes use for <title> and meta description.
  if (doc.seoTitle.trim()) {
    fields.push({ namespace: "global", key: "title_tag", type: "single_line_text_field", value: doc.seoTitle.trim() });
  }
  if (doc.seoDescription.trim()) {
    fields.push({
      namespace: "global",
      key: "description_tag",
      type: "single_line_text_field",
      value: doc.seoDescription.trim().replace(/\s+/g, " "),
    });
  }
  return fields;
}

const CREATE = `#graphql
  mutation PageNestCreate($page: PageCreateInput!) {
    pageCreate(page: $page) {
      page { id handle }
      userErrors { field message code }
    }
  }`;

const UPDATE = `#graphql
  mutation PageNestUpdate($id: ID!, $page: PageUpdateInput!) {
    pageUpdate(id: $id, page: $page) {
      page { id handle }
      userErrors { field message code }
    }
  }`;

const DELETE = `#graphql
  mutation PageNestDelete($id: ID!) {
    pageDelete(id: $id) {
      deletedPageId
      userErrors { field message code }
    }
  }`;

const isNotFound = (errors: UserError[]) =>
  errors.some((e) => e.code === "NOT_FOUND" || /not (be )?found|does not exist/i.test(e.message));

const describe = (errors: UserError[]) => `Shopify rejected the page: ${errors.map((e) => e.message).join("; ")}`;

/**
 * Render the page with live product data and push it to the Online Store.
 * Creates the Shopify page on first publish; recreates it if the merchant deleted it in Shopify.
 * `refreshOnly` re-renders the content that is already live (for product updates) instead of the
 * latest saved edits, and skips the API call when nothing changed.
 */
export async function publishPage(
  admin: Admin,
  page: Page,
  { refreshOnly = false }: { refreshOnly?: boolean } = {},
): Promise<Page> {
  const content = refreshOnly ? page.publishedContent ?? page.content : page.content;
  const doc = parseDoc(content);
  // A refresh re-renders what is already live, so only a merchant's publish is checked here.
  if (!refreshOnly && findSampleTestimonial(doc)) throw new PublishError(SAMPLE_TESTIMONIAL_MESSAGE);
  const [data, styles] = await Promise.all([resolveDoc(admin, doc), getGlobalStyles(page.shop)]);
  const body = renderBody(doc, data, styles);
  const metafields = pageMetafields(doc);
  const bodyHash = hash(JSON.stringify([page.title, page.handle, body, metafields]));

  if (refreshOnly && page.isPublished && page.publishedHash === bodyHash) {
    return page;
  }

  const input: Record<string, unknown> = { title: page.title, body, isPublished: true };
  if (page.handle) input.handle = page.handle;
  if (metafields.length) input.metafields = metafields;
  if (refreshOnly && page.shopifyPageId) {
    // Only the body is refreshed; a pending title/handle/SEO edit waits for the merchant to publish.
    delete input.title;
    delete input.handle;
    delete input.metafields;
  }

  let result: { id: string; handle: string } | null = null;

  if (page.shopifyPageId) {
    const res = await gql(admin, UPDATE, { id: page.shopifyPageId, page: input });
    const errors: UserError[] = res.pageUpdate.userErrors;
    if (errors.length && !isNotFound(errors)) throw new PublishError(describe(errors));
    result = errors.length ? null : res.pageUpdate.page;
  }

  if (!result) {
    const res = await gql(admin, CREATE, { page: input });
    const errors: UserError[] = res.pageCreate.userErrors;
    if (errors.length) throw new PublishError(describe(errors));
    result = res.pageCreate.page;
  }

  return prisma.page.update({
    where: { id: page.id },
    data: {
      shopifyPageId: result!.id,
      handle: result!.handle,
      isPublished: true,
      hasChanges: refreshOnly ? page.hasChanges : false,
      publishedContent: content,
      publishedHash: bodyHash,
      publishedAt: new Date(),
      refs: refsFor(doc, data),
    },
  });
}

/** Hide the page from the storefront without deleting it in Shopify. */
export async function unpublishPage(admin: Admin, page: Page): Promise<Page> {
  if (page.shopifyPageId) {
    const res = await gql(admin, UPDATE, { id: page.shopifyPageId, page: { isPublished: false } });
    const errors: UserError[] = res.pageUpdate.userErrors;
    if (errors.length && !isNotFound(errors)) throw new PublishError(describe(errors));
    if (errors.length) {
      return prisma.page.update({
        where: { id: page.id },
        data: { isPublished: false, shopifyPageId: null, publishedHash: null, hasChanges: true },
      });
    }
  }
  return prisma.page.update({
    where: { id: page.id },
    data: { isPublished: false, publishedHash: null, hasChanges: true },
  });
}

/** Delete the Online Store copy of a page (if any). Missing pages are not an error. */
export async function deleteShopifyPage(admin: Admin, page: Page): Promise<void> {
  if (!page.shopifyPageId) return;
  const res = await gql(admin, DELETE, { id: page.shopifyPageId });
  const errors: UserError[] = res.pageDelete.userErrors;
  if (errors.length && !isNotFound(errors)) throw new PublishError(describe(errors));
}

/**
 * Re-render every published page of a shop with its live content, after Global styles change.
 * Returns how many pages changed and how many failed.
 */
export async function republishAll(admin: Admin, shop: string): Promise<{ updated: number; failed: number }> {
  const pages = await prisma.page.findMany({ where: { shop, isPublished: true }, orderBy: { publishedAt: "desc" } });
  let updated = 0;
  let failed = 0;
  for (const page of pages) {
    try {
      if ((await publishPage(admin, page, { refreshOnly: true })) !== page) updated += 1;
    } catch (err) {
      failed += 1;
      console.error(`PageNest: republish of ${page.id} after a styles change failed`, err);
    }
  }
  return { updated, failed };
}

/**
 * Re-render published pages that show any of the given products/collections, so
 * prices, images, and stock on the storefront stay current.
 */
export async function republishPagesFor(admin: Admin, shop: string, gids: string[]): Promise<number> {
  if (!gids.length) return 0;
  const pages = await prisma.page.findMany({
    where: {
      shop,
      isPublished: true,
      OR: gids.map((gid) => ({ refs: { contains: gid } })),
    },
    take: 25,
  });
  let count = 0;
  for (const page of pages) {
    // refs is space-separated; guard against prefix matches (Product/1 vs Product/12)
    const refs = new Set(page.refs.split(" "));
    if (!gids.some((g) => refs.has(g))) continue;
    try {
      const updated = await publishPage(admin, page, { refreshOnly: true });
      if (updated !== page) count += 1;
    } catch (err) {
      console.error(`PageNest: republish of ${page.id} failed`, err);
    }
  }
  return count;
}
