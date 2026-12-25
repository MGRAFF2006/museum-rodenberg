import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const PROJECT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LANGUAGES = ['en', 'fr', 'es', 'it', 'nl', 'pl'];

const root = await fs.mkdtemp(path.join(os.tmpdir(), 'museum-generator-'));
let requests;
let refuse;
const server = http.createServer(async (request, response) => {
  let body = '';
  for await (const chunk of request) body += chunk;
  const { q, target } = JSON.parse(body);
  requests.push(`${target}:${q}`);
  response.statusCode = refuse(q, target) ? 400 : 200;
  response.end(JSON.stringify({ translatedText: `${target}:${q}` }));
}).listen(0, '127.0.0.1');
await once(server, 'listening');
after(async () => { server.close(); await fs.rm(root, { recursive: true, force: true }); });

const file = name => path.join(root, name);
const read = async name => JSON.parse(await fs.readFile(file(name), 'utf8'));
const write = (name, data) => fs.writeFile(file(name), JSON.stringify(data));
const DICTIONARY = 'public/translations';
const setTexts = async texts => {
  await write(`${DICTIONARY}/de.json`, texts);
  // Only the hashes decide in these tests.
  await fs.rm(file(`${DICTIONARY}/translation-memory.json`), { force: true });
};
async function generate() {
  requests = [];
  const child = spawn(process.execPath, [file('scripts/generate-translations.js')], {
    cwd: root, stdio: 'ignore',
    env: { ...process.env, LIBRETRANSLATE_API_URL: `http://127.0.0.1:${server.address().port}`, LIBRETRANSLATE_API_KEY: '' },
  });
  return (await once(child, 'exit'))[0];
}

beforeEach(async () => {
  refuse = () => false;
  await fs.rm(root, { recursive: true, force: true });
  for (const directory of ['scripts', 'src/utils', 'src/content', DICTIONARY]) await fs.mkdir(file(directory), { recursive: true });
  for (const name of ['scripts/generate-translations.js', 'src/utils/markdownParsing.js']) await fs.copyFile(path.join(PROJECT, name), file(name));
  await fs.symlink(path.join(PROJECT, 'node_modules'), file('node_modules'));
  await write('package.json', { type: 'module' });
  await write('src/content/exhibitions.json', { exhibitions: {} });
  await write('src/content/artifacts.json', { artifacts: {} });
  await setTexts({ close: 'Schließen' });
});

test('translates only what changed, also when a translation equals the German text', async () => {
  await setTexts({ close: 'Schließen', museum: 'Museum' });
  await write(`${DICTIONARY}/en.json`, { museum: 'Museum' });
  assert.equal(await generate(), 0);
  assert.equal((await read(`${DICTIONARY}/en.json`)).close, 'en:Schließen');
  assert.equal(await generate(), 0);
  assert.deepEqual(requests, []);
  await setTexts({ close: 'Zumachen', museum: 'Museum' });
  assert.equal(await generate(), 0);
  assert.deepEqual(requests, LANGUAGES.map(language => `${language}:Zumachen`));
});

test('keeps translations written by hand and ignores hashes shared by all languages', async () => {
  await write(`${DICTIONARY}/en.json`, { close: 'Close' });
  await write(`${DICTIONARY}/ui-hashes.json`, { close: 'outdated' });
  assert.equal(await generate(), 0);
  assert.deepEqual(await read(`${DICTIONARY}/en.json`), { close: 'Close' });
  assert.equal((await read(`${DICTIONARY}/fr.json`)).close, 'fr:Schließen');

  // Neither a changed nor a removed German text touches it later.
  await setTexts({ close: 'Zumachen' });
  assert.equal(await generate(), 0);
  assert.deepEqual(await read(`${DICTIONARY}/en.json`), { close: 'Close' });
  assert.equal((await read(`${DICTIONARY}/fr.json`)).close, 'fr:Zumachen');
  await setTexts({});
  assert.equal(await generate(), 0);
  assert.deepEqual(await read(`${DICTIONARY}/en.json`), { close: 'Close' });
  assert.deepEqual(await read(`${DICTIONARY}/fr.json`), {});
});

test('keeps a generated translation that was corrected by hand', async () => {
  await generate();
  await write(`${DICTIONARY}/en.json`, { close: 'Shut' });
  for (const texts of [{ close: 'Schließen' }, { close: 'Zumachen' }, {}]) {
    await setTexts(texts);
    assert.equal(await generate(), 0);
    assert.deepEqual(await read(`${DICTIONARY}/en.json`), { close: 'Shut' });
  }
  assert.deepEqual(await read(`${DICTIONARY}/fr.json`), {});
});

test('fails when one language fails, and repeats only that one next time', async () => {
  await generate();
  await setTexts({ close: 'Zumachen' });
  refuse = (_text, language) => language === 'fr';
  assert.equal(await generate(), 1);
  assert.equal((await read(`${DICTIONARY}/fr.json`)).close, 'fr:Schließen');
  assert.equal((await read(`${DICTIONARY}/pl.json`)).close, 'pl:Zumachen');
  refuse = () => false;
  assert.equal(await generate(), 0);
  assert.deepEqual(requests, ['fr:Zumachen']);
});

test('stops early when the service answers nothing useful', async () => {
  await setTexts(Object.fromEntries(Array.from({ length: 10 }, (_, index) => [`key${index}`, `Text ${index}`])));
  refuse = () => true;
  assert.equal(await generate(), 1);
  assert.equal(requests.length, 3);
});

test('removes a translation together with its German text, but not one written by hand', async () => {
  const item = { translations: { de: { title: 'Hammer', significance: 'Selten' }, en: { subtitle: 'By hand' } }, detailedContent: { de: 'Lang' } };
  await write('src/content/artifacts.json', { artifacts: { item } });
  assert.equal(await generate(), 0);
  const generated = (await read('src/content/artifacts.json')).artifacts.item;
  assert.equal(generated.translations.en.significance, 'en:Selten');
  assert.equal(generated.detailedContent.pl, 'pl:Lang');

  delete generated.translations.de.significance;
  generated.detailedContent.de = '';
  await write('src/content/artifacts.json', { artifacts: { item: generated } });
  await setTexts({});
  assert.equal(await generate(), 0);
  const updated = (await read('src/content/artifacts.json')).artifacts.item;
  assert.deepEqual(updated.translations.en, { title: 'en:Hammer', subtitle: 'By hand' });
  assert.deepEqual(updated.detailedContent, { de: '' });
  assert.deepEqual(await read(`${DICTIONARY}/en.json`), {});
});

test('refuses to replace a damaged file', async () => {
  await fs.writeFile(file(`${DICTIONARY}/en.json`), '{"close": ');
  assert.equal(await generate(), 1);
  assert.equal(await fs.readFile(file(`${DICTIONARY}/en.json`), 'utf8'), '{"close": ');
});
