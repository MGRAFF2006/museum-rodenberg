import { query, mutation, type QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { isCurator, requireServerSecret } from "./auth";
import { artifactTexts, listed, mediaOf, removeAll, requireCurrent, requireNewOrCurrent, saveMedia, saveTexts } from "./content";
import { validateContentInput } from "./contentValidation";
import { artifactFields, artifactTextFields, expectedVersion, saveOptions } from "./fields";
import { withoutHidden } from "./visibility";

const bySlug = (ctx: QueryCtx, slug: string) =>
  ctx.db.query("artifacts").withIndex("by_slug", (q) => q.eq("slug", slug)).first();

const textsOf = (ctx: QueryCtx, id: Id<"artifacts">) =>
  ctx.db.query("artifact_translations").withIndex("by_artifact", (q) => q.eq("artifactId", id)).collect();

/** Old objects may only appear in the list of an exhibition. Their next save stores it on the object. */
const exhibitionOf = (artifact: Doc<"artifacts">, exhibitions: Doc<"exhibitions">[]) =>
  artifact.exhibitionSlug ??
  exhibitions.find((exhibition) => exhibition.artifactSlugs?.includes(artifact.slug))?.slug;

/** For visitors, an object in an exhibition that is still a draft is in none. */
const visibleExhibitionOf = (artifact: Doc<"artifacts">, exhibitions: Doc<"exhibitions">[]) => {
  const slug = exhibitionOf(artifact, exhibitions);
  return exhibitions.some((exhibition) => exhibition.slug === slug && exhibition.isDraft) ? undefined : slug;
};

// ── Queries ──────────────────────────────────────────────────────

/** All artifacts in the requested language, with German as fallback and without long texts. */
export const listForLanguage = query({
  args: { language: v.string(), session: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const [curator, artifacts, exhibitions, texts] = await Promise.all([
      isCurator(args.session),
      ctx.db.query("artifacts").collect(),
      ctx.db.query("exhibitions").collect(),
      artifactTexts(ctx, args.language),
    ]);
    const placed = artifacts.filter((artifact) => curator || !artifact.isDraft).map((artifact) => ({
      ...artifact,
      exhibitionSlug: (curator ? exhibitionOf : visibleExhibitionOf)(artifact, exhibitions),
    }));
    return (await listed(ctx, "artifact", placed, texts, (text) => text.artifactId)).map(withoutHidden);
  },
});

async function complete(ctx: QueryCtx, slug: string, curator: boolean) {
  const artifact = await bySlug(ctx, slug);
  if (!artifact || (artifact.isDraft && !curator)) return null;
  const exhibitions = await ctx.db.query("exhibitions").collect();
  return {
    ...artifact,
    exhibitionSlug: (curator ? exhibitionOf : visibleExhibitionOf)(artifact, exhibitions),
    revision: artifact.revision ?? 0,
    translations: await textsOf(ctx, artifact._id),
    media: await mediaOf(ctx, "artifact", artifact.slug),
  };
}

/** One artifact with all languages, long texts and media, as visitors may see it. */
export const getBySlug = query({
  args: { slug: v.string(), session: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const artifact = await complete(ctx, args.slug, await isCurator(args.session));
    return artifact && withoutHidden(artifact);
  },
});

/** The same with hidden fields, for the editor. */
export const getForEditing = query({
  args: { slug: v.string(), session: v.string() },
  handler: async (ctx, args) => (await isCurator(args.session)) ? complete(ctx, args.slug, true) : "LOGIN_REQUIRED" as const,
});

// ── Mutations ────────────────────────────────────────────────────

/** Create or update an artifact. */
export const save = mutation({
  args: { ...artifactFields, ...saveOptions, translations: v.array(v.object(artifactTextFields)) },
  handler: async (ctx, args) => {
    const {
      serverSecret, createOnly, replaceTranslations, removeLanguages,
      expectedRevision, expectedDocumentId, translations, mediaItems, ...fields
    } = args;
    requireServerSecret(serverSecret);
    validateContentInput(args.slug, translations);

    const existing = await bySlug(ctx, args.slug);
    if (createOnly && existing) throw new Error("An artifact with this ID already exists");
    requireNewOrCurrent(existing, { expectedRevision, expectedDocumentId });

    if (existing) await ctx.db.patch(existing._id, { ...fields, revision: (existing.revision ?? 0) + 1 });
    const artifactId = existing?._id ?? await ctx.db.insert("artifacts", { ...fields, revision: 0 });

    await saveTexts(ctx, await textsOf(ctx, artifactId), translations, { replaceTranslations, removeLanguages },
      (text) => ctx.db.insert("artifact_translations", { ...text, artifactId }));
    await saveMedia(ctx, "artifact", args.slug, mediaItems);
    return artifactId;
  },
});

/** Delete an artifact with its texts and media. */
export const remove = mutation({
  args: { ...expectedVersion, serverSecret: v.optional(v.string()), slug: v.string() },
  handler: async (ctx, { serverSecret, slug, ...expected }) => {
    requireServerSecret(serverSecret);
    const artifact = await bySlug(ctx, slug);
    requireCurrent(artifact, expected);

    await removeAll(ctx, await textsOf(ctx, artifact._id));
    await removeAll(ctx, await mediaOf(ctx, "artifact", slug));
    await ctx.db.delete(artifact._id);
  },
});
