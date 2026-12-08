// Live catalog data for product and collection blocks.
import type { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import type { CollectionCard, ProductCard, ResolvedData } from "../editor/render";
import { collectRefs, type PageDoc } from "../editor/schema";

export type Admin = Pick<AdminApiContext, "graphql">;

/** Run an Admin GraphQL operation and return `data`, throwing on top-level errors. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- GraphQL results are typed at call sites
export async function gql<T = any>(admin: Admin, query: string, variables?: Record<string, unknown>): Promise<T> {
  const res = await admin.graphql(query, variables ? { variables } : undefined);
  const json = (await res.json()) as { data?: T; errors?: unknown };
  if (json.errors) {
    throw new Error(`Shopify API error: ${JSON.stringify(json.errors).slice(0, 500)}`);
  }
  return json.data as T;
}

/**
 * True when Shopify refused a call because the app lacks an access scope, e.g. the store
 * installed an older version of the app and hasn't approved the current scopes yet.
 */
export function isAccessDenied(err: unknown): boolean {
  return err instanceof Error && /access denied/i.test(err.message);
}

export const ACCESS_DENIED_MESSAGE =
  "PageNest is missing a permission it needs for this. Reopen the app from your Shopify admin, approve the requested access, then try again.";

const RESOLVE_QUERY = `#graphql
  query PageNestResolve($ids: [ID!]!) {
    nodes(ids: $ids) {
      __typename
      ... on Product { ...PageNestCard }
      ... on Collection {
        id
        title
        handle
        products(first: 24) { nodes { ...PageNestCard } }
      }
    }
  }
  fragment PageNestCard on Product {
    id
    title
    handle
    status
    featuredMedia { preview { image { url altText } } }
    priceRangeV2 { minVariantPrice { amount currencyCode } }
    compareAtPriceRange { minVariantCompareAtPrice { amount } }
    variants(first: 1) { nodes { legacyResourceId availableForSale } }
  }
`;

interface RawProduct {
  id: string;
  title: string;
  handle: string;
  status: string;
  featuredMedia: { preview: { image: { url: string; altText: string | null } | null } | null } | null;
  priceRangeV2: { minVariantPrice: { amount: string; currencyCode: string } };
  compareAtPriceRange: { minVariantCompareAtPrice: { amount: string } } | null;
  variants: { nodes: { legacyResourceId: string; availableForSale: boolean }[] };
}

type RawNode =
  | ({ __typename: "Product" } & RawProduct)
  | { __typename: "Collection"; id: string; title: string; handle: string; products: { nodes: RawProduct[] } };

function toCard(p: RawProduct): ProductCard {
  const img = p.featuredMedia?.preview?.image;
  const variant = p.variants.nodes[0];
  const compareAt = p.compareAtPriceRange?.minVariantCompareAtPrice?.amount ?? null;
  return {
    id: p.id,
    title: p.title,
    handle: p.handle,
    status: p.status,
    image: img ? { url: img.url, alt: img.altText ?? "" } : null,
    price: p.priceRangeV2.minVariantPrice.amount,
    compareAtPrice: compareAt && Number(compareAt) > 0 ? compareAt : null,
    currency: p.priceRangeV2.minVariantPrice.currencyCode,
    variantId: variant?.legacyResourceId ?? null,
    available: variant?.availableForSale ?? false,
  };
}

const GID = /^gid:\/\/shopify\/(Product|Collection)\/\d+$/;

/** Fetch cards for the given product/collection GIDs. Unknown or deleted IDs are skipped. */
export async function resolveIds(admin: Admin, ids: string[]): Promise<ResolvedData> {
  const out: ResolvedData = { products: {}, collections: {} };
  const clean = [...new Set(ids.filter((id) => GID.test(id)))];
  for (let i = 0; i < clean.length; i += 50) {
    const data = await gql<{ nodes: (RawNode | null)[] }>(admin, RESOLVE_QUERY, { ids: clean.slice(i, i + 50) });
    for (const node of data.nodes) {
      if (!node) continue;
      if (node.__typename === "Product") {
        out.products[node.id] = toCard(node);
      } else if (node.__typename === "Collection") {
        const c: CollectionCard = {
          id: node.id,
          title: node.title,
          handle: node.handle,
          products: node.products.nodes.map(toCard),
        };
        out.collections[node.id] = c;
      }
    }
  }
  return out;
}

export async function resolveDoc(admin: Admin, doc: PageDoc): Promise<ResolvedData> {
  const { productIds, collectionIds } = collectRefs(doc);
  return resolveIds(admin, [...productIds, ...collectionIds]);
}

/**
 * Every product/collection GID whose change would change the published page,
 * including products shown through a collection block.
 */
export function refsFor(doc: PageDoc, data: ResolvedData): string {
  const { productIds, collectionIds } = collectRefs(doc);
  const all = new Set([...productIds, ...collectionIds]);
  for (const id of collectionIds) {
    for (const p of data.collections[id]?.products ?? []) all.add(p.id);
  }
  return [...all].join(" ");
}

export async function getShopInfo(admin: Admin): Promise<{ name: string; url: string }> {
  const data = await gql<{ shop: { name: string; primaryDomain: { url: string } } }>(
    admin,
    `#graphql
      query PageNestShop { shop { name primaryDomain { url } } }`,
  );
  return { name: data.shop.name, url: data.shop.primaryDomain.url };
}
