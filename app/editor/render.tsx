// Renders a PageDoc to markup. The same components draw the editor canvas and
// produce the HTML that is published to the Online Store, so what you see in
// the editor is what customers get. Inline styles only: theme CSS can't be
// relied on, and <style> tags are not guaranteed to survive in page bodies.
import type { CSSProperties, ReactNode } from "react";
import { Facebook, Instagram, Menu, Search, ShoppingBag, User, Youtube, type LucideIcon } from "lucide-react";
import {
  asDateTime,
  asItems,
  asStringArray,
  num,
  parseLinkLines,
  safeHref,
  safeImageSrc,
  str,
  videoEmbedUrl,
  type Block,
  type Device,
  type PageDoc,
} from "./schema";
import { DEFAULT_GLOBAL_STYLES, schemeOf, type GlobalStyles } from "./globalStyles";
import { blockClass, hiddenOn, pageCss, SHADOWS, sectionBackground } from "./styles";

export interface ProductCard {
  id: string;
  title: string;
  handle: string;
  status: string;
  image: { url: string; alt: string } | null;
  price: string;
  compareAtPrice: string | null;
  currency: string;
  variantId: string | null;
  available: boolean;
}

export interface CollectionCard {
  id: string;
  title: string;
  handle: string;
  products: ProductCard[];
}

export interface ResolvedData {
  products: Record<string, ProductCard>;
  collections: Record<string, CollectionCard>;
}

export const EMPTY_DATA: ResolvedData = { products: {}, collections: {} };

// Button text color, corner radius and letter case come from CSS variables: the radius and case from
// Global styles (pageCss sets them on .pn-root), the text color from the section's color scheme.
const BTN_TEXT = "var(--pn-btn-text,#ffffff)";
const BTN_RADIUS = "var(--pn-btn-radius,999px)";
const BTN_CASE = "var(--pn-btn-case,none)" as CSSProperties["textTransform"];

export type RenderMode = "editor" | "live";

interface Ctx {
  accent: string;
  data: ResolvedData;
  mode: RenderMode;
  /** Emit small inline scripts (countdown). Off for template thumbnails shown inside the admin. */
  scripts: boolean;
}

/**
 * Marks text the editor lets merchants edit in place: `path` is the prop it comes from, e.g.
 * "heading" or "items.2.title". Only in the editor, so published HTML doesn't carry it.
 */
function ed(ctx: Ctx, path: string, multiline = false): Record<string, string> {
  if (ctx.mode !== "editor") return {};
  return multiline ? { "data-pn-edit": path, "data-pn-multiline": "" } : { "data-pn-edit": path };
}

const WIDTHS = { narrow: 680, normal: 1120, full: 99999 } as const;

const PLACEHOLDER_ART =
  "radial-gradient(circle at 72% 30%, #edb7a8 0 18%, transparent 18.5%), linear-gradient(135deg, #f6d8cf, #f9eee7 55%, #d9dfce)";

/** Ask Shopify's CDN for a resized image. */
export function sizedImage(url: string, width: number): string {
  return `${url}${url.includes("?") ? "&" : "?"}width=${width}`;
}

export function formatMoney(amount: string, currency: string): string {
  const n = Number(amount);
  if (!Number.isFinite(n)) return amount;
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).format(n);
  } catch {
    return `${n.toFixed(2)} ${currency}`;
  }
}

// Full width on the storefront: the page breaks out of the theme's content column to span the window.
// This assumes the column is centred, which is how themes lay out page content.
const FULL_BLEED: CSSProperties = { width: "100vw", maxWidth: "100vw", marginLeft: "calc(50% - 50vw)" };
// 100vw includes the vertical scrollbar on Windows, which would add a few pixels of sideways scrolling.
// `clip` (unlike `hidden`) leaves sticky theme headers working. If a theme strips the tag, only that
// sliver of scrolling comes back.
const FULL_BLEED_CSS = "html{overflow-x:clip}";

/**
 * The whole page, as published. `thumbnail` renders a static miniature for the admin
 * (template picker): no full-width breakout and no scripts.
 */
export function PageView({
  doc,
  data,
  mode,
  thumbnail = false,
  styles = DEFAULT_GLOBAL_STYLES,
}: {
  doc: PageDoc;
  data: ResolvedData;
  mode: RenderMode;
  thumbnail?: boolean;
  styles?: GlobalStyles;
}) {
  const bleed = doc.fullWidth && mode === "live" && !thumbnail;
  const css = (bleed ? FULL_BLEED_CSS : "") + pageCss(doc, mode === "live" && !thumbnail ? "live" : "desktop", styles);
  return (
    <div
      data-pagenest=""
      className="pn-root"
      style={{ width: "100%", boxSizing: "border-box", ...(bleed ? FULL_BLEED : null) }}
    >
      {css && <style dangerouslySetInnerHTML={{ __html: css }} />}
      {doc.blocks.map((b) => (
        <BlockView key={b.id} block={b} accent={doc.accent} data={data} mode={mode} scripts={!thumbnail} styles={styles} />
      ))}
    </div>
  );
}

