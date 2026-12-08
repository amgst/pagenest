// The page model shared by the editor (browser) and the publisher (server).
// Pure data + helpers: no React, no server imports.

export type Align = "left" | "center" | "right";
export type Width = "narrow" | "normal" | "full";

export interface BlockStyle {
  bg: string;
  color: string;
  align: Align;
  padY: number;
  width: Width;
  hidden: boolean;
}

export type Props = Record<string, unknown>;

export interface Block {
  id: string;
  type: BlockType;
  props: Props;
  style: BlockStyle;
}

export interface PageDoc {
  version: 1;
  accent: string;
  /** Search engine title and description; empty means Shopify's defaults. */
  seoTitle: string;
  seoDescription: string;
  /**
   * Stretch sections across the whole browser window on the storefront. Themes put page content in a
   * narrow column; without this, sections are only as wide as that column.
   */
  fullWidth: boolean;
  blocks: Block[];
}

export type BlockType =
  | "hero"
  | "heading"
  | "text"
  | "image"
  | "button"
  | "divider"
  | "spacer"
  | "benefits"
  | "imageText"
  | "products"
  | "collection"
  | "testimonials"
  | "faq"
  | "newsletter"
  | "video"
  | "map"
  | "contactForm"
  | "html"
  | "gallery"
  | "columns"
  | "logos"
  | "countdown";

export type Field =
  | { key: string; label: string; kind: "text" | "textarea" | "url" | "image"; help?: string }
  | { key: string; label: string; kind: "select"; options: { value: string; label: string }[] }
  | { key: string; label: string; kind: "number"; min: number; max: number; step?: number }
  | { key: string; label: string; kind: "products" }
  | { key: string; label: string; kind: "collection" }
  /** A moment in time: stored as { at: ISO string in UTC, tz: the merchant's IANA time zone }. */
  | { key: string; label: string; kind: "datetime"; help?: string }
  | {
      key: string;
      label: string;
      kind: "list";
      itemLabel: string;
      itemFields: Field[];
      newItem: Props;
    };

export interface BlockDef {
  type: BlockType;
  label: string;
  group: "Basic" | "Store" | "Engagement" | "Marketing" | "Custom";
  defaults: Props;
  style?: Partial<BlockStyle>;
  fields: Field[];
}

const RATIO_OPTIONS = [
  { value: "square", label: "Square" },
  { value: "portrait", label: "Portrait (4:5)" },
  { value: "landscape", label: "Landscape (4:3)" },
  { value: "wide", label: "Wide (16:9)" },
];

const yesNo = [
  { value: "yes", label: "Show" },
  { value: "no", label: "Hide" },
];

// Placeholder testimonial text. Declared before BLOCKS, which uses it.
const SAMPLE_QUOTE = "Replace this with a real review from one of your customers.";
const SAMPLE_AUTHOR = "Customer name";

