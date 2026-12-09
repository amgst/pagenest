// The page model shared by the editor (browser) and the publisher (server).
// Pure data + helpers: no React, no server imports.

export type Align = "left" | "center" | "right";
export type Width = "narrow" | "normal" | "full";

export type Device = "desktop" | "tablet" | "mobile";
export const DEVICE_IDS: Device[] = ["desktop", "tablet", "mobile"];

/** Style values that can differ per device. Tablet and mobile inherit from the size above them. */
export interface ResponsiveStyle {
  align: Align;
  padTop: number;
  padBottom: number;
  /** Space between the content and the left/right edges. */
  padX: number;
  marginTop: number;
  marginBottom: number;
  /** Main heading size in px; 0 keeps the section's own size. */
  headingSize: number;
  /** Body text size in px; 0 keeps the default. */
  textSize: number;
}

export const RESPONSIVE_KEYS: (keyof ResponsiveStyle)[] = [
  "align",
  "padTop",
  "padBottom",
  "padX",
  "marginTop",
  "marginBottom",
  "headingSize",
  "textSize",
];

export type Shadow = "none" | "soft" | "medium" | "strong";
export type BgType = "color" | "gradient" | "image";

export interface BlockStyle extends ResponsiveStyle {
  /**
   * A color scheme from Global styles ("scheme-1" … "scheme-6"): its background, text and button colors
   * replace bg, color and the page accent. "" uses the section's own colors.
   */
  scheme: string;
  bgType: BgType;
  bg: string;
  /** Second gradient color. */
  bg2: string;
  gradientAngle: number;
  bgImage: string;
  /** Color laid over a background image so text stays readable. */
  overlay: string;
  /** 0–100. */
  overlayOpacity: number;
  color: string;
  /** Font ids from FONTS; "" inherits (the page font, then the theme's). */
  headingFont: string;
  bodyFont: string;
  /** 0 keeps the default weight. */
  headingWeight: number;
  borderWidth: number;
  borderColor: string;
  radius: number;
  shadow: Shadow;
  width: Width;
  /** Hidden everywhere on the storefront. */
  hidden: boolean;
  hideDesktop: boolean;
  hideTablet: boolean;
  hideMobile: boolean;
  /** HTML id, so menus and buttons can link to #anchor. */
  anchor: string;
  tablet: Partial<ResponsiveStyle>;
  mobile: Partial<ResponsiveStyle>;
}