export function BlockView({
  block,
  accent,
  data,
  mode,
  scripts = true,
  device = "desktop",
  styles = DEFAULT_GLOBAL_STYLES,
}: {
  block: Block;
  accent: string;
  data: ResolvedData;
  mode: RenderMode;
  scripts?: boolean;
  /** The device the editor is showing; used to fade sections hidden on it. */
  device?: Device;
  styles?: GlobalStyles;
}) {
  if (block.style.hidden && mode === "live") return null;
  // A color scheme stands in for the section's own background, text and button colors.
  const scheme = schemeOf(block.style, styles);
  const shown = scheme ? { ...block, style: { ...block.style, bg: scheme.bg, color: scheme.text } } : block;
  const ctx: Ctx = { accent: scheme ? scheme.button : accent, data, mode, scripts: scripts && mode === "live" };
  const inner = renderInner(shown, ctx);
  if (inner === null) return null;
  const s = shown.style;
  const faded = mode === "editor" && hiddenOn(s, device);
  // A header is the containing block for its phone menu, and can stick to the top while scrolling.
  const sticky = block.type === "header" && str(block.props.sticky) === "yes";
  return (
    <section
      id={s.anchor || undefined}
      className={`pn-s ${blockClass(block.id)}`}
      style={{
        background: sectionBackground(s),
        color: s.color,
        textAlign: s.align,
        padding: `${s.padTop}px 0 ${s.padBottom}px`,
        margin: `${s.marginTop}px 0 ${s.marginBottom}px`,
        border: s.borderWidth ? `${s.borderWidth}px solid ${s.borderColor}` : undefined,
        borderRadius: s.radius || undefined,
        boxShadow: SHADOWS[s.shadow] || undefined,
        overflow: s.radius ? "hidden" : undefined,
        boxSizing: "border-box",
        opacity: faded ? 0.45 : undefined,
        ...(block.type === "header" ? { position: sticky ? "sticky" : "relative", top: sticky ? 0 : undefined, zIndex: 30 } : null),
        ...(scheme ? ({ "--pn-btn-text": scheme.buttonText } as CSSProperties) : null),
      }}
    >
      <div
        className="pn-in"
        style={{
          maxWidth: WIDTHS[s.width] ?? WIDTHS.normal,
          margin: "0 auto",
          padding: `0 ${s.padX}px`,
          boxSizing: "border-box",
        }}
      >
        {inner}
      </div>
    </section>
  );
}

// ---------- shared bits ----------

const headingSizes = { s: 20, m: 26, l: 34, xl: 46 } as const;

function H({
  level = "h2",
  size = "l",
  sub = false,
  edit,
  children,
}: {
  level?: string;
  size?: string;
  /** A heading inside a card or column: not resized by the section's "Heading size". */
  sub?: boolean;
  edit?: Record<string, string>;
  children: ReactNode;
}) {
  const Tag = (["h1", "h2", "h3"].includes(level) ? level : "h2") as "h1" | "h2" | "h3";
  const px = headingSizes[size as keyof typeof headingSizes] ?? headingSizes.l;
  return (
    <Tag
      className={sub ? undefined : "pn-h"}
      {...edit}
      style={{
        // cqi tracks the editor canvas width; on the storefront (no container) it falls back to the viewport.
        fontSize: `clamp(${Math.round(px * 0.7)}px, ${(px / 11).toFixed(2)}cqi, ${px}px)`,
        lineHeight: 1.15,
        margin: "0 0 12px",
        color: "inherit",
        fontWeight: 700,
      }}
    >
      {children}
    </Tag>
  );
}

function Paragraphs({ text, style, edit }: { text: string; style?: CSSProperties; edit?: Record<string, string> }) {
  const paras = text.split(/\n\s*\n/).filter((p) => p.trim());
  const body = (
    <>
      {paras.map((p, i) => (
        <p key={i} className="pn-p" style={{ margin: "0 0 12px", lineHeight: 1.65, opacity: 0.85, ...style }}>
          {p.split("\n").map((line, j) => (
            <span key={j}>
              {j > 0 && <br />}
              {line}
            </span>
          ))}
        </p>
      ))}
    </>
  );
  // In the editor the paragraphs get a wrapper, so they can be edited as one piece of text.
  return edit && Object.keys(edit).length ? <div {...edit}>{body}</div> : body;
}

function Button({
  label,
  href,
  accent,
  variant = "solid",
  edit,
}: {
  label: string;
  href: string;
  accent: string;
  variant?: string;
  edit?: Record<string, string>;
}) {
  if (!label.trim()) return null;
  const outline = variant === "outline";
  return (
    <a
      href={safeHref(href)}
      {...edit}
      style={{
        display: "inline-block",
        background: outline ? "transparent" : accent,
        color: outline ? accent : BTN_TEXT,
        border: `2px solid ${accent}`,
        borderRadius: BTN_RADIUS,
        textTransform: BTN_CASE,
        padding: "12px 24px",
        fontWeight: 600,
        fontSize: 15,
        lineHeight: 1.2,
        textDecoration: "none",
        marginTop: 8,
      }}
    >
      {label}
    </a>
  );
}

function Img({ src, alt, ratio, radius = 12 }: { src: string; alt: string; ratio?: string; radius?: number }) {
  const safe = safeImageSrc(src);
  if (!safe) {
    return (
      <div
        role="img"
        aria-label={alt || "Image placeholder"}
        style={{
          width: "100%",
          aspectRatio: ratio ?? "4 / 3",
          background: PLACEHOLDER_ART,
          borderRadius: radius,
        }}
      />
    );
  }
  return (
    <img
      src={safe}
      alt={alt}
      loading="lazy"
      style={{
        display: "block",
        width: "100%",
        height: ratio ? undefined : "auto",
        aspectRatio: ratio,
        objectFit: "cover",
        borderRadius: radius,
      }}
    />
  );
}

function EditorHint({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        border: "1.5px dashed #d9a3a8",
        borderRadius: 12,
        padding: "28px 16px",
        textAlign: "center",
        color: "#9a5a61",
        background: "#fff8f7",
        fontSize: 14,
      }}
    >
      {children}
    </div>
  );
}

const RATIOS: Record<string, string> = { square: "1 / 1", portrait: "4 / 5", landscape: "4 / 3", wide: "16 / 9" };

/** `n` columns on wide screens that fall back to fewer (down to one) as space runs out, without media queries. */
function responsiveColumns(n: number, gap: number, minPx: number): string {
  return `repeat(auto-fill, minmax(max(${minPx}px, calc((100% - ${gap * (n - 1)}px) / ${n})), 1fr))`;
}

function Linked({ href, children }: { href: string; children: ReactNode }) {
  const link = href.trim();
  return link ? (
    <a href={safeHref(link)} style={{ display: "block", color: "inherit" }}>
      {children}
    </a>
  ) : (
    <>{children}</>
  );
}

function justify(align: string): CSSProperties["justifyContent"] {
  return align === "center" ? "center" : align === "right" ? "flex-end" : "flex-start";
}

// ---------- countdown ----------

