# Security

myPEAKcheck — клиентский плагин без серверной части.

- Нет `fetch`, сетевых запросов, файлов и credentials.
- Нет `webServer`, маршрутов и фоновых процессов.
- Единственные внешние данные — `Date.now()` и `Intl` браузера.
- Плагин не читает DOM других плагинов и не пишет вне своего слота.

Если вы нашли проблему, откройте приватный security advisory в GitHub:
<https://github.com/ShelMX/dsh-myPEAKcheck/security/advisories/new>.
Не публикуйте детали в обычном issue до исправления.
