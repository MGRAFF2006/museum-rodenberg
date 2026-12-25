#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { protectMarkdownDestinations, restoreMarkdownDestinations, splitMarkdownSource } from '../src/utils/markdownParsing.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env') });

const API_KEY = process.env.LIBRETRANSLATE_API_KEY;
const API_URL = process.env.LIBRETRANSLATE_API_URL || 'http://localhost:5000/translate';

const TARGET_LANGUAGES = ['en', 'fr', 'es', 'it', 'nl', 'pl'];
const CONTENT_FIELDS = ['title', 'subtitle', 'description', 'significance', 'period'];
const TRANSLATIONS_DIR = path.join(__dirname, '../public/translations');
const CONTENT_DIR = path.join(__dirname, '../src/content');
const CACHE_FILE = path.join(TRANSLATIONS_DIR, 'translation-memory.json');
const HASH_FILE = path.join(TRANSLATIONS_DIR, 'ui-hashes.json');

const MAX_RETRIES = 5;
const RETRY_BASE_DELAY_MS = 1000;
const MAX_FAILURES_IN_A_ROW = 3;
const BY_HAND = 'by-hand:';

/** Same scheme as getHash in src/utils/translationUtils.ts. */
const getHash = text => crypto.createHash('sha256').update('v2:' + text).digest('hex');

// A damaged file must stop the run instead of being replaced by a fresh one.
function readJson(file, missing = {}) {
  if (!fs.existsSync(file)) return missing;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf-8'));
  } catch (error) {
    throw new Error(`${path.relative(process.cwd(), file)} is not valid JSON: ${error.message}`);
  }
}
const writeJson = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
const sortKeys = data => Object.fromEntries(Object.entries(data).sort(([a], [b]) => (a < b ? -1 : 1)));

const translationCache = readJson(CACHE_FILE);

async function requestTranslation(text, language) {
  const tokenNamespace = crypto.randomUUID().replaceAll('-', '');
  const protectedMarkdown = protectMarkdownDestinations(text, tokenNamespace);
  const response = await fetch(API_URL, {
    method: 'POST',
    body: JSON.stringify({ q: protectedMarkdown.text, source: 'de', target: language, format: 'text', api_key: API_KEY }),
    headers: { 'Content-Type': 'application/json' },
  });
  if (!response.ok) {
    const error = new Error(`LibreTranslate answered ${response.status}`);
    error.permanent = response.status < 500 && ![408, 429].includes(response.status);
    throw error;
  }
  const { translatedText } = await response.json();
  if (typeof translatedText !== 'string' || !translatedText.trim()) throw new Error('LibreTranslate sent no text');
  return restoreMarkdownDestinations(translatedText, protectedMarkdown.destinations, tokenNamespace);
}

async function translateText(text, language) {
  const cacheKey = `${text}|${language}`;
  if (translationCache[cacheKey]) return translationCache[cacheKey];
  for (let attempt = 0; ; attempt++) {
    try {
      const result = await requestTranslation(text, language);
      translationCache[cacheKey] = result;
      writeJson(CACHE_FILE, translationCache);
      return result;
    } catch (error) {
      if (error.permanent || attempt >= MAX_RETRIES) throw error;
      await new Promise(resolve => setTimeout(resolve, RETRY_BASE_DELAY_MS * 2 ** attempt));
    }
  }
}

async function translateMarkdown(text, language) {
  const blocks = [];
  for (const { type, content } of splitMarkdownSource(text)) {
    blocks.push(type === 'embedding' || !content.trim() ? content : await translateText(content, language));
  }
  return blocks.join('');
}

let failures = 0;
let failuresInARow = 0;

/**
 * Brings one translated text up to date and returns whether anything changed.
 * `hashes` remembers, per language, the German text and the translation made from it:
 * - a generated translation is replaced when its German text changes and removed with it,
 * - after a failure the old entry stays, so that the next run tries again,
 * - a translation that was written or corrected by hand is never changed or removed; a later
 *   change of its German text is only reported.
 */
