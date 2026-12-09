import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const client = readFileSync(join(root, 'client.js'), 'utf8');
const patch = readFileSync(join(root, 'cordis.patch.yml'), 'utf8');

const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

test('package name is the module id the browser registers', () => {
  assert.equal(pkg.name, 'dsh-my-peakcheck');
  assert.match(client, new RegExp(`id: '${escape(pkg.name)}'`));
});

test('bundle patch inserts exactly this package', () => {
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml');
  assert.match(patch, /^- insert:/m);
  assert.match(patch, /id: peak-check/);
  assert.match(patch, new RegExp(`name: '${escape(pkg.name)}'`));
});

test('client declaration targets the conversation slot package', () => {
  assert.equal(pkg.dsh.client.platform, 'web');
  assert.equal(pkg.dsh.client.immediately, true);
  assert.deepEqual(pkg.dsh.client.inject, ['@deepseek-ai/dsh-client-ui-conversation']);
  assert.equal(pkg.dsh.displayName, 'myPEAKcheck');
  assert.equal(pkg.dsh.details, './docs/DETAIL.md');
});

test('published files include every runtime and documentation artifact', () => {
  for (const file of [
    'client.js',
    'index.js',
    'cordis.patch.yml',
    'icon.svg',
    'README.md',
    'CHANGELOG.md',
    'LICENSE',
    'docs',
  ]) {
    assert.ok(pkg.files.includes(file), `${file} is listed in files`);
  }
  for (const file of [
    'client.js',
    'index.js',
    'cordis.patch.yml',
    'icon.svg',
    'README.md',
    'CHANGELOG.md',
    'LICENSE',
    'docs/DETAIL.md',
    'docs/SCHEDULE.md',
    'docs/ARCHITECTURE.md',
    'docs/assets/banner.svg',
    'docs/assets/banner.png',
    'docs/assets/preview-dark.svg',
    'docs/assets/preview-dark.png',
    'docs/assets/preview-light.svg',
    'docs/assets/preview-light.png',
  ]) {
    assert.ok(existsSync(join(root, file)), `${file} exists`);
  }
});

test('package metadata is ready for a public repository', () => {
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  assert.equal(pkg.license, 'Apache-2.0');
  assert.match(pkg.repository.url, /github\.com\/ShelMX\/dsh-myPEAKcheck/);
  assert.equal(pkg.scripts.test, 'node --test test/*.test.mjs');
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml');
  assert.ok(pkg.engines.node.includes('22'));
});
