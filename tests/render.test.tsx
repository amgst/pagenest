// Run with `npm test`: bundles with esbuild, then runs node's test runner.
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { PageView, type ResolvedData } from "../app/editor/render";
import {
  collectRefs,
  asDateTime,
  createBlock,
  daysFromNow,
  findSampleTestimonial,
  newDoc,
  parseDoc,
  safeHref,
  safeImageSrc,
  toHandle,
  TEMPLATES,
  videoEmbedUrl,
} from "../app/editor/schema";

const P1 = "gid://shopify/Product/1";
const P2 = "gid://shopify/Product/2";
const C1 = "gid://shopify/Collection/9";

const card = (id: string, extra: object = {}) => ({
  id,
  title: `Product ${id.slice(-1)}`,
  handle: `product-${id.slice(-1)}`,
  status: "ACTIVE",
  image: { url: "https://cdn.shopify.com/p.jpg?v=1", alt: "" },
  price: "20.00",
  compareAtPrice: null,
  currency: "USD",
  variantId: "111",
  available: true,
  ...extra,
});

const data: ResolvedData = {
  products: { [P1]: card(P1), [P2]: card(P2, { status: "DRAFT" }) },
  collections: { [C1]: { id: C1, title: "Summer", handle: "summer", products: [card(P1)] } },
};

const live = (doc = newDoc()) => renderToStaticMarkup(<PageView doc={doc} data={data} mode="live" />);

test("every template renders to HTML without throwing", () => {
  for (const t of TEMPLATES) {
    const html = live(newDoc(t.build()));
    assert.ok(t.id === "blank" || html.length > 200, `${t.id} rendered almost nothing`);
  }
});

test("text is escaped; links and images are sanitised", () => {
  const doc = newDoc([
    createBlock("heading", { text: "<script>alert(1)</script>" }),
    createBlock("button", { label: "Click", link: "javascript:alert(1)" }),
    createBlock("image", { src: "javascript:alert(1)", alt: "x" }),
  ]);
  const html = live(doc);
  assert.ok(!html.includes("<script>"), "heading text must be escaped");
  assert.ok(!html.includes("javascript:"), "unsafe URLs must be dropped");
});

test("product blocks show live data, link to products and add to cart", () => {
  const html = live(newDoc([createBlock("products", { productIds: [P1, P2] })]));
  assert.match(html, /href="\/products\/product-1"/);
  assert.match(html, /action="\/cart\/add"/);
  assert.match(html, /\$20\.00/);
  assert.ok(!html.includes("product-2"), "draft products are hidden on the storefront");
});

test("empty product sections and hidden blocks are left out of the live page", () => {
  const hidden = createBlock("text", { text: "secret" });
  hidden.style.hidden = true;
  const html = live(newDoc([createBlock("products"), createBlock("video"), hidden]));
  assert.ok(!html.includes("Choose products"));
  assert.ok(!html.includes("secret"));
});

test("collection blocks render the collection's products and a view-all link", () => {
  const html = live(newDoc([createBlock("collection", { collectionId: C1 })]));
  assert.match(html, /Summer/);
  assert.match(html, /href="\/collections\/summer"/);
});

test("forms post to Shopify's built-in endpoints", () => {
  const html = live(newDoc([createBlock("newsletter"), createBlock("contactForm")]));
  assert.match(html, /name="form_type" value="customer"/);
  assert.match(html, /name="form_type" value="contact"/);
});

test("parseDoc tolerates garbage and unknown block types", () => {
  assert.deepEqual(parseDoc("not json").blocks, []);
  const doc = parseDoc(JSON.stringify({ accent: "red", blocks: [{ type: "nope" }, { type: "text", props: { text: "hi" } }] }));
  assert.equal(doc.accent, "#e94d59");
  assert.equal(doc.blocks.length, 1);
  assert.equal(doc.blocks[0].props.text, "hi");
  assert.equal(doc.blocks[0].style.padY, 48);
});

test("collectRefs finds products and collections once", () => {
  const doc = newDoc([
    createBlock("products", { productIds: [P1, P1, P2] }),
    createBlock("collection", { collectionId: C1 }),
  ]);
  assert.deepEqual(collectRefs(doc), { productIds: [P1, P2], collectionIds: [C1] });
});

