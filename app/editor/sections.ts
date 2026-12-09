// Ready-made sections for the editor's Sections tab: a block type with designed content and style.
// Pure data + helpers, like schema.ts, so the tests can check every section.
import type { ProductCard, ResolvedData } from "./render";
import {
  BLOCK_MAP,
  createBlock,
  daysFromNow,
  normalizeStyle,
  type Block,
  type BlockType,
  type Props,
  type StylePreset,
} from "./schema";

export type SectionCategoryId =
  | "intro"
  | "sales"
  | "products"
  | "productInfo"
  | "trust"
  | "testimonials"
  | "faq"
  | "newsletter"
  | "story"
  | "gallery"
  | "contact"
  | "headers"
  | "footers";

export interface SectionPreset {
  id: string;
  name: string;
  category: SectionCategoryId;
  type: BlockType;
  /** Merged over the block's defaults. */
  props?: Props | (() => Props);
  /** Merged over the block's own style preset. */
  style?: StylePreset;
}

export const SECTION_CATEGORIES: { id: SectionCategoryId; label: string }[] = [
  { id: "intro", label: "Page introduction" },
  { id: "sales", label: "Sales & promotions" },
  { id: "products", label: "Featured products" },
  { id: "productInfo", label: "Product information" },
  { id: "trust", label: "Trust badges" },
  { id: "testimonials", label: "Testimonials" },
  { id: "faq", label: "FAQs" },
  { id: "newsletter", label: "Newsletter" },
  { id: "story", label: "Brand story" },
  { id: "gallery", label: "Gallery" },
  { id: "contact", label: "Contact" },
  { id: "headers", label: "Headers" },
  { id: "footers", label: "Footers" },
];

// Dark sections use Global styles' Scheme 5, so they follow the store's colors; bg/color are kept as
// the section's own colors for when the merchant switches it to Custom.
const DARK = { scheme: "scheme-5", bg: "#1d1e22", color: "#ffffff" };
const empty = (n: number) => Array.from({ length: n }, () => ({ src: "", alt: "", link: "" }));

