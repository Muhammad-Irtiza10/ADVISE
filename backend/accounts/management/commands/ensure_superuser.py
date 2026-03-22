import os

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = "Create or update a superuser from environment variables (idempotent)."

    def handle(self, *args, **options):
        email = os.getenv("DJANGO_SUPERUSER_EMAIL", "").strip()
        password = os.getenv("DJANGO_SUPERUSER_PASSWORD", "").strip()
        username = os.getenv("DJANGO_SUPERUSER_USERNAME", "admin").strip() or "admin"
        first_name = os.getenv("DJANGO_SUPERUSER_FIRST_NAME", "Admin").strip() or "Admin"
        last_name = os.getenv("DJANGO_SUPERUSER_LAST_NAME", "User").strip() or "User"

        if not email or not password:
            self.stdout.write(
                self.style.WARNING(
                    "Skipped superuser bootstrap: set DJANGO_SUPERUSER_EMAIL and DJANGO_SUPERUSER_PASSWORD."
                )
            )
            return

        User = get_user_model()
        user = User.objects.filter(email=email).first()

        if user is None:
            User.objects.create_superuser(
                email=email,
                password=password,
                username=username,
                first_name=first_name,
                last_name=last_name,
            )
            self.stdout.write(self.style.SUCCESS(f"Created superuser: {email}"))
            return

        changed = False

        if not user.is_superuser:
            user.is_superuser = True
            changed = True
        if not user.is_staff:
            user.is_staff = True
            changed = True
        if user.username != username:
            user.username = username
            changed = True
        if user.first_name != first_name:
            user.first_name = first_name
            changed = True
        if user.last_name != last_name:
            user.last_name = last_name
            changed = True

        user.set_password(password)
        changed = True

        if changed:
            user.save()
            self.stdout.write(self.style.SUCCESS(f"Updated superuser: {email}"))
        else:
            self.stdout.write(self.style.SUCCESS(f"Superuser already up to date: {email}"))
