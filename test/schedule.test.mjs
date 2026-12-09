import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(here, '..', 'client.js'), 'utf8');
const sandbox = { module: { exports: {} } };
vm.createContext(sandbox);
vm.runInContext(source, sandbox, { filename: 'client.js' });
const api = sandbox.module.exports;

const at = (iso) => Date.parse(iso);

test('off-peak afternoon: next peak is tomorrow 01:00 UTC', () => {
  const status = api.statusAt(at('2026-12-09T13:34:57Z'));
  assert.equal(status.phase, 'offpeak');
  assert.equal(status.nextPhase, 'peak');
  assert.equal(new Date(status.transitionAt).toISOString(), '2026-12-10T01:00:00.000Z');
  assert.equal(api.formatCountdown(status.remainingMs), '11 ч 25 мин');
});

test('inside the first window: peak ends at 04:00 UTC', () => {
  const status = api.statusAt(at('2026-12-09T02:30:00Z'));
  assert.equal(status.phase, 'peak');
  assert.equal(status.nextPhase, 'offpeak');
  assert.equal(new Date(status.transitionAt).toISOString(), '2026-12-09T04:00:00.000Z');
  assert.equal(api.formatCountdown(status.remainingMs), '1 ч 30 мин');
});

test('between the two windows: one hour to the second peak', () => {
  const status = api.statusAt(at('2026-12-09T05:00:00Z'));
  assert.equal(status.phase, 'offpeak');
  assert.equal(new Date(status.transitionAt).toISOString(), '2026-12-09T06:00:00.000Z');
  assert.equal(api.formatCountdown(status.remainingMs), '1 ч');
});

test('window boundaries are exclusive at the end', () => {
  assert.equal(api.statusAt(at('2026-12-09T04:00:00Z')).phase, 'offpeak');
  assert.equal(api.statusAt(at('2026-12-09T06:00:00Z')).phase, 'peak');
  assert.equal(api.statusAt(at('2026-12-09T10:00:00Z')).phase, 'offpeak');
  assert.equal(api.statusAt(at('2026-12-09T01:00:00Z')).phase, 'peak');
});

test('weekend is off-peak until Monday 01:00 UTC', () => {
  const status = api.statusAt(at('2026-12-12T12:00:00Z'));
  assert.equal(status.phase, 'offpeak');
  assert.equal(new Date(status.transitionAt).toISOString(), '2026-12-14T01:00:00.000Z');
  assert.equal(api.formatCountdown(status.remainingMs), '1 д 13 ч');
});

test('Chinese New Year weekday is off-peak; peak returns after the holiday', () => {
  const status = api.statusAt(at('2027-02-08T02:00:00Z'));
  assert.equal(status.phase, 'offpeak');
  assert.equal(new Date(status.transitionAt).toISOString(), '2027-02-15T01:00:00.000Z');
  assert.equal(api.formatCountdown(status.remainingMs), '6 д 23 ч');
  assert.equal(api.isPeakDay(at('2027-02-15T01:00:00Z')), true);
});

test('National Day week is off-peak on weekdays', () => {
  const status = api.statusAt(at('2026-10-01T02:00:00Z'));
  assert.equal(status.phase, 'offpeak');
  assert.equal(new Date(status.transitionAt).toISOString(), '2026-10-08T01:00:00.000Z');
  assert.equal(api.isPeakDay(at('2026-10-01T01:00:00Z')), false);
  assert.equal(api.isPeakDay(at('2026-10-08T01:00:00Z')), true);
});

test('weekend filling a makeup workday still has no peak window', () => {
  // 2026-02-14 is a Saturday make-up workday in the CN schedule; DeepSeek prices
  // weekends as off-peak in full, so no peak window may open that day.
  assert.equal(api.isPeakDay(at('2026-02-14T01:00:00Z')), false);
  assert.equal(api.statusAt(at('2026-02-14T02:00:00Z')).phase, 'offpeak');
});

