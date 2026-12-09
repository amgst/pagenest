// Run with `npm test`: bundles with esbuild, then runs node's test runner.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { renderToStaticMarkup } from "react-dom/server";
import { PageView, type ResolvedData } from "../app/editor/render";
import { pageCss, themeLayoutCss } from "../app/editor/styles";
import {
  collectRefs,
  asDateTime,
  createBlock,
  daysFromNow,
  findSampleTestimonial,
  newDoc,
  normalizeStyle,
  parseDoc,
  parseLinkLines,
  resolveResponsive,
  setPropPath,
  safeHref,
  safeImageSrc,
  toHandle,
  TEMPLATES,
  videoEmbedUrl,
} from "../app/editor/schema";
import { DEFAULT_GLOBAL_STYLES, parseGlobalStyles } from "../app/editor/globalStyles";
import {
  buildSection,
  PREVIEW_DATA,
  previewSection,
  SECTION_CATEGORIES,
  SECTIONS,
  searchSections,
  sectionsIn,
} from "../app/editor/sections";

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
  assert.equal(doc.blocks[0].style.padTop, 48);
  assert.equal(doc.blocks[0].style.padBottom, 48);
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
  assert.match(html, /Read<\/span> →/);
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

test("styles from older pages are upgraded and bad values are cleaned", () => {
  const old = normalizeStyle({ padY: 32, width: "full", bg: "#FFF1ED" });
  assert.equal(old.padTop, 32);
  assert.equal(old.padBottom, 32);
  assert.equal(old.padX, 0, "full-width sections had no side padding");
  assert.equal(old.bg, "#fff1ed");

  const bad = normalizeStyle({
    bg: "red;}</style><script>alert(1)</script>",
    padTop: 99999,
    headingFont: "Comic Sans",
    anchor: "  My Section!! ",
    shadow: "huge",
    tablet: { padTop: "40", bogus: 1, align: "middle" },
  });
  assert.equal(bad.bg, "#ffffff");
  assert.equal(bad.padTop, 400);
  assert.equal(bad.headingFont, "");
  assert.equal(bad.anchor, "my-section");
  assert.equal(bad.shadow, "none");
  assert.deepEqual(bad.tablet, { align: "left", padTop: 40 });
});

test("tablet and mobile inherit from the size above until overridden", () => {
  const s = normalizeStyle({ padTop: 80, tablet: { padTop: 48 }, mobile: { align: "center" } });
  assert.equal(resolveResponsive(s, "padTop", "desktop"), 80);
  assert.equal(resolveResponsive(s, "padTop", "tablet"), 48);
  assert.equal(resolveResponsive(s, "padTop", "mobile"), 48);
  assert.equal(resolveResponsive(s, "align", "tablet"), "left");
  assert.equal(resolveResponsive(s, "align", "mobile"), "center");
});

test("page stylesheet: media queries on the store, one device in the editor", () => {
  const b = createBlock("heading");
  b.style = normalizeStyle({
    headingFont: "playfair",
    headingSize: 56,
    hideMobile: true,
    tablet: { headingSize: 40 },
    mobile: { padTop: 16, padX: 12 },
  });
  const doc = { ...newDoc([b]), bodyFont: "inter" };
  const sel = `.pn-${b.id}`;

  const live = pageCss(doc, "live");
  assert.match(live, /^@import url\("https:\/\/fonts\.googleapis\.com\/css2\?family=Inter[^"]*&family=Playfair\+Display/);
  assert.ok(live.includes(`${sel} :is(h1,h2,h3,h4){font-family:'Playfair Display', serif!important}`));
  assert.ok(live.includes(`${sel} .pn-h{font-size:56px!important}`));
  assert.ok(live.includes(`@media (max-width:1024px){${sel} .pn-h{font-size:40px!important}}`));
  assert.ok(live.includes(`@media (max-width:767px){${sel}{padding-top:16px!important}${sel}>.pn-in{padding-left:12px!important;padding-right:12px!important}}`));
  assert.ok(live.includes(`@media (max-width:767px){${sel}{display:none!important}}`));

  const desktop = pageCss(doc, "desktop");
  assert.doesNotMatch(desktop, /@media|40px|display:none/);
  const mobile = pageCss(doc, "mobile");
  assert.ok(mobile.includes(`${sel} .pn-h{font-size:40px!important}`), "mobile inherits tablet");
  assert.ok(mobile.includes(`${sel}{padding-top:16px!important}`));
  assert.doesNotMatch(mobile, /@media|display:none/, "hidden sections stay editable");

  assert.equal(pageCss(newDoc([createBlock("text")]), "live"), "", "no stylesheet when nothing needs one");
});

