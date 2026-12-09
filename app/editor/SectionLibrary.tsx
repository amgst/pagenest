// The editor's Sections tab: categories of ready-made sections, and a flyout that previews them.
import { memo, useMemo, type DragEvent } from "react";
import { ChevronRight, Search, X } from "lucide-react";
import { SECTION_ICONS } from "./icons";
import { PageView } from "./render";
import { newDoc, type PageDoc } from "./schema";
import type { GlobalStyles } from "./globalStyles";
import {
  PREVIEW_DATA,
  previewSection,
  SECTION_CATEGORIES,
  searchSections,
  sectionsIn,
  type SectionCategoryId,
  type SectionPreset,
} from "./sections";

type Fonts = Pick<PageDoc, "accent" | "headingFont" | "bodyFont"> & { styles: GlobalStyles };

/** Make the preview's links and form fields unreachable by keyboard; it is only a picture. */
const makeInert = (el: HTMLElement | null) => el?.setAttribute("inert", "");

const SectionPreview = memo(function SectionPreview({ preset, accent, headingFont, bodyFont, styles }: { preset: SectionPreset } & Fonts) {
  const doc = useMemo(
    () => ({ ...newDoc([previewSection(preset)]), accent, headingFont, bodyFont }),
    [preset, accent, headingFont, bodyFont],
  );
  return (
    <div className="pn-sec-thumb" aria-hidden="true" ref={makeInert}>
      <div className="pn-sec-scale">
        <PageView doc={doc} data={PREVIEW_DATA} mode="editor" thumbnail styles={styles} />
      </div>
    </div>
  );
});

export function SectionsTab({
  query,
  onQuery,
  active,
  onOpen,
}: {
  query: string;
  onQuery: (q: string) => void;
  active: SectionCategoryId | null;
  onOpen: (id: SectionCategoryId) => void;
}) {
  return (
    <div className="pn-panel-body">
      <label className="pn-search">
        <Search size={15} />
        <input placeholder="Search sections…" value={query} onChange={(e) => onQuery(e.target.value)} aria-label="Search sections" />
      </label>
      <h4 className="pn-subhead">Section templates</h4>
      <ul className="pn-sec-cats">
        {SECTION_CATEGORIES.map((c) => {
          const Icon = SECTION_ICONS[c.id];
          const on = active === c.id && !query.trim();
          return (
            <li key={c.id}>
              <button type="button" className={on ? "on" : ""} aria-expanded={on} onClick={() => onOpen(c.id)}>
                <Icon size={16} />
                <span>{c.label}</span>
                <span className="pn-count">{sectionsIn(c.id).length}</span>
                <ChevronRight size={14} className="pn-chev" />
              </button>
            </li>
          );
        })}
      </ul>
      <div className="pn-help">
        <b>Tip</b>
        <p>Pick a category to preview its sections. Click one to add it below the selected section, or drag it onto the page.</p>
      </div>
    </div>
  );
}

export function SectionFlyout({
  category,
  query,
  dragging,
  onClose,
  onInsert,
  onDragStart,
  onDragEnd,
  ...fonts
}: {
  category: SectionCategoryId | null;
  query: string;
  dragging: boolean;
  onClose: () => void;
  onInsert: (preset: SectionPreset) => void;
  onDragStart: (e: DragEvent, preset: SectionPreset) => void;
  onDragEnd: () => void;
} & Fonts) {
  const q = query.trim();
  const items = q ? searchSections(q) : category ? sectionsIn(category) : [];
  const title = q ? `Results for “${q}”` : SECTION_CATEGORIES.find((c) => c.id === category)?.label ?? "";
  return (
    <div className={`pn-flyout${dragging ? " is-dragging" : ""}`} role="region" aria-label={`${title} sections`}>
      <div className="pn-flyout-head">
        <b>{title}</b>
        <button type="button" className="pn-icon-btn" title="Close (Esc)" onClick={onClose}>
          <X size={16} />
        </button>
      </div>
      <div className="pn-flyout-body">
        {items.map((p) => (
          <div className="pn-sec-card" key={p.id}>
            <SectionPreview preset={p} {...fonts} />
            <span className="pn-sec-name">{p.name}</span>
            <button
              type="button"
              className="pn-sec-add"
              aria-label={`Add ${p.name}`}
              title={`Add ${p.name} (or drag onto the page)`}
              draggable
              onDragStart={(e) => onDragStart(e, p)}
              onDragEnd={onDragEnd}
              onClick={() => onInsert(p)}
            />
          </div>
        ))}
        {!items.length && <p className="pn-note">No sections match “{q}”. Try the Elements tab.</p>}
      </div>
    </div>
  );
}
