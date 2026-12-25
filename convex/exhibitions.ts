import { query, mutation, type MutationCtx, type QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { isCurator, requireServerSecret } from "./auth";
import { exhibitionTexts, listed, mediaOf, removeAll, requireCurrent, requireNewOrCurrent, saveMedia, saveTexts } from "./content";
import { validateContentInput } from "./contentValidation";
import { exhibitionFields, exhibitionTextFields, expectedVersion, saveOptions } from "./fields";
import { withoutHidden } from "./visibility";

const bySlug = (ctx: QueryCtx, slug: string) =>
  ctx.db.query("exhibitions").withIndex("by_slug", (q) => q.eq("slug", slug)).first();

const textsOf = (ctx: QueryCtx, id: Id<"exhibitions">) =>
  ctx.db.query("exhibition_translations").withIndex("by_exhibition", (q) => q.eq("exhibitionId", id)).collect();

const featuredSetting = (ctx: QueryCtx) =>
  ctx.db.query("settings").withIndex("by_key", (q) => q.eq("key", "featured_exhibition")).first();

// ── Queries ──────────────────────────────────────────────────────

/** All exhibitions in the requested language, with German as fallback and without long texts. */
export const listForLanguage = query({
  args: { language: v.string(), session: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const [curator, exhibitions, texts] = await Promise.all([
      isCurator(args.session),
      ctx.db.query("exhibitions").collect(),
      exhibitionTexts(ctx, args.language),
    ]);
    const shown = curator ? exhibitions : await withoutDraftObjects(ctx, exhibitions.filter((exhibition) => !exhibition.isDraft));
    return (await listed(ctx, "exhibition", shown, texts, (text) => text.exhibitionId)).map(withoutHidden);
  },
});

/** The display order without the objects that are still drafts. */
async function withoutDraftObjects<E extends { artifactSlugs?: string[] }>(ctx: QueryCtx, exhibitions: E[]): Promise<E[]> {
  if (!exhibitions.some(({ artifactSlugs }) => artifactSlugs?.length)) return exhibitions;
  const drafts = (await ctx.db.query("artifacts").collect()).filter((artifact) => artifact.isDraft).map(({ slug }) => slug);
  return exhibitions.map((exhibition) => ({
    ...exhibition,
    artifactSlugs: exhibition.artifactSlugs?.filter((slug) => !drafts.includes(slug)),
  }));
}

async function complete(ctx: QueryCtx, slug: string) {
  const exhibition = await bySlug(ctx, slug);
  return exhibition && {
    ...exhibition,
    revision: exhibition.revision ?? 0,
    translations: await textsOf(ctx, exhibition._id),
    media: await mediaOf(ctx, "exhibition", exhibition.slug),
  };
}

/** One exhibition with all languages, long texts and media, as visitors may see it. */
export const getBySlug = query({
  args: { slug: v.string(), session: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const exhibition = await complete(ctx, args.slug);
    if (!exhibition) return null;
    if (await isCurator(args.session)) return withoutHidden(exhibition);
    return exhibition.isDraft ? null : withoutHidden((await withoutDraftObjects(ctx, [exhibition]))[0]);
  },
});

/** The same with hidden fields, for the editor. */
export const getForEditing = query({
  args: { slug: v.string(), session: v.string() },
  handler: async (ctx, args) => (await isCurator(args.session)) ? complete(ctx, args.slug) : "LOGIN_REQUIRED" as const,
});

/** Slug of the exhibition on the start page, unless it is a draft. */
export const getFeatured = query({
  handler: async (ctx) => {
    const setting = await featuredSetting(ctx);
    const exhibition = setting && await bySlug(ctx, setting.value);
    return exhibition && !exhibition.isDraft ? exhibition.slug : null;
  },
});

// ── Mutations ────────────────────────────────────────────────────

async function feature(ctx: MutationCtx, slug: string | undefined) {
  const setting = await featuredSetting(ctx);
  if (!slug) {
    if (setting) await ctx.db.delete(setting._id);
  } else if (setting) {
    await ctx.db.patch(setting._id, { value: slug });
  } else {
    await ctx.db.insert("settings", { key: "featured_exhibition", value: slug });
  }
}

/** Create or update an exhibition. */
export const save = mutation({
  args: { ...exhibitionFields, ...saveOptions, translations: v.array(v.object(exhibitionTextFields)) },
  handler: async (ctx, args) => {
    const {
      serverSecret, createOnly, replaceTranslations, removeLanguages,
      expectedRevision, expectedDocumentId, translations, mediaItems, ...fields
    } = args;
    requireServerSecret(serverSecret);
    validateContentInput(args.slug, translations);

    const existing = await bySlug(ctx, args.slug);
    if (createOnly && existing) throw new Error("An exhibition with this ID already exists");
    requireNewOrCurrent(existing, { expectedRevision, expectedDocumentId });

    if (existing) await ctx.db.patch(existing._id, { ...fields, revision: (existing.revision ?? 0) + 1 });
    const exhibitionId = existing?._id ?? await ctx.db.insert("exhibitions", { ...fields, revision: 0 });

    await saveTexts(ctx, await textsOf(ctx, exhibitionId), translations, { replaceTranslations, removeLanguages },
      (text) => ctx.db.insert("exhibition_translations", { ...text, exhibitionId }));
    await saveMedia(ctx, "exhibition", args.slug, mediaItems);
    return exhibitionId;
  },
});

/** Delete an exhibition with its texts and media. Its objects stay, without an exhibition. */
export const remove = mutation({
  args: { ...expectedVersion, serverSecret: v.optional(v.string()), slug: v.string() },
  handler: async (ctx, { serverSecret, slug, ...expected }) => {
    requireServerSecret(serverSecret);
    const exhibition = await bySlug(ctx, slug);
    requireCurrent(exhibition, expected);

    await removeAll(ctx, await textsOf(ctx, exhibition._id));
    await removeAll(ctx, await mediaOf(ctx, "exhibition", slug));
    const artifacts = await ctx.db
      .query("artifacts")
      .withIndex("by_exhibition", (q) => q.eq("exhibitionSlug", slug))
      .collect();
    for (const artifact of artifacts) {
      await ctx.db.patch(artifact._id, { exhibitionSlug: "", revision: (artifact.revision ?? 0) + 1 });
    }
    await ctx.db.delete(exhibition._id);

    if ((await featuredSetting(ctx))?.value === slug) {
      await feature(ctx, (await ctx.db.query("exhibitions").collect()).find((other) => !other.isDraft)?.slug);
    }
  },
});

/** Choose the exhibition on the start page. */
export const setFeatured = mutation({
  args: { serverSecret: v.optional(v.string()), slug: v.string() },
  handler: async (ctx, { serverSecret, slug }) => {
    requireServerSecret(serverSecret);
    if (!(await bySlug(ctx, slug))) throw new Error("Exhibition not found");
    await feature(ctx, slug);
  },
});
