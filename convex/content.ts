import { ConvexError } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";

// What exhibitions and artifacts have in common: texts per language, media and revisions.

type ParentType = Doc<"media">["parentType"];
type Item = Doc<"exhibitions"> | Doc<"artifacts">;
type Text = Doc<"exhibition_translations"> | Doc<"artifact_translations">;

/** The requested language and the German fallback, without the texts of other languages. */
export async function inLanguages<T extends Text>(
  language: string,
  read: (language: string) => Promise<T[]>
): Promise<T[]> {
  const rows = await Promise.all([...new Set([language, "de"])].map(read));
  // Creation order, as if the table had been read once.
  return rows.flat().sort((a, b) =>
    a._creationTime - b._creationTime || (a._id < b._id ? -1 : a._id > b._id ? 1 : 0)
  );
}

export const exhibitionTexts = (ctx: QueryCtx, language: string) =>
  inLanguages(language, (wanted) =>
    ctx.db.query("exhibition_translations").withIndex("by_language", (q) => q.eq("language", wanted)).collect());

export const artifactTexts = (ctx: QueryCtx, language: string) =>
  inLanguages(language, (wanted) =>
    ctx.db.query("artifact_translations").withIndex("by_language", (q) => q.eq("language", wanted)).collect());

function groupBy<T>(rows: T[], key: (row: T) => string) {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const group = groups.get(key(row));
    if (group) group.push(row);
    else groups.set(key(row), [row]);
  }
  return groups;
}

/** Add texts and media to the items of a list. Long texts are only sent to detail pages. */
export async function listed<I extends Item, T extends Text>(
  ctx: QueryCtx,
  parentType: ParentType,
  items: I[],
  texts: T[],
  itemOf: (text: T) => I["_id"]
) {
  const media = await ctx.db
    .query("media")
    .withIndex("by_parent", (q) => q.eq("parentType", parentType))
    .collect();
  const textsById = groupBy(texts, itemOf);
  const mediaBySlug = groupBy(media, (row) => row.parentSlug);
  return items.map((item) => ({
    ...item,
    translations: (textsById.get(item._id) ?? []).map((text) => {
      const short = { ...text };
      delete short.detailedContent;
      return short;
    }),
    media: mediaBySlug.get(item.slug) ?? [],
  }));
}

export const mediaOf = (ctx: QueryCtx, parentType: ParentType, slug: string) =>
  ctx.db
    .query("media")
    .withIndex("by_parent", (q) => q.eq("parentType", parentType).eq("parentSlug", slug))
    .collect();

type ExpectedVersion = { expectedRevision?: number; expectedDocumentId?: string };

/** Refuse to change a version the caller has not seen, or an item that was deleted or recreated. */
export function requireCurrent<I extends Item>(stored: I | null, expected: ExpectedVersion): asserts stored is I {
  if (!stored || expected.expectedRevision !== (stored.revision ?? 0) || expected.expectedDocumentId !== stored._id) {
    throw new ConvexError({ code: "STALE_CONTENT" });
  }
}

/** The same for saving, where an item may also be new. */
export function requireNewOrCurrent(stored: Item | null, expected: ExpectedVersion): void {
  const isNew = !stored && expected.expectedRevision === undefined && expected.expectedDocumentId === undefined;
  if (!isNew) requireCurrent(stored, expected);
}

/** Write the given languages. Others stay unless the caller removes them. */
export async function saveTexts<T extends { language: string }>(
  ctx: MutationCtx,
  stored: Text[],
  texts: T[],
  options: { replaceTranslations?: boolean; removeLanguages?: string[] },
  insert: (text: T) => Promise<unknown>
) {
  for (const text of texts) {
    const existing = stored.find((row) => row.language === text.language);
    if (existing) await ctx.db.patch(existing._id as Id<"exhibition_translations">, text);
    else await insert(text);
  }
  for (const row of stored) {
    if (texts.some((text) => text.language === row.language)) continue;
    if (options.replaceTranslations || options.removeLanguages?.includes(row.language)) await ctx.db.delete(row._id);
  }
}

export async function saveMedia(
  ctx: MutationCtx,
  parentType: ParentType,
  parentSlug: string,
  items: Array<Omit<Doc<"media">, "_id" | "_creationTime" | "parentType" | "parentSlug">> | undefined
) {
  if (!items) return;
  await removeAll(ctx, await mediaOf(ctx, parentType, parentSlug));
  for (const item of items) await ctx.db.insert("media", { parentType, parentSlug, ...item });
}

export async function removeAll(ctx: MutationCtx, rows: Array<Text | Doc<"media">>) {
  for (const row of rows) await ctx.db.delete(row._id);
}
