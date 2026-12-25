import { query, type QueryCtx } from "./_generated/server";
import { v } from "convex/values";

type LongText = { language: string; detailedContent?: string };

/**
 * Slugs of everything whose long text contains the query, in the text a visitor gets:
 * the requested language, else German. The lists leave long texts out, so the browser
 * cannot search them itself.
 */
export const inLongTexts = query({
  args: { query: v.string(), language: v.string() },
  handler: async (ctx, args) => {
    const wanted = args.query.trim().toLowerCase();
    if (!wanted) return { exhibitions: [], artifacts: [] };
    const languages = [...new Set([args.language, "de"])];

    const matches = (id: string, texts: Array<LongText & { parent: string }>) => {
      const shown = languages
        .map((language) => texts.find((text) => text.parent === id && text.language === language)?.detailedContent)
        .find((text) => text?.trim());
      // Addresses of pictures and links are not something a visitor reads.
      return !!shown?.replace(/\]\([^)]*\)/g, "]").toLowerCase().includes(wanted);
    };
    const isShown = (item: { enabledAttributes?: string[] }) =>
      item.enabledAttributes?.includes("detailedContent") ?? true;

    const [exhibitions, exhibitionTexts, artifacts, artifactTexts] = await Promise.all([
      ctx.db.query("exhibitions").collect(),
      exhibitionLongTexts(ctx, languages),
      ctx.db.query("artifacts").collect(),
      artifactLongTexts(ctx, languages),
    ]);
    return {
      exhibitions: exhibitions.filter((item) => isShown(item) && matches(item._id, exhibitionTexts)).map(({ slug }) => slug),
      artifacts: artifacts.filter((item) => isShown(item) && matches(item._id, artifactTexts)).map(({ slug }) => slug),
    };
  },
});

async function exhibitionLongTexts(ctx: QueryCtx, languages: string[]) {
  const rows = await Promise.all(languages.map((language) =>
    ctx.db.query("exhibition_translations").withIndex("by_language", (q) => q.eq("language", language)).collect()));
  return rows.flat().map((row) => ({ ...row, parent: row.exhibitionId as string }));
}

async function artifactLongTexts(ctx: QueryCtx, languages: string[]) {
  const rows = await Promise.all(languages.map((language) =>
    ctx.db.query("artifact_translations").withIndex("by_language", (q) => q.eq("language", language)).collect()));
  return rows.flat().map((row) => ({ ...row, parent: row.artifactId as string }));
}
