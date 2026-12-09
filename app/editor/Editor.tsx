// The PageNest page editor: element library, live canvas, and settings panel.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type DragEvent } from "react";
import { useFetcher } from "react-router";
import { SaveBar, TitleBar, useAppBridge } from "@shopify/app-bridge-react";
import {
  ArrowDown,
  ArrowUp,
  ClipboardPaste,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  GripVertical,
  Loader2,
  Monitor,
  Paintbrush,
  Palette,
  PanelsTopLeft,
  Pencil,
  Redo2,
  Search,
  Smartphone,
  Tablet,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { BLOCK_ICONS } from "./icons";
import { ContentPanel, PagePanel, StylePanel, type PickerApi } from "./Inspector";
import { BlockView, type ResolvedData } from "./render";
import { SectionFlyout, SectionsTab } from "./SectionLibrary";
import { GlobalStylesDialog, type StylesTab } from "./GlobalStylesDialog";
import { DEFAULT_GLOBAL_STYLES, type GlobalStyles } from "./globalStyles";
import type { StylesResult } from "../routes/app.styles";
import { buildSection, SECTION_MAP, type SectionCategoryId, type SectionPreset } from "./sections";
import { pageCss } from "./styles";
import {
  BLOCKS,
  BLOCK_MAP,
  cloneBlock,
  collectRefs,
  createBlock,
  GROUPS,
  parseDoc,
  setPropPath,
  toHandle,
  type Block,
  type BlockStyle,
  type BlockType,
  type PageDoc,
  type Props,
} from "./schema";

export interface PageMeta {
  id: string;
  isPublished: boolean;
  hasChanges: boolean;
  shopifyPageId: string | null;
}

interface Snap {
  doc: PageDoc;
  title: string;
  handle: string;
}

type ActionResult =
  | { ok: true; intent: string; meta: PageMeta; handle: string; savedAt: number }
  | { ok: false; intent: string; error: string };

const DEVICES = [
  { id: "desktop", icon: Monitor, label: "Desktop", width: "100%" },
  { id: "tablet", icon: Tablet, label: "Tablet", width: "768px" },
  { id: "mobile", icon: Smartphone, label: "Mobile", width: "390px" },
] as const;
type Device = (typeof DEVICES)[number]["id"];

const DND_TYPE = "application/x-pagenest";
const serialize = (s: Snap) => JSON.stringify(s);

// ----- undo history -----

// The Global styles dialog, and the styles last saved from it.
interface StylesUi {
  open: StylesTab | null;
  styles: GlobalStyles;
}
type StylesAction = { type: "open"; tab: StylesTab } | { type: "close" } | { type: "saved"; styles: GlobalStyles };
function stylesReducer(state: StylesUi, action: StylesAction): StylesUi {
  if (action.type === "open") return { ...state, open: action.tab };
  if (action.type === "close") return { ...state, open: null };
  return { open: null, styles: action.styles };
}

interface History {
  present: Snap;
  past: Snap[];
  future: Snap[];
  /** What the server has; `present` differs from it when there are unsaved edits. */
  saved: Snap;
  lastKey: string;
  lastAt: number;
}

type HistoryAction =
  | { type: "commit"; update: (s: Snap) => Snap; key?: string; at: number }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "discard" }
  | { type: "saved"; snap: Snap; handle: string };

const initialHistory = (s: Snap): History => ({ present: s, past: [], future: [], saved: s, lastKey: "", lastAt: 0 });

export function historyReducer(h: History, a: HistoryAction): History {
  switch (a.type) {
    case "commit": {
      const next = a.update(h.present);
      if (next === h.present) return h;
      // Typing into one field becomes a single undo step.
      const coalesce = !!a.key && a.key === h.lastKey && a.at - h.lastAt < 1500;
      return {
        ...h,
        present: next,
        past: coalesce ? h.past : [...h.past, h.present].slice(-150),
        future: [],
        lastKey: a.key ?? "",
        lastAt: a.at,
      };
    }
    case "undo": {
      const prev = h.past[h.past.length - 1];
      if (!prev) return h;
      return { ...h, present: prev, past: h.past.slice(0, -1), future: [...h.future, h.present], lastKey: "" };
    }
    case "redo": {
      const next = h.future[h.future.length - 1];
      if (!next) return h;
      return { ...h, present: next, past: [...h.past, h.present], future: h.future.slice(0, -1), lastKey: "" };
    }
    case "discard":
      return initialHistory(h.saved);
    case "saved": {
      // Shopify may have generated or adjusted the URL handle.
      const saved = { ...a.snap, handle: a.handle };
      const presentMatches = serialize({ ...h.present, handle: a.handle }) === serialize(saved);
      return { ...h, saved, present: presentMatches ? saved : h.present };
    }
  }
}

