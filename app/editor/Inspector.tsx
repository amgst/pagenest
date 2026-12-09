// Right-hand settings panel: block content, block style, and page settings.
import { useRef, useState, type ReactNode } from "react";
import {
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Loader2,
  Monitor,
  Plus,
  RotateCcw,
  Smartphone,
  Tablet,
  Trash2,
  X,
} from "lucide-react";
import { sizedImage, type ResolvedData } from "./render";
import {
  asItems,
  asStringArray,
  BLOCK_MAP,
  num,
  asDateTime,
  FONT_MAP,
  FONTS,
  resolveResponsive,
  str,
  toAnchor,
  type Block,
  type BlockStyle,
  type Device,
  type ResponsiveStyle,
  type Field,
  type PageDoc,
  type Props,
} from "./schema";
import { schemeName, schemeOf, type GlobalStyles } from "./globalStyles";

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

const DEVICE_ICONS: [Device, typeof Monitor, string][] = [
  ["desktop", Monitor, "Desktop"],
  ["tablet", Tablet, "Tablet"],
  ["mobile", Smartphone, "Mobile"],
];

/** Collapsible group of style settings. */
function Group({ title, open = false, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details className="pn-style-group" open={open}>
      <summary>{title}</summary>
      <div className="pn-style-group-body">{children}</div>
    </details>
  );
}

/**
 * Label for a setting that can differ per device: shows which device is being edited (switching it
 * also switches the canvas, like the toolbar) and offers to reset a tablet/mobile override.
 */
function ResponsiveLabel({
  htmlFor,
  label,
  value,
  device,
  onDevice,
  onReset,
}: {
  htmlFor?: string;
  label: string;
  value?: string;
  device: Device;
  onDevice: (d: Device) => void;
  /** Present when this device overrides the value it would otherwise inherit. */
  onReset?: () => void;
}) {
  return (
    <div className="pn-resp-label">
      {htmlFor ? <label htmlFor={htmlFor}>{label}</label> : <span className="pn-label">{label}</span>}
      <span className="pn-resp-devices" role="radiogroup" aria-label={`${label}: device`}>
        {DEVICE_ICONS.map(([d, Icon, name]) => (
          <button
            type="button"
            key={d}
            role="radio"
            aria-checked={device === d}
            className={device === d ? "on" : ""}
            title={`Edit for ${name.toLowerCase()}`}
            onClick={() => onDevice(d)}
          >
            <Icon size={12} />
          </button>
        ))}
      </span>
      {onReset && (
        <button type="button" className="pn-resp-reset" title={`Use the ${device === "mobile" ? "tablet" : "desktop"} value`} onClick={onReset}>
          <RotateCcw size={12} />
        </button>
      )}
      {value !== undefined && <span className="pn-value">{value}</span>}
    </div>
  );
}

