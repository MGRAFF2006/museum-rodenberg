import { query, mutation, type QueryCtx } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { requireServerSecret } from "./auth";

// ── Queries ──────────────────────────────────────────────────────

/** List all assets. */
export const list = query({
  handler: async (ctx) => {
    return await ctx.db.query("assets").collect();
  },
});

/** Get an asset by its assetId (the original ID string). */
export const getByAssetId = query({
  args: { assetId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("assets")
      .withIndex("by_assetId", (q) => q.eq("assetId", args.assetId))
      .first();
  },
});

// ── Mutations ────────────────────────────────────────────────────

/** Create or update an asset. */
export const save = mutation({
  args: { serverSecret: v.optional(v.string()),
    assetId: v.string(),
    name: v.string(),
    alt: v.string(),
    url: v.string(),
    type: v.union(
      v.literal("image"),
      v.literal("audio"),
      v.literal("video"),
      v.literal("other")
    ),
  },
  handler: async (ctx, { serverSecret, ...args }) => {
    requireServerSecret(serverSecret);
    const existing = await ctx.db
      .query("assets")
      .withIndex("by_assetId", (q) => q.eq("assetId", args.assetId))
      .first();
    if (existing) {
      await ctx.db.patch(existing._id, args);
      return existing._id;
    } else {
      return await ctx.db.insert("assets", args);
    }
  },
});

/** Titles of exhibitions and artifacts that show an asset, as image, media item or in a text. */
async function findUsage(ctx: QueryCtx, asset: { assetId: string; url: string }) {
  const matches = (value: string) => value === asset.assetId || value === asset.url;
  // Texts link to an asset as `(id)`, `<id>`, `(audio:id)`, `[label]: id`, or by its file path.
  const id = asset.assetId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const link = new RegExp(`(?:[(<]|\\]:)\\s*<?(?:(?:image|audio|video):)?${id}(?=[\\s)>]|$)`, "im");
  const mentions = (texts: Array<string | undefined>) => texts.some((text) => {
    const plain = text?.replace(/\\(?=[()])/g, "");
    return plain && (plain.includes(asset.url) || link.test(plain));
  });

  const usedBy: string[] = [];
  const media = await ctx.db.query("media").collect();
  const inGallery = (type: string, slug: string) =>
    media.some((item) => item.parentType === type && item.parentSlug === slug && matches(item.url));

  const exhibitionTexts = await ctx.db.query("exhibition_translations").collect();
  for (const item of await ctx.db.query("exhibitions").collect()) {
    const texts = exhibitionTexts.filter((text) => text.exhibitionId === item._id);
    if (matches(item.image) || inGallery("exhibition", item.slug)
      || mentions(texts.flatMap((text) => [text.description, text.detailedContent]))) {
      usedBy.push(texts.find((text) => text.language === "de")?.title ?? item.slug);
    }
  }
  const artifactTexts = await ctx.db.query("artifact_translations").collect();
  for (const item of await ctx.db.query("artifacts").collect()) {
    const texts = artifactTexts.filter((text) => text.artifactId === item._id);
    if (matches(item.image) || inGallery("artifact", item.slug)
      || mentions(texts.flatMap((text) => [text.description, text.significance, text.detailedContent]))) {
      usedBy.push(texts.find((text) => text.language === "de")?.title ?? item.slug);
    }
  }
  return usedBy;
}

/** What still shows an asset, so that its file is not deleted under a page. */
export const usedBy = query({
  args: { assetId: v.string() },
  handler: async (ctx, { assetId }) => {
    const asset = await ctx.db
      .query("assets")
      .withIndex("by_assetId", (q) => q.eq("assetId", assetId))
      .first();
    return asset ? await findUsage(ctx, asset) : [];
  },
});

/** Delete an asset by assetId, unless an exhibition or artifact still shows it. */
export const remove = mutation({
  args: { serverSecret: v.optional(v.string()), assetId: v.string() },
  handler: async (ctx, { serverSecret, ...args }) => {
    requireServerSecret(serverSecret);
    const existing = await ctx.db
      .query("assets")
      .withIndex("by_assetId", (q) => q.eq("assetId", args.assetId))
      .first();
    if (existing) {
      const usedBy = await findUsage(ctx, existing);
      if (usedBy.length > 0) throw new ConvexError({ code: "ASSET_IN_USE", usedBy });
      await ctx.db.delete(existing._id);
    }
  },
});
