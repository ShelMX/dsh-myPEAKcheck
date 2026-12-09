import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(here, '..', 'client.js'), 'utf8');

/** Minimal React surface the pill uses; no DOM required. */
function fakeReact() {
  function createElement(type, props, ...children) {
    return { type, props: props || {}, children };
  }
  function useState(initial) {
    return [typeof initial === 'function' ? initial() : initial, () => {}];
  }
  function useEffect() {}
  return { createElement, useState, useEffect };
}

function textOf(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  return textOf(node.children);
}

function walk(node, visit) {
  if (node === null || node === undefined || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    node.forEach((child) => walk(child, visit));
    return;
  }
  visit(node);
  walk(node.children, visit);
}

function loadClient(nowIso) {
  const fixed = Date.parse(nowIso);
  class FixedDate extends Date {
    static now() { return fixed; }
  }
  let captured = null;
  const loader = { load(options) { captured = options; } };
  const sandbox = {
    __ModuleLoader__: loader,
    window: { __ModuleLoader__: loader },
    console,
    Date: FixedDate,
    Intl,
  };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, { filename: 'client.js' });
  assert.ok(captured, 'client registered a module factory');
  const plugin = captured.factory((name) => {
    if (name === 'react') return fakeReact();
    throw new Error(`unexpected require(${name})`);
  });
  return { plugin, id: captured.id };
}

function mountPill(nowIso) {
  const { plugin, id } = loadClient(nowIso);
  let registration = null;
  let slotName = null;
  plugin.apply({
    slots: {
      inject(name, callback) { slotName = name; callback(); },
      register(options, component) { registration = { options, component }; },
    },
  });
  assert.equal(slotName, 'conversation.composer.dock');
  assert.equal(registration.options.id, 'peak-meter');
  assert.equal(registration.options.name, 'conversation.composer.dock');
  assert.equal(registration.options.order, 2);
  return { id, node: registration.component({}) };
}

test('module id and slot registration are the shipped contract', () => {
  const { id } = mountPill('2026-12-09T13:34:57Z');
  assert.equal(id, 'dsh-my-peakcheck');
});

test('the pill renders mode, countdown and next mode without React DOM', () => {
  const { node } = mountPill('2026-12-09T13:34:57Z');
  assert.match(textOf(node), /ВНЕ ПИКА/);
  assert.match(textOf(node), /11 ч 25 мин до пика/);
  assert.doesNotMatch(textOf(node), /undefined|NaN/);
});

test('the pill carries an accessible full reading in its tooltip', () => {
  const { node } = mountPill('2026-12-09T13:34:57Z');
  let marked = null;
  walk(node, (entry) => {
    if (entry.props && entry.props['data-peak-meter']) marked = entry;
  });
  assert.ok(marked, 'phase marker is present');
  assert.equal(marked.props['data-peak-meter'], 'offpeak');
  assert.match(marked.props.title, /Сейчас ВНЕ ПИКА/);
  assert.match(marked.props.title, /\d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}/);
  assert.match(marked.props.title, /UTC[+-]\d/);
  assert.match(marked.props.title, /01:00–04:00 и 06:00–10:00/);
  assert.match(marked.props.title, /api-docs\.deepseek\.com/);
  assert.match(marked.props.title, /смена пояса не меняет тариф/);
  assert.match(marked.props['aria-label'], /Сейчас ВНЕ ПИКА/);
  assert.doesNotMatch(marked.props['aria-label'], /\n/);
});

test('the peak state renders the opposite countdown', () => {
  const { node } = mountPill('2026-12-09T02:30:00Z');
  assert.match(textOf(node), /ПИК/);
  assert.match(textOf(node), /1 ч 30 мин до вне пика/);
  let marked = null;
  walk(node, (entry) => {
    if (entry.props && entry.props['data-peak-meter']) marked = entry;
  });
  assert.equal(marked.props['data-peak-meter'], 'peak');
});
