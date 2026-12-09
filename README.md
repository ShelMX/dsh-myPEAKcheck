<p align="center">
  <img src="docs/assets/banner.svg" alt="myPEAKcheck — пиковый тариф DeepSeek в доке DeepSeek Harness" width="100%">
</p>

<h1 align="center">myPEAKcheck</h1>

<p align="center">
  <b>Пиковый тариф DeepSeek — там, где вы смотрите расход токенов.</b><br>
  Текущий режим, точный отсчёт до смены и местное время — без вранья по часовым поясам.
</p>

<p align="center">
  <a href="https://github.com/ShelMX/dsh-myPEAKcheck/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/ShelMX/dsh-myPEAKcheck/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="DSH" src="https://img.shields.io/badge/DSH-%E2%89%A5%200.2.2--rc.5-6d5efc">
  <img alt="Node" src="https://img.shields.io/badge/node-%E2%89%A522.15-339933?logo=node.js&logoColor=white">
  <img alt="License" src="https://img.shields.io/badge/license-Apache--2.0-blue">
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/preview-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/preview-light.svg">
    <img alt="Схема: пилюля ВНЕ ПИКА в доке композера и подсказка с местным временем смены" src="docs/assets/preview-light.png" width="100%">
  </picture>
</p>

---

## Зачем

DeepSeek тарифицирует Flash и Pro по часам: в пиковые окна действуют полные ставки,
во внепиковые — половина. В доке под полем ввода DSH видно, сколько токенов потратил
тред, но не видно, **какая ставка действует прямо сейчас** и **сколько осталось до
переключения**.

myPEAKcheck добавляет третью пилюлю — сразу после расхода токенов:

```text
● ВНЕ ПИКА · 2 ч 14 мин до пика
● ПИК · 1 ч 46 мин до вне пика
```

Наведение раскрывает точное местное время смены, ближайшие окна пика, часовой пояс
и источник расписания.

## Что показывает

| Состояние | Пилюля | Что это значит |
|---|---|---|
| Вне пика | `ВНЕ ПИКА · 2 ч 14 мин до пика` | Действует половинная ставка; пик начнётся через 2 ч 14 мин |
| Пик | `ПИК · 1 ч 46 мин до вне пика` | Действуют полные ставки; внепик начнётся через 1 ч 46 мин |

Подсказка при наведении:

```text
Сейчас ВНЕ ПИКА — ставки DeepSeek вдвое ниже пиковых.
Смена режима: 10.12.2026, 04:00 (ср) — начнётся ПИК, через 11 ч 25 мин.
Часы пик (UTC): 01:00–04:00 и 06:00–10:00, Пн–Пт, кроме праздников КНР.
Ближайшие окна пика (местное время): 10.12, 04:00–07:00; 10.12, 09:00–13:00.
Часовой пояс: Europe/Moscow (UTC+3), сейчас 16:34.
Расчёт идёт по UTC, поэтому смена пояса не меняет тариф и отсчёт.
Источник: api-docs.deepseek.com/quick_start/pricing/ (проверено 2026-12-09).
```

## Главное: часовые пояса не влияют на режим

DeepSeek задаёт окна **в UTC**, поэтому фаза и остаток считаются только по UTC.
Местный пояс (IANA: `Europe/Moscow`, `Europe/Samara`, `Asia/Vladivostok`) используется
исключительно для показа времени. Переезд из Питера (+3) в Ижевск (+4) или в любой
другой пояс меняет подписи, но не режим и не отсчёт.

Пример на одном и том же моменте:

| Где | Пояс | Режим | До пика | Смена по местному |
|---|---|---|---|---|
| Питер | UTC+3 | ВНЕ ПИКА | 11 ч 25 мин | 10.12, 04:00 |
| Ижевск | UTC+4 | ВНЕ ПИКА | 11 ч 25 мин | 10.12, 05:00 |
| Калининград | UTC+2 | ВНЕ ПИКА | 11 ч 25 мин | 10.12, 03:00 |
| Владивосток | UTC+10 | ВНЕ ПИКА | 11 ч 25 мин | 10.12, 11:00 |

## Расписание DeepSeek

Проверено по официальной странице **9 декабря 2026**:

| Режим | Окна (UTC) | Дни | Ставка |
|---|---|---|---|
| **Пик** | `01:00–04:00` и `06:00–10:00` | Пн–Пт, кроме праздников КНР | полная |
| **Вне пика** | всё остальное время | включая выходные и праздники целиком | −50% |

- Праздники КНР учитываются по **пекинской дате** (UTC+8).
- Календарь праздников зашит для **2026 и 2027** по постановлениям Госсовета КНР.
- Для 2028+ плагин считает пик только по дням недели и честно пишет об этом в подсказке.
- Подробности, даты праздников и порядок обновления — в [docs/SCHEDULE.md](docs/SCHEDULE.md).

