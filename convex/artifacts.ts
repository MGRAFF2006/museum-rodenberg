import { query, mutation, type QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { requireServerSecret } from "./auth";
import { artifactTexts, listed, mediaOf, removeAll, requireCurrent, requireNewOrCurrent, saveMedia, saveTexts } from "./content";
import { validateContentInput } from "./contentValidation";
import { requireUniqueQRCode } from "./qrCodeValidation";
import { artifactFields, artifactTextFields, expectedVersion, saveOptions } from "./fields";

const bySlug = (ctx: QueryCtx, slug: string) =>
  ctx.db.query("artifacts").withIndex("by_slug", (q) => q.eq("slug", slug)).first();

const textsOf = (ctx: QueryCtx, id: Id<"artifacts">) =>
  ctx.db.query("artifact_translations").withIndex("by_artifact", (q) => q.eq("artifactId", id)).collect();

/** Old objects may only appear in the list of an exhibition. Their next save stores it on the object. */
const exhibitionOf = (artifact: Doc<"artifacts">, exhibitions: Doc<"exhibitions">[]) =>
  artifact.exhibitionSlug ??
  exhibitions.find((exhibition) => exhibition.artifactSlugs?.includes(artifact.slug))?.slug;

// ── Queries ──────────────────────────────────────────────────────

/** All artifacts in the requested language, with German as fallback and without long texts. */
export const listForLanguage = query({
  args: { language: v.string() },
  handler: async (ctx, args) => {
    const [artifacts, exhibitions, texts] = await Promise.all([
      ctx.db.query("artifacts").collect(),
      ctx.db.query("exhibitions").collect(),
      artifactTexts(ctx, args.language),
    ]);
    const placed = artifacts.map((artifact) => ({ ...artifact, exhibitionSlug: exhibitionOf(artifact, exhibitions) }));
    return listed(ctx, "artifact", placed, texts, (text) => text.artifactId);
  },
});

/** One artifact with all languages, long texts and media. */
export const getBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const artifact = await bySlug(ctx, args.slug);
    if (!artifact) return null;
    return {
      ...artifact,
      exhibitionSlug: exhibitionOf(artifact, await ctx.db.query("exhibitions").collect()),
      revision: artifact.revision ?? 0,
      translations: await textsOf(ctx, artifact._id),
      media: await mediaOf(ctx, "artifact", artifact.slug),
    };
  },
});

// ── Mutations ────────────────────────────────────────────────────

/** Create or update an artifact. */
export const save = mutation({
  args: { ...saveOptions, ...artifactFields, translations: v.array(v.object(artifactTextFields)) },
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
    await requireUniqueQRCode(ctx, args.qrCode, existing?._id);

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
