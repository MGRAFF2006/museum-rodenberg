import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BUILT_IN_TEXTS } from '../contexts/LanguageContext';
import { ITEM_FIELDS } from '../utils/itemFields';

const read = (language: string): Record<string, string> =>
  JSON.parse(fs.readFileSync(path.resolve(`public/translations/${language}.json`), 'utf8'));

/** Literal dictionary keys used by the given sources. */
function usedKeys(files: string[]) {
  const keys = files.flatMap(file => [...fs.readFileSync(file, 'utf8')
    .matchAll(/\bt\('([A-Za-z0-9]+)'\)|messageKey="([A-Za-z]+)"/g)].map(match => match[1] ?? match[2]));
  return [...new Set(keys)].sort();
}
const sources = (dir: string) => fs.readdirSync(dir).filter(file => /\.tsx?$/.test(file)).map(file => path.join(dir, file));
const visitor = usedKeys(['src/App.tsx', ...sources('src/components')]);
const curator = [
  ...usedKeys([...sources('src/components/Admin'), ...sources('src/hooks')]),
  ...Object.values(ITEM_FIELDS).flat().map(({ label }) => label),
];

// A missing key shows its raw name in German and German text in every other language.
describe.each(['de', 'en', 'fr', 'es', 'it', 'nl', 'pl'])('%s dictionary', language => {
  it('has every text a visitor can see', () => {
    const dictionary = read(language);
    expect(visitor.filter(key => !dictionary[key]?.trim())).toEqual([]);
  });
});

it('has every text a curator can see in the fallback language', () => {
  const dictionary = read('de');
  expect(curator.filter(key => !dictionary[key]?.trim())).toEqual([]);
});

it.each(['de', 'en', 'fr', 'es', 'it', 'nl', 'pl'])('%s texts contain no escape characters', language => {
  expect(Object.values(read(language)).filter(text => text.includes('\\'))).toEqual([]);
});

it('keeps the built-in error page texts equal to the German dictionary', () => {
  expect(read('de')).toMatchObject(BUILT_IN_TEXTS);
});