export const BLOCKS: BlockDef[] = [
  {
    type: "heading",
    label: "Heading",
    group: "Basic",
    defaults: { text: "Your new heading", level: "h2", size: "l" },
    fields: [
      { key: "text", label: "Heading", kind: "text" },
      {
        key: "level",
        label: "Tag",
        kind: "select",
        options: [
          { value: "h1", label: "H1 (page title)" },
          { value: "h2", label: "H2" },
          { value: "h3", label: "H3" },
        ],
      },
      {
        key: "size",
        label: "Size",
        kind: "select",
        options: [
          { value: "s", label: "Small" },
          { value: "m", label: "Medium" },
          { value: "l", label: "Large" },
          { value: "xl", label: "Extra large" },
        ],
      },
    ],
  },
  {
    type: "text",
    label: "Text",
    group: "Basic",
    defaults: {
      text: "Tell your story here. Blank lines start a new paragraph.",
    },
    fields: [{ key: "text", label: "Text", kind: "textarea" }],
  },
  {
    type: "image",
    label: "Image",
    group: "Basic",
    defaults: { src: "", alt: "", link: "", radius: 12 },
    fields: [
      { key: "src", label: "Image", kind: "image" },
      { key: "alt", label: "Alt text", kind: "text", help: "Describe the image for screen readers and search engines." },
      { key: "link", label: "Link (optional)", kind: "url" },
      { key: "radius", label: "Corner radius", kind: "number", min: 0, max: 48 },
    ],
  },
  {
    type: "button",
    label: "Button",
    group: "Basic",
    defaults: { label: "Shop now", link: "/collections/all", variant: "solid" },
    fields: [
      { key: "label", label: "Label", kind: "text" },
      { key: "link", label: "Link", kind: "url" },
      {
        key: "variant",
        label: "Style",
        kind: "select",
        options: [
          { value: "solid", label: "Solid" },
          { value: "outline", label: "Outline" },
        ],
      },
    ],
  },
  {
    type: "divider",
    label: "Divider",
    group: "Basic",
    defaults: {},
    style: { padY: 16 },
    fields: [],
  },
  {
    type: "spacer",
    label: "Spacer",
    group: "Basic",
    defaults: { height: 48 },
    style: { padY: 0 },
    fields: [{ key: "height", label: "Height (px)", kind: "number", min: 8, max: 240, step: 8 }],
  },
  {
    type: "hero",
    label: "Hero",
    group: "Basic",
    defaults: {
      eyebrow: "NEW SEASON · NEW FEELING",
      heading: "Make every moment feel special.",
      text: "Discover pieces made for everyday living.",
      buttonLabel: "Explore the collection",
      buttonLink: "/collections/all",
      image: "",
      layout: "split",
    },
    style: { bg: "#fff1ed", padY: 56 },
    fields: [
      { key: "eyebrow", label: "Eyebrow", kind: "text" },
      { key: "heading", label: "Heading", kind: "text" },
      { key: "text", label: "Description", kind: "textarea" },
      { key: "buttonLabel", label: "Button label", kind: "text" },
      { key: "buttonLink", label: "Button link", kind: "url" },
      { key: "image", label: "Image", kind: "image" },
      {
        key: "layout",
        label: "Layout",
        kind: "select",
        options: [
          { value: "split", label: "Text + image" },
          { value: "centered", label: "Centered" },
        ],
      },
    ],
  },
  {
    type: "benefits",
    label: "Benefits",
    group: "Store",
    defaults: {
      items: [
        { icon: "🚚", title: "Free shipping", text: "On orders over $50" },
        { icon: "🔒", title: "Secure checkout", text: "Powered by Shopify" },
        { icon: "↩︎", title: "Easy returns", text: "30 days, no fuss" },
      ],
    },
    style: { bg: "#fff7f4", align: "center", padY: 32 },
    fields: [
      {
        key: "items",
        label: "Benefits",
        kind: "list",
        itemLabel: "Benefit",
        newItem: { icon: "★", title: "New benefit", text: "" },
        itemFields: [
          { key: "icon", label: "Icon (emoji)", kind: "text" },
          { key: "title", label: "Title", kind: "text" },
          { key: "text", label: "Text", kind: "text" },
        ],
      },
    ],
  },
  {
    type: "products",
    label: "Products",
    group: "Store",
    defaults: {
      heading: "Featured favourites",
      text: "Thoughtful picks, loved by everyone.",
      productIds: [],
      addToCart: "yes",
    },
    style: { align: "center" },
    fields: [
      { key: "productIds", label: "Products", kind: "products" },
      { key: "heading", label: "Heading", kind: "text" },
      { key: "text", label: "Description", kind: "textarea" },
      { key: "addToCart", label: "Add to cart button", kind: "select", options: yesNo },
    ],
  },
  {
    type: "collection",
    label: "Collection",
    group: "Store",
    defaults: { heading: "", text: "", collectionId: "", limit: 8, addToCart: "yes" },
    style: { align: "center" },
    fields: [
      { key: "collectionId", label: "Collection", kind: "collection" },
      { key: "heading", label: "Heading", kind: "text", help: "Leave empty to use the collection's title." },
      { key: "text", label: "Description", kind: "textarea" },
      { key: "limit", label: "Products to show", kind: "number", min: 1, max: 24 },
      { key: "addToCart", label: "Add to cart button", kind: "select", options: yesNo },
    ],
  },
  {
    type: "imageText",
    label: "Image with Text",
    group: "Store",
    defaults: {
      image: "",
      heading: "Made with care",
      text: "Every piece is designed in small batches by people who love what they do.",
      buttonLabel: "Our story",
      buttonLink: "/pages/about",
      imageSide: "left",
    },
    fields: [
      { key: "image", label: "Image", kind: "image" },
      { key: "heading", label: "Heading", kind: "text" },
      { key: "text", label: "Text", kind: "textarea" },
      { key: "buttonLabel", label: "Button label", kind: "text" },
      { key: "buttonLink", label: "Button link", kind: "url" },
      {
        key: "imageSide",
        label: "Image position",
        kind: "select",
        options: [
          { value: "left", label: "Left" },
          { value: "right", label: "Right" },
        ],
      },
    ],
  },
  {
    type: "testimonials",
    label: "Testimonials",
    group: "Engagement",
    defaults: {
      heading: "What customers say",
      // Placeholders, never realistic reviews: publishing is blocked until they are replaced
      // (Shopify App Store rule 1.1.4, no fabricated reviews). See findSampleTestimonial().
      items: [
        { quote: SAMPLE_QUOTE, author: SAMPLE_AUTHOR },
        { quote: SAMPLE_QUOTE, author: SAMPLE_AUTHOR },
        { quote: SAMPLE_QUOTE, author: SAMPLE_AUTHOR },
      ],
    },
    style: { bg: "#faf7f5", align: "center" },
    fields: [
      { key: "heading", label: "Heading", kind: "text" },
      {
        key: "items",
        label: "Testimonials",
        kind: "list",
        itemLabel: "Testimonial",
        newItem: { quote: SAMPLE_QUOTE, author: SAMPLE_AUTHOR },
        itemFields: [
          { key: "quote", label: "Quote", kind: "textarea" },
          { key: "author", label: "Author", kind: "text" },
        ],
      },
    ],
  },
  {
    type: "faq",
    label: "FAQ",
    group: "Engagement",
    defaults: {
      heading: "Frequently asked questions",
      items: [
        { q: "How long does shipping take?", a: "Most orders ship within 1–2 business days and arrive in 3–7 days." },
        { q: "Can I return my order?", a: "Yes. Unused items can be returned within 30 days for a full refund." },
        { q: "Do you ship internationally?", a: "We ship to most countries. Rates are calculated at checkout." },
      ],
    },
    style: { width: "narrow" },
    fields: [
      { key: "heading", label: "Heading", kind: "text" },
      {
        key: "items",
        label: "Questions",
        kind: "list",
        itemLabel: "Question",
        newItem: { q: "New question?", a: "Answer." },
        itemFields: [
          { key: "q", label: "Question", kind: "text" },
          { key: "a", label: "Answer", kind: "textarea" },
        ],
      },
    ],
  },
  {
    type: "newsletter",
    label: "Newsletter",
    group: "Marketing",
    defaults: {
      heading: "Join our list",
      text: "Be first to hear about new arrivals and exclusive offers.",
      buttonLabel: "Subscribe",
    },
    style: { bg: "#fff1ed", align: "center", width: "narrow" },
    fields: [
      { key: "heading", label: "Heading", kind: "text" },
      { key: "text", label: "Text", kind: "textarea" },
      { key: "buttonLabel", label: "Button label", kind: "text" },
    ],
  },
  {
    type: "video",
    label: "Video",
    group: "Marketing",
    defaults: { url: "", heading: "" },
    fields: [
      { key: "url", label: "YouTube or Vimeo link", kind: "url" },
      { key: "heading", label: "Heading (optional)", kind: "text" },
    ],
  },
  {
    type: "map",
    label: "Map",
    group: "Custom",
    defaults: { address: "Eiffel Tower, Paris", height: 360 },
    fields: [
      { key: "address", label: "Address", kind: "text" },
      { key: "height", label: "Height (px)", kind: "number", min: 200, max: 720, step: 20 },
    ],
  },
  {
    type: "contactForm",
    label: "Contact Form",
    group: "Custom",
    defaults: { heading: "Get in touch", text: "We usually reply within one business day.", buttonLabel: "Send message" },
    style: { width: "narrow" },
    fields: [
      { key: "heading", label: "Heading", kind: "text" },
      { key: "text", label: "Text", kind: "textarea" },
      { key: "buttonLabel", label: "Button label", kind: "text" },
    ],
  },
  {
    type: "html",
    label: "HTML",
    group: "Custom",
    defaults: { code: "<p style=\"text-align:center\">Custom HTML goes here</p>" },
    fields: [
      {
        key: "code",
        label: "HTML",
        kind: "textarea",
        help: "Added to the page as-is. Scripts don't run in the editor preview.",
      },
    ],
  },
  {
    type: "gallery",
    label: "Gallery",
    group: "Basic",
    defaults: {
      heading: "",
      layout: "grid",
      columns: 3,
      ratio: "square",
      items: [{ src: "", alt: "", link: "" }, { src: "", alt: "", link: "" }, { src: "", alt: "", link: "" }],
    },
    fields: [
      { key: "heading", label: "Heading (optional)", kind: "text" },
      {
        key: "layout",
        label: "Layout",
        kind: "select",
        options: [
          { value: "grid", label: "Grid" },
          { value: "carousel", label: "Carousel (swipe)" },
        ],
      },
      { key: "columns", label: "Images per row", kind: "number", min: 2, max: 6 },
      { key: "ratio", label: "Image shape", kind: "select", options: RATIO_OPTIONS },
      {
        key: "items",
        label: "Images",
        kind: "list",
        itemLabel: "Image",
        newItem: { src: "", alt: "", link: "" },
        itemFields: [
          { key: "src", label: "Image", kind: "image" },
          { key: "alt", label: "Alt text", kind: "text", help: "Describe the image for screen readers and search engines." },
          { key: "link", label: "Link (optional)", kind: "url" },
        ],
      },
    ],
  },
  {
    type: "columns",
    label: "Columns",
    group: "Basic",
    defaults: {
      heading: "Why you'll love it",
      ratio: "landscape",
      items: [
        { image: "", title: "Thoughtfully made", text: "Say what makes this special.", linkLabel: "", link: "" },
        { image: "", title: "Built to last", text: "Add a detail your customers care about.", linkLabel: "", link: "" },
        { image: "", title: "Easy to love", text: "Keep each column short and specific.", linkLabel: "", link: "" },
      ],
    },
    style: { align: "center" },
    fields: [
      { key: "heading", label: "Heading (optional)", kind: "text" },
      { key: "ratio", label: "Image shape", kind: "select", options: RATIO_OPTIONS },
      {
        key: "items",
        label: "Columns",
        kind: "list",
        itemLabel: "Column",
        newItem: { image: "", title: "New column", text: "", linkLabel: "", link: "" },
        itemFields: [
          { key: "image", label: "Image (optional)", kind: "image" },
          { key: "title", label: "Title", kind: "text" },
          { key: "text", label: "Text", kind: "textarea" },
          { key: "linkLabel", label: "Link label (optional)", kind: "text" },
          { key: "link", label: "Link", kind: "url" },
        ],
      },
    ],
  },
  {
    type: "logos",
    label: "Logo list",
    group: "Marketing",
    defaults: {
      heading: "As featured in",
      height: 40,
      grayscale: "yes",
      items: [{ src: "", alt: "", link: "" }, { src: "", alt: "", link: "" }, { src: "", alt: "", link: "" }, { src: "", alt: "", link: "" }],
    },
    style: { align: "center", padY: 32 },
    fields: [
      { key: "heading", label: "Heading (optional)", kind: "text" },
      { key: "height", label: "Logo height (px)", kind: "number", min: 20, max: 96, step: 4 },
      {
        key: "grayscale",
        label: "Colors",
        kind: "select",
        options: [
          { value: "yes", label: "Grayscale" },
          { value: "no", label: "Original" },
        ],
      },
      {
        key: "items",
        label: "Logos",
        kind: "list",
        itemLabel: "Logo",
        newItem: { src: "", alt: "", link: "" },
        itemFields: [
          { key: "src", label: "Logo", kind: "image" },
          { key: "alt", label: "Name", kind: "text", help: "Read out by screen readers, e.g. the publication's name." },
          { key: "link", label: "Link (optional)", kind: "url" },
        ],
      },
    ],
  },
  {
    type: "countdown",
    label: "Countdown",
    group: "Marketing",
    defaults: {
      heading: "The sale ends soon",
      text: "",
      endsAt: { at: "", tz: "" },
      buttonLabel: "Shop the sale",
      buttonLink: "/collections/all",
    },
    style: { align: "center", bg: "#fff1ed" },
    fields: [
      {
        key: "endsAt",
        label: "Ends at",
        kind: "datetime",
        help: "Use the real end of your offer. When it's reached, the countdown disappears from your store.",
      },
      { key: "heading", label: "Heading", kind: "text" },
      { key: "text", label: "Text", kind: "textarea" },
      { key: "buttonLabel", label: "Button label", kind: "text" },
      { key: "buttonLink", label: "Button link", kind: "url" },
    ],
  },
];