const UNITS = [
  ["d", "Days", 86_400_000],
  ["h", "Hours", 3_600_000],
  ["m", "Minutes", 60_000],
  ["s", "Seconds", 1_000],
] as const;

function splitDuration(ms: number): Record<string, number> {
  const out: Record<string, number> = {};
  let rest = Math.max(0, ms);
  for (const [key, , size] of UNITS) {
    out[key] = Math.floor(rest / size);
    rest -= out[key] * size;
  }
  return out;
}

function formatEnd(iso: string, tz: string): string {
  const opts: Intl.DateTimeFormatOptions = {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  };
  try {
    return new Intl.DateTimeFormat("en", { ...opts, timeZone: tz || "UTC" }).format(new Date(iso));
  } catch {
    return new Intl.DateTimeFormat("en", { ...opts, timeZone: "UTC" }).format(new Date(iso));
  }
}

// Runs on the storefront: shows the digits (hidden until then, so a page without scripts never shows
// stale numbers), ticks every second, and hides the section once the end time has passed.
const COUNTDOWN_JS =
  "(function(s){var e=s.previousElementSibling,t=Date.parse(e.getAttribute('data-pn-countdown')),c=e.closest('section')||e;" +
  "function f(n){return(n<10?'0':'')+n}" +
  "function u(){var r=t-Date.now();if(!(r>0)){c.style.display='none';return}" +
  "var v={d:Math.floor(r/864e5),h:Math.floor(r/36e5)%24,m:Math.floor(r/6e4)%60,s:Math.floor(r/1e3)%60};" +
  "for(var k in v){var n=e.querySelector('[data-u='+k+']');if(n)n.textContent=f(v[k])}" +
  "e.style.display='flex';setTimeout(u,1000-Date.now()%1000)}u()})(document.currentScript)";

const twoCol: CSSProperties = { display: "flex", flexWrap: "wrap", gap: 40, alignItems: "center" };
const col: CSSProperties = { flex: "1 1 300px", minWidth: 0 };

// ---------- header & footer ----------

// Shows the number of items in the cart on the header's cart icon. /cart.js is Shopify's storefront cart.
const CART_COUNT_JS =
  "(function(){var b=document.querySelectorAll('[data-pn-cart-count]');if(!b.length||!window.fetch)return;" +
  "fetch('/cart.js',{credentials:'same-origin'}).then(function(r){return r.json()}).then(function(c){" +
  "var n=c&&c.item_count;if(!n)return;for(var i=0;i<b.length;i++){b[i].textContent=n>99?'99+':n;b[i].style.display='grid'}" +
  "}).catch(function(){})})()";

function Logo({ src, text, height, ctx }: { src: string; text: string; height: number; ctx: Ctx }) {
  const img = safeImageSrc(src);
  return (
    <a href="/" style={{ display: "inline-flex", alignItems: "center", color: "inherit", textDecoration: "none", flexShrink: 0 }}>
      {img ? (
        <img src={img} alt={text || "Home"} style={{ display: "block", height, width: "auto", maxWidth: 220, objectFit: "contain" }} />
      ) : (
        <span {...ed(ctx, "logoText")} style={{ fontSize: Math.max(18, Math.round(height * 0.6)), fontWeight: 700, lineHeight: 1.1, letterSpacing: "-0.01em" }}>
          {text || "Your store"}
        </span>
      )}
    </a>
  );
}

function IconLink({ href, label, Icon, children }: { href: string; label: string; Icon: LucideIcon; children?: ReactNode }) {
  return (
    <a
      href={href}
      aria-label={label}
      title={label}
      style={{ position: "relative", display: "inline-flex", padding: 7, color: "inherit", textDecoration: "none" }}
    >
      <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
      {children}
    </a>
  );
}

const svgProps = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function TikTokIcon() {
  return (
    <svg {...svgProps}>
      <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" />
      <path d="M14 3c.4 2.6 2.3 4.6 5 5" />
    </svg>
  );
}
function XIcon() {
  return (
    <svg {...svgProps}>
      <path d="M4 4l16 16M20 4L4 20" />
    </svg>
  );
}
function PinterestIcon() {
  return (
    <svg {...svgProps}>
      <circle cx="12" cy="12" r="9" />
      <path d="M10.5 20l1.8-7.5M10 14.2c-1.6-1-1.5-4 .7-5 2.2-1 4.8.2 4.8 2.7 0 2.6-2 4.2-3.8 3.3" />
    </svg>
  );
}

const SOCIALS: { key: string; label: string; icon: () => ReactNode }[] = [
  { key: "instagram", label: "Instagram", icon: () => <Instagram size={18} strokeWidth={1.8} aria-hidden="true" /> },
  { key: "facebook", label: "Facebook", icon: () => <Facebook size={18} strokeWidth={1.8} aria-hidden="true" /> },
  { key: "tiktok", label: "TikTok", icon: TikTokIcon },
  { key: "youtube", label: "YouTube", icon: () => <Youtube size={18} strokeWidth={1.8} aria-hidden="true" /> },
  { key: "x", label: "X", icon: XIcon },
  { key: "pinterest", label: "Pinterest", icon: PinterestIcon },
];

const navLink: CSSProperties = { color: "inherit", textDecoration: "none", fontWeight: 500, fontSize: 15, whiteSpace: "nowrap" };