export const SECTIONS: SectionPreset[] = [
  // ----- Page introduction -----
  { id: "intro-split", name: "Split hero", category: "intro", type: "hero" },
  {
    id: "intro-centered",
    name: "Centered hero",
    category: "intro",
    type: "hero",
    props: { layout: "centered", eyebrow: "WELCOME", heading: "Everyday essentials, beautifully made." },
    style: { bg: "#ffffff", align: "center", padY: 88 },
  },
  {
    id: "intro-dark",
    name: "Bold dark hero",
    category: "intro",
    type: "hero",
    props: { eyebrow: "GRAB THE BEST DEALS", heading: "Limited-time offers for the new season", buttonLabel: "Explore the collection" },
    style: { ...DARK, headingFont: "space-grotesk", headingWeight: 700, padY: 72 },
  },
  {
    id: "intro-gradient",
    name: "Gradient hero",
    category: "intro",
    type: "hero",
    props: { layout: "centered", eyebrow: "JUST LANDED", heading: "Elevate your everyday routine." },
    style: { bgType: "gradient", bg: "#ffe3da", bg2: "#e6e3ff", align: "center", padY: 96 },
  },
  {
    id: "intro-editorial",
    name: "Editorial hero",
    category: "intro",
    type: "hero",
    props: { eyebrow: "THE WINTER COLLECTION", heading: "Quiet luxury for slow mornings.", buttonLabel: "View the collection" },
    style: { bg: "#f4eee6", headingFont: "playfair", headingWeight: 600, padY: 64 },
  },

  // ----- Sales & promotions -----
  {
    id: "sales-banner",
    name: "Sale banner",
    category: "sales",
    type: "hero",
    props: {
      layout: "centered",
      eyebrow: "LIMITED TIME",
      heading: "Up to 40% off favourites",
      text: "Our biggest sale of the season — while stocks last.",
      buttonLabel: "Shop the sale",
    },
    style: { ...DARK, align: "center", padY: 72 },
  },
  {
    id: "sales-countdown",
    name: "Countdown",
    category: "sales",
    type: "countdown",
    props: () => ({ endsAt: daysFromNow(7) }),
  },
  {
    id: "sales-countdown-dark",
    name: "Dark countdown",
    category: "sales",
    type: "countdown",
    props: () => ({ heading: "Flash sale ends in", text: "Don't miss out on this season's best prices.", endsAt: daysFromNow(3) }),
    style: { ...DARK, padY: 56 },
  },
  {
    id: "sales-split",
    name: "Promotion with image",
    category: "sales",
    type: "imageText",
    props: {
      heading: "Buy one, get one 50% off",
      text: "Mix and match across the whole collection. The discount is applied at checkout.",
      buttonLabel: "Shop the offer",
      buttonLink: "/collections/all",
      imageSide: "right",
    },
    style: { bg: "#fff1ed", padY: 56 },
  },
  {
    id: "sales-shipping",
    name: "Free shipping strip",
    category: "sales",
    type: "benefits",
    props: {
      items: [
        { icon: "🚚", title: "Free shipping over $50", text: "" },
        { icon: "🎁", title: "Free gift wrapping", text: "" },
        { icon: "↩︎", title: "30-day returns", text: "" },
      ],
    },
    style: { ...DARK, padY: 18 },
  },

  // ----- Featured products -----
  { id: "products-grid", name: "Product grid", category: "products", type: "products" },
  {
    id: "products-new",
    name: "New arrivals",
    category: "products",
    type: "products",
    props: { heading: "New arrivals", text: "Fresh picks, just added to the shop." },
    style: { align: "left", bg: "#f7f7f8" },
  },
  {
    id: "products-bestsellers",
    name: "Best sellers (dark)",
    category: "products",
    type: "products",
    props: { heading: "Best sellers", text: "The pieces our customers come back for." },
    style: DARK,
  },
  {
    id: "products-collection",
    name: "Collection grid",
    category: "products",
    type: "collection",
    props: { heading: "Shop the collection", limit: 4 },
  },

  // ----- Product information -----
  { id: "info-features", name: "Feature columns", category: "productInfo", type: "columns" },
  {
    id: "info-image-left",
    name: "Image with text",
    category: "productInfo",
    type: "imageText",
    props: {
      heading: "Designed for real life",
      text: "Explain what makes this product different, and why it's worth it.",
      buttonLabel: "Shop now",
      buttonLink: "/collections/all",
    },
  },
  {
    id: "info-image-right",
    name: "Text with image",
    category: "productInfo",
    type: "imageText",
    props: {
      heading: "The details matter",
      text: "Describe the materials, the fit or how it's made.",
      buttonLabel: "",
      imageSide: "right",
    },
    style: { bg: "#f7f7f8" },
  },
  {
    id: "info-specs",
    name: "Specifications",
    category: "productInfo",
    type: "columns",
    props: {
      heading: "Specifications",
      items: [
        { image: "", title: "Materials", text: "List what it's made of.", linkLabel: "", link: "" },
        { image: "", title: "Dimensions", text: "Add the size and weight.", linkLabel: "", link: "" },
        { image: "", title: "Care", text: "Explain how to look after it.", linkLabel: "", link: "" },
      ],
    },
    style: { bg: "#fafafa", align: "left" },
  },

  // ----- Trust badges -----
  { id: "trust-benefits", name: "Store benefits", category: "trust", type: "benefits" },
  {
    id: "trust-four",
    name: "Four badges",
    category: "trust",
    type: "benefits",
    props: {
      items: [
        { icon: "🚚", title: "Free shipping", text: "On orders over $50" },
        { icon: "🔒", title: "Secure checkout", text: "Powered by Shopify" },
        { icon: "↩︎", title: "Easy returns", text: "30 days, no fuss" },
        { icon: "💬", title: "Real support", text: "We reply within a day" },
      ],
    },
    style: { bg: "#ffffff", borderWidth: 1, borderColor: "#e8e9ed" },
  },
  { id: "trust-dark", name: "Dark badges", category: "trust", type: "benefits", style: DARK },
  { id: "trust-logos", name: "As featured in", category: "trust", type: "logos" },

  // ----- Testimonials (items stay placeholders: publishing is blocked until they are replaced) -----
  { id: "testimonials-cards", name: "Testimonial cards", category: "testimonials", type: "testimonials" },
  {
    id: "testimonials-white",
    name: "Simple testimonials",
    category: "testimonials",
    type: "testimonials",
    props: { heading: "Loved by our customers" },
    style: { bg: "#ffffff" },
  },
  {
    id: "testimonials-dark",
    name: "Dark testimonials",
    category: "testimonials",
    type: "testimonials",
    props: { heading: "Don't just take our word for it" },
    style: DARK,
  },

  // ----- FAQs -----
  { id: "faq-simple", name: "Simple FAQ", category: "faq", type: "faq" },
  {
    id: "faq-centered",
    name: "Centered FAQ",
    category: "faq",
    type: "faq",
    props: { heading: "Questions? We've got answers." },
    style: { bg: "#f7f7f8", align: "center" },
  },
  {
    id: "faq-shipping",
    name: "Shipping & returns",
    category: "faq",
    type: "faq",
    props: {
      heading: "Shipping & returns",
      items: [
        { q: "When will my order ship?", a: "Explain your processing time here." },
        { q: "How much is shipping?", a: "List your rates, or when shipping is free." },
        { q: "How do returns work?", a: "Explain your return window and how to start a return." },
        { q: "Can I exchange an item?", a: "Explain your exchange policy here." },
      ],
    },
  },

  // ----- Newsletter -----
  { id: "newsletter-soft", name: "Newsletter", category: "newsletter", type: "newsletter" },
  {
    id: "newsletter-dark",
    name: "Dark newsletter",
    category: "newsletter",
    type: "newsletter",
    props: { heading: "Get 10% off your first order", text: "Join our list for early access to new drops and offers." },
    style: { ...DARK, padY: 64 },
  },
  {
    id: "newsletter-gradient",
    name: "Gradient newsletter",
    category: "newsletter",
    type: "newsletter",
    props: { heading: "Stay in the loop", buttonLabel: "Sign me up" },
    style: { bgType: "gradient", bg: "#ffe3da", bg2: "#e6e3ff", padY: 64 },
  },
  {
    id: "newsletter-card",
    name: "Newsletter card",
    category: "newsletter",
    type: "newsletter",
    props: { heading: "Join the club" },
    style: { bg: "#ffffff", borderWidth: 1, borderColor: "#e8e9ed", radius: 16, shadow: "soft", marginTop: 24, marginBottom: 24 },
  },

  // ----- Brand story -----
  {
    id: "story-intro",
    name: "Our story",
    category: "story",
    type: "hero",
    props: {
      layout: "centered",
      eyebrow: "OUR STORY",
      heading: "Small studio, big heart.",
      text: "We started in a spare room with one idea: make everyday things a little more beautiful.",
      buttonLabel: "",
    },
    style: { bg: "#f4eee6", align: "center", headingFont: "playfair", padY: 80 },
  },
  { id: "story-image", name: "Story with image", category: "story", type: "imageText" },
  {
    id: "story-values",
    name: "Our values",
    category: "story",
    type: "columns",
    props: {
      heading: "What we believe in",
      items: [
        { image: "", title: "Made to last", text: "Say how you think about quality.", linkLabel: "", link: "" },
        { image: "", title: "Kind to the planet", text: "Share how you source and pack.", linkLabel: "", link: "" },
        { image: "", title: "People first", text: "Tell customers who makes your products.", linkLabel: "", link: "" },
      ],
    },
  },

  // ----- Gallery -----
  { id: "gallery-grid", name: "Image grid", category: "gallery", type: "gallery", props: { heading: "Gallery" } },
  {
    id: "gallery-lookbook",
    name: "Lookbook",
    category: "gallery",
    type: "gallery",
    props: { heading: "The lookbook", columns: 4, ratio: "portrait", items: empty(4) },
  },
  {
    id: "gallery-carousel",
    name: "Carousel",
    category: "gallery",
    type: "gallery",
    props: { heading: "Take a closer look", layout: "carousel", ratio: "landscape", items: empty(5) },
  },
  {
    id: "gallery-social",
    name: "Follow us",
    category: "gallery",
    type: "gallery",
    props: { heading: "Follow us on Instagram", columns: 6, items: empty(6) },
    style: { align: "center", width: "full", padX: 0 },
  },

  // ----- Contact -----
  { id: "contact-form", name: "Contact form", category: "contact", type: "contactForm" },
  {
    id: "contact-ways",
    name: "Ways to reach us",
    category: "contact",
    type: "columns",
    props: {
      heading: "Get in touch",
      items: [
        { image: "", title: "Email", text: "hello@yourstore.com", linkLabel: "", link: "" },
        { image: "", title: "Phone", text: "Your phone number", linkLabel: "", link: "" },
        { image: "", title: "Visit", text: "Your street address", linkLabel: "", link: "" },
      ],
    },
    style: { bg: "#f7f7f8" },
  },
  {
    id: "contact-form-dark",
    name: "Dark contact form",
    category: "contact",
    type: "contactForm",
    props: { heading: "We'd love to hear from you" },
    style: { ...DARK, align: "center", padY: 64 },
  },

  // ----- Headers -----
  { id: "header-classic", name: "Classic header", category: "headers", type: "header" },
  {
    id: "header-centered",
    name: "Centered menu",
    category: "headers",
    type: "header",
    props: { layout: "center", buttonLabel: "Shop now" },
  },
  {
    id: "header-stacked",
    name: "Stacked logo",
    category: "headers",
    type: "header",
    props: { layout: "stacked" },
    style: { bg: "#f4eee6", headingFont: "playfair" },
  },
  {
    id: "header-dark",
    name: "Dark header",
    category: "headers",
    type: "header",
    props: { sticky: "yes" },
    style: { ...DARK, shadow: "none" },
  },

  // ----- Footers -----
  { id: "footer-dark", name: "Dark footer", category: "footers", type: "footer" },
  {
    id: "footer-light",
    name: "Light footer",
    category: "footers",
    type: "footer",
    style: { bg: "#f7f7f8", color: "#25272d", borderWidth: 0 },
  },
  {
    id: "footer-accent",
    name: "Warm footer",
    category: "footers",
    type: "footer",
    style: { bg: "#f4eee6", color: "#25272d" },
  },
];