export const BLOCK_MAP = Object.fromEntries(BLOCKS.map((b) => [b.type, b])) as Record<BlockType, BlockDef>;

export const GROUPS: BlockDef["group"][] = ["Basic", "Store", "Engagement", "Marketing", "Custom"];

export const DEFAULT_STYLE: BlockStyle = {
  bg: "#ffffff",
  color: "#25272d",
  align: "left",
  padY: 48,
  width: "normal",
  hidden: false,
};

export const DEFAULT_ACCENT = "#e94d59";

let counter = 0;
export function newId(): string {
  counter += 1;
  const rand = Math.random().toString(36).slice(2, 8);
  return `b${Date.now().toString(36)}${counter.toString(36)}${rand}`;
}

export function createBlock(type: BlockType, overrides: Props = {}): Block {
  const def = BLOCK_MAP[type];
  return {
    id: newId(),
    type,
    props: structuredClone({ ...def.defaults, ...overrides }),
    style: { ...DEFAULT_STYLE, ...def.style },
  };
}

// ---------- Sample testimonials ----------

/** Sample quotes shipped by this and earlier versions; drafts made from old templates still contain them. */
const SAMPLE_QUOTES = new Set(
  [
    SAMPLE_QUOTE,
    "Beautiful quality and it arrived so fast. I'm already planning my next order!",
    "The nicest packaging I've ever received. It felt like opening a gift.",
    "Customer service went above and beyond. Highly recommend.",
    "A lovely review.",
  ].map((q) => q.toLowerCase()),
);