test("helpers", () => {
  assert.equal(toHandle("  Summer Sale — 40% off! "), "summer-sale-40-off");
  assert.equal(toHandle("Café Crème"), "cafe-creme");
  assert.equal(safeHref("example.com"), "https://example.com");
  assert.equal(safeHref("/collections/all"), "/collections/all");
  assert.equal(safeHref("data:text/html,x"), "#");
  assert.equal(safeImageSrc("http://insecure.com/a.png"), null);
  assert.equal(videoEmbedUrl("https://youtu.be/dQw4w9WgXcQ"), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  assert.equal(videoEmbedUrl("https://vimeo.com/76979871"), "https://player.vimeo.com/video/76979871");
  assert.equal(videoEmbedUrl("https://example.com"), null);
});

test("sample testimonials are caught so they can't be published as real reviews", () => {
  const fresh = newDoc([createBlock("hero"), createBlock("testimonials")]);
  assert.ok(findSampleTestimonial(fresh), "a new Testimonials section holds sample text");

  // Drafts created from older templates contain the earlier, realistic-looking samples.
  const legacy = createBlock("testimonials", {
    items: [{ quote: "Customer service went above and beyond. Highly recommend.", author: "Sam R." }],
  });
  assert.ok(findSampleTestimonial(newDoc([legacy])));

  const real = createBlock("testimonials", { items: [{ quote: "Love my new mug!", author: "Dana" }] });
  assert.equal(findSampleTestimonial(newDoc([real])), null);
  assert.equal(findSampleTestimonial(newDoc([createBlock("hero")])), null);

  for (const t of TEMPLATES) {
    const hasTestimonials = t.build().some((b) => b.type === "testimonials");
    assert.equal(Boolean(findSampleTestimonial(newDoc(t.build()))), hasTestimonials, t.id);
  }
});

test("full width pages break out of the theme's column on the storefront only", () => {
  const doc = newDoc([createBlock("heading")]);
  assert.equal(doc.fullWidth, true, "new pages are full width");
  assert.equal(parseDoc(JSON.stringify({ blocks: [] })).fullWidth, true, "pages saved before the setting stay full width");
  assert.equal(parseDoc(JSON.stringify({ fullWidth: false, blocks: [] })).fullWidth, false);

  const live = renderToStaticMarkup(<PageView doc={doc} data={data} mode="live" />);
  assert.match(live, /width:100vw/);
  assert.match(live, /<style>html\{overflow-x:clip\}<\/style>/);

  const editor = renderToStaticMarkup(<PageView doc={doc} data={data} mode="editor" />);
  assert.doesNotMatch(editor, /100vw|<style>/, "the editor canvas is already full width");

  const boxed = renderToStaticMarkup(<PageView doc={{ ...doc, fullWidth: false }} data={data} mode="live" />);
  assert.doesNotMatch(boxed, /100vw|<style>/);
});

const IMG = "https://cdn.shopify.com/s/files/1/a.jpg";
const storeHtml = (blocks: ReturnType<typeof createBlock>[], extra: object = {}) =>
  renderToStaticMarkup(<PageView doc={{ ...newDoc(blocks), ...extra }} data={data} mode="live" />);
const editorHtml = (blocks: ReturnType<typeof createBlock>[]) =>
  renderToStaticMarkup(<PageView doc={newDoc(blocks)} data={data} mode="editor" />);

test("gallery and logo list skip empty images on the store and vanish when there are none", () => {
  const empty = createBlock("gallery");
  assert.equal(storeHtml([empty]).includes("<section"), false);
  assert.match(editorHtml([empty]), /Image placeholder/);

  const gallery = createBlock("gallery", {
    layout: "carousel",
    items: [{ src: IMG, alt: "Look 1", link: "/products/a" }, { src: "", alt: "", link: "" }],
  });
  const html = storeHtml([gallery]);
  assert.equal((html.match(/<img /g) ?? []).length, 1);
  assert.match(html, /scroll-snap-type:x mandatory/);
  assert.match(html, /href="\/products\/a"/);

  assert.equal(storeHtml([createBlock("logos")]).includes("<section"), false);
  const logos = storeHtml([createBlock("logos", { items: [{ src: IMG, alt: "Vogue", link: "" }] })]);
  assert.match(logos, /alt="Vogue"/);
  assert.match(logos, /grayscale\(1\)/);
});

test("columns show images only when set", () => {
  const html = storeHtml([
    createBlock("columns", {
      items: [
        { image: IMG, title: "One", text: "First", linkLabel: "Read", link: "/pages/one" },
        { image: "", title: "Two", text: "Second", linkLabel: "", link: "" },
      ],
    }),
  ]);
  assert.equal((html.match(/<img /g) ?? []).length, 1);
  assert.match(html, /<h3[^>]*>One<\/h3>/);
  assert.match(html, /Read →/);
  assert.doesNotMatch(html, /Image placeholder/);
});

test("countdown: hidden digits plus a script on the store, gone once it has ended", () => {
  assert.deepEqual(asDateTime({ at: "nonsense", tz: "X" }), { at: "", tz: "X" });

  const unset = createBlock("countdown");
  assert.equal(storeHtml([unset]).includes("<section"), false);
  assert.match(editorHtml([unset]), /Choose when your offer ends/);

  const soon = createBlock("countdown", { endsAt: { at: "2099-01-01T12:00:00.000Z", tz: "Asia/Karachi" } });
  const store = storeHtml([soon]);
  assert.match(store, /data-pn-countdown="2099-01-01T12:00:00.000Z"[^>]*style="display:none/);
  assert.match(store, /<script>\(function\(s\)/);
  assert.match(store, /Ends January 1, 2099 at 5:00\s?PM GMT\+5/);
  assert.equal(store, storeHtml([soon]), "published HTML is stable, so product refreshes don't republish");

  const thumb = renderToStaticMarkup(<PageView doc={newDoc([soon])} data={data} mode="live" thumbnail />);
  assert.doesNotMatch(thumb, /<script|100vw/);
  assert.match(thumb, /data-pn-countdown[^>]*style="display:flex/);

  const ended = createBlock("countdown", { endsAt: { at: "2001-01-01T00:00:00.000Z", tz: "" } });
  assert.equal(storeHtml([ended]).includes("<section"), false);
  assert.match(editorHtml([ended]), /hidden on your store/);

  assert.ok(Date.parse(daysFromNow(7).at) > Date.now());
});

test("every template builds a valid page and renders on the store", () => {
  assert.ok(TEMPLATES.length >= 11);
  assert.equal(new Set(TEMPLATES.map((t) => t.id)).size, TEMPLATES.length, "template ids are unique");
  for (const t of TEMPLATES) {
    const doc = newDoc(t.build());
    assert.deepEqual(parseDoc(JSON.stringify(doc)).blocks.map((b) => b.type), doc.blocks.map((b) => b.type), t.id);
    assert.doesNotThrow(() => storeHtml(doc.blocks), t.id);
  }
});
