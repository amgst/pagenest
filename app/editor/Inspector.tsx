// Right-hand settings panel: block content, block style, and page settings.
import { useRef, useState } from "react";
import { ChevronDown, ChevronUp, ImagePlus, Loader2, Plus, Trash2, X } from "lucide-react";
import { sizedImage, type ResolvedData } from "./render";
import {
  asItems,
  asStringArray,
  BLOCK_MAP,
  num,
  asDateTime,
  str,
  type Block,
  type BlockStyle,
  type Field,
  type PageDoc,
  type Props,
} from "./schema";

export interface PickerApi {
  pickProducts(current: string[]): Promise<string[] | null>;
  pickCollection(current: string): Promise<string | null>;
  upload(file: File, alt: string): Promise<string>;
}

// ---------- block content ----------

export function ContentPanel({
  block,
  data,
  onProps,
  api,
}: {
  block: Block;
  data: ResolvedData;
  onProps: (patch: Props, coalesceKey?: string) => void;
  api: PickerApi;
}) {
  const def = BLOCK_MAP[block.type];
  if (!def.fields.length) {
    return <p className="pn-note">This element has no content settings. Use the Style tab to adjust spacing.</p>;
  }
  return (
    <>
      {def.fields.map((f) => (
        <FieldControl
          key={f.key}
          field={f}
          value={block.props[f.key]}
          onChange={(v) => onProps({ [f.key]: v }, `${block.id}.${f.key}`)}
          data={data}
          api={api}
          idPrefix={block.id}
        />
      ))}
    </>
  );
}

function FieldControl({
  field,
  value,
  onChange,
  data,
  api,
  idPrefix,
}: {
  field: Field;
  value: unknown;
  onChange: (v: unknown) => void;
  data: ResolvedData;
  api: PickerApi;
  idPrefix: string;
}) {
  const id = `${idPrefix}-${field.key}`;
  switch (field.kind) {
    case "text":
    case "url":
      return (
        <div className="pn-field">
          <label htmlFor={id}>{field.label}</label>
          <input
            id={id}
            type="text"
            inputMode={field.kind === "url" ? "url" : undefined}
            placeholder={field.kind === "url" ? "/collections/all or https://…" : undefined}
            value={str(value)}
            onChange={(e) => onChange(e.target.value)}
          />
          {"help" in field && field.help && <small>{field.help}</small>}
        </div>
      );
    case "textarea":
      return (
        <div className="pn-field">
          <label htmlFor={id}>{field.label}</label>
          <textarea id={id} value={str(value)} onChange={(e) => onChange(e.target.value)} rows={field.key === "code" ? 8 : 4} className={field.key === "code" ? "pn-mono" : undefined} />
          {field.help && <small>{field.help}</small>}
        </div>
      );
    case "number":
      return (
        <div className="pn-field">
          <label htmlFor={id}>
            {field.label} <span className="pn-value">{num(value, field.min)}</span>
          </label>
          <input
            id={id}
            type="range"
            min={field.min}
            max={field.max}
            step={field.step ?? 1}
            value={num(value, field.min)}
            onChange={(e) => onChange(Number(e.target.value))}
          />
        </div>
      );
    case "select":
      return (
        <div className="pn-field">
          <label htmlFor={id}>{field.label}</label>
          <select id={id} value={str(value)} onChange={(e) => onChange(e.target.value)}>
            {field.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      );
    case "image":
      return <ImageField id={id} label={field.label} value={str(value)} onChange={onChange} api={api} />;
    case "datetime": {
      const { at } = asDateTime(value);
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      return (
        <div className="pn-field">
          <label htmlFor={id}>{field.label}</label>
          <input
            id={id}
            type="datetime-local"
            value={toLocalInput(at)}
            // The server renders in its own time zone; the browser shows the merchant's.
            suppressHydrationWarning
            onChange={(e) => {
              const d = new Date(e.target.value);
              onChange(Number.isNaN(d.getTime()) ? { at: "", tz: "" } : { at: d.toISOString(), tz: zone });
            }}
          />
          <small suppressHydrationWarning>
            {field.help ? `${field.help} ` : ""}Time zone: {zone}.
          </small>
        </div>
      );
    }
    case "products":
      return <ProductsField label={field.label} value={asStringArray(value)} onChange={onChange} data={data} api={api} />;
    case "collection":
      return <CollectionField label={field.label} value={str(value)} onChange={onChange} data={data} api={api} />;
    case "list":
      return (
        <ListField
          field={field}
          items={asItems(value)}
          onChange={onChange}
          data={data}
          api={api}
          idPrefix={id}
        />
      );
  }
}

/** ISO time -> the "YYYY-MM-DDTHH:mm" local time a datetime-local input shows. */
function toLocalInput(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function ImageField({
  id,
  label,
  value,
  onChange,
  api,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  api: PickerApi;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      onChange(await api.upload(file, ""));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="pn-field">
      <label htmlFor={id}>{label}</label>
      <div
        className="pn-image-drop"
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) e.preventDefault();
        }}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          void onFile(e.dataTransfer.files[0]);
        }}
      >
        {value ? (
          <div className="pn-image-preview">
            <img src={value} alt="" />
            <button type="button" className="pn-icon-btn" title="Remove image" onClick={() => onChange("")}>
              <X size={14} />
            </button>
          </div>
        ) : (
          <div className="pn-image-empty">
            <ImagePlus size={22} />
            <span>Drop an image or</span>
          </div>
        )}
        <button type="button" className="pn-btn pn-btn-small" disabled={busy} onClick={() => fileRef.current?.click()}>
          {busy ? <Loader2 size={14} className="pn-spin" /> : null}
          {busy ? "Uploading…" : value ? "Replace" : "Upload image"}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp"
          hidden
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
      </div>
      <input id={id} type="text" placeholder="…or paste an https:// image URL" value={value} onChange={(e) => onChange(e.target.value)} />
      {error && <small className="pn-error">{error}</small>}
    </div>
  );
}