/**
 * The first testimonial that is still sample text, or null. Pages with sample reviews must not
 * go live: shoppers would read invented reviews as real ones.
 */
export function findSampleTestimonial(doc: PageDoc): { blockId: string; quote: string } | null {
  for (const block of doc.blocks) {
    if (block.type !== "testimonials") continue;
    for (const item of asItems(block.props.items)) {
      const quote = str(item.quote).trim();
      if (SAMPLE_QUOTES.has(quote.toLowerCase())) return { blockId: block.id, quote };
    }
  }
  return null;
}

export const SAMPLE_TESTIMONIAL_MESSAGE =
  "Replace the sample testimonials with real reviews from your customers (or remove the Testimonials section) before publishing.";

export function cloneBlock(block: Block): Block {
  return { ...structuredClone(block), id: newId() };
}

/** Parse stored JSON into a PageDoc, filling in anything missing so old pages keep working. */
export function parseDoc(json: string | null | undefined): PageDoc {
  let raw: unknown;
  try {
    raw = json ? JSON.parse(json) : null;
  } catch {
    raw = null;
  }
  const obj = (raw && typeof raw === "object" ? raw : {}) as Partial<PageDoc>;
  const blocks = Array.isArray(obj.blocks) ? obj.blocks : [];
  return {
    version: 1,
    accent: isHexColor(obj.accent) ? obj.accent : DEFAULT_ACCENT,
    seoTitle: str(obj.seoTitle),
    seoDescription: str(obj.seoDescription),
    fullWidth: obj.fullWidth !== false, // on unless turned off, including pages saved before the setting existed
    blocks: blocks
      .filter((b): b is Block => !!b && typeof b === "object" && (b as Block).type in BLOCK_MAP)
      .map((b) => ({
        id: typeof b.id === "string" && b.id ? b.id : newId(),
        type: b.type,
        props: { ...BLOCK_MAP[b.type].defaults, ...(b.props || {}) },
        style: { ...DEFAULT_STYLE, ...BLOCK_MAP[b.type].style, ...(b.style || {}) },
      })),
  };
}

