import { useEffect, useState, useSyncExternalStore } from "react";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData, useNavigate, useRouteError } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import { SUPPORT_EMAIL } from "../components/PublicPage";
import { ACCESS_DENIED_MESSAGE, getShopInfo, isAccessDenied } from "../lib/shopify-data.server";
import { deleteShopifyPage, publishPage, PublishError, unpublishPage } from "../lib/publish.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  const pages = await prisma.page.findMany({
    where: { shop: session.shop },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      handle: true,
      isPublished: true,
      hasChanges: true,
      shopifyPageId: true,
      updatedAt: true,
      content: true,
    },
  });
  let shopUrl = `https://${session.shop}`;
  try {
    shopUrl = (await getShopInfo(admin)).url;
  } catch {
    // fall back to the myshopify domain
  }
  // Opens the theme editor with the PageNest app embed (extensions/pagenest-theme/blocks/pagenest.liquid) switched on.
  const embedUrl = `https://${session.shop}/admin/themes/current/editor?context=apps&activateAppId=${process.env.SHOPIFY_API_KEY}/pagenest`;
  return {
    shopUrl,
    embedUrl,
    pages: pages.map(({ content, ...p }) => ({
      ...p,
      updatedAt: p.updatedAt.toISOString(),
      sections: countBlocks(content),
    })),
  };
};

function countBlocks(content: string): number {
  try {
    const parsed = JSON.parse(content) as { blocks?: unknown[] };
    return Array.isArray(parsed.blocks) ? parsed.blocks.length : 0;
  } catch {
    return 0;
  }
}

export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  const form = await request.formData();
  const intent = String(form.get("intent"));
  const page = await prisma.page.findFirst({ where: { id: String(form.get("id")), shop: session.shop } });
  if (!page) return { ok: false, intent, message: "That page no longer exists." };

  try {
    switch (intent) {
      case "publish":
        await publishPage(admin, page);
        return { ok: true, intent, message: `“${page.title}” is live` };
      case "unpublish":
        await unpublishPage(admin, page);
        return { ok: true, intent, message: `“${page.title}” is hidden from your store` };
      case "duplicate": {
        const copy = await prisma.page.create({
          data: { shop: session.shop, title: `${page.title} (copy)`.slice(0, 255), content: page.content },
        });
        return { ok: true, intent, message: "Page duplicated", id: copy.id };
      }
      case "delete":
        await deleteShopifyPage(admin, page);
        await prisma.page.delete({ where: { id: page.id } });
        return { ok: true, intent, message: "Page deleted" };
      default:
        return { ok: false, intent, message: "Unknown action" };
    }
  } catch (err) {
    if (err instanceof PublishError) return { ok: false, intent, message: err.message };
    console.error(`PageNest: ${intent} failed`, err);
    if (isAccessDenied(err)) return { ok: false, intent, message: ACCESS_DENIED_MESSAGE };
    return { ok: false, intent, message: "Something went wrong. Please try again." };
  }
};

const EMBED_BANNER_KEY = "pagenest:embed-banner";
const subscribeStorage = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
};

type LoaderPage = ReturnType<typeof useLoaderData<typeof loader>>["pages"][number];

function statusOf(p: LoaderPage) {
  if (!p.isPublished) return p.shopifyPageId ? { tone: "neutral", label: "Hidden" } : { tone: "neutral", label: "Draft" };
  if (p.hasChanges) return { tone: "warning", label: "Unpublished changes" };
  return { tone: "success", label: "Published" };
}

