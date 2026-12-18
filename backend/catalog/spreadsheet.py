from hashlib import sha256
from io import BytesIO
from xml.etree.ElementTree import ParseError
from zipfile import BadZipFile, ZipFile

from defusedxml.common import DefusedXmlException
from django.core import signing
from django.core.exceptions import ObjectDoesNotExist, ValidationError
from django.db import IntegrityError, transaction
from django.http import HttpResponse, JsonResponse
from django.middleware.csrf import get_token
from django.utils import timezone
from openpyxl import Workbook, load_workbook
from openpyxl.utils.exceptions import InvalidFileException

from . import models as m
from .accounts import error
from .management_api import audit

HEADER = [
    "ID",
    "Название",
    "Тип",
    "Город",
    "Адрес",
    "Телефон",
    "Email",
    "Сайт",
    "Специальности",
    "Пандус",
    "Лифт",
    "Доступные санузлы",
    "Доступность зрения",
    "Доступность слуха",
    "Общежитие",
    "Широта",
    "Долгота",
]
FLAGS = [
    (9, "Пандус"),
    (10, "Лифт"),
    (11, "Доступный санузел"),
    (12, "Тактильная навигация"),
    (13, "Оборудование для слабослышащих"),
]


def export():
    book = Workbook()
    sheet = book.active
    sheet.title = "Учреждения"
    sheet.append(HEADER)
    sheet.freeze_panes = "B2"
    for obj in m.Institution.objects.order_by("pk"):
        b = obj.building_set.order_by("pk").first()
        c = obj.contact_set.order_by("pk").first()
        conditions = dict(b.condition_set.values_list("feature__name", "available")) if b else {}
        row = [
            obj.pk,
            obj.name,
            obj.kind.name,
            str(obj.city or (b.location if b else "")),
            obj.address,
            c.phone if c else "",
            c.email if c else "",
            obj.website,
            "; ".join(obj.specialties.values_list("name", flat=True)),
            *[{True: "Да", False: "Нет", None: ""}[conditions.get(name)] for _, name in FLAGS],
            ("Да" if b.dormitory else "Нет") if b else "",
            str(b.latitude) if b and b.latitude is not None else "",
            str(b.longitude) if b and b.longitude is not None else "",
        ]
        sheet.append(row)
        for cell in sheet[sheet.max_row]:
            if isinstance(cell.value, str):
                cell.data_type = "s"
    out = BytesIO()
    book.save(out)
    response = HttpResponse(
        out.getvalue(), content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    )
    response["Content-Disposition"] = 'attachment; filename="institutions.xlsx"'
    return response


def save(obj):
    obj.full_clean()
    obj.save()


def apply(row):
    pk, name, kind, city, address, phone, email, website, courses = row[:9]
    if not all([name, kind, city, address]):
        raise ValidationError("Заполните название, тип, город и адрес.")
    obj = m.Institution.objects.select_for_update().get(pk=int(pk)) if pk else m.Institution()
    if m.Institution.objects.exclude(pk=obj.pk).filter(name__iexact=name).exists():
        raise ValidationError("Учреждение уже существует. Укажите его ID.")
    obj.name = name
    obj.kind = m.InstitutionType.objects.get(name__iexact=kind)
    obj.city = m.City.objects.get(name__iexact=city)
    obj.address = address
    obj.website = website
    save(obj)
    if phone or email:
        c = obj.contact_set.order_by("pk").first() or m.Contact(
            institution=obj, department="Приёмная комиссия"
        )
        c.phone, c.email = phone, email
        save(c)
    for title in filter(None, map(str.strip, courses.split(";"))):
        obj.program_set.get_or_create(
            specialty=m.Specialty.objects.get(name__iexact=title, archived=False)
        )
    b = obj.building_set.order_by("pk").first()
    if not b:
        b = m.Building(institution=obj, location=obj.city, address=address)
    if row[15] or row[16]:
        b.latitude, b.longitude = row[15] or None, row[16] or None
    for value in row[9:15]:
        if value.lower() not in ("да", "нет", ""):
            raise ValidationError("Укажите Да, Нет или оставьте значение пустым.")
    if row[14]:
        b.dormitory = row[14].lower() == "да"
    save(b)
    for i, feature in FLAGS:
        if row[i]:
            b.condition_set.update_or_create(
                feature=m.Feature.objects.get(name=feature),
                defaults={"available": row[i].lower() == "да"},
            )
    return obj


