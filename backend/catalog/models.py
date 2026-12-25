from django.core.exceptions import ValidationError
from django.db.models.signals import m2m_changed
from django.dispatch import receiver


from django.db import models as m
from django.db.models import Q
from django.conf import settings

USER = settings.AUTH_USER_MODEL


def ref(model, **kwargs):
    return m.ForeignKey(model, on_delete=m.PROTECT, **kwargs)


def unique(name, *fields):
    return m.UniqueConstraint(fields=fields, name=name)


class Named(m.Model):
    name = m.CharField("Название", max_length=250, unique=True)

    class Meta:
        abstract = True

    def __str__(self):
        return self.name


class Region(Named):
    pass


class City(m.Model):
    region = ref(Region, null=True, blank=True)
    name = m.CharField(max_length=120, db_index=True)

    class Meta:
        constraints = [m.UniqueConstraint(fields=["region", "name"], nulls_distinct=False, name="region_city")]

    def __str__(self):
        return self.name


class Feature(Named):
    description = m.TextField(blank=True)


class FieldOfStudy(Named):
    pass


class Specialty(Named):
    code = m.CharField(max_length=40, unique=True, null=True, blank=True)
    field = ref(FieldOfStudy, null=True, blank=True)
    archived = m.BooleanField(default=False)


class StudyMode(Named):
    pass


class InstitutionType(Named):
    pass


class Institution(Named):
    short_name = m.CharField(max_length=120, blank=True)
    kind = ref(InstitutionType)
    city = ref(City, null=True, blank=True)
    address = m.CharField(max_length=250, blank=True)
    website = m.URLField(blank=True)
    description = m.TextField(blank=True)
    support = m.TextField(blank=True)
    specialties = m.ManyToManyField(Specialty, through="Program")
    published = m.BooleanField("Опубликовано", default=False)
    verified_at = m.DateTimeField(null=True, blank=True)
    source = m.CharField(max_length=500, blank=True)
    updated_at = m.DateTimeField(auto_now=True)


class Contact(m.Model):
    institution = ref(Institution)
    department = m.CharField(max_length=150)
    email = m.EmailField(blank=True)
    phone = m.CharField(max_length=40, blank=True)
    hours = m.CharField(max_length=150, blank=True)

    class Meta:
        constraints = [m.CheckConstraint(condition=~Q(email="", phone=""), name="contact_channel")]


class Building(m.Model):
    institution = ref(Institution)
    name = m.CharField(max_length=200, blank=True)
    location = ref(City)
    address = m.CharField("Адрес", max_length=250)
    dormitory = m.BooleanField(default=False)
    latitude = m.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = m.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    features = m.ManyToManyField(Feature, through="Condition")

    def clean(self):
        if self.pk and self.program_set.exclude(institution_id=self.institution_id).exists():
            raise ValidationError("Проверьте принадлежность связанных записей учреждению.")

    class Meta:
        constraints = [m.CheckConstraint(name="coordinate_pair", condition=(
            Q(latitude__isnull=True, longitude__isnull=True) |
            Q(latitude__isnull=False, longitude__isnull=False,
              latitude__range=(-90, 90), longitude__range=(-180, 180))))]

    def __str__(self):
        return f"{self.location}, {self.address}"


class Program(m.Model):
    institution = ref(Institution)
    specialty = ref(Specialty)
    buildings = m.ManyToManyField(Building, blank=True)

    def clean(self):
        if self.pk and self.buildings.exclude(institution_id=self.institution_id).exists():
            raise ValidationError("Проверьте принадлежность связанных записей учреждению.")

    class Meta:
        constraints = [unique("unique_program", "institution", "specialty")]

    def __str__(self):
        return f"{self.institution} — {self.specialty}"


class Admission(m.Model):
    months = m.PositiveSmallIntegerField(null=True, blank=True)
    profiles = m.TextField(blank=True)
    program = ref(Program)
    mode = ref(StudyMode)
    year = m.PositiveSmallIntegerField()
    requirements = m.TextField()

    class Meta:
        constraints = [unique("admission_cycle", "program", "mode", "year")]