function ProductsField({
  label,
  value,
  onChange,
  data,
  api,
}: {
  label: string;
  value: string[];
  onChange: (v: string[]) => void;
  data: ResolvedData;
  api: PickerApi;
}) {
  return (
    <div className="pn-field">
      <span className="pn-label">{label}</span>
      {value.length > 0 && (
        <ul className="pn-resource-list">
          {value.map((id, i) => {
            const p = data.products[id];
            return (
              <li key={id}>
                {p?.image ? <img src={sizedImage(p.image.url, 80)} alt="" /> : <span className="pn-thumb" />}
                <span className="pn-resource-title">{p ? p.title : "Product unavailable"}</span>
                <button type="button" className="pn-icon-btn" title="Move up" disabled={i === 0} onClick={() => onChange(move(value, i, i - 1))}>
                  <ChevronUp size={14} />
                </button>
                <button type="button" className="pn-icon-btn" title="Remove" onClick={() => onChange(value.filter((x) => x !== id))}>
                  <X size={14} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <button
        type="button"
        className="pn-btn"
        onClick={async () => {
          const ids = await api.pickProducts(value);
          if (ids) onChange(ids);
        }}
      >
        <Plus size={15} /> {value.length ? "Change products" : "Choose products"}
      </button>
    </div>
  );
}

function CollectionField({
  label,
  value,
  onChange,
  data,
  api,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  data: ResolvedData;
  api: PickerApi;
}) {
  const c = value ? data.collections[value] : undefined;
  return (
    <div className="pn-field">
      <span className="pn-label">{label}</span>
      {value && (
        <ul className="pn-resource-list">
          <li>
            <span className="pn-thumb" />
            <span className="pn-resource-title">
              {c ? `${c.title} (${c.products.length}${c.products.length >= 24 ? "+" : ""} products)` : "Collection unavailable"}
            </span>
            <button type="button" className="pn-icon-btn" title="Remove" onClick={() => onChange("")}>
              <X size={14} />
            </button>
          </li>
        </ul>
      )}
      <button
        type="button"
        className="pn-btn"
        onClick={async () => {
          const id = await api.pickCollection(value);
          if (id) onChange(id);
        }}
      >
        <Plus size={15} /> {value ? "Change collection" : "Choose collection"}
      </button>
    </div>
  );
}

function ListField({
  field,
  items,
  onChange,
  data,
  api,
  idPrefix,
}: {
  field: Extract<Field, { kind: "list" }>;
  items: Props[];
  onChange: (v: Props[]) => void;
  data: ResolvedData;
  api: PickerApi;
  idPrefix: string;
}) {
  const [open, setOpen] = useState<number | null>(0);
  const summaryKey = field.itemFields[0]?.key === "icon" ? field.itemFields[1]?.key : field.itemFields[0]?.key;
  return (
    <div className="pn-field">
      <span className="pn-label">{field.label}</span>
      <div className="pn-list">
        {items.map((item, i) => (
          <div className="pn-list-item" key={i}>
            <div className="pn-list-head">
              <button type="button" className="pn-list-toggle" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}>
                {open === i ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                <span>{str(item[summaryKey ?? ""]) || `${field.itemLabel} ${i + 1}`}</span>
              </button>
              <button type="button" className="pn-icon-btn" title="Move up" disabled={i === 0} onClick={() => { onChange(move(items, i, i - 1)); setOpen(i - 1); }}>
                <ChevronUp size={14} />
              </button>
              <button type="button" className="pn-icon-btn" title="Move down" disabled={i === items.length - 1} onClick={() => { onChange(move(items, i, i + 1)); setOpen(i + 1); }}>
                <ChevronDown size={14} />
              </button>
              <button type="button" className="pn-icon-btn pn-danger" title="Remove" onClick={() => { onChange(items.filter((_, j) => j !== i)); setOpen(null); }}>
                <Trash2 size={14} />
              </button>
            </div>
            {open === i && (
              <div className="pn-list-body">
                {field.itemFields.map((f) => (
                  <FieldControl
                    key={f.key}
                    field={f}
                    value={item[f.key]}
                    onChange={(v) => onChange(items.map((it, j) => (j === i ? { ...it, [f.key]: v } : it)))}
                    data={data}
                    api={api}
                    idPrefix={`${idPrefix}-${i}`}
                  />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <button
        type="button"
        className="pn-btn"
        onClick={() => {
          onChange([...items, structuredClone(field.newItem)]);
          setOpen(items.length);
        }}
      >
        <Plus size={15} /> Add {field.itemLabel.toLowerCase()}
      </button>
    </div>
  );
}

function move<T>(arr: T[], from: number, to: number): T[] {
  if (to < 0 || to >= arr.length) return arr;
  const a = [...arr];
  const [x] = a.splice(from, 1);
  a.splice(to, 0, x);
  return a;
}

// ---------- block style ----------

export function StylePanel({
  block,
  onStyle,
}: {
  block: Block;
  onStyle: (patch: Partial<BlockStyle>, coalesceKey?: string) => void;
}) {
  const s = block.style;
  const k = (name: string) => `${block.id}.style.${name}`;
  return (
    <>
      <ColorField id={`${block.id}-bg`} label="Background" value={s.bg} onChange={(v) => onStyle({ bg: v }, k("bg"))} />
      <ColorField id={`${block.id}-color`} label="Text color" value={s.color} onChange={(v) => onStyle({ color: v }, k("color"))} />
      <div className="pn-field">
        <span className="pn-label">Alignment</span>
        <Segmented
          value={s.align}
          options={[
            ["left", "Left"],
            ["center", "Center"],
            ["right", "Right"],
          ]}
          onChange={(v) => onStyle({ align: v as BlockStyle["align"] })}
        />
      </div>
      <div className="pn-field">
        <span className="pn-label">Content width</span>
        <Segmented
          value={s.width}
          options={[
            ["narrow", "Narrow"],
            ["normal", "Normal"],
            ["full", "Full"],
          ]}
          onChange={(v) => onStyle({ width: v as BlockStyle["width"] })}
        />
      </div>
      <div className="pn-field">
        <label htmlFor={`${block.id}-pad`}>
          Vertical padding <span className="pn-value">{s.padY}px</span>
        </label>
        <input
          id={`${block.id}-pad`}
          type="range"
          min={0}
          max={160}
          step={4}
          value={s.padY}
          onChange={(e) => onStyle({ padY: Number(e.target.value) }, k("padY"))}
        />
      </div>
      <label className="pn-check">
        <input type="checkbox" checked={s.hidden} onChange={(e) => onStyle({ hidden: e.target.checked })} />
        Hide on storefront
      </label>
    </>
  );
}

const SWATCHES = ["#ffffff", "#faf7f5", "#fff1ed", "#eef3ee", "#eef2f8", "#25272d", "#e94d59"];

function ColorField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    setText(value);
  }
  return (
    <div className="pn-field">
      <label htmlFor={id}>{label}</label>
      <div className="pn-color-row">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={`${label} picker`} />
        <input
          id={id}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (/^#[0-9a-f]{6}$/i.test(e.target.value)) onChange(e.target.value.toLowerCase());
          }}
        />
      </div>
      <div className="pn-swatches">
        {SWATCHES.map((c) => (
          <button
            type="button"
            key={c}
            title={c}
            className={c === value ? "on" : ""}
            style={{ background: c }}
            onClick={() => onChange(c)}
          />
        ))}
      </div>
    </div>
  );
}

function Segmented({
  value,
  options,
  onChange,
}: {
  value: string;
  options: [string, string][];
  onChange: (v: string) => void;
}) {
  return (
    <div className="pn-segmented" role="radiogroup">
      {options.map(([v, l]) => (
        <button type="button" role="radio" aria-checked={value === v} key={v} className={value === v ? "on" : ""} onClick={() => onChange(v)}>
          {l}
        </button>
      ))}
    </div>
  );
}

// ---------- page settings ----------

export function PagePanel({
  title,
  handle,
  doc,
  shopUrl,
  onTitle,
  onHandle,
  onDoc,
}: {
  title: string;
  handle: string;
  doc: PageDoc;
  shopUrl: string;
  onTitle: (v: string) => void;
  onHandle: (v: string) => void;
  onDoc: (patch: Partial<PageDoc>, coalesceKey?: string) => void;
}) {
  const host = shopUrl.replace(/^https?:\/\//, "");
  const shownHandle = handle || "(from title)";
  const seoTitle = doc.seoTitle || title;
  const seoDesc = doc.seoDescription;
  return (
    <>
      <div className="pn-field">
        <label htmlFor="pn-title">Page title</label>
        <input id="pn-title" value={title} maxLength={255} onChange={(e) => onTitle(e.target.value)} />
      </div>
      <div className="pn-field">
        <label htmlFor="pn-handle">URL</label>
        <div className="pn-prefix-input">
          <span>/pages/</span>
          <input id="pn-handle" value={handle} placeholder="made-from-title" onChange={(e) => onHandle(e.target.value)} />
        </div>
        <small>
          {host}/pages/{shownHandle}
        </small>
      </div>
      <ColorField id="pn-accent" label="Accent color (buttons, highlights)" value={doc.accent} onChange={(v) => onDoc({ accent: v }, "accent")} />
      <div className="pn-field">
        <label className="pn-check">
          <input type="checkbox" checked={doc.fullWidth} onChange={(e) => onDoc({ fullWidth: e.target.checked })} />
          Full width
        </label>
        <small>
          {doc.fullWidth
            ? "Sections stretch across the whole screen on your store."
            : "Sections stay inside your theme's page column."}
        </small>
      </div>

      <h4 className="pn-subhead">Search engine listing</h4>
      <div className="pn-serp">
        <div className="pn-serp-url">{host} › pages › {shownHandle}</div>
        <div className="pn-serp-title">{seoTitle || "Page title"}</div>
        <div className="pn-serp-desc">{seoDesc || "Add a description to control how this page appears in search results."}</div>
      </div>
      <div className="pn-field">
        <label htmlFor="pn-seo-title">
          Meta title <span className="pn-value">{doc.seoTitle.length}/70</span>
        </label>
        <input id="pn-seo-title" value={doc.seoTitle} placeholder={title} onChange={(e) => onDoc({ seoTitle: e.target.value }, "seoTitle")} />
      </div>
      <div className="pn-field">
        <label htmlFor="pn-seo-desc">
          Meta description <span className="pn-value">{doc.seoDescription.length}/160</span>
        </label>
        <textarea id="pn-seo-desc" rows={3} value={doc.seoDescription} onChange={(e) => onDoc({ seoDescription: e.target.value }, "seoDescription")} />
      </div>
    </>
  );
}
