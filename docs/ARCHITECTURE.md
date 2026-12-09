# Архитектура

Плагин состоит из двух половин и одной строки bundle. Вся логика — в клиентской
половине; хостовая пустая намеренно.

## Слот

`conversation.composer.dock` — `list`-слот под карточкой композера, scope `session`.
Штатный DSH уже кладёт туда `activity` (order 0) и `usage` (order 1). Плагин
регистрирует `peak-meter` с order 2, поэтому пилюля встаёт сразу после расхода
токенов и перед панелью мониторинга серверов.

Контракт регистрации:

```js
ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
  name: 'conversation.composer.dock',
  id: 'peak-meter',
  order: 2,
}, PeakPill));
```

`id` — ключ ячейки, а не имя пакета. Поэтому пакет может называться
`dsh-my-peakcheck`, а ячейка оставаться `peak-meter`.

## Host-половина

`index.js` экспортирует пустую `apply()`. У плагина нет:

- `webServer` и HTTP-маршрутов;
- `fetch` и сетевых вызовов;
- файлов, credentials и фоновых процессов;
- состояния, которое нужно хранить.

Это не случайность: Desktop-профиль не должен зависеть от доступности веб-сервера
или порта. Если хост-половина когда-нибудь понадобится, её нужно добавлять
отдельным эффектом, не ломая пустой `apply()`.

## Client-половина

`client.js` — один IIFE. В браузере он вызывает `window.__ModuleLoader__.load`
с id, равным имени пакета. В Node (тесты) он выставляет чистые функции через
`module.exports` и не трогает `window`.

### Чистые функции

| Функция | Назначение |
|---|---|
| `isPeakDay(ms)` | Пн–Пт по UTC и не праздник КНР по пекинской дате |
| `peakWindowEnd(ms)` | Конец окна, если момент внутри пикового окна |
| `nextPeakStart(ms)` | Ближайшее начало окна вперёд до 21 дня |
| `statusAt(ms)` | Фаза, следующая фаза, момент смены, остаток |
| `formatCountdown(ms)` | `2 ч 14 мин`, `1 д 13 ч`, `меньше минуты` |
| `describe(ms, { timeZone })` | Готовые строки для пилюли и подсказки |

`describe` принимает необязательный IANA-пояс. Без него берётся
`Intl.DateTimeFormat().resolvedOptions().timeZone`. Пояс используется только
в `Intl`-форматтерах; `statusAt` его не видит.

### Рендер

`PeakPill` — функциональный компонент:

- `useState(Date.now())` и `setInterval(..., 1000)`; cleanup возвращается из
  `useEffect`;
- `api.describe(now)` в `try/catch` — исключение не должно обнулять весь док;
- только `--dsw-alias-*` токены, `font: inherit`, `font-variant-numeric: tabular-nums`;
- наведение меняет `background`/`color` через состояние, а не мутацией DOM;
- длинный текст сжимается через `min-width: 0; overflow: hidden; text-overflow: ellipsis`;
- `title` и `aria-label` несут полную расшифровку.

## Почему UTC, а не локальное время

Тариф задан в UTC. Если считать «по местному», при переезде из UTC+3 в UTC+4
сменятся и фаза, и остаток — а они не должны меняться. Поэтому:

```text
phase      = f(Date.now(), UTC-календарь)
local time = Intl.DateTimeFormat(timeZone)  // только подпись
```

Тест `the phase and countdown do not depend on the viewer zone` фиксирует это
для `Europe/Moscow`, `Europe/Samara` и `Asia/Vladivostok`.

## Тесты

| Файл | Что проверяет |
|---|---|
| `test/schedule.test.mjs` | Окна, границы, выходные, праздники, неизвестные годы, формат, пояса |
| `test/render.test.mjs` | Слот-контракт, id, order, рендер без React DOM, title/aria |
| `test/package.test.mjs` | Имя пакета = id клиента, patch, exports, files, scripts |

Тесты не требуют зависимостей: только `node:test`, `node:vm`, `node:fs`.

## Производительность

- один таймер на пилюлю, 1 Гц;
- `Intl`-форматтеры создаются на рендер; на 1 Гц это незаметно;
- нет подписок на события сессии и нет запросов к Host;
- слот не перерисовывает чат: компонент живёт внутри док-контейнера.
