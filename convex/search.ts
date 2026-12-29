import { query } from "./_generated/server";
import { v } from "convex/values";
import { artifactTexts, exhibitionTexts } from "./content";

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

    // Texts by item and language
    const longText = new Map<string, string | undefined>();
    const matches = (item: { _id: string; enabledAttributes?: string[]; isDraft?: boolean }) => {
      if (item.isDraft) return false;
      if (item.enabledAttributes && !item.enabledAttributes.includes("detailedContent")) return false;
      const shown = languages.map((language) => longText.get(`${item._id} ${language}`)).find((text) => text?.trim());
      // Addresses of pictures and links are not something a visitor reads.
      return !!shown?.replace(/\]\([^)]*\)/g, "]").toLowerCase().includes(wanted);
    };

    const [exhibitions, artifacts, ofExhibitions, ofArtifacts] = await Promise.all([
      ctx.db.query("exhibitions").collect(),
      ctx.db.query("artifacts").collect(),
      exhibitionTexts(ctx, args.language),
      artifactTexts(ctx, args.language),
    ]);
    for (const text of ofExhibitions) longText.set(`${text.exhibitionId} ${text.language}`, text.detailedContent);
    for (const text of ofArtifacts) longText.set(`${text.artifactId} ${text.language}`, text.detailedContent);
    return {
      exhibitions: exhibitions.filter(matches).map(({ slug }) => slug),
      artifacts: artifacts.filter(matches).map(({ slug }) => slug),
    };
  },
});