def read(upload):
    if not upload or upload.size > 5 * 1024**2:
        raise ValidationError("Выберите XLSX до 5 МБ.")
    with ZipFile(upload) as archive:
        if sum(f.file_size for f in archive.infolist()) > 20000000:
            raise ValidationError("Слишком большой объём данных.")
    book = load_workbook(upload, read_only=True, keep_links=False)
    try:
        sheet = book.active
        if not sheet or (sheet.max_column or 0) > len(HEADER) or (sheet.max_row or 0) > 501:
            raise ValidationError("Ожидается до 500 строк по шаблону.")
        rows = sheet.iter_rows(max_row=502, max_col=len(HEADER), values_only=True)
        if list(next(rows, ())) != HEADER:
            raise ValidationError(
                "Заголовки не совпадают. Скачайте таблицу и используйте её как шаблон."
            )
        data = [
            (n, [str(x).strip() if x is not None else "" for x in row])
            for n, row in enumerate(rows, 2)
            if any(x is not None for x in row)
        ]
        if not data or data[-1][0] > 501:
            raise ValidationError("Нужно от 1 до 500 строк.")
        return data
    finally:
        book.close()


@transaction.atomic
def exchange(request):
    if request.method == "GET":
        return export()
    upload = request.FILES.get("file")
    try:
        data = read(upload)
    except (
        BadZipFile,
        InvalidFileException,
        ParseError,
        DefusedXmlException,
        TypeError,
        OSError,
        IndexError,
    ):
        return error("Не удалось прочитать XLSX.")
    upload.seek(0)
    digest = sha256(upload.read()).hexdigest()
    proof = [request.user.pk, digest]
    token = request.POST.get("confirm")
    if token:
        try:
            if signing.loads(token, salt="excel", max_age=900) != proof:
                return error("Сначала проверьте этот файл.")
        except signing.BadSignature:
            return error("Повторите проверку таблицы.")
    report = []
    seen = set()
    inserted = updated = 0
    for n, row in data:
        message = ""
        try:
            with transaction.atomic():
                keys = {"name:" + row[1].casefold()}
                if row[0]:
                    keys.add("id:" + str(int(row[0])))
                if keys & seen:
                    raise ValidationError("Повтор строки в файле.")
                seen.update(keys)
                apply(row)
                if row[0]:
                    updated += 1
                else:
                    inserted += 1
                if not token:
                    transaction.set_rollback(True)
        except ValidationError as exc:
            message = " ".join(exc.messages)
        except (
            ObjectDoesNotExist,
            IntegrityError,
            ValueError,
            OverflowError,
            m.City.MultipleObjectsReturned,
        ):
            message = "Проверьте ID, тип, город, специальности и справочники."
        report.append({"row": n, "values": row, "error": message})
    if token:
        job = m.ImportJob.objects.create(
            author=request.user,
            filename=upload.name[:255],
            inserted=inserted,
            updated=updated,
            status="applied",
            finished_at=timezone.now(),
        )
        for item in report:
            if item["error"]:
                m.ImportIssue.objects.create(
                    job=job,
                    row=item["row"],
                    column="Строка",
                    value=item["values"][1],
                    reason=item["error"],
                    suggestion="Исправьте строку и повторите проверку.",
                )
        audit(request.user, job, f"Импорт {upload.name} · добавлено {inserted}, обновлено {updated}")
    return JsonResponse(
        {
            "header": HEADER,
            "rows": report,
            "inserted": inserted,
            "updated": updated,
            "csrf": get_token(request),
            "token": "" if token else signing.dumps(proof, salt="excel"),
        }
    )