/** A range slider with a number box, as most style values need both. */
function Slider({
  id,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  id: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  return (
    <div className="pn-slider">
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label="Value"
        onChange={(e) => {
          const n = Number(e.target.value);
          if (e.target.value !== "" && Number.isFinite(n)) onChange(clamp(n));
        }}
      />
    </div>
  );
}

export function StylePanel({
  block,
  device,
  onDevice,
  onStyle,
  api,
  styles,
  onEditSchemes,
}: {
  block: Block;
  device: Device;
  onDevice: (d: Device) => void;
  onStyle: (patch: Partial<BlockStyle>, coalesceKey?: string) => void;
  api: PickerApi;
  styles: GlobalStyles;
  onEditSchemes: () => void;
}) {
  const s = block.style;
  const scheme = schemeOf(s, styles);
  const id = (name: string) => `${block.id}-${name}`;
  const k = (name: string) => `${block.id}.style.${name}`;

  // Responsive values: desktop edits the base value, tablet/mobile store an override.
  const get = <K extends keyof ResponsiveStyle>(key: K) => resolveResponsive(s, key, device);
  const set = <K extends keyof ResponsiveStyle>(key: K, v: ResponsiveStyle[K]) => {
    if (device === "desktop") onStyle({ [key]: v } as Partial<BlockStyle>, k(key));
    else onStyle({ [device]: { ...s[device], [key]: v } } as Partial<BlockStyle>, k(`${device}.${key}`));
  };
  const resetFor = (key: keyof ResponsiveStyle) =>
    device !== "desktop" && s[device][key] !== undefined
      ? () => {
          const rest = { ...s[device] };
          delete rest[key];
          onStyle({ [device]: rest } as Partial<BlockStyle>);
        }
      : undefined;
  const resp = (key: keyof ResponsiveStyle, label: string, value?: string) => (
    <ResponsiveLabel
      htmlFor={id(key)}
      label={label}
      value={value}
      device={device}
      onDevice={onDevice}
      onReset={resetFor(key)}
    />
  );
  const px = (n: number) => `${n}px`;

  return (
    <>
      {device !== "desktop" && (
        <p className="pn-note pn-device-note">
          Editing for <b>{device}</b>. Settings marked with device icons apply to {device} screens only; the rest apply everywhere.
        </p>
      )}

      <Group title="Layout" open>
        <div className="pn-field">
          {resp("align", "Alignment")}
          <Segmented
            value={get("align")}
            options={[
              ["left", "Left"],
              ["center", "Center"],
              ["right", "Right"],
            ]}
            onChange={(v) => set("align", v as BlockStyle["align"])}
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
          {resp("padTop", "Padding top", px(get("padTop")))}
          <Slider id={id("padTop")} value={get("padTop")} min={0} max={240} step={4} onChange={(v) => set("padTop", v)} />
        </div>
        <div className="pn-field">
          {resp("padBottom", "Padding bottom", px(get("padBottom")))}
          <Slider id={id("padBottom")} value={get("padBottom")} min={0} max={240} step={4} onChange={(v) => set("padBottom", v)} />
        </div>
        <div className="pn-field">
          {resp("padX", "Side padding", px(get("padX")))}
          <Slider id={id("padX")} value={get("padX")} min={0} max={120} step={4} onChange={(v) => set("padX", v)} />
        </div>
        <div className="pn-field">
          {resp("marginTop", "Margin top", px(get("marginTop")))}
          <Slider id={id("marginTop")} value={get("marginTop")} min={-120} max={200} step={4} onChange={(v) => set("marginTop", v)} />
        </div>
        <div className="pn-field">
          {resp("marginBottom", "Margin bottom", px(get("marginBottom")))}
          <Slider id={id("marginBottom")} value={get("marginBottom")} min={-120} max={200} step={4} onChange={(v) => set("marginBottom", v)} />
        </div>
      </Group>

      <Group title="Colors" open>
        <div className="pn-field">
          <span className="pn-label">Color scheme</span>
          <div className="pn-scheme-picker" role="radiogroup" aria-label="Color scheme">
            <button type="button" role="radio" aria-checked={!scheme} className={`pn-scheme-custom${scheme ? "" : " on"}`} onClick={() => onStyle({ scheme: "" })}>
              Custom
            </button>
            {styles.schemes.map((c) => (
              <button
                type="button"
                role="radio"
                aria-checked={scheme?.id === c.id}
                key={c.id}
                title={schemeName(c.id)}
                aria-label={schemeName(c.id)}
                className={scheme?.id === c.id ? "on" : ""}
                style={{ background: c.bg, color: c.text }}
                onClick={() => onStyle({ scheme: c.id })}
              >
                Aa
                <i style={{ background: c.button }} />
              </button>
            ))}
          </div>
          <small>
            {scheme
              ? `Background, text and button colors come from ${schemeName(scheme.id)}, shared by every page. `
              : "This section uses its own colors. Pick a scheme to share colors across pages. "}
            <button type="button" className="pn-link" onClick={onEditSchemes}>
              Edit color schemes
            </button>
          </small>
        </div>
        {!scheme && (
          <ColorField id={id("color")} label="Text color" value={s.color} onChange={(v) => onStyle({ color: v }, k("color"))} />
        )}
      </Group>

      <Group title="Background">
        <div className="pn-field">
          <span className="pn-label">Type</span>
          <Segmented
            value={s.bgType}
            options={[
              ["color", "Color"],
              ["gradient", "Gradient"],
              ["image", "Image"],
            ]}
            onChange={(v) => onStyle({ bgType: v as BlockStyle["bgType"] })}
          />
        </div>
        {!scheme && (
          <ColorField
            id={id("bg")}
            label={s.bgType === "gradient" ? "From" : s.bgType === "image" ? "Color behind the image" : "Background color"}
            value={s.bg}
            onChange={(v) => onStyle({ bg: v }, k("bg"))}
          />
        )}
        {s.bgType === "gradient" && (
          <>
            <ColorField id={id("bg2")} label="To" value={s.bg2} onChange={(v) => onStyle({ bg2: v }, k("bg2"))} />
            <div className="pn-field">
              <label htmlFor={id("angle")}>
                Angle <span className="pn-value">{s.gradientAngle}°</span>
              </label>
              <Slider id={id("angle")} value={s.gradientAngle} min={0} max={360} step={15} onChange={(v) => onStyle({ gradientAngle: v }, k("angle"))} />
            </div>
          </>
        )}
        {s.bgType === "image" && (
          <>
            <ImageField id={id("bgImage")} label="Image" value={s.bgImage} onChange={(v) => onStyle({ bgImage: v }, k("bgImage"))} api={api} />
            <ColorField id={id("overlay")} label="Overlay color" value={s.overlay} onChange={(v) => onStyle({ overlay: v }, k("overlay"))} />
            <div className="pn-field">
              <label htmlFor={id("overlayOpacity")}>
                Overlay strength <span className="pn-value">{s.overlayOpacity}%</span>
              </label>
              <Slider id={id("overlayOpacity")} value={s.overlayOpacity} min={0} max={90} step={5} onChange={(v) => onStyle({ overlayOpacity: v }, k("overlayOpacity"))} />
            </div>
          </>
        )}
      </Group>

      <Group title="Typography">
        <FontSelect id={id("headingFont")} label="Heading font" value={s.headingFont} inheritLabel="Page font" onChange={(v) => onStyle({ headingFont: v })} />
        <FontSelect id={id("bodyFont")} label="Text font" value={s.bodyFont} inheritLabel="Page font" onChange={(v) => onStyle({ bodyFont: v })} />
        <div className="pn-field">
          <label htmlFor={id("headingWeight")}>Heading weight</label>
          <select id={id("headingWeight")} value={s.headingWeight} onChange={(e) => onStyle({ headingWeight: Number(e.target.value) })}>
            <option value={0}>Default</option>
            <option value={400}>Regular</option>
            <option value={500}>Medium</option>
            <option value={600}>Semibold</option>
            <option value={700}>Bold</option>
            <option value={800}>Extra bold</option>
          </select>
        </div>
        <div className="pn-field">
          {resp("headingSize", "Heading size", get("headingSize") ? px(get("headingSize")) : "Auto")}
          <Slider id={id("headingSize")} value={get("headingSize")} min={0} max={120} onChange={(v) => set("headingSize", v)} />
        </div>
        <div className="pn-field">
          {resp("textSize", "Text size", get("textSize") ? px(get("textSize")) : "Auto")}
          <Slider id={id("textSize")} value={get("textSize")} min={0} max={40} onChange={(v) => set("textSize", v)} />
        </div>
      </Group>

      <Group title="Border & shadow">
        <div className="pn-field">
          <label htmlFor={id("borderWidth")}>
            Border <span className="pn-value">{s.borderWidth}px</span>
          </label>
          <Slider id={id("borderWidth")} value={s.borderWidth} min={0} max={12} onChange={(v) => onStyle({ borderWidth: v }, k("borderWidth"))} />
        </div>
        {s.borderWidth > 0 && (
          <ColorField id={id("borderColor")} label="Border color" value={s.borderColor} onChange={(v) => onStyle({ borderColor: v }, k("borderColor"))} />
        )}
        <div className="pn-field">
          <label htmlFor={id("radius")}>
            Corner radius <span className="pn-value">{s.radius}px</span>
          </label>
          <Slider id={id("radius")} value={s.radius} min={0} max={60} onChange={(v) => onStyle({ radius: v }, k("radius"))} />
        </div>
        <div className="pn-field">
          <span className="pn-label">Shadow</span>
          <Segmented
            value={s.shadow}
            options={[
              ["none", "None"],
              ["soft", "Soft"],
              ["medium", "Medium"],
              ["strong", "Strong"],
            ]}
            onChange={(v) => onStyle({ shadow: v as BlockStyle["shadow"] })}
          />
        </div>
      </Group>

      <Group title="Visibility & advanced">
        <span className="pn-label">Show on</span>
        <div className="pn-check-row">
          {(
            [
              ["hideDesktop", "Desktop"],
              ["hideTablet", "Tablet"],
              ["hideMobile", "Mobile"],
            ] as const
          ).map(([key, label]) => (
            <label className="pn-check" key={key}>
              <input type="checkbox" checked={!s[key]} onChange={(e) => onStyle({ [key]: !e.target.checked })} />
              {label}
            </label>
          ))}
        </div>
        <label className="pn-check">
          <input type="checkbox" checked={s.hidden} onChange={(e) => onStyle({ hidden: e.target.checked })} />
          Hide everywhere
        </label>
        <div className="pn-field">
          <label htmlFor={id("anchor")}>Anchor ID</label>
          <input
            id={id("anchor")}
            value={s.anchor}
            placeholder="e.g. faq"
            onChange={(e) => onStyle({ anchor: toAnchor(e.target.value) }, k("anchor"))}
          />
          <small>{s.anchor ? `Link straight to this section with #${s.anchor}` : "Lets buttons and menus link to this section."}</small>
        </div>
      </Group>
    </>
  );
}

export function FontSelect({
  id,
  label,
  value,
  inheritLabel,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  inheritLabel: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="pn-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {FONTS.map((f) => (
          <option key={f.id} value={f.id}>
            {f.id === "" ? inheritLabel : f.label}
          </option>
        ))}
      </select>
    </div>
  );
}

