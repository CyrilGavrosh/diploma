"""Insert public examples once, without overwriting subsequent editorial changes."""
from datetime import date
from django.core.management.base import BaseCommand
from django.db import transaction
from catalog.models import (City, Institution, InstitutionType, Building, Feature,
                            Condition, Contact, Program, Specialty, Admission, StudyMode)

IIT = "https://yandex.by/maps/org/bguir_fakultet_kompyuternykh_tekhnologiy/1357221982/"
BSUFL = "https://yandex.by/maps/org/belorusskiy_gosudarstvenny_universitet_inostrannykh_yazykov/1040834365/"
ENTRANCE = "На карте организации вход отмечен как доступный для кресла-коляски. Уточните, какой именно вход использовать."
RAMP = "В карточке организации указан пандус. Уклон, ширина и наличие поручней не подтверждены."


class Command(BaseCommand):
    help = "Добавить учреждения Минска и дополнить их описания и контакты"

    @transaction.atomic
    def handle(self, **options):
        city = City.objects.filter(name="Минск").first() or City.objects.create(name="Минск")
        for name in ("Доступный вход", "Пандус", "Лифт", "Доступный санузел",
                     "Доступ в аудитории", "Тактильная навигация", "Оборудование для слабослышащих",
                     "Адаптированные материалы", "Индивидуальное сопровождение"):
            Feature.objects.get_or_create(name=name)

        def create(short, name, kind, site, source, description, support, phone, dept,
                   places, mode, programs, evidence):
            institution, created = Institution.objects.get_or_create(
                name=name, defaults=dict(short_name=short, city=city, address=places[0][1],
                    kind=InstitutionType.objects.get_or_create(name=kind)[0], website=site,
                    description=description, source=source, support=support, published=True))
            if not created:
                return
            Contact.objects.create(institution=institution, phone=phone, department=dept)
            for index, (label, address, lat, lng) in enumerate(places):
                building = Building.objects.create(institution=institution, location=city,
                    name=label, address=address, latitude=lat, longitude=lng)
                if index == 0:
                    for key, notes in [("Доступный вход", ENTRANCE), ("Пандус", RAMP)]:
                        Condition.objects.create(building=building, feature=Feature.objects.get(name=key),
                            notes=notes, source=evidence, checked_on=date(2026, 12, 17), available=True)
            for title, notes in programs:
                program = Program.objects.create(institution=institution,
                    specialty=Specialty.objects.get_or_create(name=title)[0])
                Admission.objects.create(program=program, year=2026, requirements=notes,
                    mode=StudyMode.objects.get_or_create(name=mode)[0])

        create("ИИТ БГУИР", "Институт информационных технологий БГУИР", "Институт",
            "https://iit.bsuir.by/", "https://t.me/s/bsuir_official/15844",
            "Институт входит в состав Белорусского государственного университета информатики и радиоэлектроники. Факультет компьютерных технологий ведёт подготовку по сокращённым программам.",
            "Уточните, предоставляется ли общежитие студентам заочной формы на время сессии.",
            "+375 17 233-93-47", "Факультет компьютерных технологий",
            [("Учебный корпус № 8", "ул. Козлова, 28", "53.902984", "27.598357"),
             ("Приёмная комиссия БГУИР · кампания 2026", "ул. Петруся Бровки, 4", "53.918599", "27.593955")],
            "Заочная", [("Программная инженерия", "Сокращённый срок — 3 года. Уточните соответствие вашей предыдущей специальности профилю программы."),
                       ("Компьютерная инженерия", "Сокращённый срок — 4 года. Уточните требования к предыдущему образованию и вступительным испытаниям.")], IIT)

        create("БГУИЯ", "Белорусский государственный университет иностранных языков", "Университет",
            "https://bsufl.by/", "https://adbor.by/profnav/education/bsufl",
            "Университет готовит переводчиков, преподавателей иностранных языков и специалистов по межкультурной коммуникации. Цифровая лингвистика объединяет изучение языков и работу с текстовыми данными.",
            "У университета есть общежития. Наличие свободных мест и доступность конкретной комнаты уточните перед заселением.",
            "+375 17 289-46-46", "Приёмная комиссия",
            [("Главный корпус", "ул. Захарова, 21", "53.907084", "27.578055"),
             ("Учебный корпус на Румянцева", "ул. Петра Румянцева, 10", "53.907689", "27.577983")],
            "Дневная", [("Переводческое дело", "4,5 года. Для английского и второго иностранного языка в перечне указаны иностранный язык, история Беларуси и русский или белорусский язык."),
                       ("Лингвистическое образование", "Для профиля с английским языком указан срок 3 года. Требования к поступающим уточните в комиссии."),
                       ("Цифровая лингвистика", "В перечне указаны иностранный язык, история Беларуси и русский или белорусский язык."),
                       ("Лингвистическое обеспечение межкультурной коммуникации", "Уточните доступные языковые сочетания и перечень испытаний для выбранного профиля.")], BSUFL)

        self.enrich()

    def enrich(self):
        # Источники дополнительных сведений и контактов
        # https://sheets.by/unp/100512938
        # https://spisok.by/komp/iit-bguir-fakultet-kompyuternyh-tehnologiy-minsk
        # https://eduexpo.by/spis/1/ino.html?ml=1
        details = [
            ("https://iit.bsuir.by/", "Институт информационных технологий БГУИР",
             "Помимо высшего образования, в институте доступны переподготовка и повышение квалификации. "
             "Если вы поступаете после колледжа, сообщите факультету код специальности из диплома. "
             "Уточните, подходит ли он для сокращённой программы, какие экзамены предстоят и когда проходят очные сессии. "
             "Для посещения занятий и подачи документов проверьте адреса отдельно — они различаются.",
             "Общая почта института", "iit@bsuir.by"),
            ("https://bsufl.by/", "Белорусский государственный университет иностранных языков",
             "В БГУИЯ шесть факультетов. Четыре из них специализируются на английском, немецком, романских языках и китайском языке и культуре. "
             "Ещё два направления подготовки представлены переводческим факультетом и факультетом межкультурных коммуникаций. "
             "В университете изучают 24 иностранных языка. Среди профилизаций — синхронный перевод, речевые технологии и корпусная лингвистика. "
             "Выбор второго языка зависит от программы. Уточните доступные сочетания в приёмной комиссии.",
             "Приёмная комиссия", "abiturient@bsufl.by"),
        ]
        for site, name, extra, department, email in details:
            school = Institution.objects.select_for_update().filter(name=name, website=site).first()
            if not school:
                continue
            if extra not in school.description:
                school.description = (school.description + " " + extra).strip()
                school.save(update_fields=["description", "updated_at"])
            contacts = Contact.objects.filter(institution=school)
            if not contacts.filter(email__iexact=email).exists():
                contact, _ = Contact.objects.get_or_create(institution=school, department=department, defaults={"email": email})
                if not contact.email:
                    contact.email = email
                    contact.save(update_fields=["email"])

        # Набор 2026. Языковые сочетания относятся к профилям, а не к отдельным специальностям.
        # https://blog.100ct.by/postupit-v-mglu-vse-ob-universitete-2
        # https://t.me/s/bsuir_official/15844
        school = Institution.objects.get(name=details[1][1])
        if school.source == "https://adbor.by/profnav/education/bsufl":
            school.source = "https://blog.100ct.by/postupit-v-mglu-vse-ob-universitete-2"
            school.save(update_fields=["source", "updated_at"])
        specialty, _ = Specialty.objects.get_or_create(name="Современные иностранные языки")
        program, _ = Program.objects.get_or_create(institution=school, specialty=specialty)
        Admission.objects.get_or_create(program=program, year=2026, mode=StudyMode.objects.get_or_create(name="Дневная")[0],
            defaults={"requirements": "Иностранный язык по профилю, история Беларуси и русский или белорусский язык."})
        admissions = Admission.objects.filter(year=2026, program__institution=school)
        for title, months, profiles in [
            ("Современные иностранные языки", 48, "Английский и второй иностранный. Китайский, испанский, французский или немецкий в паре с английским."),
            ("Переводческое дело", 54, "Английский и второй иностранный. Китайский или арабский в паре с английским."),
            ("Цифровая лингвистика", 48, "Английский или немецкий язык."),
            ("Лингвистическое обеспечение межкультурной коммуникации", 54, "Английский и второй иностранный язык."),
            ("Лингвистическое образование", 36, "Английский или немецкий язык. Сокращённая программа после колледжа."),
        ]:
            rows = admissions.filter(program__specialty__name=title)
            if title == "Лингвистическое образование" and not rows.filter(mode__name="Заочная").exists():
                rows.filter(mode__name="Дневная", requirements__startswith="Для профиля с английским языком указан срок").update(
                    mode=StudyMode.objects.get_or_create(name="Заочная")[0],
                    requirements="Внутренние испытания по письменной и устной практике иноязычной речи.")
            rows.filter(months=None, profiles="").update(months=months, profiles=profiles)
        for title, months in [("Программная инженерия", 36), ("Компьютерная инженерия", 48)]:
            Admission.objects.filter(program__institution__name=details[0][1], year=2026, mode__name="Заочная",
                program__specialty__name=title, months=None).update(months=months)