export const SECTION_MAP = Object.fromEntries(SECTIONS.map((s) => [s.id, s])) as Record<string, SectionPreset>;

/** A new block for the page, with its own id. */
export function buildSection(preset: SectionPreset): Block {
  const props = typeof preset.props === "function" ? preset.props() : preset.props ?? {};
  const block = createBlock(preset.type, props);
  block.style = normalizeStyle(preset.style ?? {}, BLOCK_MAP[preset.type].style);
  return block;
}

export function sectionsIn(category: SectionCategoryId): SectionPreset[] {
  return SECTIONS.filter((s) => s.category === category);
}

export function searchSections(query: string): SectionPreset[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const label = Object.fromEntries(SECTION_CATEGORIES.map((c) => [c.id, c.label.toLowerCase()]));
  return SECTIONS.filter(
    (s) => s.name.toLowerCase().includes(q) || label[s.category].includes(q) || BLOCK_MAP[s.type].label.toLowerCase().includes(q),
  );
}

// ---------- previews ----------

const PREVIEW_COLLECTION = "pagenest-preview-collection";
const previewCard = (n: number): ProductCard => ({
  id: `pagenest-preview-${n}`,
  title: "Product title",
  handle: "",
  status: "ACTIVE",
  image: null,
  price: String(19 + n * 10) + ".00",
  compareAtPrice: n === 2 ? "59.00" : null,
  currency: "USD",
  variantId: "",
  available: true,
});
const PREVIEW_CARDS = [1, 2, 3, 4].map(previewCard);

/** Stand-in products, so product sections show cards in the Sections tab instead of "choose products". */
export const PREVIEW_DATA: ResolvedData = {
  products: Object.fromEntries(PREVIEW_CARDS.map((c) => [c.id, c])),
  collections: { [PREVIEW_COLLECTION]: { id: PREVIEW_COLLECTION, title: "Collection", handle: "", products: PREVIEW_CARDS } },
};

/** The section as shown in the Sections tab: stable id, and product sections filled with stand-ins. */
export function previewSection(preset: SectionPreset): Block {
  const block = buildSection(preset);
  block.id = `preview-${preset.id}`;
  if (block.type === "products") block.props.productIds = PREVIEW_CARDS.map((c) => c.id);
  if (block.type === "collection") block.props.collectionId = PREVIEW_COLLECTION;
  return block;
}
