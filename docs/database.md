# «Шанс» — логическая и физическая модель данных

В PostgreSQL созданы 34 таблицы приложения. Пользователи, группы, права и сессии принадлежат Django. Полное определение таблиц, ключей, индексов и проверок приведено в [SQL-выгрузке](schema.sql). Схему разворачивают миграции Django. Выгрузка нужна для изучения структуры и не содержит данных.

## Принятые решения

- Регион и населённый пункт вынесены в справочники. Юридический адрес учреждения и адреса корпусов могут различаться. Координаты хранятся парой. Корпус с признаком dormitory обозначает общежитие.
- Program связывает учреждение со специальностью. Admission фиксирует форму, год и правила приёма. Program_buildings указывает места занятий. Пока связи не заполнены, публичный поиск сообщает специальности учреждения и отдельно условия конкретного корпуса.
- Condition хранит состояние, пояснение, источник и дату проверки. Значения true, false и NULL означают наличие, отсутствие и неизвестность. Отсутствие записи тоже означает неизвестность. Положительный фильтр учитывает только true. Requirement помогает сопоставить категорию потребностей и условия без хранения диагнозов пользователей. Связь со справочником не даёт оснований автоматически запрещать поступление.
- Роли представлены группами Django. Гость действует анонимно. Membership ограничивает представительство конкретным учреждением. Права групп и проверки полномочий в будущих обработчиках нужно настроить отдельно. Preferences связана с пользователем один к одному.
- Inquiry хранит контактные данные на момент обращения. Вопрос и ответы записываются в Message. Вложения нельзя раздавать без проверки доступа. Comment поддерживает ответы, Complaint — жалобы.
- Proposal хранит предложенные правки отдельно от опубликованных данных, Review — решения по этапам, Change — снимки до и после. JSON используется для переменных наборов изменений. Идентификатор объекта в истории не является внешним ключом, чтобы сохранить след удалённых записей.
- ImportJob и ImportIssue разделяют сводку и ошибки ячеек. Для Excel следует использовать идентификаторы записей. Будущий импорт должен применять проверенные строки в одной транзакции. При сбое ошибки записываются отдельно от откатываемых изменений.
- Будущий помощник сможет использовать опубликованный каталог и официальные источники Document. Хранилище диалогов и векторов пока не создавалось.

## Диаграммы связей

Диаграммы построены по внешним ключам PostgreSQL. Префикс catalog_ опущен. Для чтения в VS Code откройте предпросмотр Markdown с поддержкой Mermaid.

### Учреждения и обучение 

```mermaid
erDiagram
    building ||--o{ program_buildings : building_id
    institution ||--o{ building : institution_id
    institution ||--o{ contact : institution_id
    institution ||--o{ program : institution_id
    institutiontype ||--o{ institution : kind_id
    specialty ||--o{ program : specialty_id
    city ||--o{ building : location_id
    city |o--o{ institution : city_id
    fieldofstudy |o--o{ specialty : field_id
    program ||--o{ admission : program_id
    program ||--o{ program_buildings : program_id
    region |o--o{ city : region_id
    studymode ||--o{ admission : mode_id
```

### Доступность и документы 

```mermaid
erDiagram
    building ||--o{ condition : building_id
    building |o--o{ photo : building_id
    feature ||--o{ condition : feature_id
    feature ||--o{ requirement : feature_id
    institution |o--o{ photo : institution_id
    institution ||--o{ document_institutions : institution_id
    document |o--o{ requirement : document_id
    document ||--o{ document_institutions : document_id
    healthcategory ||--o{ requirement : category_id
```

### Участники и общение 

```mermaid
erDiagram
    auth_user ||--o{ comment : author_id
    auth_user ||--o{ complaint : author_id
    auth_user ||--o{ favorite : user_id
    auth_user ||--o{ inquiry : author_id
    auth_user ||--o{ membership : user_id
    auth_user ||--o{ message : author_id
    auth_user ||--o| preferences : user_id
    preferences ||--o{ preferences_needs : preferences_id
    feature ||--o{ preferences_needs : feature_id
    institution ||--o{ comment : institution_id
    institution ||--o{ favorite : institution_id
    institution ||--o{ inquiry : institution_id
    institution ||--o{ membership : institution_id
    comment |o--o{ comment : parent_id
    comment ||--o{ complaint : comment_id
    inquiry ||--o{ message : inquiry_id
```

### Модерация и импорт 

```mermaid
erDiagram
    auth_user ||--o{ change : author_id
    auth_user ||--o{ importjob : author_id
    auth_user ||--o{ proposal : author_id
    auth_user ||--o{ review : author_id
    institution ||--o{ change : institution_id
    institution ||--o{ proposal : institution_id
    importjob |o--o{ change : job_id
    importjob ||--o{ importissue : job_id
    proposal |o--o{ change : proposal_id
    proposal ||--o{ review : proposal_id
```

## Почта аккаунта

```mermaid
erDiagram
    auth_user ||--o| emailidentity : user_id
    auth_user ||--o{ emaillink : user_id
```

EmailIdentity хранит подтверждённый адрес, время и признак незавершённой регистрации. EmailLink хранит хеш случайного токена и привязку к текущему состоянию аккаунта. На одну цель и пользователя допускается только одна запись. При подтверждении адреса или завершении восстановления оставшиеся ссылки удаляются в транзакции.
