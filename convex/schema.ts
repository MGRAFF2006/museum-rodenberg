import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { artifactFields, artifactTextFields, exhibitionFields, exhibitionTextFields, mediaFields } from "./fields";

export default defineSchema({
  exhibitions: defineTable({
    ...exhibitionFields,
    revision: v.optional(v.number()),
    // No longer read or written; still stored on old exhibitions. The setting "featured_exhibition" decides.
    isFeatured: v.optional(v.boolean()),
  })
    .index("by_slug", ["slug"])
    .index("by_qrCode", ["qrCode"]),

  // ── Exhibition translations (one row per exhibition × language) ─
  exhibition_translations: defineTable({
    ...exhibitionTextFields,
    exhibitionId: v.id("exhibitions"),
  })
    .index("by_exhibition", ["exhibitionId"])
    .index("by_language", ["language"]),

  artifacts: defineTable({
    ...artifactFields,
    revision: v.optional(v.number()),
  })
    .index("by_slug", ["slug"])
    .index("by_qrCode", ["qrCode"])
    .index("by_exhibition", ["exhibitionSlug"]),

  // ── Artifact translations (one row per artifact × language) ────
  artifact_translations: defineTable({
    ...artifactTextFields,
    artifactId: v.id("artifacts"),
  })
    .index("by_artifact", ["artifactId"])
    .index("by_language", ["language"]),

  // ── Assets (registry for uploaded files; files stay on disk) ───
  assets: defineTable({
    assetId: v.string(), // original ID from assets.json (e.g. "pexels_photo_123")
    name: v.string(),
    alt: v.string(),
    url: v.string(), // e.g. "/uploads/pexels_photo_123.jpg"
    type: v.union(
      v.literal("image"),
      v.literal("audio"),
      v.literal("video"),
      v.literal("other")
    ),
  }).index("by_assetId", ["assetId"]),

  // ── Media items (images/videos/audio linked to exhibitions or artifacts) ─
  media: defineTable({
    ...mediaFields,
    parentType: v.union(v.literal("exhibition"), v.literal("artifact")),
    parentSlug: v.string(),
  }).index("by_parent", ["parentType", "parentSlug"]),

  // ── Settings (featured exhibition slug) ───
  settings: defineTable({
    key: v.string(),
    value: v.string(),
  }).index("by_key", ["key"]),
});