export function Editor({
  initialDoc,
  initialTitle,
  initialHandle,
  initialData,
  initialMeta,
  shopUrl,
  shopName,
  loadWarning,
  initialStyles = DEFAULT_GLOBAL_STYLES,
}: {
  initialDoc: PageDoc;
  initialTitle: string;
  initialHandle: string;
  initialData: ResolvedData;
  initialMeta: PageMeta;
  shopUrl: string;
  shopName: string;
  loadWarning: string | null;
  /** The store's Global styles. */
  initialStyles?: GlobalStyles;
}) {
  const shopify = useAppBridge();
  const fetcher = useFetcher<ActionResult>();
  const stylesFetcher = useFetcher<StylesResult>();
  const [stylesUi, stylesDispatch] = useReducer(stylesReducer, { open: null, styles: initialStyles });
  const globalStyles = stylesUi.styles;
  const savingStyles = stylesFetcher.state !== "idle";
  const openStyles = (tab: StylesTab) => stylesDispatch({ type: "open", tab });

  // ----- document state + undo history -----
  const [hist, dispatch] = useReducer(historyReducer, undefined, () =>
    initialHistory({ doc: initialDoc, title: initialTitle, handle: initialHandle }),
  );
  const pendingSave = useRef<Snap | null>(null);

  const commit = useCallback(
    (update: (s: Snap) => Snap, key?: string) => dispatch({ type: "commit", update, key, at: Date.now() }),
    [],
  );
  const undo = useCallback(() => dispatch({ type: "undo" }), []);
  const redo = useCallback(() => dispatch({ type: "redo" }), []);

  const snap = hist.present;
  const { doc, title, handle } = snap;
  const dirty = useMemo(() => serialize(snap) !== serialize(hist.saved), [snap, hist.saved]);

  const setBlocks = useCallback(
    (fn: (blocks: Block[]) => Block[], key?: string) =>
      commit((s) => ({ ...s, doc: { ...s.doc, blocks: fn(s.doc.blocks) } }), key),
    [commit],
  );

  // ----- selection + UI state -----
  const [selectedId, setSelectedId] = useState<string | null>(initialDoc.blocks[0]?.id ?? null);
  const selected = doc.blocks.find((b) => b.id === selectedId) ?? null;
  const [inspectorTab, setInspectorTab] = useState<"content" | "style" | "page">(selected ? "content" : "page");
  const [libraryTab, setLibraryTab] = useState<"sections" | "add" | "layers">("sections");
  const [query, setQuery] = useState("");
  // Sections tab: the category previewed in the flyout, or a search across all of them.
  const [sectionCat, setSectionCat] = useState<SectionCategoryId | null>(null);
  const [sectionQuery, setSectionQuery] = useState("");
  const [draggingSection, setDraggingSection] = useState(false);
  const closeFlyout = () => {
    setSectionCat(null);
    setSectionQuery("");
    // A drop removes the dragged card, so its dragend may never fire.
    setDraggingSection(false);
  };
  const [device, setDevice] = useState<Device>("desktop");
  const [preview, setPreview] = useState(false);
  const flyoutOpen = libraryTab === "sections" && !preview && (!!sectionCat || !!sectionQuery.trim());
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; blockId: string } | null>(null);
  const clipboard = useClipboard();
  // Bumped after an inline edit so the section re-renders from state, dropping the edited DOM.
  const [editNonce, setEditNonce] = useState<Record<string, number>>({});
  const editing = useRef<{ el: HTMLElement; blockId: string; path: string; original: string; cancel: boolean } | null>(null);
  // Publish status comes from the loader, which React Router re-runs after every save/publish.
  const meta = initialMeta;
  const [data, setData] = useState<ResolvedData>(initialData);

  const select = (id: string | null) => {
    setSelectedId(id);
    if (id && inspectorTab === "page") setInspectorTab("content");
    if (!id) setInspectorTab("page");
  };

  // ----- block operations -----
  const insertBlock = (src: BlockType | Block, index?: number) => {
    const block = typeof src === "string" ? createBlock(src) : src;
    const type = block.type;
    // A page with its own header or footer hides the theme's, like Elementor's Canvas layout.
    const hides: Partial<PageDoc> =
      type === "header"
        ? { hideThemeHeader: true, hideThemeTitle: true }
        : type === "footer"
          ? { hideThemeFooter: true }
          : {};
    const newlyHidden = Object.keys(hides).some((k) => !doc[k as keyof PageDoc]);
    commit((s) => {
      const bs = s.doc.blocks;
      let at: number;
      if (index !== undefined) at = index;
      else if (type === "header") at = 0;
      else if (type === "footer") at = bs.length;
      else {
        const sel = selectedId ? bs.findIndex((b) => b.id === selectedId) + 1 : 0;
        at = sel > 0 ? sel : bs.length;
      }
      const a = [...bs];
      a.splice(at, 0, block);
      return { ...s, doc: { ...s.doc, ...hides, blocks: a } };
    });
    if (newlyHidden) {
      shopify.toast.show(type === "header" ? "Your theme's header is hidden on this page" : "Your theme's footer is hidden on this page");
    }
    select(block.id);
    requestAnimationFrame(() =>
      document.getElementById(`pn-block-${block.id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" }),
    );
  };

  const moveBlock = (id: string, to: number) =>
    setBlocks((bs) => {
      const from = bs.findIndex((b) => b.id === id);
      if (from < 0) return bs;
      const target = to > from ? to - 1 : to;
      if (target === from || target < 0 || target >= bs.length) return bs;
      const a = [...bs];
      const [x] = a.splice(from, 1);
      a.splice(target, 0, x);
      return a;
    });

  const duplicateBlock = (id: string) => {
    const src = doc.blocks.find((b) => b.id === id);
    if (!src) return;
    const copy = cloneBlock(src);
    setBlocks((bs) => {
      const a = [...bs];
      a.splice(bs.findIndex((b) => b.id === id) + 1, 0, copy);
      return a;
    });
    select(copy.id);
  };

  const deleteBlock = (id: string) => {
    const idx = doc.blocks.findIndex((b) => b.id === id);
    setBlocks((bs) => bs.filter((b) => b.id !== id));
    if (selectedId === id) {
      const rest = doc.blocks.filter((b) => b.id !== id);
      select(rest[Math.min(idx, rest.length - 1)]?.id ?? null);
    }
  };

  const updateProps = (id: string, patch: Props, key?: string) =>
    setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, props: { ...b.props, ...patch } } : b)), key);

  const updateStyle = (id: string, patch: Partial<BlockStyle>, key?: string) =>
    setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, style: { ...b.style, ...patch } } : b)), key);

  const copyBlock = (id: string) => {
    const b = doc.blocks.find((x) => x.id === id);
    if (!b) return;
    clipboard.set({ block: b });
    shopify.toast.show("Section copied");
  };

  const pasteBlock = (afterId: string | null) => {
    const raw = clipboard.get().block;
    // Through the parser, so a stale or hand-edited clipboard can't add an invalid section.
    const parsed = raw ? parseDoc(JSON.stringify({ blocks: [raw] })).blocks[0] : undefined;
    if (!parsed) return;
    const copy = cloneBlock({ ...parsed, style: { ...parsed.style, anchor: "" } });
    setBlocks((bs) => {
      const at = afterId ? bs.findIndex((b) => b.id === afterId) + 1 : bs.length;
      const a = [...bs];
      a.splice(at <= 0 ? bs.length : at, 0, copy);
      return a;
    });
    select(copy.id);
  };

  const copyStyle = (id: string) => {
    const b = doc.blocks.find((x) => x.id === id);
    if (!b) return;
    clipboard.set({ style: b.style });
    shopify.toast.show("Style copied");
  };

  const pasteStyle = (id: string) => {
    const style = clipboard.get().style;
    if (!style) return;
    const target = doc.blocks.find((x) => x.id === id);
    if (!target) return;
    // Validated like a saved page; the anchor stays the target's own, as ids must be unique.
    const clean = parseDoc(JSON.stringify({ blocks: [{ type: target.type, style }] })).blocks[0].style;
    updateStyle(id, { ...clean, anchor: target.style.anchor });
  };

  // Inline text editing: click text in the selected section to type over it.
  const startInlineEdit = (el: HTMLElement, blockId: string, x: number, y: number) => {
    if (editing.current) return;
    const path = el.dataset.pnEdit;
    if (!path) return;
    const cur = { el, blockId, path, original: el.innerText, cancel: false };
    editing.current = cur;
    try {
      el.contentEditable = "plaintext-only";
    } catch {
      el.contentEditable = "true"; // browsers without plaintext-only
    }
    if (el.contentEditable !== "plaintext-only") el.contentEditable = "true";
    el.classList.add("pn-editing");
    el.focus();
    const range = caretRangeAt(x, y);
    if (range && el.contains(range.startContainer)) {
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
    const multiline = el.hasAttribute("data-pn-multiline");
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        cur.cancel = true;
        el.blur();
      } else if (e.key === "Enter" && !multiline) {
        e.preventDefault();
        el.blur();
      }
    };
    el.addEventListener("keydown", onKey);
    el.addEventListener(
      "blur",
      () => {
        el.removeEventListener("keydown", onKey);
        editing.current = null;
        // Read before leaving edit mode: typed line breaks are only preserved in innerText while
        // the element is editable (browsers then render it as pre-wrap).
        const raw = el.innerText.replace(/\u00a0/g, " ");
        el.contentEditable = "false";
        el.classList.remove("pn-editing");
        const text = multiline ? raw.replace(/\n{3,}/g, "\n\n").trim() : raw.replace(/\s*\n\s*/g, " ").trim();
        if (!cur.cancel && text !== cur.original.trim()) {
          setBlocks((bs) => bs.map((b) => (b.id === blockId ? { ...b, props: setPropPath(b.props, path, text) } : b)));
        }
        setEditNonce((n) => ({ ...n, [blockId]: (n[blockId] ?? 0) + 1 }));
      },
      { once: true },
    );
  };

  // ----- live product data -----
  const resolve = useCallback((ids: string[]) => {
    fetch("/app/resolve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids }),
    })
      .then((res) => (res.ok ? (res.json() as Promise<ResolvedData>) : null))
      .then((more) => {
        if (!more) return;
        setData((d) => ({
          products: { ...d.products, ...more.products },
          collections: { ...d.collections, ...more.collections },
        }));
      })
      .catch((err) => console.error("PageNest: loading products failed", err));
  }, []);

  // Fetch anything referenced but not loaded yet (after picking, undo, …).
  const refs = useMemo(() => collectRefs(doc), [doc]);
  const missingKey = [
    ...refs.productIds.filter((id) => !data.products[id]),
    ...refs.collectionIds.filter((id) => !data.collections[id]),
  ].join(",");
  useEffect(() => {
    if (missingKey) resolve(missingKey.split(","));
  }, [missingKey, resolve]);

  const api: PickerApi = useMemo(
    () => ({
      async pickProducts(current) {
        const picked = await shopify.resourcePicker({
          type: "product",
          multiple: 24,
          selectionIds: current.map((id) => ({ id })),
          filter: { variants: false, draft: false, archived: false },
        });
        return picked ? picked.map((p) => p.id) : null;
      },
      async pickCollection(current) {
        const picked = await shopify.resourcePicker({
          type: "collection",
          action: "select",
          selectionIds: current ? [{ id: current }] : [],
        });
        return picked?.[0]?.id ?? null;
      },
      async upload(file, alt) {
        const form = new FormData();
        form.append("file", file);
        form.append("alt", alt);
        const res = await fetch("/app/upload", { method: "POST", body: form });
        const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
        if (!res.ok || !json.url) throw new Error(json.error || "Upload failed");
        return json.url;
      },
    }),
    [shopify],
  );

  // ----- save / publish -----
  const busyIntent = fetcher.state !== "idle" ? (fetcher.json as { intent?: string } | undefined)?.intent : undefined;

  const submit = (intent: "save" | "publish" | "unpublish") => {
    const current = snap;
    if (!current.title.trim()) {
      shopify.toast.show("Give the page a title first", { isError: true });
      setInspectorTab("page");
      return;
    }
    pendingSave.current = current;
    fetcher.submit(
      {
        intent,
        title: current.title.trim(),
        handle: toHandle(current.handle),
        content: JSON.stringify(current.doc),
      },
      { method: "post", encType: "application/json" },
    );
  };

  useEffect(() => {
    const r = fetcher.data;
    if (!r || fetcher.state !== "idle") return;
    if (!r.ok) {
      shopify.toast.show(r.error, { isError: true, duration: 6000 });
      return;
    }
    if (pendingSave.current) {
      dispatch({ type: "saved", snap: pendingSave.current, handle: r.handle });
      pendingSave.current = null;
    }
    shopify.toast.show(
      r.intent === "publish" ? "Published to your store" : r.intent === "unpublish" ? "Page hidden from your store" : "Page saved",
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.data, fetcher.state]);

  const saveStyles = (styles: GlobalStyles) =>
    stylesFetcher.submit({ styles } as unknown as Parameters<typeof stylesFetcher.submit>[0], {
      method: "post",
      action: "/app/styles",
      encType: "application/json",
    });

  useEffect(() => {
    const r = stylesFetcher.data;
    if (!r || stylesFetcher.state !== "idle") return;
    if (!r.ok) {
      shopify.toast.show(r.error, { isError: true, duration: 6000 });
      return;
    }
    stylesDispatch({ type: "saved", styles: r.styles });
    if (r.warning) shopify.toast.show(r.warning, { isError: true, duration: 8000 });
    else if (r.failed) shopify.toast.show(`Global styles saved, but ${r.failed} live page(s) couldn't be updated. Publish them again.`, { isError: true, duration: 8000 });
    else shopify.toast.show(r.updated ? `Global styles saved · ${r.updated} live page${r.updated === 1 ? "" : "s"} updated` : "Global styles saved");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stylesFetcher.data, stylesFetcher.state]);

  const discard = () => dispatch({ type: "discard" });

  // ----- keyboard shortcuts -----
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  const onKeyDown = (e: KeyboardEvent) => {
    // The Global styles dialog handles its own keys; page shortcuts would edit the page behind it.
    if (stylesUi.open) return;
    const mod = e.metaKey || e.ctrlKey;
    const target = e.target as HTMLElement;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable;
    if (mod && e.key.toLowerCase() === "s") {
      e.preventDefault();
      if (dirty) submit("save");
    } else if (mod && e.key.toLowerCase() === "z" && !typing) {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    } else if (mod && e.key.toLowerCase() === "y" && !typing) {
      e.preventDefault();
      redo();
    } else if (mod && e.key.toLowerCase() === "c" && !typing && selectedId && !window.getSelection()?.toString()) {
      e.preventDefault();
      copyBlock(selectedId);
    } else if (mod && e.key.toLowerCase() === "v" && !typing && clipboard.get().block) {
      e.preventDefault();
      pasteBlock(selectedId);
    } else if (mod && e.key.toLowerCase() === "d" && !typing && selectedId) {
      e.preventDefault();
      duplicateBlock(selectedId);
    } else if ((e.key === "Delete" || e.key === "Backspace") && !typing && selectedId) {
      e.preventDefault();
      deleteBlock(selectedId);
    } else if (e.key === "Escape") {
      if (menu) setMenu(null);
      else if (flyoutOpen) closeFlyout();
      else if (preview) setPreview(false);
      else if (!typing) select(null);
    }
  };
  useEffect(() => {
    keyRef.current = onKeyDown;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => {
      if (e.type === "mousedown" && (e.target as HTMLElement).closest?.(".pn-context-menu")) return;
      setMenu(null);
    };
    window.addEventListener("mousedown", close);
    window.addEventListener("resize", close);
    window.addEventListener("blur", close);
    document.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("resize", close);
      window.removeEventListener("blur", close);
      document.removeEventListener("scroll", close, true);
    };
  }, [menu]);

  // The flyout covers part of the canvas: close it on a click elsewhere.
  useEffect(() => {
    if (!flyoutOpen) return;
    const close = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest?.(".pn-library")) closeFlyout();
    };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [flyoutOpen]);

  // ----- drag and drop -----
  const onDragStartNew = (e: DragEvent, type: BlockType) => {
    e.dataTransfer.setData(DND_TYPE, JSON.stringify({ kind: "new", type }));
    e.dataTransfer.effectAllowed = "copy";
  };
  const onDragStartSection = (e: DragEvent, preset: SectionPreset) => {
    e.dataTransfer.setData(DND_TYPE, JSON.stringify({ kind: "section", id: preset.id }));
    e.dataTransfer.effectAllowed = "copy";
    // Let drops through to the canvas under the flyout; deferred, as Chrome cancels drags that restyle the source.
    requestAnimationFrame(() => setDraggingSection(true));
  };
  const insertSection = (preset: SectionPreset, index?: number) => {
    insertBlock(buildSection(preset), index);
    closeFlyout();
  };
  const onDragStartMove = (e: DragEvent, id: string) => {
    e.dataTransfer.setData(DND_TYPE, JSON.stringify({ kind: "move", id }));
    e.dataTransfer.effectAllowed = "move";
    const el = document.getElementById(`pn-block-${id}`);
    if (el) e.dataTransfer.setDragImage(el, 24, 24);
  };
  const onBlockDragOver = (e: DragEvent, index: number) => {
    if (!e.dataTransfer.types.includes(DND_TYPE)) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const at = e.clientY < rect.top + rect.height / 2 ? index : index + 1;
    if (at !== dropIndex) setDropIndex(at);
  };
  const onDrop = (e: DragEvent) => {
    const raw = e.dataTransfer.getData(DND_TYPE);
    const at = dropIndex ?? doc.blocks.length;
    setDropIndex(null);
    if (!raw) return;
    e.preventDefault();
    const payload = JSON.parse(raw) as
      | { kind: "new"; type: BlockType }
      | { kind: "section"; id: string }
      | { kind: "move"; id: string };
    if (payload.kind === "new" && payload.type in BLOCK_MAP) insertBlock(payload.type, at);
    else if (payload.kind === "section" && SECTION_MAP[payload.id]) insertSection(SECTION_MAP[payload.id], at);
    else if (payload.kind === "move") moveBlock(payload.id, at);
  };

  // ----- derived UI -----
  const filteredGroups = GROUPS.map((g) => ({
    group: g,
    items: BLOCKS.filter((b) => b.group === g && b.label.toLowerCase().includes(query.trim().toLowerCase())),
  })).filter((g) => g.items.length);

  const status = !meta.isPublished
    ? { label: meta.shopifyPageId ? "Hidden" : "Draft", tone: "neutral" }
    : meta.hasChanges || dirty
      ? { label: "Unpublished changes", tone: "warning" }
      : { label: "Published", tone: "success" };

  const liveUrl = meta.isPublished && handle ? `${shopUrl}/pages/${handle}` : null;
  const deviceWidth = DEVICES.find((d) => d.id === device)!.width;
  const canvasCss = useMemo(() => pageCss(doc, device, globalStyles), [doc, device, globalStyles]);
  const schemeUsage = useMemo(() => {
    const n: Record<string, number> = {};
    for (const b of doc.blocks) if (b.style.scheme) n[b.style.scheme] = (n[b.style.scheme] ?? 0) + 1;
    return n;
  }, [doc.blocks]);
  const menuBlock = menu ? doc.blocks.find((b) => b.id === menu.blockId) ?? null : null;
  const menuIndex = menuBlock ? doc.blocks.indexOf(menuBlock) : -1;

  return (
    <div className={`pn-editor${preview ? " is-preview" : ""}`}>
      <TitleBar title={title || "Untitled page"}>
        <a variant="breadcrumb" href="/app">
          Pages
        </a>
        {liveUrl && (
          <a href={liveUrl} target="_blank" rel="noreferrer">
            View on store
          </a>
        )}
      </TitleBar>
      <SaveBar id="pagenest-save-bar" open={dirty}>
        <button variant="primary" onClick={() => submit("save")} {...(busyIntent === "save" ? { loading: "" } : {})}>
          Save
        </button>
        <button onClick={discard}>Discard</button>
      </SaveBar>

      {/* ---------- toolbar ---------- */}
      <header className="pn-toolbar">
        <div className="pn-toolbar-left">
          <span className="pn-brandmark" aria-hidden="true">✦</span>
          <button type="button" className="pn-page-name" onClick={() => select(null)} title="Page settings">
            {title || "Untitled page"}
          </button>
          <span className={`pn-status pn-status-${status.tone}`}>{status.label}</span>
        </div>
        <div className="pn-devices" role="radiogroup" aria-label="Preview size">
          {DEVICES.map((d) => (
            <button
              type="button"
              key={d.id}
              role="radio"
              aria-checked={device === d.id}
              className={device === d.id ? "on" : ""}
              onClick={() => setDevice(d.id)}
              title={d.label}
            >
              <d.icon size={17} />
            </button>
          ))}
        </div>
        <div className="pn-toolbar-right">
          <button type="button" className="pn-btn pn-gs-open" title="Global styles: store-wide colors, fonts and buttons" onClick={() => openStyles("schemes")}>
            <Palette size={16} /> <span>Global styles</span>
          </button>
          <button type="button" className="pn-icon-btn" title="Undo (Ctrl+Z)" disabled={!hist.past.length} onClick={undo}>
            <Undo2 size={17} />
          </button>
          <button type="button" className="pn-icon-btn" title="Redo (Ctrl+Shift+Z)" disabled={!hist.future.length} onClick={redo}>
            <Redo2 size={17} />
          </button>
          <button type="button" className="pn-btn" onClick={() => setPreview((p) => !p)}>
            {preview ? <X size={16} /> : <Eye size={16} />} {preview ? "Exit preview" : "Preview"}
          </button>
          {meta.isPublished && (
            <button type="button" className="pn-btn" disabled={!!busyIntent} onClick={() => submit("unpublish")}>
              {busyIntent === "unpublish" && <Loader2 size={15} className="pn-spin" />}
              Unpublish
            </button>
          )}
          <button
            type="button"
            className="pn-btn pn-btn-primary"
            disabled={!!busyIntent || (meta.isPublished && !meta.hasChanges && !dirty)}
            onClick={() => submit("publish")}
          >
            {busyIntent === "publish" && <Loader2 size={15} className="pn-spin" />}
            {meta.isPublished ? (meta.hasChanges || dirty ? "Publish changes" : "Published") : "Publish"}
          </button>
        </div>
      </header>

      {/* ---------- library ---------- */}
      <aside className="pn-library" aria-label="Elements">
        <div className="pn-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={libraryTab === "sections"} className={libraryTab === "sections" ? "on" : ""} onClick={() => setLibraryTab("sections")}>
            Sections
          </button>
          <button type="button" role="tab" aria-selected={libraryTab === "add"} className={libraryTab === "add" ? "on" : ""} onClick={() => setLibraryTab("add")}>
            Elements
          </button>
          <button type="button" role="tab" aria-selected={libraryTab === "layers"} className={libraryTab === "layers" ? "on" : ""} onClick={() => setLibraryTab("layers")}>
            Layers <span className="pn-count">{doc.blocks.length}</span>
          </button>
        </div>
        {flyoutOpen && (
          <SectionFlyout
            category={sectionCat}
            query={sectionQuery}
            dragging={draggingSection}
            onClose={closeFlyout}
            onInsert={(p) => insertSection(p)}
            onDragStart={onDragStartSection}
            onDragEnd={() => {
              setDraggingSection(false);
              setDropIndex(null);
            }}
            accent={doc.accent}
            headingFont={doc.headingFont}
            bodyFont={doc.bodyFont}
            styles={globalStyles}
          />
        )}
        {libraryTab === "sections" ? (
          <SectionsTab
            query={sectionQuery}
            onQuery={setSectionQuery}
            active={sectionCat}
            onOpen={(id) => {
              setSectionQuery("");
              setSectionCat((c) => (c === id ? null : id));
            }}
          />
        ) : libraryTab === "add" ? (
          <div className="pn-panel-body">
            <label className="pn-search">
              <Search size={15} />
              <input placeholder="Search elements…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search elements" />
            </label>
            {filteredGroups.map(({ group, items }) => (
              <div className="pn-group" key={group}>
                <h4>{group}</h4>
                <div className="pn-tiles">
                  {items.map((b) => {
                    const Icon = BLOCK_ICONS[b.type];
                    return (
                      <button
                        type="button"
                        className="pn-tile"
                        key={b.type}
                        draggable
                        onDragStart={(e) => onDragStartNew(e, b.type)}
                        onDragEnd={() => setDropIndex(null)}
                        onClick={() => insertBlock(b.type)}
                        title={`Add ${b.label} (or drag onto the page)`}
                      >
                        <Icon size={20} />
                        <span>{b.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            {!filteredGroups.length && <p className="pn-note">No elements match “{query}”.</p>}
            <div className="pn-help">
              <b>Tip</b>
              <p>Click an element to add it below the selected section, or drag it to any spot on the page.</p>
            </div>
          </div>
        ) : (
          <div className="pn-panel-body">
            {doc.blocks.length === 0 && <p className="pn-note">Your page is empty. Add sections or elements from the other tabs.</p>}
            <ol className="pn-layers">
              {doc.blocks.map((b, i) => {
                const Icon = BLOCK_ICONS[b.type];
                return (
                  <li
                    key={b.id}
                    className={`${b.id === selectedId ? "on" : ""}${dropIndex === i ? " drop-before" : ""}${dropIndex === i + 1 && i === doc.blocks.length - 1 ? " drop-after" : ""}`}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(DND_TYPE, JSON.stringify({ kind: "move", id: b.id }));
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onDragOver={(e) => onBlockDragOver(e, i)}
                    onDrop={onDrop}
                    onDragEnd={() => setDropIndex(null)}
                  >
                    <GripVertical size={14} className="pn-grip" />
                    <button type="button" className="pn-layer-name" onClick={() => select(b.id)}>
                      <Icon size={15} />
                      <span>{layerName(b)}</span>
                    </button>
                    <button
                      type="button"
                      className="pn-icon-btn"
                      title={b.style.hidden ? "Show on storefront" : "Hide on storefront"}
                      onClick={() => updateStyle(b.id, { hidden: !b.style.hidden })}
                    >
                      {b.style.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </aside>

      {/* ---------- canvas ---------- */}
      {/* Clicking empty canvas space deselects; keyboard users use Escape or the Layers panel. */}
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions */}
      <main className="pn-workspace" onClick={() => !preview && select(null)}>
        {loadWarning && <div className="pn-warning">{loadWarning}</div>}
        <div className="pn-canvas-frame" style={{ width: deviceWidth }}>
          <div className="pn-store-chrome" aria-hidden="true">
            <span className="pn-dots">
              <i />
              <i />
              <i />
            </span>
            <span className="pn-url">{shopUrl.replace(/^https?:\/\//, "")}/pages/{handle || toHandle(title) || "…"}</span>
          </div>
          {!doc.hideThemeHeader && (
            <div className="pn-store-header" aria-hidden="true">
              <b>{shopName}</b>
              <span>Your theme&apos;s header appears here</span>
            </div>
          )}
          <div
            className="pn-canvas pn-root"
            onClickCapture={(e) => {
              // Links and buttons inside the page shouldn't navigate while editing.
              const t = e.target as HTMLElement;
              if (t.closest(".pn-canvas a, .pn-canvas button[type=submit]") && !t.closest(".pn-block-tools")) e.preventDefault();
            }}
            onSubmitCapture={(e) => e.preventDefault()}
            onDragOver={(e) => {
              if (!e.dataTransfer.types.includes(DND_TYPE)) return;
              e.preventDefault();
              if (!doc.blocks.length) setDropIndex(0);
            }}
            onDragLeave={(e) => {
              if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) setDropIndex(null);
            }}
            onDrop={onDrop}
          >
            {canvasCss && <style dangerouslySetInnerHTML={{ __html: canvasCss }} />}
            {doc.blocks.length === 0 && (
              <div className={`pn-empty${dropIndex === 0 ? " drop" : ""}`}>
                <PanelsTopLeft size={28} />
                <b>Start building your page</b>
                <span>Drag sections or elements here, or click one in the panel on the left.</span>
                <div className="pn-empty-quick">
                  {(["hero", "products", "imageText", "faq"] as BlockType[]).map((t) => (
                    <button
                      type="button"
                      key={t}
                      className="pn-btn pn-btn-small"
                      onClick={(e) => {
                        e.stopPropagation();
                        insertBlock(t);
                      }}
                    >
                      + {BLOCK_MAP[t].label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {doc.blocks.map((b, i) => (
              // Sections are selected by clicking on the canvas; the Layers panel is the keyboard path.
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
              <div
                key={b.id}
                id={`pn-block-${b.id}`}
                className={`pn-block${b.id === selectedId && !preview ? " selected" : ""}${dropIndex === i ? " drop-before" : ""}${dropIndex === i + 1 && i === doc.blocks.length - 1 ? " drop-after" : ""}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (preview) return;
                  const text = (e.target as HTMLElement).closest<HTMLElement>("[data-pn-edit]");
                  if (text && b.id === selectedId) startInlineEdit(text, b.id, e.clientX, e.clientY);
                  else if (!editing.current) select(b.id);
                }}
                onContextMenu={(e) => {
                  if (preview || editing.current) return;
                  e.preventDefault();
                  e.stopPropagation();
                  select(b.id);
                  setMenu({
                    x: Math.min(e.clientX, window.innerWidth - 232),
                    y: Math.min(e.clientY, window.innerHeight - 420),
                    blockId: b.id,
                  });
                }}
                onDragOver={(e) => onBlockDragOver(e, i)}
                onDrop={onDrop}
              >
                {!preview && (
                  // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
                  <div className="pn-block-tools" onClick={(e) => e.stopPropagation()}>
                    <span
                      className="pn-drag"
                      draggable
                      onDragStart={(e) => onDragStartMove(e, b.id)}
                      onDragEnd={() => setDropIndex(null)}
                      title="Drag to reorder"
                    >
                      <GripVertical size={13} /> {BLOCK_MAP[b.type].label}
                      {b.style.hidden && " · hidden"}
                    </span>
                    <span className="pn-block-actions">
                      <button type="button" title="Move up" disabled={i === 0} onClick={() => moveBlock(b.id, i - 1)}>
                        <ArrowUp size={13} />
                      </button>
                      <button type="button" title="Move down" disabled={i === doc.blocks.length - 1} onClick={() => moveBlock(b.id, i + 2)}>
                        <ArrowDown size={13} />
                      </button>
                      <button type="button" title="Duplicate (Ctrl+D)" onClick={() => duplicateBlock(b.id)}>
                        <Copy size={13} />
                      </button>
                      <button type="button" title="Delete (Del)" onClick={() => deleteBlock(b.id)}>
                        <Trash2 size={13} />
                      </button>
                    </span>
                  </div>
                )}
                <BlockView
                  key={editNonce[b.id] ?? 0}
                  block={b}
                  accent={doc.accent}
                  data={data}
                  mode={preview ? "live" : "editor"}
                  scripts={false}
                  device={device}
                  styles={globalStyles}
                />
              </div>
            ))}
          </div>
          {!doc.hideThemeFooter && (
            <div className="pn-store-header pn-store-footer" aria-hidden="true">
              <span>Your theme&apos;s footer appears here</span>
            </div>
          )}
        </div>
        {liveUrl && !dirty && !meta.hasChanges && (
          <a className="pn-live-link" href={liveUrl} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
            <ExternalLink size={13} /> {liveUrl.replace(/^https?:\/\//, "")}
          </a>
        )}
      </main>

      {/* ---------- inspector ---------- */}
      <aside className="pn-inspector" aria-label="Settings">
        <div className="pn-tabs" role="tablist">
          {selected && (
            <>
              <button type="button" role="tab" aria-selected={inspectorTab === "content"} className={inspectorTab === "content" ? "on" : ""} onClick={() => setInspectorTab("content")}>
                Content
              </button>
              <button type="button" role="tab" aria-selected={inspectorTab === "style"} className={inspectorTab === "style" ? "on" : ""} onClick={() => setInspectorTab("style")}>
                Style
              </button>
            </>
          )}
          <button type="button" role="tab" aria-selected={inspectorTab === "page" || !selected} className={inspectorTab === "page" || !selected ? "on" : ""} onClick={() => setInspectorTab("page")}>
            Page
          </button>
        </div>
        <div className="pn-panel-body">
          {selected && inspectorTab !== "page" ? (
            <>
              <div className="pn-inspect-head">
                {(() => {
                  const Icon = BLOCK_ICONS[selected.type];
                  return <Icon size={16} />;
                })()}
                <b>{BLOCK_MAP[selected.type].label}</b>
                <button type="button" className="pn-icon-btn" title="Close" onClick={() => select(null)}>
                  <X size={15} />
                </button>
              </div>
              {inspectorTab === "content" ? (
                <ContentPanel block={selected} data={data} api={api} onProps={(patch, key) => updateProps(selected.id, patch, key)} />
              ) : (
                <StylePanel
                  block={selected}
                  device={device}
                  onDevice={setDevice}
                  api={api}
                  onStyle={(patch, key) => updateStyle(selected.id, patch, key)}
                  styles={globalStyles}
                  onEditSchemes={() => openStyles("schemes")}
                />
              )}
              <div className="pn-inspect-actions">
                <button type="button" className="pn-btn" onClick={() => duplicateBlock(selected.id)}>
                  <Copy size={15} /> Duplicate
                </button>
                <button type="button" className="pn-btn pn-danger" onClick={() => deleteBlock(selected.id)}>
                  <Trash2 size={15} /> Delete
                </button>
              </div>
            </>
          ) : (
            <PagePanel
              title={title}
              handle={handle}
              doc={doc}
              shopUrl={shopUrl}
              onTitle={(v) => commit((s) => ({ ...s, title: v }), "title")}
              onHandle={(v) => commit((s) => ({ ...s, handle: v.toLowerCase().replace(/[^a-z0-9-]/g, "-") }), "handle")}
              onDoc={(patch, key) => commit((s) => ({ ...s, doc: { ...s.doc, ...patch } }), key)}
              styles={globalStyles}
              onEditStyles={() => openStyles("typography")}
            />
          )}
        </div>
      </aside>

      {stylesUi.open && (
        <GlobalStylesDialog
          styles={globalStyles}
          initialTab={stylesUi.open}
          usage={schemeUsage}
          saving={savingStyles}
          onClose={() => stylesDispatch({ type: "close" })}
          onSave={saveStyles}
        />
      )}

      {menu && menuBlock && (
        <div className="pn-context-menu" role="menu" style={{ left: menu.x, top: menu.y }}>
          <MenuItem icon={Pencil} label="Edit content" onClick={() => { setInspectorTab("content"); setMenu(null); }} />
          <MenuItem icon={Paintbrush} label="Edit style" onClick={() => { setInspectorTab("style"); setMenu(null); }} />
          <hr />
          <MenuItem icon={Copy} label="Duplicate" hint="Ctrl+D" onClick={() => { duplicateBlock(menuBlock.id); setMenu(null); }} />
          <MenuItem icon={Copy} label="Copy" hint="Ctrl+C" onClick={() => { copyBlock(menuBlock.id); setMenu(null); }} />
          <MenuItem
            icon={ClipboardPaste}
            label="Paste below"
            hint="Ctrl+V"
            disabled={!clipboard.get().block}
            onClick={() => { pasteBlock(menuBlock.id); setMenu(null); }}
          />
          <MenuItem icon={Paintbrush} label="Copy style" onClick={() => { copyStyle(menuBlock.id); setMenu(null); }} />
          <MenuItem
            icon={Paintbrush}
            label="Paste style"
            disabled={!clipboard.get().style}
            onClick={() => { pasteStyle(menuBlock.id); setMenu(null); }}
          />
          <hr />
          <MenuItem icon={ArrowUp} label="Move up" disabled={menuIndex === 0} onClick={() => { moveBlock(menuBlock.id, menuIndex - 1); setMenu(null); }} />
          <MenuItem
            icon={ArrowDown}
            label="Move down"
            disabled={menuIndex === doc.blocks.length - 1}
            onClick={() => { moveBlock(menuBlock.id, menuIndex + 2); setMenu(null); }}
          />
          <MenuItem
            icon={menuBlock.style.hidden ? Eye : EyeOff}
            label={menuBlock.style.hidden ? "Show on store" : "Hide on store"}
            onClick={() => { updateStyle(menuBlock.id, { hidden: !menuBlock.style.hidden }); setMenu(null); }}
          />
          <hr />
          <MenuItem icon={Trash2} label="Delete" hint="Del" danger onClick={() => { deleteBlock(menuBlock.id); setMenu(null); }} />
        </div>
      )}
    </div>
  );
}

function MenuItem({
  icon: Icon,
  label,
  hint,
  danger,
  disabled,
  onClick,
}: {
  icon: typeof Copy;
  label: string;
  hint?: string;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" role="menuitem" className={danger ? "pn-danger" : undefined} disabled={disabled} onClick={onClick}>
      <Icon size={14} />
      <span>{label}</span>
      {hint && <kbd>{hint}</kbd>}
    </button>
  );
}

/** The text position under a point, for placing the caret where the merchant clicked. */
function caretRangeAt(x: number, y: number): Range | null {
  const d = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
  };
  if (d.caretPositionFromPoint) {
    const pos = d.caretPositionFromPoint(x, y);
    if (!pos) return null;
    const r = document.createRange();
    r.setStart(pos.offsetNode, pos.offset);
    r.collapse(true);
    return r;
  }
  return document.caretRangeFromPoint?.(x, y) ?? null;
}

interface ClipboardData {
  block?: Block;
  style?: BlockStyle;
}

const CLIPBOARD_KEY = "pagenest.clipboard.v1";

/**
 * Copied section and style. Kept in localStorage too, so they can be pasted into another page;
 * if storage is blocked (some privacy settings), copying still works within this page.
 */
function useClipboard() {
  const memory = useRef<ClipboardData>({});
  // Re-render after copying, so menus enable "Paste".
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const read = (): ClipboardData => {
    try {
      const raw = window.localStorage.getItem(CLIPBOARD_KEY);
      if (raw) return JSON.parse(raw) as ClipboardData;
    } catch {
      // unavailable or unreadable: fall back to this page's copy
    }
    return memory.current;
  };
  return {
    // Read when needed (menus, shortcuts), which also picks up a copy made in another page.
    get: (): ClipboardData => (typeof window === "undefined" ? {} : read()),
    set: (patch: ClipboardData) => {
      const next = { ...read(), ...patch };
      memory.current = next;
      try {
        window.localStorage.setItem(CLIPBOARD_KEY, JSON.stringify(next));
      } catch {
        // storage blocked: keep it in memory only
      }
      bump();
    },
  };
}

function layerName(b: Block): string {
  const p = b.props;
  const text = [p.heading, p.text, p.label, p.title].find((v) => typeof v === "string" && v.trim()) as string | undefined;
  const label = BLOCK_MAP[b.type].label;
  return text ? `${label} · ${text.slice(0, 28)}` : label;
}
