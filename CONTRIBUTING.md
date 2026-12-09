# Contributing

## Разработка

```bash
git clone https://github.com/ShelMX/dsh-myPEAKcheck.git
cd dsh-myPEAKcheck
npm test
```

Зависимостей нет: тесты используют `node:test`, `node:vm` и `node:fs`.

## Правила

- `client.js` не делает `fetch`, не требует `host` и не трогает чужой DOM.
- Оформление — только токены `--dsw-alias-*`; цвета-литералы допустимы только
  в `docs/assets/` (иллюстрации).
- Новое поведение — новый тест. Изменение расписания — правка
  [docs/SCHEDULE.md](docs/SCHEDULE.md) и `SCHEDULE.checked`.
- Имя пакета и `id` клиента обязаны совпадать; это проверяет
  `test/package.test.mjs`.

## Релиз

1. Поднимите `version` в `package.json`.
2. Добавьте запись в [CHANGELOG.md](CHANGELOG.md).
3. `npm test && npm pack --dry-run`.
4. Тег `vX.Y.Z` и push.