async function sync({ label, source, target, hashes, key, language, translate }) {
  const known = hashes[key];
  const german = source?.trim() ? getHash(source) : '';
  const entry = () => `${german}.${getHash(target[key])}`;
  const isUntouched = target[key] && known?.endsWith(`.${getHash(target[key])}`);
  const byHand = target[key] && (!isUntouched || known.startsWith(BY_HAND));
  if (!german) {
    if (!known || byHand) return false;
    delete target[key];
    delete hashes[key];
    return true;
  }
  if (byHand) {
    if (known === BY_HAND + entry()) return false;
    if (isUntouched) {
      console.warn(`  ${label} [${language}] was written by hand and its German text has changed; please check it`);
      return false;
    }
    hashes[key] = BY_HAND + entry();
    return true;
  }
  if (target[key] && known === entry()) return false;
  try {
    target[key] = await translate(source, language);
    failuresInARow = 0;
    console.log(`  ${label} [${language}] translated`);
  } catch (error) {
    failures++;
    console.error(`  ${label} [${language}] failed: ${error.message}`);
    if (++failuresInARow >= MAX_FAILURES_IN_A_ROW) throw new Error('The translation service does not work; stopped.');
    return false;
  }
  hashes[key] = entry();
  return true;
}

async function translateUIStrings() {
  const german = readJson(path.join(TRANSLATIONS_DIR, 'de.json'), null);
  if (!german) throw new Error('public/translations/de.json is missing');
  const stored = readJson(HASH_FILE);
  // Files from before hashes were kept per language say nothing about a single language.
  const hashes = Object.fromEntries(TARGET_LANGUAGES.map(language =>
    [language, typeof stored[language] === 'object' ? stored[language] : {}]));

  console.log('UI texts');
  for (const language of TARGET_LANGUAGES) {
    const file = path.join(TRANSLATIONS_DIR, `${language}.json`);
    const target = readJson(file);
    for (const key of new Set([...Object.keys(german), ...Object.keys(hashes[language])])) {
      const changed = await sync({
        label: key, source: german[key], target, hashes: hashes[language], key, language, translate: translateText,
      });
      if (!changed) continue;
      writeJson(file, sortKeys(target));
      writeJson(HASH_FILE, hashes);
    }
  }
}

async function translateContent(filename, collection) {
  const file = path.join(CONTENT_DIR, filename);
  const content = readJson(file, null);
  if (!content) return;

  console.log(filename);
  for (const [id, item] of Object.entries(content[collection])) {
    const german = item.translations?.de;
    if (!german) continue;
    item._hashes ??= {};
    item.detailedContent ??= {};
    for (const language of TARGET_LANGUAGES) {
      const hashes = item._hashes[language] ??= {};
      const target = item.translations[language] ??= {};
      let changed = false;
      try {
        for (const key of CONTENT_FIELDS) {
          changed = await sync({
            label: `${id} ${key}`, source: german[key], target, hashes, key, language, translate: translateText,
          }) || changed;
        }
        // The long text lives in its own map, keyed by language.
        const article = { detailedContent: item.detailedContent[language] };
        changed = await sync({
          label: `${id} detailedContent`, source: item.detailedContent.de, target: article, hashes,
          key: 'detailedContent', language, translate: translateMarkdown,
        }) || changed;
        if (article.detailedContent) item.detailedContent[language] = article.detailedContent;
        else delete item.detailedContent[language];
      } finally {
        if (!Object.keys(target).length) delete item.translations[language];
        if (changed) writeJson(file, content);
      }
    }
  }
}

try {
  await translateUIStrings();
  await translateContent('exhibitions.json', 'exhibitions');
  await translateContent('artifacts.json', 'artifacts');
} catch (error) {
  failures ||= 1;
  console.error(error.message);
}
if (failures) {
  console.error('Translations are incomplete. Run the command again to continue.');
  process.exitCode = 1;
} else {
  console.log('All translations are up to date.');
}
