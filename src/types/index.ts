// Shared type definitions for the Museum Rodenberg application

export interface Translation {
  title?: string;
  subtitle?: string;
  period?: string;
  description?: string;
  significance?: string;
  [key: string]: string | undefined;
}

export interface Translations {
  [key: string]: Translation | undefined;
}

export interface MediaItem {
  url: string;
  title: string;
  description: string;
}

export interface Asset {
  id: string;
  name: string;
  alt: string;
  url: string;
  type: 'image' | 'audio' | 'video' | 'other';
}

export interface Media {
  images?: string[];
  videos?: MediaItem[];
  audio?: MediaItem[];
}

/** Media shape with all fields required (used by DetailedContentModal / MediaViewer) */
export interface RequiredMedia {
  images: string[];
  videos: MediaItem[];
  audio: MediaItem[];
}

export interface DetailedContent {
  [key: string]: string | undefined;
}

// Runtime Exhibition type after getTranslatedContent transformation
export interface Exhibition {
  id: string;
  qrCode: string;
  title: string;
  subtitle?: string;
  description: string;
  image: string;
  artifacts?: string[];
  media?: Media;
  detailedContent?: DetailedContent;
  dateRange?: string;
  location?: string;
  curator?: string;
  organizer?: string;
  sponsor?: string;
  tags?: string[];
  enabledAttributes?: string[];
  isDraft?: boolean;
  translations?: Translations;
  isTranslationMissing?: boolean;
  fallbackFields?: string[];
  /** German original of the texts that are shown translated. */
  german?: Record<string, string>;
  _hashes?: Record<string, string>;
  [key: string]: unknown;
}

// Runtime Artifact type after getTranslatedContent transformation
export interface Artifact {
  id: string;
  qrCode: string;
  title: string;
  artist?: string;
  period?: string;
  description: string;
  image: string;
  materials?: string[];
  dimensions?: string;
  provenance?: string;
  significance?: string;
  dateCreated?: string;
  condition?: string;
  tags?: string[];
  enabledAttributes?: string[];
  isDraft?: boolean;
  media?: Media;
  exhibition?: string;
  detailedContent?: DetailedContent;
  translations?: Translations;
  isTranslationMissing?: boolean;
  fallbackFields?: string[];
  /** German original of the texts that are shown translated. */
  german?: Record<string, string>;
  _hashes?: Record<string, string>;
  [key: string]: unknown;
}

// ── Shared entity record used for editor form data ──────────────

/** Loosely-typed record used in editor forms and bulk operations. */
export interface EntityRecord {
  id?: string;
  documentId?: string;
  revision?: number;
  title?: string;
  translations?: Record<string, Record<string, string | undefined>>;
  detailedContent?: Record<string, string>;
  _hashes?: Record<string, string>;
  media?: RequiredMedia;
  enabledAttributes?: string[];
  isDraft?: boolean;
  image?: string;
  // Shared / artifact fields
  qrCode?: string;
  artist?: string;
  exhibition?: string;
  dimensions?: string;
  provenance?: string;
  materials?: string[];
  tags?: string[];
  // Exhibition fields
  dateRange?: string;
  location?: string;
  curator?: string;
  organizer?: string;
  sponsor?: string;
  artifacts?: string[];
  [key: string]: unknown;
}

export type Language = 'de' | 'en' | 'fr' | 'es' | 'it' | 'nl' | 'pl';