test('holiday set contains the published 2026 and 2027 weekday dates', () => {
  for (const day of ['2026-01-01', '2026-02-16', '2026-04-06', '2026-05-04', '2026-09-25', '2026-10-01']) {
    assert.equal(api.HOLIDAYS.has(day), true, day);
  }
  for (const day of ['2027-01-01', '2027-02-08', '2027-04-05', '2027-06-09', '2027-09-15', '2027-10-07']) {
    assert.equal(api.HOLIDAYS.has(day), true, day);
  }
  assert.equal(api.HOLIDAYS.has('2026-02-14'), false);
});

test('unknown years keep the weekday rule and flag the missing calendar', () => {
  assert.equal(api.statusAt(at('2030-01-07T02:00:00Z')).phase, 'peak');
  const view = api.describe(at('2027-12-31T12:00:00Z'), { timeZone: 'Europe/Moscow' });
  assert.equal(view.phase, 'offpeak');
  assert.equal(view.calendarComplete, false);
  assert.equal(new Date(view.transitionAt).toISOString(), '2028-01-03T01:00:00.000Z');
});

test('countdown formatting is stable around unit edges', () => {
  assert.equal(api.formatCountdown(0), 'меньше минуты');
  assert.equal(api.formatCountdown(59_000), 'меньше минуты');
  assert.equal(api.formatCountdown(60_000), '1 мин');
  assert.equal(api.formatCountdown(3_600_000), '1 ч');
  assert.equal(api.formatCountdown(3_660_000), '1 ч 1 мин');
  assert.equal(api.formatCountdown(86_400_000), '1 д');
  assert.equal(api.formatCountdown(90_000_000), '1 д 1 ч');
});

test('the phase and countdown do not depend on the viewer zone', () => {
  const instant = at('2026-12-09T13:34:57Z');
  const moscow = api.describe(instant, { timeZone: 'Europe/Moscow' });
  const samara = api.describe(instant, { timeZone: 'Europe/Samara' });
  const vladivostok = api.describe(instant, { timeZone: 'Asia/Vladivostok' });
  for (const view of [moscow, samara, vladivostok]) {
    assert.equal(view.phase, 'offpeak');
    assert.equal(view.countdown, '11 ч 25 мин');
    assert.equal(new Date(view.transitionAt).toISOString(), '2026-12-10T01:00:00.000Z');
  }
  assert.equal(moscow.offset, 'UTC+3');
  assert.equal(samara.offset, 'UTC+4');
  assert.equal(vladivostok.offset, 'UTC+10');
  assert.equal(moscow.transitionLocal, '10.12.2026, 04:00');
  assert.equal(samara.transitionLocal, '10.12.2026, 05:00');
  assert.equal(vladivostok.transitionLocal, '10.12.2026, 11:00');
});

test('the pill text names the mode, the countdown and the next mode', () => {
  const off = api.describe(at('2026-12-09T13:34:57Z'), { timeZone: 'Europe/Moscow' });
  assert.equal(`${off.phaseLabel} · ${off.countdown} ${off.transitionLabel}`,
    'ВНЕ ПИКА · 11 ч 25 мин до пика');
  const peak = api.describe(at('2026-12-09T02:30:00Z'), { timeZone: 'Europe/Moscow' });
  assert.equal(`${peak.phaseLabel} · ${peak.countdown} ${peak.transitionLabel}`,
    'ПИК · 1 ч 30 мин до вне пика');
});

test('tooltip carries the local switch, the schedule and the source', () => {
  const view = api.describe(at('2026-12-09T13:34:57Z'), { timeZone: 'Europe/Moscow' });
  assert.match(view.title, /Сейчас ВНЕ ПИКА/);
  assert.match(view.title, /10\.12\.2026, 04:00/);
  assert.match(view.title, /UTC\+3/);
  assert.match(view.title, /01:00–04:00 и 06:00–10:00/);
  assert.match(view.title, /api-docs\.deepseek\.com/);
  assert.match(view.title, /смена пояса не меняет тариф/);
});

test('upcoming peak windows are rendered in local time', () => {
  const view = api.describe(at('2026-12-09T13:34:57Z'), { timeZone: 'Europe/Moscow' });
  assert.equal(view.nextWindows.length, 3);
  assert.match(view.nextWindows[0], /^10\.12, 04:00–07:00$/);
  assert.match(view.nextWindows[1], /^10\.12, 09:00–13:00$/);
  assert.match(view.nextWindows[2], /^11\.12, 04:00–07:00$/);
});