function formatUpdated(iso: string): string {
  const d = new Date(iso);
  const mins = Math.round((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)} h ago`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function Updated({ iso }: { iso: string }) {
  // Relative time depends on the viewer's clock and locale, so the server and browser may differ.
  return (
    <s-text color="subdued">
      <span suppressHydrationWarning>{formatUpdated(iso)}</span>
    </s-text>
  );
}

export default function PagesIndex() {
  const { pages, shopUrl, embedUrl } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const shopify = useAppBridge();
  const navigate = useNavigate();
  const [toDelete, setToDelete] = useState<LoaderPage | null>(null);

  useEffect(() => {
    const r = fetcher.data;
    if (!r || fetcher.state !== "idle") return;
    shopify.toast.show(r.message, { isError: !r.ok });
    if (r.ok && r.intent === "duplicate" && "id" in r && r.id) navigate(`/app/pages/${r.id}`);
  }, [fetcher.data, fetcher.state, shopify, navigate]);

  // Whether the embed is on can't be checked without theme access, so the banner is dismissible instead.
  // The server renders it dismissed, so the banner only appears once the browser has checked.
  const dismissedBefore = useSyncExternalStore(
    subscribeStorage,
    () => localStorage.getItem(EMBED_BANNER_KEY) === "dismissed",
    () => true,
  );
  const [dismissedNow, setDismissedNow] = useState(false);
  const embedBanner = !dismissedBefore && !dismissedNow;
  const dismissEmbedBanner = () => {
    localStorage.setItem(EMBED_BANNER_KEY, "dismissed");
    setDismissedNow(true);
  };

  const run = (intent: string, id: string) => fetcher.submit({ intent, id }, { method: "post" });
  const busyId = fetcher.state !== "idle" ? fetcher.formData?.get("id") : null;

  return (
    <s-page heading="Pages">
      <s-button slot="primary-action" variant="primary" href="/app/new">
        Create page
      </s-button>

      {embedBanner && pages.some((p) => p.isPublished) && (
        <s-banner heading="Turn on the PageNest app embed" tone="info" dismissible onDismiss={dismissEmbedBanner}>
          Recommended. It hides your theme&apos;s header and footer on PageNest pages without a flicker, and shows
          product prices and stock as they are right now, in each shopper&apos;s currency. Your pages work without it.
          <s-button slot="secondary-actions" variant="secondary" href={embedUrl} target="_blank">
            Turn on in theme editor
          </s-button>
          <s-button slot="secondary-actions" variant="tertiary" onClick={dismissEmbedBanner}>
            It&apos;s already on
          </s-button>
        </s-banner>
      )}

      {pages.length === 0 ? (
        <s-section>
          <s-grid gap="base" justifyItems="center" paddingBlock="large-400">
            <s-box maxInlineSize="200px" maxBlockSize="200px">
              <s-image aspectRatio="1/0.6" src="https://cdn.shopify.com/static/images/polaris/patterns/callout.png" alt="" />
            </s-box>
            <s-grid justifyItems="center" maxInlineSize="460px" gap="base">
              <s-stack alignItems="center" gap="small-200">
                <s-heading>Build your first page</s-heading>
                <s-paragraph>
                  Design landing pages, about pages and FAQs with drag-and-drop sections and live products, then publish
                  them straight to your online store.
                </s-paragraph>
              </s-stack>
              <s-button variant="primary" href="/app/new">
                Create page
              </s-button>
            </s-grid>
          </s-grid>
        </s-section>
      ) : (
        <s-section padding="none">
          <s-table>
            <s-table-header-row>
              <s-table-header listSlot="primary">Page</s-table-header>
              <s-table-header listSlot="inline">Status</s-table-header>
              <s-table-header>Sections</s-table-header>
              <s-table-header>Last edited</s-table-header>
              <s-table-header>
                <s-text accessibilityVisibility="exclusive">Actions</s-text>
              </s-table-header>
            </s-table-header-row>
            <s-table-body>
              {pages.map((p) => {
                const status = statusOf(p);
                const live = p.isPublished && p.handle ? `${shopUrl}/pages/${p.handle}` : null;
                const busy = busyId === p.id;
                return (
                  <s-table-row key={p.id}>
                    <s-table-cell>
                      <s-stack gap="small-300">
                        <s-link href={`/app/pages/${p.id}`}>{p.title}</s-link>
                        {p.handle && <s-text color="subdued">/pages/{p.handle}</s-text>}
                      </s-stack>
                    </s-table-cell>
                    <s-table-cell>
                      <s-badge tone={status.tone as "neutral" | "warning" | "success"}>{status.label}</s-badge>
                    </s-table-cell>
                    <s-table-cell>{p.sections}</s-table-cell>
                    <s-table-cell>
                      <Updated iso={p.updatedAt} />
                    </s-table-cell>
                    <s-table-cell>
                      <s-stack direction="inline" gap="small-200" justifyContent="end">
                        <s-button href={`/app/pages/${p.id}`}>Edit</s-button>
                        <s-button
                          commandFor={`menu-${p.id}`}
                          icon="menu-horizontal"
                          accessibilityLabel={`More actions for ${p.title}`}
                          loading={busy}
                        />
                        <s-menu id={`menu-${p.id}`} accessibilityLabel="Page actions">
                          {live && (
                            <s-button icon="view" href={live} target="_blank">
                              View on store
                            </s-button>
                          )}
                          {(!p.isPublished || p.hasChanges) && (
                            <s-button icon="globe" onClick={() => run("publish", p.id)}>
                              {p.isPublished ? "Publish changes" : "Publish"}
                            </s-button>
                          )}
                          {p.isPublished && (
                            <s-button icon="hide" onClick={() => run("unpublish", p.id)}>
                              Unpublish
                            </s-button>
                          )}
                          <s-button icon="duplicate" onClick={() => run("duplicate", p.id)}>
                            Duplicate
                          </s-button>
                          <s-button
                            icon="delete"
                            tone="critical"
                            commandFor="delete-modal"
                            command="--show"
                            onClick={() => setToDelete(p)}
                          >
                            Delete
                          </s-button>
                        </s-menu>
                      </s-stack>
                    </s-table-cell>
                  </s-table-row>
                );
              })}
            </s-table-body>
          </s-table>
        </s-section>
      )}

      <s-modal id="delete-modal" heading="Delete page?">
        <s-paragraph>
          {toDelete?.shopifyPageId
            ? `“${toDelete?.title}” will be deleted here and removed from your online store. This can't be undone.`
            : `“${toDelete?.title}” will be deleted. This can't be undone.`}
        </s-paragraph>
        <s-button
          slot="primary-action"
          variant="primary"
          tone="critical"
          commandFor="delete-modal"
          command="--hide"
          onClick={() => toDelete && run("delete", toDelete.id)}
        >
          Delete page
        </s-button>
        <s-button slot="secondary-actions" commandFor="delete-modal" command="--hide">
          Cancel
        </s-button>
      </s-modal>

      <s-section heading="How it works" slot="aside">
        <s-unordered-list>
          <s-list-item>
            Pages are published as Online Store pages, so they use your theme&apos;s header, footer and fonts.
          </s-list-item>
          <s-list-item>Product sections update automatically when prices, images or stock change.</s-list-item>
          <s-list-item>Add a published page to your menu from Online Store › Navigation.</s-list-item>
        </s-unordered-list>
      </s-section>

      <s-section heading="Need help?" slot="aside">
        <s-paragraph>
          Questions, feedback or a page that won&apos;t publish? Email{" "}
          <s-link href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</s-link>.
        </s-paragraph>
        <s-link href="/privacy" target="_blank">
          Privacy policy
        </s-link>
      </s-section>
    </s-page>
  );
}

export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
