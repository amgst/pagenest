// Store-wide styles shared by every PageNest page: color schemes, fonts and buttons.
// Pure data + helpers, like schema.ts. Stored per shop (ShopSettings), edited in the Global styles dialog.
import { FONT_MAP, isHexColor, type BlockStyle } from "./schema";

export interface ColorScheme {
  /** "scheme-1" … "scheme-6"; sections refer to schemes by id (BlockStyle.scheme). */
  id: string;
  bg: string;
  text: string;
  button: string;
  buttonText: string;
}

export type ButtonCase = "none" | "uppercase";

export interface GlobalStyles {
  schemes: ColorScheme[];
  /** FONTS ids; "" keeps the theme's font. A page's own font, when set, wins. */
  headingFont: string;
  bodyFont: string;
  /** 0 keeps the default weight. */
  headingWeight: number;
  /** Corner radius of buttons in px; PILL for fully rounded. */
  buttonRadius: number;
  buttonCase: ButtonCase;
}

export const PILL = 999;
export const HEADING_WEIGHTS = [0, 400, 500, 600, 700, 800];

export const DEFAULT_SCHEMES: ColorScheme[] = [
  { id: "scheme-1", bg: "#ffffff", text: "#25272d", button: "#e94d59", buttonText: "#ffffff" },
  { id: "scheme-2", bg: "#f7f7f8", text: "#25272d", button: "#25272d", buttonText: "#ffffff" },
  { id: "scheme-3", bg: "#fff1ed", text: "#25272d", button: "#e94d59", buttonText: "#ffffff" },
  { id: "scheme-4", bg: "#f4eee6", text: "#2b2620", button: "#2b2620", buttonText: "#ffffff" },
  { id: "scheme-5", bg: "#1d1e22", text: "#ffffff", button: "#e94d59", buttonText: "#ffffff" },
  { id: "scheme-6", bg: "#3b4fc4", text: "#ffffff", button: "#ffffff", buttonText: "#3b4fc4" },
];

export const DEFAULT_GLOBAL_STYLES: GlobalStyles = {
  schemes: DEFAULT_SCHEMES,
  headingFont: "",
  bodyFont: "",
  headingWeight: 0,
  buttonRadius: PILL,
  buttonCase: "none",
};

export const schemeName = (id: string) => `Scheme ${id.replace("scheme-", "")}`;

/** Validate stored or submitted styles; anything missing or invalid falls back to the defaults. */
export function parseGlobalStyles(raw: unknown): GlobalStyles {
  let o: Record<string, unknown> = {};
  try {
    const v = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (v && typeof v === "object") o = v as Record<string, unknown>;
  } catch {
    // corrupt JSON: defaults
  }
  const d = DEFAULT_GLOBAL_STYLES;
  const stored = Array.isArray(o.schemes) ? (o.schemes as Record<string, unknown>[]) : [];
  const color = (v: unknown, fallback: string) => (isHexColor(v) ? v.toLowerCase() : fallback);
  const schemes = DEFAULT_SCHEMES.map((def) => {
    const s = stored.find((x) => x && x.id === def.id) ?? {};
    return {
      id: def.id,
      bg: color(s.bg, def.bg),
      text: color(s.text, def.text),
      button: color(s.button, def.button),
      buttonText: color(s.buttonText, def.buttonText),
    };
  });
  const font = (v: unknown) => (typeof v === "string" && v in FONT_MAP ? v : "");
  const radius = Number(o.buttonRadius);
  return {
    schemes,
    headingFont: font(o.headingFont),
    bodyFont: font(o.bodyFont),
    headingWeight: HEADING_WEIGHTS.includes(o.headingWeight as number) ? (o.headingWeight as number) : d.headingWeight,
    buttonRadius: Number.isFinite(radius) ? Math.min(PILL, Math.max(0, Math.round(radius))) : d.buttonRadius,
    buttonCase: o.buttonCase === "uppercase" ? "uppercase" : "none",
  };
}

/** The scheme a section uses, or null when it sets its own colors. */
export function schemeOf(style: Pick<BlockStyle, "scheme">, styles: GlobalStyles): ColorScheme | null {
  return (style.scheme && styles.schemes.find((s) => s.id === style.scheme)) || null;
}
