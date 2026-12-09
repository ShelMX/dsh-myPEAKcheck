/**
 * Peak Meter — Client half.
 *
 * One extra pill in `conversation.composer.dock`, right after the shipped
 * `usage` pill. It answers two questions at a glance:
 *   • is DeepSeek billing peak or off-peak right now?
 *   • how long until the mode switches?
 *
 * The phase is computed from UTC only, because DeepSeek defines peak hours in
 * UTC. The viewer's IANA zone is used for display only, so moving from
 * UTC+3 to UTC+4 changes the times shown — never the phase or the countdown.
 *
 * The file also exports the pure schedule through `module.exports` when it is
 * loaded outside the browser module table, so tests can exercise the calendar
 * without React.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  if (root && root.__ModuleLoader__ && typeof root.__ModuleLoader__.load === 'function') {
    root.__ModuleLoader__.load({
      id: 'dsh-my-peakcheck',
      factory(require) {
        const React = require('react');
        const h = React.createElement;
        const { useEffect, useState } = React;

        const INK = 'var(--dsw-alias-label-tertiary)';
        const INK2 = 'var(--dsw-alias-label-secondary)';
        const SEP = 'var(--dsw-alias-separator-primary)';
        const HOVER = 'var(--dsw-alias-interactive-bg-hover)';
        const OK = 'var(--dsw-alias-state-success-primary)';
        const WARN = 'var(--dsw-alias-state-warn-primary)';

        function ClockIcon({ color }) {
          return h('svg', {
            viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true,
            style: { display: 'block', flex: 'none', color },
          },
            h('circle', {
              cx: 8, cy: 8, r: 6.1, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5,
            }),
            h('path', {
              d: 'M8 4.4V8l2.7 1.7', fill: 'none', stroke: 'currentColor',
              strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round',
            }));
        }

        function PeakPill() {
          const [now, setNow] = useState(() => Date.now());
          const [hovered, setHovered] = useState(false);

          // One tick per second keeps the minute reading honest exactly at the
          // boundary; there is no polling and no Host round-trip.
          useEffect(() => {
            const timer = setInterval(() => setNow(Date.now()), 1000);
            return () => clearInterval(timer);
          }, []);

          let view;
          try {
            view = api.describe(now);
          } catch (error) {
            // A slot entry that throws blanks the whole dock; staying silent is
            // the safer failure for a decoration.
            return null;
          }
          if (!view) return null;

          const color = view.phase === 'peak' ? WARN : OK;

          return h('span', {
            style: {
              display: 'inline-flex', minWidth: 0,
              fontSize: 'calc(var(--dsh-content-font-size-secondary, 13px) - 1px)',
              lineHeight: 'calc(20px + var(--dsh-content-font-delta-secondary, 0px))',
            },
          },
            h('span', {
              title: view.title,
              'aria-label': view.title.replace(/\n/g, '; '),
              'data-peak-meter': view.phase,
              style: {
                display: 'inline-flex', alignItems: 'center', gap: 6,
                boxSizing: 'border-box', maxWidth: '100%',
                padding: '1px 8px', borderRadius: 'var(--dsw-radius-sm)',
                background: hovered ? HOVER : 'transparent',
                color: hovered ? INK2 : INK, font: 'inherit', fontVariantNumeric: 'tabular-nums',
                lineHeight: 'inherit', whiteSpace: 'nowrap', cursor: 'help',
              },
              onMouseEnter: () => setHovered(true),
              onMouseLeave: () => setHovered(false),
            },
              h(ClockIcon, { color }),
              h('span', { style: { fontWeight: 600, color } }, view.phaseLabel),
              h('span', { style: { color: SEP, margin: '0 1px' }, 'aria-hidden': true }, '·'),
              h('span', {
                style: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' },
              }, `${view.countdown} ${view.transitionLabel}`)));
        }

        return {
          inject: ['slots'],
          apply(ctx) {
            ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
              name: 'conversation.composer.dock',
              id: 'peak-meter',
              order: 2,
            }, PeakPill));
          },
        };
      },
    });
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const MINUTE = 60 * 1000;
  const HOUR = 60 * MINUTE;
  const DAY = 24 * HOUR;

  // DeepSeek pricing, checked 2026-12-09:
  // https://api-docs.deepseek.com/quick_start/pricing/
  // "Peak hours are 01:00 - 04:00 and 06:00 - 10:00 UTC, Monday through Friday,
  //  excluding Chinese public holidays. All other hours are off-peak, including
  //  weekends and Chinese public holidays in full."
  const PEAK_WINDOWS_UTC = Object.freeze([
    Object.freeze({ startMinute: 1 * 60, endMinute: 4 * 60 }),
    Object.freeze({ startMinute: 6 * 60, endMinute: 10 * 60 }),
  ]);
  const PEAK_WEEKDAYS_UTC = Object.freeze([1, 2, 3, 4, 5]);

  function isoDates(first, last) {
    const out = [];
    const end = Date.parse(`${last}T00:00:00Z`);
    for (let at = Date.parse(`${first}T00:00:00Z`); at <= end; at += DAY) {
      out.push(new Date(at).toISOString().slice(0, 10));
    }
    return out;
  }

  // Official State Council holiday schedules (Beijing dates). Weekends are
  // already off-peak, so including them in these ranges is harmless.
  const HOLIDAYS = new Set([
    // 2026: 国办发明电〔2025〕7号
    ...isoDates('2026-01-01', '2026-01-03'),
    ...isoDates('2026-02-15', '2026-02-23'),
    ...isoDates('2026-04-04', '2026-04-06'),
    ...isoDates('2026-05-01', '2026-05-05'),
    ...isoDates('2026-06-19', '2026-06-21'),
    ...isoDates('2026-09-25', '2026-09-27'),
    ...isoDates('2026-10-01', '2026-10-07'),
    // 2027: 国办发明电〔2026〕? published 2026-11-06
    ...isoDates('2027-01-01', '2027-01-03'),
    ...isoDates('2027-02-05', '2027-02-13'),
    ...isoDates('2027-04-03', '2027-04-05'),
    ...isoDates('2027-05-01', '2027-05-05'),
    ...isoDates('2027-06-09', '2027-06-09'),
    ...isoDates('2027-09-15', '2027-09-15'),
    ...isoDates('2027-10-01', '2027-10-07'),
  ]);
  const HOLIDAY_YEARS = Object.freeze([2026, 2027]);

  const SCHEDULE = Object.freeze({
    currency: 'USD',
    source: 'https://api-docs.deepseek.com/quick_start/pricing/',
    checked: '2026-12-09',
    peakHoursUtc: '01:00–04:00 и 06:00–10:00',
    weekdaysUtc: 'Пн–Пт',
    holidays: 'кроме праздников КНР',
    holidayYears: '2026–2027',
    markets: ['deepseek-flash', 'deepseek-v4-pro'],
  });

  function pad(value) {
    return String(value).padStart(2, '0');
  }

  function utcDateKey(ms) {
    const date = new Date(ms);
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
  }

  /** Beijing calendar date for an instant: the holiday rule is a CN date, not a UTC one. */
  function beijingDateKey(ms) {
    return utcDateKey(ms + 8 * HOUR);
  }

  function dayStartUtc(ms) {
    const date = new Date(ms);
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  }

  function dayStartUtcPlus(ms, days) {
    const date = new Date(ms);
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + days);
  }

  function isKnownHolidayYear(ms) {
    return HOLIDAY_YEARS.includes(new Date(ms).getUTCFullYear());
  }

  /**
   * True when the UTC day is a weekday outside the CN holiday calendar.
   * An unknown year falls back to the weekday rule and is flagged in the UI.
   */
  function isPeakDay(ms) {
    const date = new Date(ms);
    if (!PEAK_WEEKDAYS_UTC.includes(date.getUTCDay())) return false;
    if (!isKnownHolidayYear(ms)) return true;
    return !HOLIDAYS.has(beijingDateKey(ms));
  }

  /** End of the peak window containing `ms`, or null when the instant is off-peak. */
  function peakWindowEnd(ms) {
    const start = dayStartUtc(ms);
    for (const window of PEAK_WINDOWS_UTC) {
      const from = start + window.startMinute * MINUTE;
      const to = start + window.endMinute * MINUTE;
      if (ms >= from && ms < to) {
        return isPeakDay(start) ? to : null;
      }
    }
    return null;
  }

  /** First peak-window start strictly after `ms`, looking up to three weeks ahead. */
  function nextPeakStart(ms) {
    for (let offset = 0; offset <= 21; offset += 1) {
      const start = dayStartUtcPlus(ms, offset);
      if (!isPeakDay(start)) continue;
      for (const window of PEAK_WINDOWS_UTC) {
        const at = start + window.startMinute * MINUTE;
        if (at > ms) return at;
      }
    }
    return null;
  }

  function statusAt(ms) {
    const end = peakWindowEnd(ms);
    if (end !== null) {
      return {
        phase: 'peak',
        nextPhase: 'offpeak',
        transitionAt: end,
        remainingMs: end - ms,
      };
    }
    const next = nextPeakStart(ms);
    return {
      phase: 'offpeak',
      nextPhase: 'peak',
      transitionAt: next,
      remainingMs: next === null ? null : next - ms,
    };
  }

  function formatCountdown(ms) {
    const safe = Math.max(0, Number(ms) || 0);
    const totalMinutes = Math.floor(safe / MINUTE);
    if (totalMinutes < 1) return 'меньше минуты';
    const days = Math.floor(totalMinutes / 1440);
    const hours = Math.floor((totalMinutes % 1440) / 60);
    const minutes = totalMinutes % 60;
    if (days > 0) return hours > 0 ? `${days} д ${hours} ч` : `${days} д`;
    if (hours > 0) return minutes > 0 ? `${hours} ч ${minutes} мин` : `${hours} ч`;
    return `${minutes} мин`;
  }

  function resolvedTimeZone() {
    try {
      return new Intl.DateTimeFormat().resolvedOptions().timeZone || null;
    } catch (error) {
      return null;
    }
  }

  function offsetLabel(ms, timeZone) {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone, timeZoneName: 'longOffset', hour: '2-digit',
      }).formatToParts(new Date(ms));
      const raw = (parts.find((part) => part.type === 'timeZoneName') || {}).value || '';
      const match = /^GMT([+-])(\d{1,2})(?::(\d{2}))?$/.exec(raw);
      if (!match) return 'UTC+0';
      const minutes = match[3] && Number(match[3]) !== 0 ? `:${match[3]}` : '';
      return `UTC${match[1]}${Number(match[2])}${minutes}`;
    } catch (error) {
      const shift = -new Date(ms).getTimezoneOffset();
      const sign = shift >= 0 ? '+' : '-';
      const abs = Math.abs(shift);
      return `UTC${sign}${Math.floor(abs / 60)}${abs % 60 ? `:${pad(abs % 60)}` : ''}`;
    }
  }

  function localStamp(ms, timeZone) {
    return new Intl.DateTimeFormat('ru-RU', {
      timeZone, day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    }).format(new Date(ms));
  }

  function localClock(ms, timeZone) {
    return new Intl.DateTimeFormat('ru-RU', {
      timeZone, hour: '2-digit', minute: '2-digit',
    }).format(new Date(ms));
  }

  function localShort(ms, timeZone) {
    return new Intl.DateTimeFormat('ru-RU', {
      timeZone, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
    }).format(new Date(ms));
  }

  function localWeekday(ms, timeZone) {
    return new Intl.DateTimeFormat('ru-RU', { timeZone, weekday: 'short' }).format(new Date(ms));
  }

  function upcomingPeakWindows(ms, timeZone, limit) {
    const out = [];
    for (let offset = 0; offset <= 21 && out.length < limit; offset += 1) {
      const start = dayStartUtcPlus(ms, offset);
      if (!isPeakDay(start)) continue;
      for (const window of PEAK_WINDOWS_UTC) {
        const from = start + window.startMinute * MINUTE;
        const to = start + window.endMinute * MINUTE;
        if (from <= ms) continue;
        out.push(`${localShort(from, timeZone)}–${localClock(to, timeZone)}`);
        if (out.length >= limit) break;
      }
    }
    return out;
  }

  /**
   * Everything the pill and its tooltip need. `timeZone` is an optional IANA
   * zone; omitted, the viewer's current zone is used. It never affects phase.
   */
  function describe(ms, options) {
    const timeZone = (options && options.timeZone) || resolvedTimeZone() || 'UTC';
    const status = statusAt(ms);
    const countdown = status.remainingMs === null ? '—' : formatCountdown(status.remainingMs);
    const phaseLabel = status.phase === 'peak' ? 'ПИК' : 'ВНЕ ПИКА';
    const transitionLabel = status.nextPhase === 'peak' ? 'до пика' : 'до вне пика';
    const offset = offsetLabel(ms, timeZone);
    const transitionLocal = status.transitionAt === null ? '—' : localStamp(status.transitionAt, timeZone);
    const transitionWeekday = status.transitionAt === null ? '' : localWeekday(status.transitionAt, timeZone);
    const nextWindows = upcomingPeakWindows(ms, timeZone, 3);
    const calendarComplete = isKnownHolidayYear(ms)
      && (status.transitionAt === null || isKnownHolidayYear(status.transitionAt));

    const lines = [
      status.phase === 'peak'
        ? 'Сейчас ПИК — полные ставки DeepSeek.'
        : 'Сейчас ВНЕ ПИКА — ставки DeepSeek вдвое ниже пиковых.',
    ];
    if (status.transitionAt !== null) {
      lines.push(
        `Смена режима: ${transitionLocal}${transitionWeekday ? ` (${transitionWeekday})` : ''} — `
        + `${status.nextPhase === 'peak' ? 'начнётся ПИК' : 'начнётся ВНЕ ПИКА'}, через ${countdown}.`,
      );
    } else {
      lines.push('Ближайшая смена режима не найдена — проверьте часы и календарь.');
    }
    lines.push(`Часы пик (UTC): ${SCHEDULE.peakHoursUtc}, ${SCHEDULE.weekdaysUtc}, ${SCHEDULE.holidays}.`);
    if (nextWindows.length > 0) {
      lines.push(`Ближайшие окна пика (местное время): ${nextWindows.join('; ')}.`);
    }
    lines.push(
      `Часовой пояс: ${timeZone} (${offset}), сейчас ${localClock(ms, timeZone)}. `
      + 'Расчёт идёт по UTC, поэтому смена пояса не меняет тариф и отсчёт.',
    );
    if (!calendarComplete) {
      lines.push(
        `Календарь праздников КНР известен для ${SCHEDULE.holidayYears}; `
        + 'для остальных лет пик считается только по дням недели.',
      );
    }
    lines.push(`Источник: ${SCHEDULE.source} (проверено ${SCHEDULE.checked}).`);

    return {
      phase: status.phase,
      nextPhase: status.nextPhase,
      phaseLabel,
      transitionLabel,
      countdown,
      remainingMs: status.remainingMs,
      transitionAt: status.transitionAt,
      transitionLocal,
      transitionWeekday,
      nextWindows,
      timeZone,
      offset,
      nowLocal: localClock(ms, timeZone),
      calendarComplete,
      title: lines.join('\n'),
    };
  }

  return {
    SCHEDULE,
    HOLIDAYS,
    HOLIDAY_YEARS,
    PEAK_WINDOWS_UTC,
    PEAK_WEEKDAYS_UTC,
    beijingDateKey,
    isPeakDay,
    isKnownHolidayYear,
    peakWindowEnd,
    nextPeakStart,
    statusAt,
    formatCountdown,
    describe,
    resolvedTimeZone,
  };
});