class Condition(m.Model):
    building = m.ForeignKey(Building, on_delete=m.CASCADE)
    feature = ref(Feature)
    available = m.BooleanField(null=True, blank=True)
    notes = m.TextField(blank=True)
    source = m.CharField(max_length=500, blank=True)
    checked_on = m.DateField(null=True, blank=True)

    class Meta:
        constraints = [unique("unique_condition", "building", "feature")]
        indexes = [m.Index(fields=["feature", "building"], condition=Q(available=True), name="available_feature")]


class Document(m.Model):
    title = m.CharField(max_length=500)
    number = m.CharField(max_length=80)
    adopted = m.DateField()
    description = m.TextField(blank=True)
    url = m.URLField(max_length=1000)
    file = m.FileField(upload_to="documents/", blank=True)
    institutions = m.ManyToManyField(Institution, blank=True)
    current = m.BooleanField(default=True)

    def __str__(self):
        return self.title


class HealthCategory(Named):
    features = m.ManyToManyField(Feature, through="Requirement")


class Requirement(m.Model):
    category = ref(HealthCategory)
    feature = ref(Feature)
    document = ref(Document, null=True, blank=True)
    explanation = m.TextField()

    class Meta:
        constraints = [unique("category_feature", "category", "feature")]


class Photo(m.Model):
    institution = ref(Institution, null=True, blank=True)
    building = ref(Building, null=True, blank=True)
    file = m.FileField(upload_to="photos/")
    alt = m.CharField(max_length=300)

    class Meta:
        constraints = [m.CheckConstraint(name="one_photo_owner", condition=(
            Q(institution__isnull=True, building__isnull=False) |
            Q(institution__isnull=False, building__isnull=True)))]


class Preferences(m.Model):
    needs = m.ManyToManyField(Feature, blank=True)
    consent_at = m.DateTimeField(null=True, blank=True)
    user = m.OneToOneField(USER, on_delete=m.CASCADE)
    theme = m.CharField(max_length=16, default="standard", choices=[
        ("standard","Стандартная"), ("dark","Тёмная"), ("cream","Кремовая"),
        ("contrast","Чёрное на белом"), ("yellow","Жёлтое на чёрном")])
    interface_percent = m.PositiveSmallIntegerField(default=100)
    spacious = m.BooleanField(default=False)
    underline_links = m.BooleanField(default=False)
    font_percent = m.PositiveSmallIntegerField(default=100)
    reduce_motion = m.BooleanField(default=False)


class Membership(m.Model):
    user = ref(USER)
    institution = ref(Institution)
    active = m.BooleanField(default=False)

    class Meta:
        constraints = [unique("unique_membership", "user", "institution")]


class Favorite(m.Model):
    user = m.ForeignKey(USER, on_delete=m.CASCADE)
    institution = m.ForeignKey(Institution, on_delete=m.CASCADE)

    class Meta:
        constraints = [unique("unique_favorite", "user", "institution")]


class Event(m.Model):
    created_at = m.DateTimeField(auto_now_add=True)
    author = ref(USER)

    class Meta:
        abstract = True


def state(*names):
    return m.CharField(max_length=24, choices=[(x, x) for x in names], default=names[0], db_index=True)


class Comment(Event):
    signature = m.CharField(max_length=80, blank=True)
    institution = ref(Institution)
    parent = ref("self", null=True, blank=True)
    text = m.TextField()
    updated_at = m.DateTimeField(auto_now=True)
    status = state("pending", "published", "rejected", "deleted")

    def clean(self):
        if self.parent_id and (self.parent_id == self.pk or self.parent.institution_id != self.institution_id):
            raise ValidationError("Проверьте принадлежность связанных записей учреждению.")

    class Meta:
        constraints = [m.CheckConstraint(condition=Q(status__in=["pending", "published", "rejected", "deleted"]), name="valid_comment_status")]
        indexes = [m.Index(fields=["institution", "status", "-created_at"])]


