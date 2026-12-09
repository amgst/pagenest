// Store-wide Global styles, kept in ShopSettings.
import prisma from "../db.server";
import { DEFAULT_GLOBAL_STYLES, parseGlobalStyles, type GlobalStyles } from "../editor/globalStyles";

export async function getGlobalStyles(shop: string): Promise<GlobalStyles> {
  const row = await prisma.shopSettings.findUnique({ where: { shop } });
  return row ? parseGlobalStyles(row.styles) : DEFAULT_GLOBAL_STYLES;
}

/** Validates and stores the styles; returns what was stored. */
export async function saveGlobalStyles(shop: string, raw: unknown): Promise<GlobalStyles> {
  const styles = parseGlobalStyles(raw);
  const json = JSON.stringify(styles);
  await prisma.shopSettings.upsert({ where: { shop }, create: { shop, styles: json }, update: { styles: json } });
  return styles;
}
