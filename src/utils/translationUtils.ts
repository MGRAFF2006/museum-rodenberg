import { Language, Translation } from '../types';
import { resolveMarkdownAssetReferences, splitMarkdownSource } from './markdownParsing.js';
import { authFetch } from './auth';

/** Shape of a translatable content record (exhibition or artifact). */
interface ContentRecord {
  translations?: Record<string, Translation>;
  image?: string;
  media?: {
    images?: string[];
    videos?: Array<{ url: string; title?: string; [k: string]: unknown }>;
    audio?: Array<{ url: string; title?: string; [k: string]: unknown }>;
  };
  detailedContent?: Record<string, string>;
  isTranslationMissing?: boolean;
  fallbackFields?: string[];
  german?: Record<string, string>;
  [key: string]: unknown;
}

export type ContentBlock = {
  type: 'text' | 'embedding';
  content: string;
};

// Fields a curator can hide from visitors. Title and image are always shown.
const OPTIONAL_FIELDS = [
  'subtitle', 'description', 'significance', 'period', 'artist', 'materials', 'dimensions', 'provenance',
  'dateRange', 'location', 'curator', 'organizer', 'sponsor', 'tags', 'media', 'detailedContent',
];
// Texts with a version per language. All other fields are stored once, in German.
const TRANSLATED_FIELDS = ['title', 'subtitle', 'description', 'significance', 'period', 'artist', 'detailedContent'];
const hasText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';

/**
 * Builds the content a visitor sees: fields the curator switched off are removed, and
 * every field without a translation falls back to German on its own.
 * `fallbackFields` names the texts that are shown in the fallback language.
 * `german` holds the original of the texts that are shown translated.
 */
export const getTranslatedContent = (
  content: ContentRecord | null | undefined,
  language: Language,
  fallbackLanguage: Language = 'de',
  resolveAsset?: (id: string) => { url: string; alt: string } | undefined
): ContentRecord => {
  if (!content) return content || {};
  
  const merged: ContentRecord = { ...content };
  const translation = content.translations?.[language] ?? {};
  const fallback = content.translations?.[fallbackLanguage] ?? {};
  for (const field of new Set([...Object.keys(fallback), ...Object.keys(translation)])) {
    merged[field] = [translation[field], fallback[field]].find(hasText) ?? '';
  }
  if (content.detailedContent) {
    merged.detailedContent = Object.fromEntries(Object.entries(content.detailedContent).filter(([, text]) => hasText(text)));
  }

  const enabled = content.enabledAttributes as string[] | undefined;
  for (const field of OPTIONAL_FIELDS) {
    if (enabled && !enabled.includes(field) && field in merged) {
      // Callers rely on the description being a string.
      merged[field] = field === 'description' ? '' : undefined;
    }
  }

  const isFallback = (field: string) => field === 'detailedContent'
    ? !!merged.detailedContent?.[fallbackLanguage] && !merged.detailedContent[language]
    : !!merged[field] && hasText(fallback[field]) && !hasText(translation[field]);
  merged.fallbackFields = language === fallbackLanguage ? [] : TRANSLATED_FIELDS.filter(isFallback);
  // Names and plain years are the same in every language, so they need no notice.
  merged.isTranslationMissing = merged.fallbackFields.some(field =>
    field !== 'artist' && (field !== 'period' || /\p{L}/u.test(String(merged[field]))));

  // The original of `detailedContent` is already part of it.
  merged.german = language === fallbackLanguage ? {} : Object.fromEntries(['description', 'significance']
    .filter(field => hasText(merged[field]) && !isFallback(field) && hasText(fallback[field]))
    .map(field => [field, resolveAsset ? resolveMarkdownAssets(fallback[field] as string, resolveAsset) : fallback[field] as string]));

  return resolveAllAssets(merged, resolveAsset);
};

/** The language a field from `getTranslatedContent` is actually written in, for `lang` and speech. */
export const fieldLanguage = (content: { fallbackFields?: string[] }, field: string, language: Language): Language =>
  !TRANSLATED_FIELDS.includes(field) || content.fallbackFields?.includes(field) ? 'de' : language;

function resolveAllAssets(content: ContentRecord, resolveAsset?: (id: string) => { url: string; alt: string } | undefined): ContentRecord {
  if (!resolveAsset) return content;

  const result: ContentRecord = { ...content };

  // Resolve main image
  if (result.image) {
    const asset = resolveAsset(result.image);
    if (asset) result.image = asset.url;
  }

  // Resolve media
  if (result.media) {
    result.media = { ...result.media };
    if (result.media.images) {
      result.media.images = result.media.images.map((img: string) => {
        const asset = resolveAsset(img);
        return asset ? asset.url : img;
      });
    }
    if (result.media.videos) {
      result.media.videos = result.media.videos.map((vid) => {
        const asset = resolveAsset(vid.url);
        return asset ? { ...vid, url: asset.url } : vid;
      });
    }
    if (result.media.audio) {
      result.media.audio = result.media.audio.map((aud) => {
        const asset = resolveAsset(aud.url);
        return asset ? { ...aud, url: asset.url } : aud;
      });
    }
  }

  // Resolve assets in markdown descriptions/significance
  ['description', 'significance'].forEach(field => {
    if (typeof result[field] === 'string') {
      result[field] = resolveMarkdownAssets(result[field], resolveAsset);
    }
  });

  // Resolve assets in detailedContent
  if (result.detailedContent) {
    const dc = { ...result.detailedContent };
    Object.keys(dc).forEach(lang => {
      if (typeof dc[lang] === 'string') {
        dc[lang] = resolveMarkdownAssets(dc[lang], resolveAsset);
      }
    });
    result.detailedContent = dc;
  }

  return result;
}

