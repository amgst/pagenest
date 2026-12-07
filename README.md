# PageNest — drag-and-drop page builder for Shopify

An embedded Shopify app for building landing, about, FAQ and sale pages with a visual editor, and publishing them to the merchant's Online Store.

## What it does

- **Visual editor in the Shopify admin.** It has an element library, a live canvas, and settings for content, style and the page. You can drag to add or reorder sections, preview desktop, tablet and mobile sizes, and undo/redo. The App Bridge save bar warns before leaving with unsaved changes.
- **18 section types.** Hero, heading, text, image, button, divider, spacer, benefits, image with text, products, collection, testimonials, FAQ, newsletter, video (YouTube/Vimeo), map, contact form and custom HTML.
- **Live catalog.** Product and collection sections use the Shopify resource picker and show real titles, images, prices, sale prices and stock. Each product card has a working **Add to cart** button that posts to `/cart/add`.
- **One-click publish.** The page is rendered to HTML and created or updated as an Online Store page (`pageCreate`/`pageUpdate`), so it inherits the theme's header, footer and fonts. You can unpublish, delete, and set an SEO title and description (stored in the `global.title_tag`/`global.description_tag` metafields).
- **Stays in sync.** `products/*` and `collections/*` webhooks re-render the pages that show a changed item. They re-render the *published* version, so unpublished drafts never go live by accident.
- **Image uploads** go to the shop's Files (`stagedUploadsCreate` + `fileCreate`).
- **Working forms.** The newsletter section uses Shopify's customer form, so sign-ups become subscribed customers. The contact section uses Shopify's contact form, so messages reach the store's email.
- **Templates:** blank, product launch, about us, FAQ & contact, and sale landing page.

## Stack

React Router 7 · `@shopify/shopify-app-react-router` · Polaris web components + App Bridge · Prisma (SQLite locally) · Admin GraphQL `2026-10`.

| Path | What |
| --- | --- |
| `app/editor/schema.ts` | Page model, section definitions, templates (shared by browser and server) |
| `app/editor/render.tsx` | Renders sections. The same components draw the canvas and produce the published HTML |
| `app/editor/Editor.tsx`, `Inspector.tsx` | The editor UI |
| `app/lib/publish.server.tsx` | Publish, unpublish, delete, and the webhook-driven refresh |
| `app/lib/shopify-data.server.ts` | Live product/collection data |
| `app/routes/app._index.tsx` | Pages list |
| `app/routes/app.new.tsx` | Template picker |
| `app/routes/app.pages.$id.tsx` | Editor route (save/publish actions) |
| `app/routes/webhooks.*` | Uninstall, scopes, catalog sync, GDPR compliance |
| `prototype/` | The original front-end-only prototype, kept for reference (not built) |

## Run it

Requirements: Node 20.19+ or 22.12+, the Shopify CLI, and a Partner account with a development store.

```sh
npm install
npm run config:link   # create/link the app in your Partner Dashboard (fills client_id)
npm run dev           # runs migrations, starts a tunnel, opens the app in your dev store
```

Scopes: `read_products`, `write_online_store_pages`, `write_files`.

```sh
npm test          # rendering, sanitising and editor smoke tests
npm run typecheck
npm run lint
npm run build
```

## Deploy

1. Use a hosted database: in `prisma/schema.prisma` set `provider = "postgresql"`, set `DATABASE_URL`, and regenerate the migration (`prisma migrate dev`).
2. Host the app (Vercel works out of the box through `vercel-build`; there is also a `Dockerfile`). Set `SHOPIFY_API_KEY`, `SHOPIFY_API_SECRET`, `SHOPIFY_APP_URL`, `SCOPES` and `DATABASE_URL`.
3. Update `application_url` and `redirect_urls` in `shopify.app.toml`, then run `npm run deploy`.

## Notes and limits

- Published pages use inline styles only, so they look the same in any theme. Themes that wrap page content in a narrow container will also narrow full-width sections.
- Product data on the storefront is a snapshot that webhooks refresh. Prices shown are the store's base currency; multi-currency conversion at checkout still applies.
- The custom HTML section is published as written. Scripts in it run on the storefront but not in the editor preview.
- Not built yet: plans/billing, a page-wide theme font picker, scheduled publishing, and countdown timers (these need storefront JavaScript, which would mean a theme app extension).
