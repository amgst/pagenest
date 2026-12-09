// The Global styles dialog: store-wide color schemes, fonts and buttons, shared by every PageNest page.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Loader2, MousePointer2, Palette, RotateCcw, Type, X } from "lucide-react";
import { ColorField, FontSelect, Segmented } from "./Inspector";
import { FONT_MAP } from "./schema";
import { fontImportFor } from "./styles";
import {
  DEFAULT_SCHEMES,
  HEADING_WEIGHTS,
  PILL,
  schemeName,
  type ColorScheme,
  type GlobalStyles,
} from "./globalStyles";

export type StylesTab = "schemes" | "typography" | "buttons";

const TABS: { id: StylesTab; group: string; label: string; icon: typeof Palette }[] = [
  { id: "schemes", group: "Properties", label: "Color schemes", icon: Palette },
  { id: "typography", group: "Properties", label: "Typography", icon: Type },
  { id: "buttons", group: "Elements", label: "Buttons", icon: MousePointer2 },
];

const WEIGHT_LABELS: Record<number, string> = { 0: "Default", 400: "Regular", 500: "Medium", 600: "Semibold", 700: "Bold", 800: "Extra bold" };
const SHAPES: [string, string][] = [
  ["0", "Square"],
  ["6", "Soft"],
  ["12", "Rounded"],
  [String(PILL), "Pill"],
];

const fontFamily = (id: string) => FONT_MAP[id]?.css || "inherit";

