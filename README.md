# Шанс

Откройте папку diploma в VS Code. Интерпретатор Python — .venv/bin/python.
Локальная разработка на macOS, проверено на Python 3.14 и Node 24.

## Локальная база PostgreSQL 17

В текущей копии PostgreSQL запущен отдельно от системных служб. После перезагрузки компьютера из корня проекта выполните

```sh
/opt/homebrew/opt/postgresql@17/bin/pg_ctl -D "$PWD/.local/data" -l "$PWD/.local/server.log" start
```

Для остановки используйте ту же команду с stop вместо start. Каталог .local содержит данные, загруженные файлы и пароль, его нельзя публиковать или удалять. Кластер привязан к пути папки. Перед перемещением проекта сделайте резервную копию. Подключение на 127.0.0.1, порт 55432, пользователь и база chance. Тестовая база test_chance выделена отдельно, запускайте тесты с --keepdb. Для входа в psql из корня проекта

```sh
PGPASSWORD="$(cat .local/password)" /opt/homebrew/opt/postgresql@17/bin/psql -h 127.0.0.1 -p 55432 -U chance -d chance
```

[Схема и пояснения](docs/database.md)

## Подготовка после нового клонирования

До миграций настройте PGDATABASE, PGUSER, PGPASSWORD, PGHOST, PGPORT для своей базы PostgreSQL 17 и создайте отдельную базу test_<имя базы> того же владельца. Переменные окружения имеют приоритет над .local/password. Без обеих настроек используется SQLite для ознакомления. Она не поддерживает полную проверку уникальности городов при неизвестном регионе.

В текущей копии эти шаги уже выполнены. Демо загружайте только в пустую учебную базу, так как идентификаторы фиксированы.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
.venv/bin/python backend/manage.py migrate
.venv/bin/python backend/manage.py loaddata demo
npm --prefix frontend ci
```

Настройки с DEBUG предназначены только для локального запуска.

## Запуск в двух терминалах из корня

```sh
.venv/bin/python backend/manage.py runserver
```

```sh
npm --prefix frontend run dev
```

Откройте адрес Vite (обычно http://localhost:5173). Выберите Минск, доступный вход и лифт. Должен остаться один корпус университета «Бета». Все данные вымышлены. Специальности пока привязаны к учреждению, место занятий нужно уточнять.

Для входа в http://127.0.0.1:8000/admin/ создайте администратора командой `.venv/bin/python backend/manage.py createsuperuser`.

## Проверка

```sh
.venv/bin/python backend/manage.py test catalog --keepdb
npm --prefix frontend run build
```

## Будущий помощник

React отправит запрос в Django. Серверный адаптер LLM преобразует текст в город, специальность и список условий. Валидатор сверит значения со справочниками, при неоднозначности запросит уточнение. Далее catalog.services.search выполнит тот же поиск, что GET /api/catalog/. Карточки сформирует сервер по найденным записям. Неизвестные условия не считаются подтверждёнными.

Ключ провайдера хранить на сервере. Модели не давать прямой доступ к БД. Исключить передачу персональных и медицинских сведений внешнему провайдеру без отдельного согласия. Для ответов по документам позже можно добавить поиск по утверждённым фрагментам с указанием источника и даты. Интеграции с LLM в этой версии нет.

## Учреждения Минска

После миграций выполните `.venv/bin/python backend/manage.py minsk`. Команда добавит две опубликованные карточки, оставит существующие данные без изменений. Сведения о приёме относятся к 2026 году. Ссылки на источники хранятся в Institution.source и Condition.source. Отметки на карте не заменяют обследование здания. Фото загружаются из frontend/public/campuses, подписи и атрибуция заданы в frontend/src/institution/photos.ts.

Фотографии Homoatrox, 2019, Wikimedia Commons, без изменений, копии 1280 px.
- [0.jpg — BSUIR_—_БДУІР_—_БГУИР_—_8th_campus_(03).jpg](https://commons.wikimedia.org/wiki/File:BSUIR_%E2%80%94_%D0%91%D0%94%D0%A3%D0%86%D0%A0_%E2%80%94_%D0%91%D0%93%D0%A3%D0%98%D0%A0_%E2%80%94_8th_campus_%2803%29.jpg) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- [1.jpg — BSUIR_—_БДУІР_—_БГУИР_—_8th_campus_(01).jpg](https://commons.wikimedia.org/wiki/File:BSUIR_%E2%80%94_%D0%91%D0%94%D0%A3%D0%86%D0%A0_%E2%80%94_%D0%91%D0%93%D0%A3%D0%98%D0%A0_%E2%80%94_8th_campus_%2801%29.jpg) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- [2.jpg — Minsk_State_Linguistic_University_1.jpg](https://commons.wikimedia.org/wiki/File:Minsk_State_Linguistic_University_1.jpg) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- [3.jpg — Minsk_State_Linguistic_University_2.jpg](https://commons.wikimedia.org/wiki/File:Minsk_State_Linguistic_University_2.jpg) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

## Кабинет абитуриента

Откройте /account на локальном фронтенде. Вход по логину и паролю. Регистрация не выдаёт административные права. Django использует серверные сессии, CSRF и проверку пароля. Каждая установка создаёт собственный ключ в .local/django.key, если не задан DJANGO_SECRET_KEY. После смены ключа может потребоваться повторный вход.

Избранное сохраняется в базе. При наличии предыдущей подборки в этом браузере её можно перенести вручную в разделе «Избранное». Условия обучения сохраняются с согласием. Чтобы удалить их, очистите все отметки и сохраните профиль.

Отзывы видны публично только после изменения статуса на published. Вопросы сохраняются в Inquiry и Message. Ответ можно добавить в админке через Message, указав обращение и автора ответа. Статус обращения редактируется отдельно. Пересылка почты, подтверждение email и сброс пароля по ссылке не подключены. Локальный ограничитель попыток использует кеш процесса. Перед публичным запуском нужны отдельные настройки безопасности и общий кеш.