test("published sections carry their class, anchor and styles; editor-only markers stay out", () => {
  const b = createBlock("hero");
  b.style = normalizeStyle({ anchor: "top", bgType: "gradient", bg: "#111111", bg2: "#222222", radius: 16, shadow: "soft" });
  const doc = { ...newDoc([b]), fullWidth: false };
  const live = renderToStaticMarkup(<PageView doc={doc} data={data} mode="live" />);
  assert.match(live, new RegExp(`<section id="top" class="pn-s pn-${b.id}"`));
  assert.match(live, /background:linear-gradient\(135deg, #111111, #222222\)/);
  assert.match(live, /border-radius:16px/);
  assert.doesNotMatch(live, /data-pn-edit/);

  const editor = renderToStaticMarkup(<PageView doc={doc} data={data} mode="editor" />);
  assert.match(editor, /<h1 class="pn-h" data-pn-edit="heading"/);
  assert.match(editor, /data-pn-edit="text" data-pn-multiline=""/);
  assert.match(editor, /data-pn-edit="buttonLabel"/);
});

test("inline edits update the right prop", () => {
  const props = { heading: "Old", items: [{ title: "A" }, { title: "B" }] };
  assert.deepEqual(setPropPath(props, "heading", "New").heading, "New");
  assert.deepEqual(setPropPath(props, "items.1.title", "Bee").items, [{ title: "A" }, { title: "Bee" }]);
  assert.equal(setPropPath(props, "items.5.title", "x"), props, "missing item: unchanged");
  assert.equal(setPropPath(props, "items.0.title.deep", "x"), props);
});

test("header: menu, icons and a phone menu that folds in with the page stylesheet", () => {
  const h = createBlock("header", { buttonLabel: "Shop now", links: [{ label: "Home", link: "/" }, { label: "Bad", link: "javascript:alert(1)" }] });
  const live = storeHtml([h]);
  assert.match(live, /<header/);
  assert.match(live, /<nav class="pn-nav" aria-label="Main"/);
  assert.match(live, /href="\/"[^>]*>Home<\/a>/);
  assert.doesNotMatch(live, /javascript:/);
  assert.match(live, /aria-label="Search"/);
  assert.match(live, /aria-label="Account"/);
  assert.match(live, /href="\/cart" aria-label="Cart"/);
  assert.match(live, /<details class="pn-burger"/);
  assert.match(live, /fetch\('\/cart\.js'/, "cart count script on the store");
  assert.match(live, /Shop now/);
  assert.match(live, /Your store<\/span>/, "store name stands in for a missing logo");
  assert.match(live, /position:relative/);
  // The menu folds into the burger on tablets and phones.
  const css = pageCss(newDoc([h]), "live");
  assert.ok(css.includes(`@media (max-width:1024px){.pn-${h.id} .pn-nav{display:none!important}`), css);
  assert.ok(pageCss(newDoc([h]), "mobile").includes(`.pn-${h.id} .pn-burger{display:block!important}`));
  assert.ok(!pageCss(newDoc([h]), "desktop").includes(".pn-burger{display:block"));

  const bare = createBlock("header", { search: "no", account: "no", cart: "no", sticky: "yes", logo: "https://cdn.shopify.com/logo.png" });
  const html = storeHtml([bare]);
  assert.doesNotMatch(html, /aria-label="(Search|Account|Cart)"/);
  assert.doesNotMatch(html, /cart\.js/);
  assert.match(html, /position:sticky;top:0/);
  assert.match(html, /<img src="https:\/\/cdn\.shopify\.com\/logo\.png" alt="Your store"/);
  assert.doesNotMatch(editorHtml([h]), /cart\.js/, "no scripts in the editor");
});

test("footer: link columns, social links and the copyright year", () => {
  const f = createBlock("footer", { instagram: "instagram.com/shop", x: "", copyright: "© {year} Shop" });
  const live = storeHtml([f]);
  assert.match(live, /<footer/);
  assert.match(live, /href="\/policies\/shipping-policy"[^>]*>Shipping<\/a>/);
  assert.match(live, /href="https:\/\/instagram\.com\/shop" aria-label="Instagram"/);
  assert.doesNotMatch(live, /aria-label="X"/);
  assert.match(live, new RegExp(`© ${new Date().getFullYear()} Shop`));

  assert.deepEqual(parseLinkLines("Shipping | /policies/shipping-policy\n\n About   /pages/about \nJust text\n| /x"), [
    { label: "Shipping", link: "/policies/shipping-policy" },
    { label: "About", link: "/pages/about" },
    { label: "Just text", link: "" },
    { label: "/x", link: "/x" },
  ]);
});

test("hiding the theme's header, footer and title is opt-in and only on the store", () => {
  assert.equal(parseDoc(JSON.stringify(newDoc())).hideThemeHeader, false, "off for existing pages");
  const doc = { ...newDoc([createBlock("text")]), hideThemeHeader: true, hideThemeFooter: true, hideThemeTitle: true };
  assert.equal(parseDoc(JSON.stringify(doc)).hideThemeFooter, true);
  const css = pageCss(doc, "live");
  assert.match(css, /\.shopify-section-group-header-group,#shopify-section-header[^{]*\{display:none!important\}/);
  assert.match(css, /\.shopify-section-group-footer-group,#shopify-section-footer\{display:none!important\}/);
  assert.match(css, /:is\(h1,\.main-page-title,\.page-title\):not\(\[data-pagenest\] \*\)/);
  assert.match(css, /padding-top:0!important/);
  assert.doesNotMatch(pageCss({ ...doc, hideThemeFooter: false }, "live"), /footer-group/);
  assert.doesNotMatch(pageCss(doc, "desktop"), /shopify-section/, "the editor never hides anything");
  assert.equal(pageCss(newDoc([createBlock("text")]), "live"), "");
});

test("every ready-made section builds a valid block and renders on the store and in its preview", () => {
  assert.equal(new Set(SECTIONS.map((s) => s.id)).size, SECTIONS.length, "section ids are unique");
  for (const c of SECTION_CATEGORIES) assert.ok(sectionsIn(c.id).length >= 3, `${c.id} has too few sections`);
  for (const preset of SECTIONS) {
    const a = buildSection(preset);
    const b = buildSection(preset);
    assert.notEqual(a.id, b.id, "each insert gets its own id");
    const doc = newDoc([a]);
    assert.deepEqual(parseDoc(JSON.stringify(doc)).blocks[0].style, a.style, `${preset.id} style is already normalized`);
    assert.doesNotThrow(() => storeHtml([a]), preset.id);
    const preview = renderToStaticMarkup(<PageView doc={newDoc([previewSection(preset)])} data={PREVIEW_DATA} mode="editor" thumbnail />);
    assert.ok(preview.length > 200, `${preset.id} preview rendered almost nothing`);
    assert.ok(!preview.includes("<script"), `${preset.id} preview runs no scripts`);
  }
});

test("ready-made sections never ship invented reviews or stand-in products", () => {
  for (const preset of SECTIONS) {
    const block = buildSection(preset);
    if (block.type === "testimonials") assert.ok(findSampleTestimonial(newDoc([block])), `${preset.id} must keep placeholder quotes`);
    if (block.type === "products") assert.deepEqual(block.props.productIds, [], preset.id);
    if (block.type === "collection") assert.equal(block.props.collectionId, "", preset.id);
  }
  const products = SECTIONS.find((s) => s.type === "products")!;
  assert.match(renderToStaticMarkup(<PageView doc={newDoc([previewSection(products)])} data={PREVIEW_DATA} mode="editor" thumbnail />), /Product title/);
});

test("section search matches names, categories and element types", () => {
  assert.deepEqual(searchSections("  "), []);
  assert.ok(searchSections("dark").length >= 5);
  assert.ok(searchSections("faqs").every((s) => s.category === "faq"));
  assert.ok(searchSections("countdown").some((s) => s.id === "sales-countdown"));
});

// ---------- PageNest app embed (extensions/pagenest-theme) ----------

test("published product tiles carry the hooks the app embed updates; the editor's don't", () => {
  const html = storeHtml([createBlock("products", { productIds: [P1] })]);
  assert.match(html, /data-pn-product="product-1"/);
  assert.match(html, /data-pn-price="" data-pn-sale-color="#e94d59"/);
  assert.match(html, /<s [^>]*hidden="" data-pn-compare=""><\/s>/, "an empty, hidden compare-at price the embed can fill");
  assert.match(html, /data-pn-label="Add to cart" data-pn-sold-out="Sold out"/);
  assert.doesNotMatch(editorHtml([createBlock("products", { productIds: [P1] })]), /data-pn-(product|price|compare)/);
});

test("the theme layout CSS goes to the app embed, and stays in the page body as a fallback", () => {
  assert.equal(themeLayoutCss(newDoc([createBlock("text")])), "", "nothing hidden, nothing to apply");
  const doc = { ...newDoc([createBlock("text")]), hideThemeHeader: true };
  const css = themeLayoutCss(doc);
  assert.match(css, /#shopify-section-header[^{]*\{display:none!important\}/);
  assert.doesNotMatch(css, /footer/);
  assert.ok(pageCss(doc, "live").includes(css));

  // publish.server writes { css } to the $app "layout" page metafield, declared in shopify.app.toml.
  const embed = readFileSync("extensions/pagenest-theme/blocks/pagenest.liquid", "utf8");
  assert.match(embed, /page\.metafields\['\$app'\]\.layout\.value\.css/);
  assert.match(embed, /"target": "head"/);
  assert.match(readFileSync("shopify.app.toml", "utf8"), /\[page\.metafields\.app\.layout\]\s+type = "json"/);
});

test("the app embed script refreshes price, sale price and stock, and hides products that are gone", async () => {
  // Just enough DOM for the script: elements with attributes, style and the properties it sets.
  const el = (attrs: Record<string, string> = {}) => ({
    attrs,
    style: {} as Record<string, string>,
    textContent: "",
    hidden: false,
    value: "",
    disabled: false,
    getAttribute: (n: string) => attrs[n] ?? null,
  });
  const tile = (handle: string) => {
    const parts: Record<string, ReturnType<typeof el>> = {
      "[data-pn-price]": el({ "data-pn-sale-color": "#e94d59" }),
      "[data-pn-compare]": { ...el(), hidden: true },
      "input[name=id]": el(),
      "button[type=submit]": el({ "data-pn-label": "Add to cart", "data-pn-sold-out": "Sold out" }),
    };
    return { ...el({ "data-pn-product": handle }), parts, querySelector: (sel: string) => parts[sel] ?? null };
  };
  const live = tile("tee");
  const gone = tile("old-mug");
  const requested: string[] = [];
  const products: Record<string, object> = {
    tee: {
      variants: [
        { id: 1, available: false, price: 1000, compare_at_price: null },
        { id: 2, available: true, price: 2500, compare_at_price: 4000 },
      ],
    },
  };
  const fetch = (url: string) => {
    requested.push(url);
    const handle = url.match(/products\/(.+)\.js$/)![1];
    const p = products[handle];
    return Promise.resolve({ ok: !!p, status: p ? 200 : 404, json: () => Promise.resolve(p) });
  };
  const window = { fetch, Shopify: { currency: { active: "EUR" }, routes: { root: "/fr/" } } };
  const document = { documentElement: { lang: "en" }, querySelectorAll: () => [live, gone] };
  runInNewContext(readFileSync("extensions/pagenest-theme/assets/pagenest-live.js", "utf8"), { window, document, fetch, Intl, encodeURIComponent });
  await new Promise((r) => setTimeout(r, 10));

  assert.deepEqual(requested, ["/fr/products/tee.js", "/fr/products/old-mug.js"]);
  assert.equal(live.parts["[data-pn-price]"].textContent, "€25.00", "first available variant, shopper's currency");
  assert.equal(live.parts["[data-pn-price]"].style.color, "#e94d59");
  assert.equal(live.parts["[data-pn-compare]"].textContent, "€40.00");
  assert.equal(live.parts["[data-pn-compare]"].hidden, false);
  assert.equal(String(live.parts["input[name=id]"].value), "2");
  assert.equal(live.parts["button[type=submit]"].disabled, false);
  assert.equal(live.parts["button[type=submit]"].textContent, "Add to cart");
  assert.equal(gone.style.display, "none");
});

// ---------- Global styles ----------

test("global styles are validated, and fall back to the defaults", () => {
  assert.deepEqual(parseGlobalStyles(null), DEFAULT_GLOBAL_STYLES);
  assert.deepEqual(parseGlobalStyles("{not json"), DEFAULT_GLOBAL_STYLES);
  const s = parseGlobalStyles({
    schemes: [{ id: "scheme-2", bg: "#ABCDEF", text: "red;}</style>", button: "#000000" }, { id: "scheme-9", bg: "#000000" }],
    headingFont: "playfair",
    bodyFont: "Comic Sans",
    headingWeight: 650,
    buttonRadius: -5,
    buttonCase: "shouty",
  });
  assert.equal(s.schemes.length, 6, "always the six schemes");
  assert.equal(s.schemes[1].bg, "#abcdef");
  assert.equal(s.schemes[1].text, DEFAULT_GLOBAL_STYLES.schemes[1].text, "bad colors are dropped");
  assert.equal(s.schemes[1].button, "#000000");
  assert.equal(s.headingFont, "playfair");
  assert.equal(s.bodyFont, "");
  assert.equal(s.headingWeight, 0);
  assert.equal(s.buttonRadius, 0);
  assert.equal(s.buttonCase, "none");
  assert.equal(normalizeStyle({ scheme: "scheme-7" }).scheme, "");
  assert.equal(normalizeStyle({ scheme: "scheme-3" }).scheme, "scheme-3");
});

test("a section on a color scheme takes its background, text and button colors from Global styles", () => {
  const styles = parseGlobalStyles({ schemes: [{ id: "scheme-6", bg: "#112233", text: "#fefefe", button: "#ffcc00", buttonText: "#112233" }] });
  const hero = createBlock("hero");
  hero.style = normalizeStyle({ scheme: "scheme-6", bg: "#ff0000", color: "#00ff00" });
  const html = renderToStaticMarkup(<PageView doc={newDoc([hero])} data={data} mode="live" styles={styles} />);
  assert.match(html, /background:#112233/);
  assert.match(html, /color:#fefefe/);
  assert.match(html, /--pn-btn-text:#112233/);
  assert.match(html, /background:#ffcc00/, "buttons use the scheme's button color");
  assert.doesNotMatch(html, /#ff0000|#00ff00/, "the section's own colors are ignored");

  hero.style = { ...hero.style, scheme: "" };
  assert.match(renderToStaticMarkup(<PageView doc={newDoc([hero])} data={data} mode="live" styles={styles} />), /background:#ff0000/);
});

test("global fonts and button shape apply where the page doesn't set its own", () => {
  const styles = parseGlobalStyles({ headingFont: "playfair", bodyFont: "lato", headingWeight: 700, buttonRadius: 0, buttonCase: "uppercase" });
  const doc = newDoc([createBlock("text")]);
  const css = pageCss(doc, "live", styles);
  assert.match(css, /family=Lato.*family=Playfair/);
  assert.match(css, /\.pn-root :is\(h1,h2,h3,h4\)\{font-family:'Playfair Display', serif!important\}/);
  assert.match(css, /\.pn-root :is\(h1,h2,h3,h4\)\{font-weight:700!important\}/);
  assert.match(css, /\.pn-root\{--pn-btn-radius:0px;--pn-btn-case:uppercase\}/);

  const own = pageCss({ ...doc, headingFont: "lora" }, "live", styles);
  assert.match(own, /font-family:'Lora', serif/, "the page's own font wins");
  assert.doesNotMatch(own, /Playfair/);
  assert.equal(pageCss(doc, "live", DEFAULT_GLOBAL_STYLES), "", "defaults add nothing");
});

test("dark ready-made sections follow Global styles' Scheme 5", () => {
  const dark = SECTIONS.filter((s) => (s.style as { scheme?: string } | undefined)?.scheme);
  assert.ok(dark.length >= 8);
  for (const preset of dark) assert.equal(buildSection(preset).style.scheme, "scheme-5", preset.id);
});
