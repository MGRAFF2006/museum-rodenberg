import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ENTRYPOINT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docker-entrypoint.sh');
let root;
const at = name => path.join(root, name);
const start = () => {
  const { status, stdout } = spawnSync('sh', [ENTRYPOINT], {
    encoding: 'utf8',
    env: { PATH: `${at('bin')}:${process.env.PATH}`, SEED_DIR: at('seed'), UPLOAD_DIR: at('uploads') },
  });
  return { status, started: stdout.includes('server started') };
};
const command = (name, script) => fs.writeFileSync(at(`bin/${name}`), `#!/bin/sh\n${script}\n`, { mode: 0o755 });

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'museum-entrypoint-'));
  for (const directory of ['bin', 'seed', 'uploads/lost+found']) fs.mkdirSync(at(directory), { recursive: true });
  command('node', 'echo server started');
  fs.writeFileSync(at('seed/a.jpg'), 'a');
  fs.writeFileSync(at('seed/b.jpg'), 'b');
});
afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

test('seeds an empty disk once and leaves a used one alone', () => {
  assert.deepEqual(start(), { status: 0, started: true });
  assert.deepEqual(fs.readdirSync(at('uploads')).sort(), ['a.jpg', 'b.jpg', 'lost+found']);
  fs.rmSync(at('uploads/a.jpg'));
  assert.deepEqual(start(), { status: 0, started: true });
  assert.equal(fs.existsSync(at('uploads/a.jpg')), false);
});

test('does not start after a failed copy and finishes the copy next time', () => {
  command('cp', `echo half > "${at('uploads/a.jpg')}"; exit 1`);
  const failed = start();
  assert.notEqual(failed.status, 0);
  assert.equal(failed.started, false);
  fs.rmSync(at('bin/cp'));
  assert.deepEqual(start(), { status: 0, started: true });
  assert.equal(fs.readFileSync(at('uploads/a.jpg'), 'utf8'), 'a');
  assert.deepEqual(fs.readdirSync(at('uploads')).sort(), ['a.jpg', 'b.jpg', 'lost+found']);
});