export function newDoc(blocks: Block[] = []): PageDoc {
  return { version: 1, accent: DEFAULT_ACCENT, seoTitle: "", seoDescription: "", fullWidth: true, blocks };
}

/** Turn a title into a URL handle the way Shopify does (lowercase, dashes). */
export function toHandle(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function isHexColor(v: unknown): v is string {
  return typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
}

/** Product and collection GIDs a page depends on. */
export function collectRefs(doc: PageDoc): { productIds: string[]; collectionIds: string[] } {
  const productIds = new Set<string>();
  const collectionIds = new Set<string>();
  for (const b of doc.blocks) {
    if (b.type === "products") {
      for (const id of asStringArray(b.props.productIds)) productIds.add(id);
    } else if (b.type === "collection" && typeof b.props.collectionId === "string" && b.props.collectionId) {
      collectionIds.add(b.props.collectionId);
    }
  }
  return { productIds: [...productIds], collectionIds: [...collectionIds] };
}

export function asStringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

export function asItems(v: unknown): Props[] {
  return Array.isArray(v) ? v.filter((x): x is Props => !!x && typeof x === "object") : [];
}

export interface DateTimeValue {
  /** ISO 8601 in UTC, or "" when not set. */
  at: string;
  /** IANA time zone the merchant picked the time in, used to show the date; "" means UTC. */
  tz: string;
}

export function asDateTime(v: unknown): DateTimeValue {
  const o = (v && typeof v === "object" ? v : {}) as Partial<DateTimeValue>;
  const at = typeof o.at === "string" && !Number.isNaN(Date.parse(o.at)) ? new Date(o.at).toISOString() : "";
  return { at, tz: typeof o.tz === "string" ? o.tz : "" };
}

/** A date `days` from now at 23:59 UTC, for template countdowns the merchant then adjusts. */
export function daysFromNow(days: number): DateTimeValue {
  const d = new Date(Date.now() + days * 86_400_000);
  d.setUTCHours(23, 59, 0, 0);
  return { at: d.toISOString(), tz: "" };
}

export function str(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : typeof v === "number" ? String(v) : fallback;
}

export function num(v: unknown, fallback: number): number {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

/** Turn a pasted YouTube/Vimeo link into an embeddable URL, or null if unsupported. */
export function videoEmbedUrl(url: string): string | null {
  const u = url.trim();
  const yt = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vimeo = u.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return null;
}

/** Only allow links that are safe to put in an href. */
export function safeHref(url: string): string {
  const u = url.trim();
  if (!u) return "#";
  if (/^(https?:|mailto:|tel:)/i.test(u) || u.startsWith("/") || u.startsWith("#")) return u;
  if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return "#"; // javascript:, data:, etc.
  return `https://${u}`;
}

export function safeImageSrc(url: string): string | null {
  const u = url.trim();
  return /^https:\/\//i.test(u) ? u : null;
}

// ---------- Templates ----------

export interface Template {
  id: string;
  name: string;
  description: string;
  title: string;
  build: () => Block[];
}

// Sample measurements for the Size guide template; merchants replace them.
const SIZE_TABLE = `<table style="width:100%;border-collapse:collapse;text-align:center;font-size:15px">
<thead><tr style="border-bottom:2px solid #25272d"><th style="padding:10px">Size</th><th style="padding:10px">Chest</th><th style="padding:10px">Waist</th><th style="padding:10px">Hips</th></tr></thead>
<tbody>
<tr style="border-bottom:1px solid #e8e9ed"><td style="padding:10px">S</td><td style="padding:10px">34–36</td><td style="padding:10px">28–30</td><td style="padding:10px">35–37</td></tr>
<tr style="border-bottom:1px solid #e8e9ed"><td style="padding:10px">M</td><td style="padding:10px">38–40</td><td style="padding:10px">32–34</td><td style="padding:10px">39–41</td></tr>
<tr style="border-bottom:1px solid #e8e9ed"><td style="padding:10px">L</td><td style="padding:10px">42–44</td><td style="padding:10px">36–38</td><td style="padding:10px">43–45</td></tr>
<tr><td style="padding:10px">XL</td><td style="padding:10px">46–48</td><td style="padding:10px">40–42</td><td style="padding:10px">47–49</td></tr>
</tbody></table>`;

export const TEMPLATES: Template[] = [
  {
    id: "blank",
    name: "Blank page",
    description: "Start from an empty canvas.",
    title: "Untitled page",
    build: () => [],
  },
  {
    id: "launch",
    name: "Product launch",
    description: "Hero, benefits, featured products and a newsletter sign-up.",
    title: "New arrivals",
    build: () => [
      createBlock("hero"),
      createBlock("benefits"),
      createBlock("products"),
      createBlock("testimonials"),
      createBlock("newsletter"),
    ],
  },
  {
    id: "about",
    name: "About us",
    description: "Tell your brand story with images and testimonials.",
    title: "About us",
    build: () => [
      createBlock("hero", {
        eyebrow: "OUR STORY",
        heading: "Small studio, big heart.",
        text: "We started in a spare room with one idea: make everyday things a little more beautiful.",
        buttonLabel: "Shop the collection",
        layout: "centered",
      }),
      createBlock("imageText"),
      createBlock("imageText", {
        heading: "Better for the planet",
        text: "We use recycled packaging and work with suppliers who share our values.",
        buttonLabel: "",
        imageSide: "right",
      }),
      createBlock("testimonials"),
    ],
  },
  {
    id: "faq",
    name: "FAQ & contact",
    description: "Answer common questions and let customers reach you.",
    title: "Help & FAQ",
    build: () => [
      createBlock("heading", { text: "How can we help?", level: "h1", size: "xl" }),
      createBlock("faq"),
      createBlock("contactForm"),
    ],
  },
  {
    id: "sale",
    name: "Sale landing page",
    description: "Promote a collection with a bold banner.",
    title: "Seasonal sale",
    build: () => {
      const hero = createBlock("hero", {
        eyebrow: "LIMITED TIME",
        heading: "Up to 40% off favourites",
        text: "Our biggest sale of the season — while stocks last.",
        buttonLabel: "Shop the sale",
        layout: "centered",
      });
      hero.style = { ...hero.style, bg: "#25272d", color: "#ffffff", align: "center" };
      return [
        hero,
        createBlock("countdown", { endsAt: daysFromNow(7) }),
        createBlock("collection", { heading: "", limit: 8 }),
        createBlock("benefits"),
      ];
    },
  },
  {
    id: "comingSoon",
    name: "Coming soon",
    description: "Build excitement for a launch and collect sign-ups.",
    title: "Coming soon",
    build: () => {
      const hero = createBlock("hero", {
        eyebrow: "COMING SOON",
        heading: "Something new is on its way.",
        text: "Be the first to know when it lands.",
        buttonLabel: "",
        layout: "centered",
      });
      hero.style = { ...hero.style, align: "center", padY: 80 };
      return [
        hero,
        createBlock("countdown", { heading: "Launching in", buttonLabel: "", endsAt: daysFromNow(14) }),
        createBlock("newsletter", { heading: "Get early access", buttonLabel: "Notify me" }),
      ];
    },
  },
  {
    id: "lookbook",
    name: "Lookbook",
    description: "Show off a collection with a big image gallery.",
    title: "Lookbook",
    build: () => [
      createBlock("hero", {
        eyebrow: "THE LOOKBOOK",
        heading: "Styled for the season.",
        text: "A closer look at the pieces we're loving right now.",
        buttonLabel: "Shop the look",
        layout: "centered",
      }),
      createBlock("gallery", {
        columns: 3,
        ratio: "portrait",
        items: Array.from({ length: 6 }, () => ({ src: "", alt: "", link: "" })),
      }),
      createBlock("imageText", { heading: "Behind the shoot", buttonLabel: "" }),
      createBlock("products", { heading: "Shop the look", text: "" }),
    ],
  },
  {
    id: "spotlight",
    name: "Product spotlight",
    description: "One product, its best features and answers to common questions.",
    title: "Product spotlight",
    build: () => [
      createBlock("hero", {
        eyebrow: "MEET THE NEW",
        heading: "The one you've been waiting for.",
        text: "Describe the product in a sentence that makes people want it.",
        buttonLabel: "Buy now",
      }),
      createBlock("columns"),
      createBlock("gallery", { layout: "carousel", columns: 3, ratio: "landscape", heading: "Take a closer look" }),
      createBlock("products", { heading: "Get yours", text: "" }),
      createBlock("faq"),
    ],
  },
  {
    id: "contact",
    name: "Contact us",
    description: "Ways to reach you, a contact form and a map.",
    title: "Contact us",
    build: () => [
      createBlock("heading", { text: "Contact us", level: "h1", size: "xl" }),
      createBlock("columns", {
        heading: "",
        items: [
          { image: "", title: "Email", text: "hello@yourstore.com", linkLabel: "", link: "" },
          { image: "", title: "Phone", text: "Your phone number", linkLabel: "", link: "" },
          { image: "", title: "Visit", text: "Your street address", linkLabel: "", link: "" },
        ],
      }),
      createBlock("contactForm", { heading: "Send us a message" }),
      createBlock("map", { address: "" }),
    ],
  },
  {
    id: "sizeGuide",
    name: "Size guide",
    description: "A measurement table and fit tips.",
    title: "Size guide",
    build: () => [
      createBlock("heading", { text: "Size guide", level: "h1", size: "xl" }),
      createBlock("text", { text: "Measurements are in inches. If you're between sizes, we recommend sizing up." }),
      createBlock("html", { code: SIZE_TABLE }),
      createBlock("faq", {
        heading: "Fit questions",
        items: [
          { q: "How do I measure myself?", a: "Use a soft tape measure and keep it level and snug, but not tight." },
          { q: "What if it doesn't fit?", a: "Explain your exchange policy here." },
        ],
      }),
    ],
  },
  {
    id: "giftGuide",
    name: "Gift guide",
    description: "Curated gift ideas grouped by price or person.",
    title: "Gift guide",
    build: () => {
      const hero = createBlock("hero", {
        eyebrow: "GIFT GUIDE",
        heading: "Gifts they'll actually love.",
        text: "Handpicked ideas for everyone on your list.",
        buttonLabel: "Start shopping",
        layout: "centered",
      });
      hero.style = { ...hero.style, align: "center" };
      return [
        hero,
        createBlock("columns", {
          heading: "Shop by budget",
          items: [
            { image: "", title: "Under $25", text: "Little things, big smiles.", linkLabel: "Shop", link: "/collections/all" },
            { image: "", title: "Under $50", text: "Thoughtful and easy to love.", linkLabel: "Shop", link: "/collections/all" },
            { image: "", title: "Splurge", text: "For someone special.", linkLabel: "Shop", link: "/collections/all" },
          ],
        }),
        createBlock("collection", { heading: "", limit: 8 }),
        createBlock("newsletter", { heading: "Never miss a gift idea" }),
      ];
    },
  },
];

