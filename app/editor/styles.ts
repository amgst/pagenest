// Builds the per-page stylesheet: the parts of a design that inline styles can't express
// (different values per device, hiding per device, fonts applied to every element inside a section).
//
// Base (desktop) layout values stay inline on each section, so a page still looks right if a theme or
// Shopify's page editor strips the <style> tag. The stylesheet only adds to them, with !important
// where it has to beat those inline values.
//
// Every value written here comes from normalizeStyle()/parseDoc(): numbers, fixed options, font ids
// from FONTS and sanitised ids. Nothing a merchant types reaches the CSS as free text.
import {
  FONT_MAP,
  isHexColor,
  safeImageSrc,
  type Block,
  type BlockStyle,
  type Device,
  type PageDoc,
  type ResponsiveStyle,
} from "./schema";
import { DEFAULT_GLOBAL_STYLES, PILL, type GlobalStyles } from "./globalStyles";

/** Widest screen that counts as tablet, and as mobile (px). */
export const BREAKPOINTS = { tablet: 1024, mobile: 767 } as const;

export const SHADOWS: Record<BlockStyle["shadow"], string> = {
  none: "",
  soft: "0 4px 14px rgba(0,0,0,.06)",
  medium: "0 10px 30px rgba(0,0,0,.1)",
  strong: "0 20px 50px rgba(0,0,0,.18)",
};

/** Class on a block's <section>; block ids are generated, but are filtered anyway. */
export function blockClass(id: string): string {
  return `pn-${id.replace(/[^a-zA-Z0-9_-]/g, "")}`;
}

function rgba(hex: string, opacityPct: number): string {
  if (!isHexColor(hex)) return `rgba(0,0,0,${opacityPct / 100})`;
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.round(opacityPct) / 100})`;
}

/** The CSS `background` for a section. */
export function sectionBackground(s: BlockStyle): string {
  if (s.bgType === "gradient") return `linear-gradient(${s.gradientAngle}deg, ${s.bg}, ${s.bg2})`;
  const img = s.bgType === "image" ? safeImageSrc(s.bgImage) : null;
  if (img) {
    const tint = rgba(s.overlay, s.overlayOpacity);
    return `linear-gradient(${tint}, ${tint}), url("${img.replace(/["\\\n]/g, "")}") center / cover no-repeat ${s.bg}`;
  }
  return s.bg;
}

const fontCss = (id: string) => (id && FONT_MAP[id]?.css) || "";

/** Declarations for one device's responsive values, grouped by the element they style. */
function responsiveRules(sel: string, v: Partial<ResponsiveStyle>): string[] {
  const section: string[] = [];
  const inner: string[] = [];
  if (v.align !== undefined) section.push(`text-align:${v.align}!important`);
  if (v.padTop !== undefined) section.push(`padding-top:${v.padTop}px!important`);
  if (v.padBottom !== undefined) section.push(`padding-bottom:${v.padBottom}px!important`);
  if (v.marginTop !== undefined) section.push(`margin-top:${v.marginTop}px!important`);
  if (v.marginBottom !== undefined) section.push(`margin-bottom:${v.marginBottom}px!important`);
  if (v.padX !== undefined) inner.push(`padding-left:${v.padX}px!important`, `padding-right:${v.padX}px!important`);
  const rules: string[] = [];
  if (section.length) rules.push(`${sel}{${section.join(";")}}`);
  if (inner.length) rules.push(`${sel}>.pn-in{${inner.join(";")}}`);
  if (v.headingSize) rules.push(`${sel} .pn-h{font-size:${v.headingSize}px!important}`);
  if (v.textSize) rules.push(`${sel} .pn-p{font-size:${v.textSize}px!important}`);
  return rules;
}