const SWATCHES = ["#ffffff", "#faf7f5", "#fff1ed", "#eef3ee", "#eef2f8", "#25272d", "#e94d59"];

export function ColorField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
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

export function Segmented({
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
  styles,
  onEditStyles,
}: {
  title: string;
  handle: string;
  doc: PageDoc;
  shopUrl: string;
  onTitle: (v: string) => void;
  onHandle: (v: string) => void;
  onDoc: (patch: Partial<PageDoc>, coalesceKey?: string) => void;
  styles: GlobalStyles;
  onEditStyles: () => void;
}) {
  const globalFont = (id: string) => `Global style (${FONT_MAP[id]?.label ?? "theme font"})`;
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
      <ThemeLayoutFields doc={doc} onDoc={onDoc} />
      <FontSelect id="pn-page-heading-font" label="Heading font" value={doc.headingFont} inheritLabel={globalFont(styles.headingFont)} onChange={(v) => onDoc({ headingFont: v })} />
      <FontSelect id="pn-page-body-font" label="Text font" value={doc.bodyFont} inheritLabel={globalFont(styles.bodyFont)} onChange={(v) => onDoc({ bodyFont: v })} />
      <div className="pn-field">
        <small>
          Store-wide fonts, color schemes and buttons are in{" "}
          <button type="button" className="pn-link" onClick={onEditStyles}>
            Global styles
          </button>
          .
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

/** Switches for hiding the theme's header, footer and page title, with a warning when a page is left without one. */
function ThemeLayoutFields({ doc, onDoc }: { doc: PageDoc; onDoc: (patch: Partial<PageDoc>) => void }) {
  const hasHeader = doc.blocks.some((b) => b.type === "header");
  const hasFooter = doc.blocks.some((b) => b.type === "footer");
  const box = (key: "hideThemeHeader" | "hideThemeFooter" | "hideThemeTitle", label: string) => (
    <label className="pn-check">
      <input type="checkbox" checked={doc[key]} onChange={(e) => onDoc({ [key]: e.target.checked })} />
      {label}
    </label>
  );
  return (
    <div className="pn-field">
      <span className="pn-label">Theme layout</span>
      {box("hideThemeHeader", "Hide theme header")}
      {box("hideThemeFooter", "Hide theme footer")}
      {box("hideThemeTitle", "Hide page title")}
      <small>
        Use this when the page has its own Header and Footer sections (Header &amp; footer in Elements). Works with
        Online Store 2.0 themes such as Dawn; check the page on your store after publishing.
      </small>
      {doc.hideThemeHeader && !hasHeader && (
        <small className="pn-error">This page has no header: add a Header section, or show the theme&apos;s header.</small>
      )}
      {doc.hideThemeFooter && !hasFooter && (
        <small className="pn-error">This page has no footer: add a Footer section, or show the theme&apos;s footer.</small>
      )}
    </div>
  );
}
