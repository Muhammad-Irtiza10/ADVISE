import json
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError

from schedule.models import TermConfiguration


class Command(BaseCommand):
    help = "Sync TermConfiguration rows from a JSON fixture file (idempotent, BOM-safe)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--fixture",
            default="fixtures/schedule_terms.json",
            help="Path (relative to backend/) of the fixture JSON file.",
        )

    def handle(self, *args, **options):
        fixture_path = Path(options["fixture"])

        if not fixture_path.exists():
            raise CommandError(f"Fixture file not found: {fixture_path}")

        try:
            # utf-8-sig safely handles BOM-prefixed JSON files.
            with fixture_path.open("r", encoding="utf-8-sig") as f:
                payload = json.load(f)
        except Exception as exc:
            raise CommandError(f"Failed to read fixture {fixture_path}: {exc}") from exc

        if not isinstance(payload, list):
            raise CommandError("Fixture JSON must be a list of objects.")

        created = 0
        updated = 0
        skipped = 0

        for row in payload:
            if not isinstance(row, dict):
                skipped += 1
                continue

            model_label = row.get("model")
            fields = row.get("fields", {})

            if model_label != "schedule.termconfiguration" or not isinstance(fields, dict):
                skipped += 1
                continue

            term_code = fields.get("term_code")
            if not term_code:
                skipped += 1
                continue

            defaults = {
                "term_name": fields.get("term_name", ""),
                "schedule_url": fields.get("schedule_url", ""),
                "is_active": bool(fields.get("is_active", False)),
                "start_date": fields.get("start_date") or None,
                "end_date": fields.get("end_date") or None,
            }

            obj, was_created = TermConfiguration.objects.get_or_create(
                term_code=term_code,
                defaults=defaults,
            )

            if not was_created:
                obj.term_name = defaults["term_name"]
                obj.schedule_url = defaults["schedule_url"]
                obj.start_date = defaults["start_date"]
                obj.end_date = defaults["end_date"]
                obj.save(update_fields=["term_name", "schedule_url", "start_date", "end_date", "updated_at"])

            if was_created:
                created += 1
                self.stdout.write(self.style.SUCCESS(f"Created: {obj.term_code} ({obj.term_name})"))
            else:
                updated += 1
                self.stdout.write(self.style.WARNING(f"Updated: {obj.term_code} ({obj.term_name})"))

        self.stdout.write(
            self.style.SUCCESS(
                f"Sync complete: {created} created, {updated} updated, {skipped} skipped"
            )
        )