function renderHeader(block: Block, ctx: Ctx): ReactNode {
  const p = block.props;
  const links = asItems(p.links).filter((l) => str(l.label).trim());
  const layout = str(p.layout) || "left";
  const height = num(p.logoHeight, 36);
  const show = (k: string) => str(p[k]) !== "no";
  const logo = <Logo src={str(p.logo)} text={str(p.logoText)} height={height} ctx={ctx} />;
  const nav = links.length ? (
    <nav
      className="pn-nav"
      aria-label="Main"
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "8px 28px",
        justifyContent: layout === "left" ? "flex-end" : "center",
        flex: layout === "left" ? "1 1 auto" : undefined,
        marginTop: layout === "stacked" ? 14 : 0,
      }}
    >
      {links.map((l, i) => (
        <a key={i} href={safeHref(str(l.link))} style={navLink} {...ed(ctx, `links.${i}.label`)}>
          {str(l.label)}
        </a>
      ))}
    </nav>
  ) : null;
  const button = str(p.buttonLabel).trim() ? (
    <span className="pn-hbtn" style={{ marginLeft: 8 }}>
      <a
        href={safeHref(str(p.buttonLink))}
        {...ed(ctx, "buttonLabel")}
        style={{
          display: "inline-block",
          background: ctx.accent,
          color: BTN_TEXT,
          borderRadius: BTN_RADIUS,
          textTransform: BTN_CASE,
          padding: "9px 18px",
          fontWeight: 600,
          fontSize: 14,
          lineHeight: 1.2,
          textDecoration: "none",
          whiteSpace: "nowrap",
        }}
      >
        {str(p.buttonLabel)}
      </a>
    </span>
  ) : null;
  const cart = show("cart");
  const icons = (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 2, flexShrink: 0 }}>
      {show("search") && <IconLink href="/search" label="Search" Icon={Search} />}
      {show("account") && <IconLink href="/account" label="Account" Icon={User} />}
      {cart && (
        <IconLink href="/cart" label="Cart" Icon={ShoppingBag}>
          <span
            data-pn-cart-count=""
            style={{
              display: "none",
              placeItems: "center",
              position: "absolute",
              top: 0,
              right: 0,
              minWidth: 17,
              height: 17,
              padding: "0 4px",
              boxSizing: "border-box",
              borderRadius: 9,
              background: ctx.accent,
              color: BTN_TEXT,
              fontSize: 10,
              fontWeight: 700,
              lineHeight: 1,
            }}
          />
        </IconLink>
      )}
      {button}
    </div>
  );
  // On tablets and phones (see pageCss) the menu folds into this. <details> opens without any script.
  const bg = block.style.bg || "#ffffff";
  const burger = links.length ? (
    <details className="pn-burger" style={{ display: "none", flexShrink: 0 }}>
      <summary aria-label="Menu" style={{ listStyle: "none", cursor: "pointer", display: "inline-flex", padding: 7 }}>
        <Menu size={22} strokeWidth={1.75} aria-hidden="true" />
      </summary>
      <nav
        aria-label="Main"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: "100%",
          zIndex: 20,
          background: bg,
          color: block.style.color,
          padding: "4px 20px 16px",
          boxShadow: "0 14px 24px rgba(0,0,0,.08)",
          display: "flex",
          flexDirection: "column",
          textAlign: "left",
        }}
      >
        {links.map((l, i) => (
          <a key={i} href={safeHref(str(l.link))} style={{ ...navLink, fontSize: 16, padding: "13px 0", borderBottom: "1px solid rgba(127,127,127,.18)" }}>
            {str(l.label)}
          </a>
        ))}
        {str(p.buttonLabel).trim() && (
          <a href={safeHref(str(p.buttonLink))} style={{ ...navLink, fontSize: 16, padding: "13px 0", color: ctx.accent, fontWeight: 600 }}>
            {str(p.buttonLabel)}
          </a>
        )}
      </nav>
    </details>
  ) : null;
  const script = cart && ctx.scripts ? <script dangerouslySetInnerHTML={{ __html: CART_COUNT_JS }} /> : null;

  if (layout === "stacked") {
    return (
      <header style={{ textAlign: "center" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", gap: 16 }}>
          <div style={{ display: "flex" }}>{burger}</div>
          {logo}
          {icons}
        </div>
        {nav}
        {script}
      </header>
    );
  }
  if (layout === "center") {
    return (
      <header style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", gap: 24 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {burger}
          {logo}
        </div>
        {nav ?? <span />}
        {/* Pinned to the last column, so it stays right when the menu folds away. */}
        <div style={{ gridColumn: 3 }}>{icons}</div>
        {script}
      </header>
    );
  }
  return (
    <header style={{ display: "flex", alignItems: "center", gap: 24 }}>
      {logo}
      {nav ?? <span style={{ flex: "1 1 auto" }} />}
      {/* Takes the menu's place in the row when the menu folds away on small screens. */}
      <span className="pn-burger-gap" style={{ display: "none", flex: "1 1 auto" }} />
      {icons}
      {burger}
      {script}
    </header>
  );
}

function renderFooter(block: Block, ctx: Ctx): ReactNode {
  const p = block.props;
  const columns = asItems(p.columns).filter((c) => str(c.title).trim() || str(c.links).trim());
  const socials = SOCIALS.filter((s) => str(p[s.key]).trim());
  const copyright = str(p.copyright).replace(/\{year\}/g, String(new Date().getFullYear()));
  const small: CSSProperties = { fontSize: 13, fontWeight: 700, letterSpacing: 1.2, textTransform: "uppercase", margin: "0 0 14px", lineHeight: 1.3 };
  return (
    <footer>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "36px 48px" }}>
        <div style={{ flex: "2 1 240px", minWidth: 0 }}>
          <div style={{ marginBottom: 14 }}>
            <Logo src={str(p.logo)} text={str(p.logoText)} height={34} ctx={ctx} />
          </div>
          {str(p.text) && <Paragraphs text={str(p.text)} style={{ fontSize: 15, maxWidth: 360 }} edit={ed(ctx, "text", true)} />}
          {socials.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8, justifyContent: justify(block.style.align) }}>
              {socials.map((s) => (
                <a
                  key={s.key}
                  href={safeHref(str(p[s.key]))}
                  aria-label={s.label}
                  title={s.label}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "inline-grid",
                    placeItems: "center",
                    width: 36,
                    height: 36,
                    borderRadius: 999,
                    border: "1px solid rgba(127,127,127,.35)",
                    color: "inherit",
                  }}
                >
                  {s.icon()}
                </a>
              ))}
            </div>
          )}
        </div>
        {columns.map((c, i) => (
          <div key={i} style={{ flex: "1 1 150px", minWidth: 0 }}>
            {str(c.title).trim() && (
              <h2 style={small} {...ed(ctx, `columns.${i}.title`)}>
                {str(c.title)}
              </h2>
            )}
            <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {parseLinkLines(str(c.links)).map((l, j) => (
                <li key={j} style={{ margin: "0 0 10px", fontSize: 15, lineHeight: 1.4 }}>
                  {l.link ? (
                    <a href={safeHref(l.link)} style={{ color: "inherit", opacity: 0.8, textDecoration: "none" }}>
                      {l.label}
                    </a>
                  ) : (
                    <span style={{ opacity: 0.8 }}>{l.label}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {copyright.trim() && (
        <div style={{ borderTop: "1px solid rgba(127,127,127,.28)", marginTop: 40, paddingTop: 20, fontSize: 13, opacity: 0.7 }}>
          {copyright}
        </div>
      )}
    </footer>
  );
}

// ---------- products ----------

function ProductGrid({ products, ctx, addToCart }: { products: ProductCard[]; ctx: Ctx; addToCart: boolean }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(min(200px, 100%), 1fr))",
        gap: 20,
        marginTop: 24,
        textAlign: "left",
      }}
    >
      {products.map((p) => (
        <ProductTile key={p.id} p={p} ctx={ctx} addToCart={addToCart} />
      ))}
    </div>
  );
}

const ADD_TO_CART = "Add to cart";
const SOLD_OUT = "Sold out";

function ProductTile({ p, ctx, addToCart }: { p: ProductCard; ctx: Ctx; addToCart: boolean }) {
  const url = `/products/${p.handle}`;
  const onSale = p.compareAtPrice && Number(p.compareAtPrice) > Number(p.price);
  // data-pn-* hooks let the PageNest app embed swap in current prices and stock on the storefront.
  const live = ctx.mode === "live";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }} data-pn-product={live && p.handle ? p.handle : undefined}>
      <a href={url} style={{ textDecoration: "none", color: "inherit", display: "block" }}>
        {p.image ? (
          <img
            src={sizedImage(p.image.url, 600)}
            alt={p.image.alt || p.title}
            loading="lazy"
            style={{
              display: "block",
              width: "100%",
              aspectRatio: "1 / 1",
              objectFit: "cover",
              borderRadius: 10,
              background: "#f3efec",
            }}
          />
        ) : (
          <div style={{ width: "100%", aspectRatio: "1 / 1", borderRadius: 10, background: "#f3efec" }} />
        )}
        <div style={{ fontWeight: 600, marginTop: 10, lineHeight: 1.35 }}>{p.title}</div>
      </a>
      <div style={{ fontSize: 15 }}>
        <span
          style={{ color: onSale ? ctx.accent : "inherit", fontWeight: onSale ? 600 : 400 }}
          data-pn-price={live ? "" : undefined}
          data-pn-sale-color={live ? ctx.accent : undefined}
        >
          {formatMoney(p.price, p.currency)}
        </span>
        {(onSale || live) && (
          <s style={{ opacity: 0.55, marginLeft: 8 }} hidden={!onSale} data-pn-compare={live ? "" : undefined}>
            {onSale ? formatMoney(p.compareAtPrice!, p.currency) : ""}
          </s>
        )}
        {ctx.mode === "editor" && p.status !== "ACTIVE" && (
          <span style={{ marginLeft: 8, fontSize: 11, background: "#eee", borderRadius: 4, padding: "2px 6px" }}>
            {p.status.toLowerCase()} · hidden on store
          </span>
        )}
      </div>
      {addToCart && p.variantId && (
        <form method="post" action="/cart/add" style={{ margin: 0 }}>
          <input type="hidden" name="id" value={p.variantId} />
          <input type="hidden" name="quantity" value="1" />
          <button
            type="submit"
            disabled={!p.available}
            data-pn-label={live ? ADD_TO_CART : undefined}
            data-pn-sold-out={live ? SOLD_OUT : undefined}
            style={{
              width: "100%",
              padding: "10px 14px",
              borderRadius: BTN_RADIUS,
              textTransform: BTN_CASE,
              border: `1.5px solid ${ctx.accent}`,
              background: "transparent",
              color: ctx.accent,
              fontWeight: 600,
              fontSize: 14,
              cursor: p.available ? "pointer" : "not-allowed",
              opacity: p.available ? 1 : 0.5,
            }}
          >
            {p.available ? ADD_TO_CART : SOLD_OUT}
          </button>
        </form>
      )}
    </div>
  );
}

