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
    help = "Добавить две карточки учреждений Минска"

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