Источник: [DeepSeek Models & Pricing](https://api-docs.deepseek.com/quick_start/pricing/).

## Установка

### Через страницу Plugins (рекомендуется)

**Plugins → Add plugin** → вставьте URL архива:

```text
https://github.com/ShelMX/dsh-myPEAKcheck/archive/refs/heads/main.tar.gz
```

Менеджер плагинов сам добавит пакет в профиль, включит bundle и применит его.
Это единственный путь, который создаёт запись в `dsh.profile.bundles`; одного
`pnpm add`/`dsh plugin add` для появления плагина недостаточно.

### Агенту DSH

```text
plugin_manager action=install_bundle
target=https://github.com/ShelMX/dsh-myPEAKcheck/archive/refs/heads/main.tar.gz
```

### Локальная разработка

```bash
git clone https://github.com/ShelMX/dsh-myPEAKcheck.git
cd dsh-myPEAKcheck
npm test
```

Затем **Plugins → Add plugin** → выберите папку репозитория.

Плагин клиентский: после установки DSH подхватывает его в живом окне. Если окно уже
было открыто и пилюля не появилась — перезапустите приложение.

## Управление

Настроек нет — и это осознанно. Плагин не спрашивает, где вы находитесь, и не требует
ручного часового пояса: он берёт системный IANA-пояс только для подписей, а режим
считает по UTC.

- **Наведение** — полная расшифровка, ближайшие окна и источник.
- **Цвет** — зелёный у внепика, янтарный у пика; текстовая метка дублирует цвет.
- **Обновление** — раз в секунду, без сети и без Host-запросов.

## Как это устроено

```text
conversation.composer.dock
├── activity    (штатная пилюля DSH)
├── usage       (штатная пилюля DSH)
├── peak-meter  ← этот плагин, order: 2
└── ...
```

- **Host-половина** (`index.js`) — пустая `apply()`. Нет `webServer`, нет маршрутов,
  нет файлов и сети. Сломанный порт или отсутствующий сервис не могут уронить пилюлю.
- **Client-половина** (`client.js`) — чистые функции календаря плюс один React-компонент.
  Никаких `fetch`, `require('host')` и обращений к DOM других плагинов.
- **Чистый расчёт** — `statusAt(ms)`, `nextPeakStart(ms)`, `isPeakDay(ms)`,
  `formatCountdown(ms)`, `describe(ms, { timeZone })`. Именно они покрыты тестами.
- **Оформление** — только токены темы DSH (`--dsw-alias-*`), размеры и ритм как у
  штатных пилюль композера.

Подробнее: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Проверка

```bash
npm test
```

24 теста без зависимостей и без DOM:

- окна пика и их границы;
- выходные и праздники КНР (включая рабочие субботы);
- незнакомые годы и предупреждение о календаре;
- форматирование отсчёта;
- независимость режима от часового пояса;
- рендер пилюли и слот-контракт без React DOM.

CI гоняет тесты на Node 22 и 24 и проверяет, что пакет собирается (`npm pack --dry-run`).

## Ограничения

- **Системные часы** — единственный источник ошибки, который плагин не может обнаружить.
- **Календарь 2026–2027** — при выходе нового постановления добавьте даты в `HOLIDAYS`
  и `HOLIDAY_YEARS`, затем обновите версию. Для остальных лет пик считается по Пн–Пт.
- **Расписание DeepSeek** может измениться. Константы и дата проверки лежат в
  `SCHEDULE` в `client.js`; подсказка всегда показывает источник и дату.

## Файлы

```text
client.js          пилюля, календарь и чистые функции
index.js           пустая Host-половина
cordis.patch.yml   одна строка bundle
icon.svg           иконка плагина
docs/              DETAIL, SCHEDULE, ARCHITECTURE, assets
test/              schedule.test.mjs, render.test.mjs, package.test.mjs
```

## Лицензия

[Apache-2.0](LICENSE). Логотип и иллюстрации — часть репозитория, используйте их
в ссылках на проект.

---

## English

A small DSH composer-dock plugin that shows whether DeepSeek is billing **peak** or
**off-peak** right now and how long until the switch. The phase is computed from UTC;
your IANA time zone is used for display only, so travelling never changes the tariff
or the countdown. Official schedule: `01:00–04:00` and `06:00–10:00` UTC, Monday–Friday,
excluding Chinese public holidays. The CN holiday calendar is embedded for 2026–2027.

Install from the GitHub tarball above, hover the pill for the exact local switch time,
and run `npm test` for the 24-test suite.