function visibleProducts(list: ProductCard[], ctx: Ctx): ProductCard[] {
  return ctx.mode === "live" ? list.filter((p) => p.status === "ACTIVE") : list;
}

// ---------- blocks ----------

function renderInner(block: Block, ctx: Ctx): ReactNode | null {
  const p = block.props;
  switch (block.type) {
    case "heading":
      return (
        <H level={str(p.level, "h2")} size={str(p.size, "l")} edit={ed(ctx, "text")}>
          {str(p.text)}
        </H>
      );

    case "text":
      return <Paragraphs text={str(p.text)} style={{ opacity: 1 }} edit={ed(ctx, "text", true)} />;

    case "image": {
      const img = <Img src={str(p.src)} alt={str(p.alt)} radius={num(p.radius, 12)} ratio={safeImageSrc(str(p.src)) ? undefined : "16 / 7"} />;
      const link = str(p.link).trim();
      return link ? (
        <a href={safeHref(link)} style={{ display: "block" }}>
          {img}
        </a>
      ) : (
        img
      );
    }

    case "button":
      return <Button label={str(p.label)} href={str(p.link)} accent={ctx.accent} variant={str(p.variant)} edit={ed(ctx, "label")} />;

    case "divider":
      return <hr style={{ border: 0, borderTop: "1px solid currentColor", opacity: 0.15, margin: 0 }} />;

    case "spacer":
      return <div aria-hidden="true" style={{ height: num(p.height, 48) }} />;

    case "hero": {
      const centered = str(p.layout) === "centered";
      const copy = (
        <div style={centered ? { maxWidth: 720, margin: "0 auto", textAlign: "center" } : col}>
          {str(p.eyebrow) && (
            <div {...ed(ctx, "eyebrow")} style={{ fontSize: 12, letterSpacing: 1.6, fontWeight: 700, color: ctx.accent, marginBottom: 14 }}>
              {str(p.eyebrow)}
            </div>
          )}
          <H level="h1" size="xl" edit={ed(ctx, "heading")}>
            {str(p.heading)}
          </H>
          <Paragraphs text={str(p.text)} style={{ fontSize: 17 }} edit={ed(ctx, "text", true)} />
          <Button label={str(p.buttonLabel)} href={str(p.buttonLink)} accent={ctx.accent} edit={ed(ctx, "buttonLabel")} />
        </div>
      );
      if (centered) {
        const bg = safeImageSrc(str(p.image));
        return bg ? (
          <div
            style={{
              backgroundImage: `linear-gradient(rgba(0,0,0,.35), rgba(0,0,0,.35)), url("${bg}")`,
              backgroundSize: "cover",
              backgroundPosition: "center",
              borderRadius: 16,
              padding: "72px 24px",
              color: "#fff",
            }}
          >
            {copy}
          </div>
        ) : (
          copy
        );
      }
      return (
        <div style={twoCol}>
          {copy}
          <div style={col}>
            <Img src={str(p.image)} alt={str(p.heading)} ratio="5 / 4" radius={20} />
          </div>
        </div>
      );
    }

    case "benefits": {
      const items = asItems(p.items);
      return (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(180px, 100%), 1fr))",
            gap: 24,
          }}
        >
          {items.map((it, i) => (
            <div key={i}>
              <div style={{ fontSize: 28, lineHeight: 1, marginBottom: 10 }}>{str(it.icon)}</div>
              <div {...ed(ctx, `items.${i}.title`)} style={{ fontWeight: 700, marginBottom: 4 }}>{str(it.title)}</div>
              {str(it.text) && <div {...ed(ctx, `items.${i}.text`)} style={{ opacity: 0.75, fontSize: 14 }}>{str(it.text)}</div>}
            </div>
          ))}
        </div>
      );
    }

    case "products": {
      const ids = asStringArray(p.productIds);
      const products = visibleProducts(
        ids.map((id) => ctx.data.products[id]).filter((x): x is ProductCard => !!x),
        ctx,
      );
      if (!products.length && ctx.mode === "live") return null;
      return (
        <>
          {str(p.heading) && <H edit={ed(ctx, "heading")}>{str(p.heading)}</H>}
          {str(p.text) && <Paragraphs text={str(p.text)} edit={ed(ctx, "text", true)} />}
          {products.length ? (
            <ProductGrid products={products} ctx={ctx} addToCart={str(p.addToCart) !== "no"} />
          ) : (
            <div style={{ marginTop: 24 }}>
              <EditorHint>Choose products in the settings panel to show them here.</EditorHint>
            </div>
          )}
        </>
      );
    }

    case "collection": {
      const c = ctx.data.collections[str(p.collectionId)];
      const products = c ? visibleProducts(c.products, ctx).slice(0, num(p.limit, 8)) : [];
      if (!products.length && ctx.mode === "live") return null;
      const heading = str(p.heading) || c?.title || "";
      return (
        <>
          {heading && <H edit={ed(ctx, "heading")}>{heading}</H>}
          {str(p.text) && <Paragraphs text={str(p.text)} edit={ed(ctx, "text", true)} />}
          {products.length ? (
            <ProductGrid products={products} ctx={ctx} addToCart={str(p.addToCart) !== "no"} />
          ) : (
            <div style={{ marginTop: 24 }}>
              <EditorHint>
                {c ? "This collection has no products yet." : "Choose a collection in the settings panel."}
              </EditorHint>
            </div>
          )}
          {c && (
            <div style={{ marginTop: 24 }}>
              <Button label="View all" href={`/collections/${c.handle}`} accent={ctx.accent} variant="outline" />
            </div>
          )}
        </>
      );
    }

    case "imageText": {
      const right = str(p.imageSide) === "right";
      const image = (
        <div style={{ ...col, order: right ? 2 : 0 }}>
          <Img src={str(p.image)} alt={str(p.heading)} ratio="4 / 3" radius={16} />
        </div>
      );
      return (
        <div style={twoCol}>
          {image}
          <div style={{ ...col, order: 1 }}>
            <H edit={ed(ctx, "heading")}>{str(p.heading)}</H>
            <Paragraphs text={str(p.text)} edit={ed(ctx, "text", true)} />
            <Button label={str(p.buttonLabel)} href={str(p.buttonLink)} accent={ctx.accent} edit={ed(ctx, "buttonLabel")} />
          </div>
        </div>
      );
    }

    case "testimonials": {
      const items = asItems(p.items);
      return (
        <>
          {str(p.heading) && <H edit={ed(ctx, "heading")}>{str(p.heading)}</H>}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))",
              gap: 20,
              marginTop: 20,
            }}
          >
            {items.map((it, i) => (
              <figure
                key={i}
                style={{
                  margin: 0,
                  background: "rgba(255,255,255,.75)",
                  border: "1px solid rgba(0,0,0,.06)",
                  borderRadius: 14,
                  padding: 22,
                  textAlign: "left",
                }}
              >
                <div style={{ color: ctx.accent, letterSpacing: 2, marginBottom: 10 }} aria-label="5 stars">
                  ★★★★★
                </div>
                <blockquote style={{ margin: 0, lineHeight: 1.6, border: 0, padding: 0, fontStyle: "normal" }}>
                  “<span {...ed(ctx, `items.${i}.quote`, true)}>{str(it.quote)}</span>”
                </blockquote>
                <figcaption style={{ marginTop: 14, fontWeight: 600, fontSize: 14 }}>— <span {...ed(ctx, `items.${i}.author`)}>{str(it.author)}</span></figcaption>
              </figure>
            ))}
          </div>
        </>
      );
    }

    case "faq": {
      const items = asItems(p.items);
      return (
        <>
          {str(p.heading) && <H edit={ed(ctx, "heading")}>{str(p.heading)}</H>}
          <div style={{ marginTop: 16, textAlign: "left" }}>
            {items.map((it, i) => (
              <details
                key={i}
                open={ctx.mode === "editor" && i === 0}
                style={{ borderBottom: "1px solid rgba(0,0,0,.1)", padding: "16px 0" }}
              >
                <summary style={{ cursor: "pointer", fontWeight: 600, fontSize: 16 }}>{str(it.q)}</summary>
                <div style={{ marginTop: 10 }}>
                  <Paragraphs text={str(it.a)} edit={ed(ctx, `items.${i}.a`, true)} />
                </div>
              </details>
            ))}
          </div>
        </>
      );
    }

    case "newsletter":
      return (
        <>
          <H edit={ed(ctx, "heading")}>{str(p.heading)}</H>
          <Paragraphs text={str(p.text)} edit={ed(ctx, "text", true)} />
          {/* Shopify's built-in customer form: subscribes the email to marketing. */}
          <form
            method="post"
            action="/contact#pagenest_newsletter"
            acceptCharset="UTF-8"
            id="pagenest_newsletter"
            style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center", marginTop: 12 }}
          >
            <input type="hidden" name="form_type" value="customer" />
            <input type="hidden" name="utf8" value="✓" />
            <input type="hidden" name="contact[tags]" value="newsletter,pagenest" />
            <input
              type="email"
              name="contact[email]"
              required
              placeholder="Email address"
              aria-label="Email address"
              style={inputStyle({ flex: "1 1 220px", maxWidth: 340 })}
            />
            <button type="submit" style={submitStyle(ctx.accent)}>
              {str(p.buttonLabel, "Subscribe")}
            </button>
          </form>
        </>
      );

    case "contactForm":
      return (
        <>
          <H edit={ed(ctx, "heading")}>{str(p.heading)}</H>
          <Paragraphs text={str(p.text)} edit={ed(ctx, "text", true)} />
          <form
            method="post"
            action="/contact#pagenest_contact"
            acceptCharset="UTF-8"
            id="pagenest_contact"
            style={{ display: "grid", gap: 12, marginTop: 12, textAlign: "left" }}
          >
            <input type="hidden" name="form_type" value="contact" />
            <input type="hidden" name="utf8" value="✓" />
            <input name="contact[name]" placeholder="Name" aria-label="Name" style={inputStyle()} />
            <input
              type="email"
              name="contact[email]"
              required
              placeholder="Email"
              aria-label="Email"
              style={inputStyle()}
            />
            <textarea
              name="contact[body]"
              required
              rows={5}
              placeholder="Message"
              aria-label="Message"
              style={inputStyle({ resize: "vertical" })}
            />
            <div>
              <button type="submit" style={submitStyle(ctx.accent)}>
                {str(p.buttonLabel, "Send")}
              </button>
            </div>
          </form>
        </>
      );

    case "video": {
      const src = videoEmbedUrl(str(p.url));
      if (!src && ctx.mode === "live") return null;
      return (
        <>
          {str(p.heading) && <H edit={ed(ctx, "heading")}>{str(p.heading)}</H>}
          {src ? (
            <div style={{ position: "relative", aspectRatio: "16 / 9", borderRadius: 14, overflow: "hidden" }}>
              <iframe
                src={src}
                title={str(p.heading) || "Video"}
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
              />
            </div>
          ) : (
            <EditorHint>Paste a YouTube or Vimeo link in the settings panel.</EditorHint>
          )}
        </>
      );
    }

    case "map": {
      const address = str(p.address).trim();
      if (!address) {
        return ctx.mode === "live" ? null : <EditorHint>Enter an address in the settings panel.</EditorHint>;
      }
      return (
        <iframe
          src={`https://maps.google.com/maps?q=${encodeURIComponent(address)}&output=embed`}
          title={`Map of ${address}`}
          loading="lazy"
          style={{ width: "100%", height: num(p.height, 360), border: 0, borderRadius: 14, display: "block" }}
        />
      );
    }

    case "html":
      return <div dangerouslySetInnerHTML={{ __html: str(p.code) }} />;

    case "gallery": {
      const all = asItems(p.items);
      const items = ctx.mode === "live" ? all.filter((it) => safeImageSrc(str(it.src))) : all;
      if (!items.length) {
        return ctx.mode === "live" ? null : <EditorHint>Add images in the settings panel.</EditorHint>;
      }
      const cols = Math.min(6, Math.max(2, Math.round(num(p.columns, 3))));
      const ratio = RATIOS[str(p.ratio)] ?? RATIOS.square;
      const gap = 12;
      const carousel = str(p.layout) === "carousel";
      const tiles = items.map((it, i) => (
        <div
          key={i}
          style={carousel ? { flex: `0 0 max(220px, calc((100% - ${gap * (cols - 1)}px) / ${cols}))`, scrollSnapAlign: "start" } : undefined}
        >
          <Linked href={str(it.link)}>
            <Img src={str(it.src)} alt={str(it.alt)} ratio={ratio} radius={10} />
          </Linked>
        </div>
      ));
      return (
        <>
          {str(p.heading) && <H edit={ed(ctx, "heading")}>{str(p.heading)}</H>}
          <div
            style={
              carousel
                ? {
                    display: "flex",
                    gap,
                    overflowX: "auto",
                    scrollSnapType: "x mandatory",
                    paddingBottom: 8,
                    marginTop: str(p.heading) ? 20 : 0,
                    WebkitOverflowScrolling: "touch",
                  }
                : {
                    display: "grid",
                    gridTemplateColumns: responsiveColumns(cols, gap, 140),
                    gap,
                    marginTop: str(p.heading) ? 20 : 0,
                  }
            }
          >
            {tiles}
          </div>
        </>
      );
    }

    case "columns": {
      const items = asItems(p.items);
      const ratio = RATIOS[str(p.ratio)] ?? RATIOS.landscape;
      return (
        <>
          {str(p.heading) && <H edit={ed(ctx, "heading")}>{str(p.heading)}</H>}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))",
              gap: 28,
              marginTop: str(p.heading) ? 24 : 0,
            }}
          >
            {items.map((it, i) => (
              <div key={i}>
                {safeImageSrc(str(it.image)) && (
                  <div style={{ marginBottom: 16 }}>
                    <Img src={str(it.image)} alt={str(it.title)} ratio={ratio} radius={12} />
                  </div>
                )}
                {str(it.title) && (
                  <H level="h3" size="s" sub edit={ed(ctx, `items.${i}.title`)}>
                    {str(it.title)}
                  </H>
                )}
                <Paragraphs text={str(it.text)} edit={ed(ctx, `items.${i}.text`, true)} />
                {str(it.linkLabel).trim() && (
                  <a href={safeHref(str(it.link))} style={{ color: ctx.accent, fontWeight: 600, textDecoration: "none" }}>
                    <span {...ed(ctx, `items.${i}.linkLabel`)}>{str(it.linkLabel)}</span> →
                  </a>
                )}
              </div>
            ))}
          </div>
        </>
      );
    }

    case "logos": {
      const all = asItems(p.items);
      const items = ctx.mode === "live" ? all.filter((it) => safeImageSrc(str(it.src))) : all;
      if (!items.length) {
        return ctx.mode === "live" ? null : <EditorHint>Add logos in the settings panel.</EditorHint>;
      }
      const height = num(p.height, 40);
      const gray = str(p.grayscale) !== "no";
      return (
        <>
          {str(p.heading) && (
            <div style={{ fontSize: 13, letterSpacing: 1.4, fontWeight: 700, textTransform: "uppercase", opacity: 0.6, marginBottom: 20 }} {...ed(ctx, "heading")}>
              {str(p.heading)}
            </div>
          )}
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: justify(block.style.align), gap: "24px 48px" }}>
            {items.map((it, i) => {
              const src = safeImageSrc(str(it.src));
              const logo = src ? (
                <img
                  src={src}
                  alt={str(it.alt)}
                  loading="lazy"
                  style={{
                    display: "block",
                    height,
                    width: "auto",
                    maxWidth: 180,
                    objectFit: "contain",
                    filter: gray ? "grayscale(1)" : undefined,
                    opacity: gray ? 0.75 : 1,
                  }}
                />
              ) : (
                <div
                  style={{
                    height,
                    width: height * 3,
                    borderRadius: 8,
                    background: "rgba(127,127,127,.14)",
                    display: "grid",
                    placeItems: "center",
                    fontSize: 12,
                    opacity: 0.7,
                  }}
                >
                  Logo
                </div>
              );
              const link = str(it.link).trim();
              return link ? (
                <a key={i} href={safeHref(link)}>
                  {logo}
                </a>
              ) : (
                <div key={i}>{logo}</div>
              );
            })}
          </div>
        </>
      );
    }

    case "countdown": {
      const { at, tz } = asDateTime(p.endsAt);
      const heading = str(p.heading) && <H edit={ed(ctx, "heading")}>{str(p.heading)}</H>;
      if (!at) {
        return ctx.mode === "live" ? null : (
          <>
            {heading}
            <EditorHint>Choose when your offer ends in the settings panel.</EditorHint>
          </>
        );
      }
      const left = Date.parse(at) - Date.now();
      if (left <= 0 && ctx.mode === "live") return null;
      const live = ctx.mode === "live";
      // On the storefront the script fills in the digits. Until it runs they stay hidden, so a page whose
      // scripts are blocked never shows stale numbers, and the published HTML doesn't change every second.
      // Elsewhere (editor, preview, thumbnails) the time left is drawn once.
      const ticking = ctx.scripts;
      const parts = ticking ? { d: 0, h: 0, m: 0, s: 0 } : splitDuration(left);
      return (
        <>
          {heading}
          {str(p.text) && <Paragraphs text={str(p.text)} edit={ed(ctx, "text", true)} />}
          {!live && left <= 0 && (
            <div style={{ margin: "8px 0 16px" }}>
              <EditorHint>This countdown has ended, so it&apos;s hidden on your store.</EditorHint>
            </div>
          )}
          <div
            data-pn-countdown={at}
            role="timer"
            style={{
              display: ticking ? "none" : "flex",
              flexWrap: "wrap",
              gap: 12,
              justifyContent: justify(block.style.align),
              margin: "16px 0 8px",
            }}
          >
            {UNITS.map(([key, label]) => (
              <div
                key={key}
                style={{
                  minWidth: 76,
                  padding: "14px 10px",
                  borderRadius: 12,
                  background: "rgba(127,127,127,.12)",
                  textAlign: "center",
                }}
              >
                <div
                  data-u={key}
                  suppressHydrationWarning
                  style={{ fontSize: 34, fontWeight: 700, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}
                >
                  {String(parts[key]).padStart(2, "0")}
                </div>
                <div style={{ fontSize: 12, marginTop: 6, opacity: 0.7, textTransform: "uppercase", letterSpacing: 1 }}>
                  {label}
                </div>
              </div>
            ))}
          </div>
          {ticking && <script dangerouslySetInnerHTML={{ __html: COUNTDOWN_JS }} />}
          <p style={{ fontSize: 14, opacity: 0.7, margin: "8px 0 0" }}>Ends {formatEnd(at, tz)}</p>
          <Button label={str(p.buttonLabel)} href={str(p.buttonLink)} accent={ctx.accent} edit={ed(ctx, "buttonLabel")} />
        </>
      );
    }

    case "header":
      return renderHeader(block, ctx);

    case "footer":
      return renderFooter(block, ctx);

    default:
      return null;
  }
}

function inputStyle(extra: CSSProperties = {}): CSSProperties {
  return {
    padding: "12px 14px",
    borderRadius: 10,
    border: "1px solid rgba(0,0,0,.18)",
    font: "inherit",
    fontSize: 15,
    background: "#fff",
    color: "#222",
    boxSizing: "border-box",
    width: "100%",
    ...extra,
  };
}

function submitStyle(accent: string): CSSProperties {
  return {
    padding: "12px 22px",
    borderRadius: BTN_RADIUS,
    textTransform: BTN_CASE,
    border: 0,
    background: accent,
    color: BTN_TEXT,
    fontWeight: 600,
    fontSize: 15,
    cursor: "pointer",
  };
}