/** What block definitions may set: any style, plus `padY` as shorthand for equal top and bottom padding. */
export type StylePreset = Partial<BlockStyle> & { padY?: number };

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
  /** Page-wide fonts (FONTS ids); sections can override them. "" keeps the theme's. */
  headingFont: string;
  bodyFont: string;
  /**
   * Hide the theme's own header, footer and page title on this page, for pages that bring their own
   * Header and Footer sections (like Elementor's "Canvas" layout). Done with CSS on the published page.
   */
  hideThemeHeader: boolean;
  hideThemeFooter: boolean;
  hideThemeTitle: boolean;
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
  | "countdown"
  | "header"
  | "footer";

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
  group: "Basic" | "Store" | "Engagement" | "Marketing" | "Header & footer" | "Custom";
  defaults: Props;
  style?: StylePreset;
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
  {
    type: "header",
    label: "Header",
    group: "Header & footer",
    defaults: {
      logo: "",
      logoText: "Your store",
      logoHeight: 36,
      layout: "left",
      links: [
        { label: "Home", link: "/" },
        { label: "Shop", link: "/collections/all" },
        { label: "About", link: "/pages/about" },
        { label: "Contact", link: "/pages/contact" },
      ],
      search: "yes",
      account: "yes",
      cart: "yes",
      buttonLabel: "",
      buttonLink: "/collections/all",
      sticky: "no",
    },
    style: { padY: 14, shadow: "soft" },
    fields: [
      { key: "logo", label: "Logo (optional)", kind: "image", help: "Without a logo, your store name is shown as text." },
      { key: "logoText", label: "Store name", kind: "text" },
      { key: "logoHeight", label: "Logo height (px)", kind: "number", min: 20, max: 96, step: 2 },
      {
        key: "layout",
        label: "Layout",
        kind: "select",
        options: [
          { value: "left", label: "Logo left, menu right" },
          { value: "center", label: "Logo left, menu centered" },
          { value: "stacked", label: "Logo centered, menu below" },
        ],
      },
      {
        key: "links",
        label: "Menu",
        kind: "list",
        itemLabel: "Link",
        newItem: { label: "New link", link: "/" },
        itemFields: [
          { key: "label", label: "Label", kind: "text" },
          { key: "link", label: "Link", kind: "url" },
        ],
      },
      { key: "search", label: "Search icon", kind: "select", options: yesNo },
      { key: "account", label: "Account icon", kind: "select", options: yesNo },
      { key: "cart", label: "Cart icon", kind: "select", options: yesNo },
      { key: "buttonLabel", label: "Button label (optional)", kind: "text" },
      { key: "buttonLink", label: "Button link", kind: "url" },
      {
        key: "sticky",
        label: "When scrolling",
        kind: "select",
        options: [
          { value: "no", label: "Scrolls away" },
          { value: "yes", label: "Stays at the top" },
        ],
      },
    ],
  },
  {
    type: "footer",
    label: "Footer",
    group: "Header & footer",
    defaults: {
      logo: "",
      logoText: "Your store",
      text: "Thoughtfully made goods, shipped with care.",
      columns: [
        { title: "Shop", links: "All products | /collections/all\nSearch | /search" },
        {
          title: "Help",
          links: "Contact us | /pages/contact\nShipping | /policies/shipping-policy\nReturns & refunds | /policies/refund-policy",
        },
        { title: "Legal", links: "Privacy policy | /policies/privacy-policy\nTerms of service | /policies/terms-of-service" },
      ],
      instagram: "",
      facebook: "",
      tiktok: "",
      youtube: "",
      x: "",
      pinterest: "",
      copyright: "© {year} Your store. All rights reserved.",
    },
    style: { padTop: 56, padBottom: 28, bg: "#151515", color: "#f4f4f4" },
    fields: [
      { key: "logo", label: "Logo (optional)", kind: "image", help: "Without a logo, your store name is shown as text." },
      { key: "logoText", label: "Store name", kind: "text" },
      { key: "text", label: "About text", kind: "textarea" },
      {
        key: "columns",
        label: "Link columns",
        kind: "list",
        itemLabel: "Column",
        newItem: { title: "New column", links: "" },
        itemFields: [
          { key: "title", label: "Title", kind: "text" },
          {
            key: "links",
            label: "Links",
            kind: "textarea",
            help: "One per line, as Label | link. For example: Shipping | /policies/shipping-policy",
          },
        ],
      },
      { key: "instagram", label: "Instagram URL", kind: "url" },
      { key: "facebook", label: "Facebook URL", kind: "url" },
      { key: "tiktok", label: "TikTok URL", kind: "url" },
      { key: "youtube", label: "YouTube URL", kind: "url" },
      { key: "x", label: "X (Twitter) URL", kind: "url" },
      { key: "pinterest", label: "Pinterest URL", kind: "url" },
      { key: "copyright", label: "Copyright line", kind: "text", help: "{year} becomes the current year when you publish." },
    ],
  },
];

export const BLOCK_MAP = Object.fromEntries(BLOCKS.map((b) => [b.type, b])) as Record<BlockType, BlockDef>;

export const GROUPS: BlockDef["group"][] = ["Basic", "Store", "Engagement", "Marketing", "Header & footer", "Custom"];

export const DEFAULT_STYLE: BlockStyle = {
  align: "left",
  padTop: 48,
  padBottom: 48,
  padX: 20,
  marginTop: 0,
  marginBottom: 0,
  headingSize: 0,
  textSize: 0,
  scheme: "",
  bgType: "color",
  bg: "#ffffff",
  bg2: "#fff1ed",
  gradientAngle: 135,
  bgImage: "",
  overlay: "#000000",
  overlayOpacity: 35,
  color: "#25272d",
  headingFont: "",
  bodyFont: "",
  headingWeight: 0,
  borderWidth: 0,
  borderColor: "#e8e9ed",
  radius: 0,
  shadow: "none",
  width: "normal",
  hidden: false,
  hideDesktop: false,
  hideTablet: false,
  hideMobile: false,
  anchor: "",
  tablet: {},
  mobile: {},
};

