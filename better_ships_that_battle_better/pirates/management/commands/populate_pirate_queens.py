"""Load or refresh the historical and legendary game profiles."""
from django.core.management.base import BaseCommand
from django.db import transaction

from pirates.history_v1 import sync_profiles
from pirates.models import PirateQueen


class Command(BaseCommand):
    help = "Create missing Pirate Queens and refresh the built-in biographies"

    @transaction.atomic
    def handle(self, *args, **options):
        created, updated = sync_profiles(PirateQueen.objects)
        self.stdout.write(self.style.SUCCESS(f"Created {created}, updated {updated}."))
