import { v } from "convex/values";

// Fields shared by the tables and by the arguments that write them.

const contentFields = {
  slug: v.string(), // ID in the address of the page
  qrCode: v.string(),
  image: v.string(), // asset ID or address
  tags: v.optional(v.array(v.string())),
  enabledAttributes: v.optional(v.array(v.string())),
  isDraft: v.optional(v.boolean()), // only curators see it
};

export const exhibitionFields = {
  ...contentFields,
  dateRange: v.optional(v.string()),
  location: v.optional(v.string()),
  curator: v.optional(v.string()),
  organizer: v.optional(v.string()),
  sponsor: v.optional(v.string()),
  // Display order only. Which objects belong here is decided by their exhibitionSlug.
  artifactSlugs: v.optional(v.array(v.string())),
};

export const artifactFields = {
  ...contentFields,
  // Empty means in no exhibition. Missing on old objects, see exhibitionOf in artifacts.ts.
  exhibitionSlug: v.optional(v.string()),
  materials: v.optional(v.array(v.string())),
  dimensions: v.optional(v.string()),
  provenance: v.optional(v.string()),
};

const textFields = {
  language: v.string(), // "de" | "en" | "fr" | ...
  title: v.string(),
  description: v.string(),
  detailedContent: v.optional(v.string()), // markdown
};

export const exhibitionTextFields = {
  ...textFields,
  subtitle: v.optional(v.string()),
};

export const artifactTextFields = {
  ...textFields,
  period: v.optional(v.string()),
  artist: v.optional(v.string()),
  significance: v.optional(v.string()),
};

export const mediaFields = {
  mediaType: v.union(v.literal("image"), v.literal("video"), v.literal("audio")),
  url: v.string(), // asset ID or external URL
  title: v.optional(v.string()),
  description: v.optional(v.string()),
  sortOrder: v.number(),
};

/** Which stored version the caller has seen. Both stay empty for a new item. */
export const expectedVersion = {
  expectedRevision: v.optional(v.number()),
  expectedDocumentId: v.optional(v.string()),
};

export const saveOptions = {
  ...expectedVersion,
  serverSecret: v.optional(v.string()),
  createOnly: v.optional(v.boolean()),
  // Required, so that a page opened before drafts existed cannot save: it loaded the item without its hidden fields.
  isDraft: v.boolean(),
  replaceTranslations: v.optional(v.boolean()),
  removeLanguages: v.optional(v.array(v.string())),
  // Leaving this out keeps the stored media; a list replaces it, also an empty one.
  mediaItems: v.optional(v.array(v.object(mediaFields))),
};