/** Fonts offered in the editor. `css` is the font-family value; `google` names a Google Fonts family to load. */
export const FONTS: { id: string; label: string; css: string; google?: string }[] = [
  { id: "", label: "Theme font", css: "" },
  { id: "system", label: "System sans-serif", css: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
  { id: "georgia", label: "Georgia (serif)", css: "Georgia, 'Times New Roman', serif" },
  { id: "inter", label: "Inter", css: "'Inter', sans-serif", google: "Inter:wght@400;500;600;700;800" },
  { id: "dm-sans", label: "DM Sans", css: "'DM Sans', sans-serif", google: "DM+Sans:wght@400;500;600;700;800" },
  { id: "poppins", label: "Poppins", css: "'Poppins', sans-serif", google: "Poppins:wght@400;500;600;700;800" },
  { id: "montserrat", label: "Montserrat", css: "'Montserrat', sans-serif", google: "Montserrat:wght@400;500;600;700;800" },
  { id: "lato", label: "Lato", css: "'Lato', sans-serif", google: "Lato:wght@400;700;900" },
  { id: "space-grotesk", label: "Space Grotesk", css: "'Space Grotesk', sans-serif", google: "Space+Grotesk:wght@400;500;600;700" },
  { id: "playfair", label: "Playfair Display", css: "'Playfair Display', serif", google: "Playfair+Display:wght@400;600;700;800" },
  { id: "lora", label: "Lora", css: "'Lora', serif", google: "Lora:wght@400;600;700" },
  { id: "dm-serif", label: "DM Serif Display", css: "'DM Serif Display', serif", google: "DM+Serif+Display" },
  { id: "oswald", label: "Oswald", css: "'Oswald', sans-serif", google: "Oswald:wght@400;500;600;700" },
];

export const FONT_MAP = Object.fromEntries(FONTS.map((f) => [f.id, f]));

const ALIGNS: Align[] = ["left", "center", "right"];
const WIDTH_VALUES: Width[] = ["narrow", "normal", "full"];
const SHADOWS: Shadow[] = ["none", "soft", "medium", "strong"];
const BG_TYPES: BgType[] = ["color", "gradient", "image"];

function clampNum(v: unknown, fallback: number, min: number, max: number): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
}

const pick = <T extends string>(v: unknown, options: T[], fallback: T): T =>
  options.includes(v as T) ? (v as T) : fallback;

/** Only the responsive keys, each validated; anything unset is left out so it inherits. */
function cleanResponsive(raw: unknown): Partial<ResponsiveStyle> {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: Partial<ResponsiveStyle> = {};
  if (o.align !== undefined) out.align = pick(o.align, ALIGNS, "left");
  for (const k of ["padTop", "padBottom", "padX", "marginTop", "marginBottom"] as const) {
    if (o[k] !== undefined && o[k] !== null && o[k] !== "") out[k] = clampNum(o[k], 0, -200, 400);
  }
  for (const k of ["headingSize", "textSize"] as const) {
    if (o[k] !== undefined && o[k] !== null && o[k] !== "") out[k] = clampNum(o[k], 0, 0, 160);
  }
  return out;
}

/**
 * Fill in and validate a block's style, upgrading older pages: `padY` became padTop/padBottom,
 * and full-width sections used to have no side padding.
 */
export function normalizeStyle(raw: unknown, preset: StylePreset = {}): BlockStyle {
  const legacy = { ...preset, ...((raw && typeof raw === "object" ? raw : {}) as StylePreset) };
  const merged: Record<string, unknown> = { ...DEFAULT_STYLE, ...legacy };
  if (typeof legacy.padY === "number") {
    if (legacy.padTop === undefined) merged.padTop = legacy.padY;
    if (legacy.padBottom === undefined) merged.padBottom = legacy.padY;
  }
  if (legacy.width === "full" && legacy.padX === undefined) merged.padX = 0;
  const d = DEFAULT_STYLE;
  const color = (v: unknown, fallback: string) => (isHexColor(v) ? v.toLowerCase() : fallback);
  return {
    align: pick(merged.align, ALIGNS, d.align),
    padTop: clampNum(merged.padTop, d.padTop, 0, 400),
    padBottom: clampNum(merged.padBottom, d.padBottom, 0, 400),
    padX: clampNum(merged.padX, d.padX, 0, 200),
    marginTop: clampNum(merged.marginTop, 0, -200, 400),
    marginBottom: clampNum(merged.marginBottom, 0, -200, 400),
    headingSize: clampNum(merged.headingSize, 0, 0, 160),
    textSize: clampNum(merged.textSize, 0, 0, 160),
    scheme: typeof merged.scheme === "string" && /^scheme-[1-6]$/.test(merged.scheme) ? merged.scheme : "",
    bgType: pick(merged.bgType, BG_TYPES, d.bgType),
    bg: color(merged.bg, d.bg),
    bg2: color(merged.bg2, d.bg2),
    gradientAngle: clampNum(merged.gradientAngle, d.gradientAngle, 0, 360),
    bgImage: typeof merged.bgImage === "string" ? merged.bgImage : "",
    overlay: color(merged.overlay, d.overlay),
    overlayOpacity: clampNum(merged.overlayOpacity, d.overlayOpacity, 0, 100),
    color: color(merged.color, d.color),
    headingFont: typeof merged.headingFont === "string" && merged.headingFont in FONT_MAP ? merged.headingFont : "",
    bodyFont: typeof merged.bodyFont === "string" && merged.bodyFont in FONT_MAP ? merged.bodyFont : "",
    headingWeight: [0, 400, 500, 600, 700, 800].includes(merged.headingWeight as number) ? (merged.headingWeight as number) : 0,
    borderWidth: clampNum(merged.borderWidth, 0, 0, 20),
    borderColor: color(merged.borderColor, d.borderColor),
    radius: clampNum(merged.radius, 0, 0, 80),
    shadow: pick(merged.shadow, SHADOWS, d.shadow),
    width: pick(merged.width, WIDTH_VALUES, d.width),
    hidden: merged.hidden === true,
    hideDesktop: merged.hideDesktop === true,
    hideTablet: merged.hideTablet === true,
    hideMobile: merged.hideMobile === true,
    anchor: toAnchor(merged.anchor),
    tablet: cleanResponsive(merged.tablet),
    mobile: cleanResponsive(merged.mobile),
  };
}

