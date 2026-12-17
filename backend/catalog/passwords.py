from unicodedata import category

from django.core.exceptions import ValidationError


class CharacterTypesValidator:
    """Apply the same Unicode categories as the React password checklist."""

    def get_help_text(self):
        return "Добавьте заглавную букву, строчную букву и цифру."

    def validate(self, password, user=None):
        classes = {category(char) for char in password}
        if not {"Lu", "Ll", "Nd"} <= classes:
            raise ValidationError(self.get_help_text(), code="missing_character_types")
