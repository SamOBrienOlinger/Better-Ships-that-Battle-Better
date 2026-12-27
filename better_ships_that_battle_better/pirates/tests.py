"""Regression tests for the profiles, their evidence and player choices."""
from io import StringIO

from django.contrib.auth.models import User
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils.html import escape

from .history_v1 import PROFILES
from .models import Game, PirateQueen, UserProfile


class ProfileDataTests(TestCase):
    def test_migrations_supply_all_profiles_and_evidence(self):
        self.assertEqual(PirateQueen.objects.count(), 8)
        for queen in PirateQueen.objects.all():
            with self.subTest(name=queen.name):
                self.assertEqual(queen.description, PROFILES[queen.name]["description"])
                self.assertTrue(queen.sources)
                for label, url in queen.sources:
                    self.assertTrue(label)
                    self.assertTrue(url.startswith("https://"))

    def test_repeated_refresh_keeps_ids_artwork_and_game_history(self):
        queen = PirateQueen.objects.get(name="Zheng Yi Sao")
        queen.name = "Zheng Yi Sao (Shi Xianggu)"
        queen.description = "Outdated"
        queen.image_url = "https://example.org/art.jpg"
        queen.save()
        player = UserProfile.objects.create(
            user=User.objects.create_user("player"), pirate_name="May",
            chosen_pirate_queen=queen,
        )
        game = Game.objects.create(player=player, result="win", shots_fired=9, ships_sunk=5)
        PirateQueen.objects.filter(name="Anne Bonny").delete()
        extra = PirateQueen.objects.create(name="Local avatar", description="Local text")
        call_command("populate_pirate_queens", stdout=StringIO())
        output = StringIO()
        call_command("populate_pirate_queens", stdout=output)
        self.assertIn("Created 0, updated 0", output.getvalue())
        queen.refresh_from_db()
        self.assertEqual(queen.name, "Zheng Yi Sao")
        self.assertEqual(queen.description, PROFILES[queen.name]["description"])
        self.assertEqual(queen.image_url, "https://example.org/art.jpg")
        self.assertEqual(Game.objects.get(pk=game.pk).player.chosen_pirate_queen_id, queen.pk)
        self.assertEqual(PirateQueen.objects.get(pk=extra.pk).description, "Local text")
        self.assertEqual(PirateQueen.objects.count(), 9)

    def test_uncertainty_is_visible_in_the_text_and_dates(self):
        bonny = PirateQueen.objects.get(name="Anne Bonny")
        self.assertNotIn("1782", str(bonny) + bonny.description)
        self.assertIn("uncertain", bonny.description)
        legend = PirateQueen.objects.get(name="Jacquotte Delahaye")
        self.assertIn("Legend", str(legend))
        self.assertIn("disputed", str(PirateQueen.objects.get(name="Rachel Wall")))
        self.assertIn("legend", PirateQueen.objects.get(name="Jeanne de Clisson").description)


@override_settings(STATICFILES_STORAGE="django.contrib.staticfiles.storage.StaticFilesStorage")
class ProfilePageTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user("captain")
        self.client.force_login(self.user)

    def test_full_biographies_and_links_on_both_forms(self):
        for page in ("profile_create", "profile_edit"):
            if page == "profile_edit":
                UserProfile.objects.create(user=self.user, pirate_name="May")
            response = self.client.get(reverse(page))
            for queen in PirateQueen.objects.all():
                self.assertContains(response, escape(queen.description))
                for label, url in queen.sources:
                    self.assertContains(response, escape(label))
                    self.assertContains(response, escape(url))

    def test_create_edit_and_clear_avatar(self):
        choice = PirateQueen.objects.get(name="Jacquotte Delahaye")
        data = {"pirate_name": "May", "preferred_difficulty": "normal",
                "chosen_pirate_queen": choice.pk}
        response = self.client.post(reverse("profile_create"), data, follow=True)
        self.assertContains(response, choice.description)
        self.assertContains(response, choice.sources[0][1])
        edit = self.client.get(reverse("profile_edit"))
        self.assertContains(
            edit,
            f'<input type="radio" name="chosen_pirate_queen" value="{choice.pk}" checked>',
            html=True,
        )
        data["chosen_pirate_queen"] = ""
        response = self.client.post(reverse("profile_edit"), data, follow=True)
        self.assertRedirects(response, reverse("dashboard"))
        self.assertIsNone(UserProfile.objects.get(user=self.user).chosen_pirate_queen)