class Complaint(Event):
    comment = ref(Comment)
    reason = m.TextField()
    status = state("new", "accepted", "dismissed")

    class Meta:
        constraints = [m.CheckConstraint(condition=Q(status__in=["new", "accepted", "dismissed"]), name="valid_complaint_status"),
                       unique("one_report", "author", "comment")]


class Inquiry(Event):
    institution = ref(Institution)
    sender_name = m.CharField(max_length=200)
    email = m.EmailField()
    subject = m.CharField(max_length=300)
    status = state("new", "processing", "clarification", "answered", "closed")

    class Meta:
        constraints = [m.CheckConstraint(condition=Q(status__in=["new", "processing", "clarification", "answered", "closed"]), name="valid_inquiry_status")]



class Message(Event):
    inquiry = ref(Inquiry)
    text = m.TextField()
    attachment = m.FileField(upload_to="private/inquiries/", blank=True)

    class Meta:
        indexes = [m.Index(fields=["inquiry", "created_at"])]


class Proposal(Event):
    institution = ref(Institution)
    changes = m.JSONField()
    status = state("draft", "submitted", "review", "revision", "approved", "rejected")

    class Meta:
        constraints = [m.CheckConstraint(condition=Q(status__in=["draft", "submitted", "review", "revision", "approved", "rejected"]), name="valid_proposal_status")]



class Review(Event):
    proposal = ref(Proposal)
    decision = state("revision", "approved", "rejected")
    notes = m.TextField(blank=True)

    class Meta:
        constraints = [m.CheckConstraint(condition=Q(decision__in=["revision", "approved", "rejected"]), name="valid_review_decision")]



class ImportJob(Event):
    filename = m.CharField(max_length=255)
    status = state("pending", "validated", "failed", "applied")
    inserted = m.PositiveIntegerField(default=0)
    updated = m.PositiveIntegerField(default=0)
    finished_at = m.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [m.CheckConstraint(condition=Q(status__in=["pending", "validated", "failed", "applied"]), name="valid_importjob_status")]



class ImportIssue(m.Model):
    job = ref(ImportJob)
    sheet = m.CharField(max_length=100)
    row = m.PositiveIntegerField()
    column = m.CharField(max_length=150)
    value = m.TextField(blank=True)
    reason = m.TextField()
    suggestion = m.TextField(blank=True)


class Change(Event):
    institution = ref(Institution)
    proposal = ref(Proposal, null=True, blank=True)
    job = ref(ImportJob, null=True, blank=True)
    entity = m.CharField(max_length=100)
    object_id = m.PositiveBigIntegerField()
    before = m.JSONField(null=True, blank=True)
    after = m.JSONField(null=True, blank=True)

    def clean(self):
        if self.proposal_id and self.proposal.institution_id != self.institution_id:
            raise ValidationError("Проверьте принадлежность связанных записей учреждению.")

    class Meta:
        indexes = [m.Index(fields=["entity", "object_id", "-created_at"])]
        constraints = [m.CheckConstraint(condition=Q(before__isnull=False) | Q(after__isnull=False), name="has_snapshot")]


@receiver(m2m_changed, sender=Program.buildings.through)
def check_campus(sender, instance, action, model, pk_set, **kwargs):
    if action == "pre_add" and model.objects.filter(pk__in=pk_set).exclude(
        institution_id=instance.institution_id
    ).exists():
        raise ValidationError("Программа и корпус должны принадлежать одному учреждению.")


class EmailIdentity(m.Model):
    user = m.OneToOneField(USER, on_delete=m.CASCADE)
    verified = m.EmailField(max_length=254, unique=True, null=True)
    verified_at = m.DateTimeField(null=True)
    awaiting_activation = m.BooleanField(default=False)


class EmailLink(m.Model):
    user = m.ForeignKey(USER, on_delete=m.CASCADE)
    purpose = m.CharField(max_length=12, choices=[("verify", "Подтверждение"), ("reset", "Восстановление"), ("invite", "Приглашение")])
    target = m.EmailField(max_length=254)
    digest = m.CharField(max_length=64, unique=True)
    expires = m.DateTimeField(db_index=True)
    binding = m.CharField(max_length=64)

    class Meta:
        constraints = [unique("one_email_link", "user", "purpose")]