function fontRules(sel: string, heading: string, body: string, weight = 0): string[] {
  const rules: string[] = [];
  const b = fontCss(body);
  if (b) {
    rules.push(`${sel},${sel} :is(p,li,a,span,button,input,textarea,select,label,blockquote,figcaption,summary){font-family:${b}!important}`);
  }
  const h = fontCss(heading);
  if (h) rules.push(`${sel} :is(h1,h2,h3,h4){font-family:${h}!important}`);
  if (weight) rules.push(`${sel} :is(h1,h2,h3,h4){font-weight:${weight}!important}`);
  return rules;
}

// The theme's own header, footer and page title, as Shopify themes mark them: Online Store 2.0 themes put
// header and footer in section groups (shopify-section-group-*-group), older themes use fixed section ids.
// The title rule only matches a heading placed before the page content inside the theme's main area.
const THEME_HEADER =
  ".shopify-section-group-header-group,#shopify-section-header,#shopify-section-announcement-bar,#shopify-section-announcement";
const THEME_FOOTER = ".shopify-section-group-footer-group,#shopify-section-footer";
const THEME_TITLE =
  ":is(main,[role=main]) :is(h1,.main-page-title,.page-title):not([data-pagenest] *):has(~ [data-pagenest],~ * [data-pagenest])";
// Everything between the theme's main area and the page content.
const PAGE_WRAPPERS = ":is(main,[role=main]):has([data-pagenest]),:is(main,[role=main]) :has([data-pagenest])";

/**
 * Rules that hide the theme's header, footer and page title. Published twice: inside the page body,
 * and as a page metafield the PageNest app embed puts in <head>, where it applies before the theme's
 * header is drawn (no flash) and doesn't depend on :has().
 */
export function themeLayoutCss(doc: PageDoc): string {
  return themeLayoutRules(doc).join("");
}

function themeLayoutRules(doc: PageDoc): string[] {
  const rules: string[] = [];
  const none = "{display:none!important}";
  if (doc.hideThemeHeader) {
    rules.push(THEME_HEADER + none);
    // With the header gone, the theme's spacing above the page would leave a gap at the top of the window.
    rules.push(`${PAGE_WRAPPERS}{padding-top:0!important;margin-top:0!important}`);
  }
  if (doc.hideThemeFooter) {
    rules.push(THEME_FOOTER + none);
    rules.push(`${PAGE_WRAPPERS}{padding-bottom:0!important;margin-bottom:0!important}`);
  }
  if (doc.hideThemeTitle) rules.push(THEME_TITLE + none);
  return rules;
}

/** Fixed rules some section types need: menu hover, and folding the header menu on small screens. */
function typeRules(block: Block, sel: string): { base: string[]; tablet: string[]; mobile: string[] } {
  if (block.type === "header") {
    return {
      // On phones the header button moves into the menu, leaving room for the icons and the burger.
      mobile: [`${sel} .pn-hbtn{display:none!important}`],
      base: [`${sel} .pn-nav a:hover,${sel} .pn-burger a:hover{opacity:.65}`, `${sel} summary::-webkit-details-marker{display:none}`],
      tablet: [`${sel} .pn-nav{display:none!important}${sel} .pn-burger{display:block!important}${sel} .pn-burger-gap{display:block!important}`],
    };
  }
  if (block.type === "footer") {
    return { base: [`${sel} footer a:hover{opacity:1!important;text-decoration:underline}`], tablet: [], mobile: [] };
  }
  return { base: [], tablet: [], mobile: [] };
}

const media = (query: string, rules: string[]) => (rules.length ? [`@media ${query}{${rules.join("")}}`] : []);

/** Google Fonts families used anywhere on the page, as one @import. */
function fontImport(doc: PageDoc, pageFonts: string[]): string {
  const ids = [...pageFonts];
  for (const b of doc.blocks) ids.push(b.style.headingFont, b.style.bodyFont);
  return fontImportFor(ids);
}