function resolveMarkdownAssets(content: string, resolveAsset: (id: string) => { url: string; alt: string } | undefined): string {
  return resolveMarkdownAssetReferences(content, resolveAsset);
}

/**
 * Splits markdown into blocks of plain text and embeddings (images, audio, video).

 * This ensures that the managed parts of the content remain untouched during translation.
 */
export function splitMarkdown(content: string): ContentBlock[] {
  return content ? splitMarkdownSource(content) : [];
}

/**
 * Joins content blocks back into a single string.
 */
export function joinBlocks(blocks: ContentBlock[]): string {
  return blocks.map(block => block.content).join('');
}

/**
 * Computes a SHA-256 hash of the content using the Web Crypto API.
 * Preserves the `v2:` prefix for continuity with the hashing scheme.
 * NOTE: Switching from MD5 to SHA-256 will cause a one-time re-translation
 * of all content since existing hashes will no longer match.
 * The generate-translations.js script uses the same algorithm (crypto.createHash('sha256')).
 */
export async function getHash(text: string): Promise<string> {
  const v2Text = 'v2:' + (text || '');
  const data = new TextEncoder().encode(v2Text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/** Each language is up to date on its own: translating one says nothing about the others. */
export const translationHashKey = (lang: Language, fieldKey: string) => `${lang}.${fieldKey}`;

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

const sessionCache = new Map<string, string>();

const MAX_RETRIES = 5;
const RETRY_BASE_DELAY_MS = 1000;

class TranslationHttpError extends Error {
  constructor(readonly status: number, statusText: string, readonly retryable = [408, 429].includes(status) || status >= 500) {
    super(`Translation failed: ${status} ${statusText}`);
  }
}

/**
 * Translates a single field, handling markdown splitting if necessary.
 */
export async function translateField(
  text: string, 
  targetLang: string, 
  isMarkdown: boolean = false,
  onProgress?: () => void,
  /** Once aborted, no further request is sent. */
  signal?: AbortSignal,
): Promise<string> {
  if (!text) return '';
  if (!isMarkdown) {
    const result = await translateText(text, targetLang, 0, signal);
    onProgress?.();
    return result;
  }

  const blocks = splitMarkdown(text);
  const translatedBlocks: ContentBlock[] = [];
  
  for (const block of blocks) {
    if (block.type === 'text' && block.content.trim()) {
      const translated = await translateText(block.content, targetLang, 0, signal);
      onProgress?.();
      translatedBlocks.push({ ...block, content: translated });
    } else {
      translatedBlocks.push(block);
    }
  }

  return joinBlocks(translatedBlocks);
}

export async function translateText(text: string, targetLang: string, attempt = 0, signal?: AbortSignal): Promise<string> {
  if (!text || !text.trim()) return text;

  signal?.throwIfAborted();
  const cacheKey = `${text}|${targetLang}`;
  if (sessionCache.has(cacheKey)) {
    return sessionCache.get(cacheKey)!;
  }

  try {
    const response = await authFetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, target: targetLang }),
      signal: AbortSignal.timeout(35_000),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      const retryable = data?.retryable !== false && ([408, 429].includes(response.status) || response.status >= 500);
      throw new TranslationHttpError(response.status, response.statusText, retryable);
    }

    let data;
    try { data = await response.json(); }
    catch (error) {
      if (error instanceof SyntaxError) throw new TranslationHttpError(502, 'Invalid translation response', false);
      throw error;
    }
    const result = data?.translatedText;
    if (typeof result !== 'string' || !result.trim()) throw new TranslationHttpError(502, 'Invalid translation response', false);
    
    sessionCache.set(cacheKey, result);
    return result;
  } catch (error) {
    if (error instanceof TranslationHttpError && !error.retryable) throw error;
    signal?.throwIfAborted();
    if (attempt >= MAX_RETRIES) {
      console.error(`Translation failed after ${MAX_RETRIES} retries:`, error);
      throw error;
    }
    const delay = RETRY_BASE_DELAY_MS * Math.pow(2, attempt);
    console.warn(`Translation attempt ${attempt + 1} failed, retrying in ${delay}ms...`, error);
    await sleep(delay);
    return translateText(text, targetLang, attempt + 1, signal);
  }
}