/** Letters, digits, dashes and underscores only, so it is a valid id and #link. */
export function toAnchor(v: unknown): string {
  return typeof v === "string"
    ? v
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 60)
    : "";
}

/** The value a responsive style has on `device`: its own override, else the next larger size's. */
export function resolveResponsive<K extends keyof ResponsiveStyle>(s: BlockStyle, key: K, device: Device): ResponsiveStyle[K] {
  if (device === "mobile" && s.mobile[key] !== undefined) return s.mobile[key] as ResponsiveStyle[K];
  if (device !== "desktop" && s.tablet[key] !== undefined) return s.tablet[key] as ResponsiveStyle[K];
  return s[key];
}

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
    style: normalizeStyle({}, def.style),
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
    headingFont: typeof obj.headingFont === "string" && obj.headingFont in FONT_MAP ? obj.headingFont : "",
    bodyFont: typeof obj.bodyFont === "string" && obj.bodyFont in FONT_MAP ? obj.bodyFont : "",
    hideThemeHeader: obj.hideThemeHeader === true,
    hideThemeFooter: obj.hideThemeFooter === true,
    hideThemeTitle: obj.hideThemeTitle === true,
    blocks: blocks
      .filter((b): b is Block => !!b && typeof b === "object" && (b as Block).type in BLOCK_MAP)
      .map((b) => ({
        id: typeof b.id === "string" && b.id ? b.id : newId(),
        type: b.type,
        props: { ...BLOCK_MAP[b.type].defaults, ...(b.props || {}) },
        style: normalizeStyle(b.style, BLOCK_MAP[b.type].style),
      })),
  };
}

export function newDoc(blocks: Block[] = []): PageDoc {
  return {
    version: 1,
    accent: DEFAULT_ACCENT,
    seoTitle: "",
    seoDescription: "",
    fullWidth: true,
    headingFont: "",
    bodyFont: "",
    hideThemeHeader: false,
    hideThemeFooter: false,
    hideThemeTitle: false,
    blocks,
  };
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

/**
 * Set a text prop by path: "heading", or "items.2.title" for a field of a list item.
 * Returns `props` unchanged if the path doesn't point at an existing place.
 */
export function setPropPath(props: Props, path: string, value: string): Props {
  const [head, index, key, ...extra] = path.split(".");
  if (!head || extra.length) return props;
  if (index === undefined) return { ...props, [head]: value };
  const list = asItems(props[head]);
  const i = Number(index);
  if (!key || !Number.isInteger(i) || !list[i]) return props;
  return { ...props, [head]: list.map((it, j) => (j === i ? { ...it, [key]: value } : it)) };
}

/**
 * Links typed one per line, as "Label | link". A line without "|" that ends in a link
 * ("Shipping /policies/shipping-policy") is split at the last space; any other line is a label without a link.
 */
export function parseLinkLines(text: string): { label: string; link: string }[] {
  const out: { label: string; link: string }[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const piped = line.match(/^(.*?)\s*\|\s*(.*)$/);
    const spaced = piped ? null : line.match(/^(.*\S)\s+((?:https?:\/\/|\/|mailto:|tel:)\S*)$/i);
    const m = piped ?? spaced;
    const label = (m ? m[1] : line).trim();
    const link = (m ? m[2] : "").trim();
    if (label) out.push({ label, link });
    else if (link) out.push({ label: link, link });
  }
  return out;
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
      hero.style = { ...hero.style, align: "center", padTop: 80, padBottom: 80 };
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