/** One Google Fonts @import for the given FONTS ids ("" if none need loading). */
export function fontImportFor(fontIds: string[]): string {
  const ids = new Set(fontIds);
  const families = [...ids].map((id) => FONT_MAP[id]?.google).filter((g): g is string => !!g).sort();
  if (!families.length) return "";
  return `@import url("https://fonts.googleapis.com/css2?${families.map((f) => `family=${f}`).join("&")}&display=swap");`;
}

/**
 * The page's stylesheet. "live" is the published page, switching with media queries; a device
 * renders that device's rules unconditionally, for the editor canvas (whose width isn't the
 * window's) and for thumbnails.
 */
export function pageCss(doc: PageDoc, target: "live" | Device, styles: GlobalStyles = DEFAULT_GLOBAL_STYLES): string {
  const rules: string[] = [];
  // The page's own fonts, else the store's global ones.
  const headingFont = doc.headingFont || styles.headingFont;
  const bodyFont = doc.bodyFont || styles.bodyFont;
  rules.push(...fontRules(".pn-root", headingFont, bodyFont, styles.headingWeight));
  rules.push(...buttonRules(styles));

  const tablet: string[] = [];
  const mobile: string[] = [];
  const hide = { desktop: [] as string[], tablet: [] as string[], mobile: [] as string[] };

  for (const block of doc.blocks as Block[]) {
    const s = block.style;
    const sel = `.${blockClass(block.id)}`;
    rules.push(...fontRules(sel, s.headingFont, s.bodyFont, s.headingWeight));
    if (s.headingSize) rules.push(`${sel} .pn-h{font-size:${s.headingSize}px!important}`);
    if (s.textSize) rules.push(`${sel} .pn-p{font-size:${s.textSize}px!important}`);
    const typed = typeRules(block, sel);
    rules.push(...typed.base);
    tablet.push(...typed.tablet);
    mobile.push(...typed.mobile);
    tablet.push(...responsiveRules(sel, s.tablet));
    mobile.push(...responsiveRules(sel, s.mobile));
    if (s.hideDesktop) hide.desktop.push(`${sel}{display:none!important}`);
    if (s.hideTablet) hide.tablet.push(`${sel}{display:none!important}`);
    if (s.hideMobile) hide.mobile.push(`${sel}{display:none!important}`);
  }

  if (target === "live") {
    rules.push(...media(`(max-width:${BREAKPOINTS.tablet}px)`, tablet));
    rules.push(...media(`(max-width:${BREAKPOINTS.mobile}px)`, mobile));
    rules.push(...media(`(min-width:${BREAKPOINTS.tablet + 1}px)`, hide.desktop));
    rules.push(...media(`(min-width:${BREAKPOINTS.mobile + 1}px) and (max-width:${BREAKPOINTS.tablet}px)`, hide.tablet));
    rules.push(...media(`(max-width:${BREAKPOINTS.mobile}px)`, hide.mobile));
    rules.push(...themeLayoutRules(doc));
  } else {
    // In the editor hidden sections stay visible (faded) so they can still be edited.
    if (target !== "desktop") rules.push(...tablet);
    if (target === "mobile") rules.push(...mobile);
  }

  const css = rules.join("");
  const imports = fontImport(doc, [headingFont, bodyFont]);
  return css || imports ? imports + css : "";
}

/** Button shape and letter case from Global styles, read by the buttons' inline styles (see render.tsx). */
function buttonRules(styles: GlobalStyles): string[] {
  const vars: string[] = [];
  if (styles.buttonRadius !== PILL) vars.push(`--pn-btn-radius:${styles.buttonRadius}px`);
  if (styles.buttonCase === "uppercase") vars.push("--pn-btn-case:uppercase");
  return vars.length ? [`.pn-root{${vars.join(";")}}`] : [];
}

/** Whether a block is hidden on `device` (or everywhere). */
export function hiddenOn(s: BlockStyle, device: Device): boolean {
  return s.hidden || (device === "desktop" ? s.hideDesktop : device === "tablet" ? s.hideTablet : s.hideMobile);
}