export function GlobalStylesDialog({
  styles,
  initialTab,
  usage,
  saving,
  onClose,
  onSave,
}: {
  styles: GlobalStyles;
  initialTab: StylesTab;
  /** Sections on the open page using each scheme. */
  usage: Record<string, number>;
  saving: boolean;
  onClose: () => void;
  onSave: (styles: GlobalStyles) => void;
}) {
  const [draft, setDraft] = useState(styles);
  const [tab, setTab] = useState<StylesTab>(initialTab);
  const [schemeId, setSchemeId] = useState(styles.schemes[0].id);
  const dirty = JSON.stringify(draft) !== JSON.stringify(styles);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);

  const set = (patch: Partial<GlobalStyles>) => setDraft((d) => ({ ...d, ...patch }));
  const setScheme = (id: string, patch: Partial<ColorScheme>) =>
    setDraft((d) => ({ ...d, schemes: d.schemes.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  const current = TABS.find((t) => t.id === tab)!;
  const scheme = draft.schemes.find((c) => c.id === schemeId)!;
  const defaults = DEFAULT_SCHEMES.find((c) => c.id === schemeId)!;
  const isDefault = (["bg", "text", "button", "buttonText"] as const).every((k) => scheme[k] === defaults[k]);

  return (
    // Clicking the backdrop closes, like the close button; Escape (bubbling up from the dialog) does too.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      className="pn-dialog-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && !saving && onClose()}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !saving) onClose();
      }}
    >
      <div
        ref={ref}
        className="pn-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pn-gs-title"
        tabIndex={-1}
      >
        <header className="pn-dialog-head">
          <h2 id="pn-gs-title">Global styles</h2>
          <button type="button" className="pn-icon-btn" title="Close" onClick={onClose} disabled={saving}>
            <X size={18} />
          </button>
        </header>

        <div className="pn-gs">
          <nav className="pn-gs-nav" aria-label="Global styles">
            {["Properties", "Elements"].map((group) => (
              <div key={group} className="pn-gs-navgroup">
                <h3>{group}</h3>
                {TABS.filter((t) => t.group === group).map((t) => (
                  <button type="button" key={t.id} className={tab === t.id ? "on" : ""} aria-current={tab === t.id} onClick={() => setTab(t.id)}>
                    <t.icon size={16} /> {t.label}
                  </button>
                ))}
              </div>
            ))}
          </nav>

          <section className="pn-gs-main">
            <div className="pn-gs-crumb">
              {current.group} <span>/</span> <b>{current.label}</b>
            </div>
            <div className="pn-gs-content">
              {tab === "schemes" && (
                <>
                  <p className="pn-note">
                    Pick a scheme for a section in its Style tab. Changing a scheme here restyles every section that uses it, on
                    every page.
                  </p>
                  <div className="pn-gs-schemes" role="radiogroup" aria-label="Color schemes">
                    {draft.schemes.map((c) => (
                      <button
                        type="button"
                        role="radio"
                        aria-checked={c.id === schemeId}
                        key={c.id}
                        className={`pn-gs-scheme${c.id === schemeId ? " on" : ""}`}
                        onClick={() => setSchemeId(c.id)}
                      >
                        <span className="pn-gs-scheme-name">
                          <Palette size={15} /> {schemeName(c.id)}
                          {usage[c.id] ? (
                            <em>
                              {usage[c.id]} section{usage[c.id] === 1 ? "" : "s"} on this page
                            </em>
                          ) : null}
                        </span>
                        <SchemeSample scheme={c} radius={draft.buttonRadius} />
                      </button>
                    ))}
                  </div>
                  <div className="pn-gs-editor">
                    <div className="pn-gs-editor-head">
                      <b>Edit {schemeName(scheme.id)}</b>
                      <button type="button" className="pn-link" disabled={isDefault} onClick={() => setScheme(scheme.id, defaults)}>
                        <RotateCcw size={12} /> Reset
                      </button>
                    </div>
                    <div className="pn-gs-colors">
                      <ColorField id="pn-gs-bg" label="Background" value={scheme.bg} onChange={(v) => setScheme(scheme.id, { bg: v })} />
                      <ColorField id="pn-gs-text" label="Text" value={scheme.text} onChange={(v) => setScheme(scheme.id, { text: v })} />
                      <ColorField id="pn-gs-button" label="Button" value={scheme.button} onChange={(v) => setScheme(scheme.id, { button: v })} />
                      <ColorField
                        id="pn-gs-button-text"
                        label="Button text"
                        value={scheme.buttonText}
                        onChange={(v) => setScheme(scheme.id, { buttonText: v })}
                      />
                    </div>
                  </div>
                </>
              )}

              {tab === "typography" && (
                <div className="pn-gs-split">
                  <div>
                    <FontSelect id="pn-gs-heading-font" label="Heading font" value={draft.headingFont} inheritLabel="Theme font" onChange={(v) => set({ headingFont: v })} />
                    <div className="pn-field">
                      <label htmlFor="pn-gs-heading-weight">Heading weight</label>
                      <select id="pn-gs-heading-weight" value={draft.headingWeight} onChange={(e) => set({ headingWeight: Number(e.target.value) })}>
                        {HEADING_WEIGHTS.map((w) => (
                          <option key={w} value={w}>
                            {WEIGHT_LABELS[w]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <FontSelect id="pn-gs-body-font" label="Text font" value={draft.bodyFont} inheritLabel="Theme font" onChange={(v) => set({ bodyFont: v })} />
                    <p className="pn-note">Pages and sections can still choose their own fonts; these apply wherever they don&apos;t.</p>
                  </div>
                  <TypePreview styles={draft} />
                </div>
              )}

              {tab === "buttons" && (
                <div className="pn-gs-split">
                  <div>
                    <div className="pn-field">
                      <span className="pn-label">Shape</span>
                      <Segmented value={String(draft.buttonRadius)} options={SHAPES} onChange={(v) => set({ buttonRadius: Number(v) })} />
                    </div>
                    <div className="pn-field">
                      <span className="pn-label">Letter case</span>
                      <Segmented
                        value={draft.buttonCase}
                        options={[
                          ["none", "As typed"],
                          ["uppercase", "UPPERCASE"],
                        ]}
                        onChange={(v) => set({ buttonCase: v as GlobalStyles["buttonCase"] })}
                      />
                    </div>
                    <p className="pn-note">Button colors come from each section&apos;s color scheme, or the page&apos;s accent color.</p>
                  </div>
                  <div className="pn-gs-preview pn-gs-buttons">
                    {[draft.schemes[0], draft.schemes[4]].map((c) => (
                      <div key={c.id} style={{ background: c.bg, color: c.text }}>
                        <span style={buttonStyle(c, draft)}>Shop now</span>
                        <span style={{ ...buttonStyle(c, draft), background: "transparent", color: c.button }}>Learn more</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        <footer className="pn-dialog-foot">
          <small>Applies to every PageNest page. Your live pages are updated when you save.</small>
          <button type="button" className="pn-btn" onClick={onClose} disabled={saving}>
            {dirty ? "Discard" : "Close"}
          </button>
          <button type="button" className="pn-btn pn-btn-primary" disabled={!dirty || saving} onClick={() => onSave(draft)}>
            {saving && <Loader2 size={15} className="pn-spin" />}
            Save
          </button>
        </footer>
      </div>
    </div>
  );
}

function buttonStyle(c: ColorScheme, s: GlobalStyles): CSSProperties {
  return {
    display: "inline-block",
    background: c.button,
    color: c.buttonText,
    border: `2px solid ${c.button}`,
    borderRadius: s.buttonRadius,
    textTransform: s.buttonCase,
    padding: "10px 20px",
    fontWeight: 600,
    fontSize: 14,
  };
}

function SchemeSample({ scheme, radius }: { scheme: ColorScheme; radius: number }) {
  return (
    <span className="pn-gs-sample" style={{ background: scheme.bg, color: scheme.text }} aria-hidden="true">
      <b>Aa</b>
      <i style={{ background: scheme.button, borderRadius: Math.min(radius, 10) }}>
        <u style={{ background: scheme.buttonText }} />
      </i>
    </span>
  );
}

function TypePreview({ styles }: { styles: GlobalStyles }) {
  const css = fontImportFor([styles.headingFont, styles.bodyFont]);
  return (
    <div className="pn-gs-preview pn-gs-type">
      {css && <style dangerouslySetInnerHTML={{ __html: css }} />}
      <h3 style={{ fontFamily: fontFamily(styles.headingFont), fontWeight: styles.headingWeight || 700 }}>
        Make every moment feel special.
      </h3>
      <p style={{ fontFamily: fontFamily(styles.bodyFont) }}>
        Discover pieces made for everyday living, designed in small batches by people who love what they do.
      </p>
      <small>“Theme font” follows your store&apos;s theme, so the preview uses a stand-in.</small>
    </div>
  );
}
