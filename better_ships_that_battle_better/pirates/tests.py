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


class BattleResultTests(TestCase):
    def setUp(self):
        self.player = UserProfile.objects.create(
            user=User.objects.create_user("test-captain"),
            pirate_name="Captain May", preferred_difficulty="normal",
        )
        self.client.force_login(self.player.user)
        self.url = reverse("save_game_result")
        self.victory = {
            "result": "win", "shots_fired": 17, "ships_sunk": 5, "duration_seconds": 0,
        }

    def test_round_difficulty_overrides_preference_only_for_that_game(self):
        for level, limit in (("easy", 48), ("normal", 40), ("hard", 32)):
            with self.subTest(difficulty=level):
                payload = {
                    "difficulty": level, "result": "loss", "shots_fired": limit,
                    "ships_sunk": 2, "duration_seconds": 71,
                }
                response = self.client.post(self.url, payload, content_type="application/json")
                self.assertEqual(response.status_code, 200)
                self.assertTrue(response.json()["success"])
                game = Game.objects.get(player=self.player, difficulty=level)
                for field, value in payload.items():
                    self.assertEqual(getattr(game, field), value)
        self.player.refresh_from_db()
        self.assertEqual(self.player.preferred_difficulty, "normal")
        self.assertEqual(Game.objects.count(), 3)

    def test_missing_difficulty_uses_profile_and_keeps_zero_duration(self):
        self.player.preferred_difficulty = "hard"
        self.player.save()
        response = self.client.post(self.url, self.victory, content_type="application/json")
        self.assertEqual(response.status_code, 200)
        saved = Game.objects.get()
        self.assertEqual(saved.difficulty, "hard")
        for field, value in self.victory.items():
            self.assertEqual(getattr(saved, field), value)

    def test_rejects_invalid_payloads_without_storing_results(self):
        invalid = [
            {"difficulty": "expert"}, {"difficulty": []}, {"difficulty": None},
            {"result": "draw"}, {"shots_fired": 16}, {"shots_fired": "20"},
            {"difficulty": "hard", "shots_fired": 33},
            {"ships_sunk": -1}, {"ships_sunk": 6}, {"ships_sunk": 4},
            {"result": "loss", "shots_fired": 40}, {"result": "loss", "ships_sunk": 2},
            {"duration_seconds": -1}, {"duration_seconds": True},
            {"duration_seconds": 1.5}, {"duration_seconds": 2**31},
        ]
        for payload in ["{", [], {}, *(self.victory | fields for fields in invalid)]:
            with self.subTest(payload=payload):
                response = self.client.post(self.url, payload, content_type="application/json")
                self.assertEqual(response.status_code, 400)
                self.assertFalse(response.json()["success"])
        self.assertFalse(Game.objects.exists())

    def test_only_authenticated_captains_can_post(self):
        self.assertEqual(self.client.get(self.url).status_code, 405)
        self.client.force_login(User.objects.create_user("unregistered-captain"))
        self.assertEqual(
            self.client.post(self.url, self.victory, content_type="application/json").status_code,
            400,
        )
        self.client.logout()
        self.assertEqual(
            self.client.post(self.url, self.victory, content_type="application/json").status_code,
            302,
        )
        self.assertFalse(Game.objects.exists())

    def test_csrf_header_required(self):
        from django.middleware.csrf import get_token
        from django.test import Client, RequestFactory

        browser = Client(enforce_csrf_checks=True)
        browser.force_login(self.player.user)
        req = RequestFactory().get(reverse("game"))
        token = get_token(req)
        browser.cookies["csrftoken"] = req.META["CSRF_COOKIE"]
        denied = browser.post(self.url, self.victory, content_type="application/json")
        self.assertEqual(denied.status_code, 403)
        self.assertFalse(Game.objects.exists())
        accepted = browser.post(
            self.url, self.victory, content_type="application/json", HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(accepted.status_code, 200)
        self.assertEqual(Game.objects.count(), 1)


@override_settings(STATICFILES_STORAGE="django.contrib.staticfiles.storage.StaticFilesStorage")
class NavigationTests(TestCase):
    def test_guest_home_links_to_battle_and_public_collection(self):
        home = self.client.get(reverse("home"))
        self.assertContains(home, 'data-bio="', count=4)
        for page in ("queens", "game", "login", "register"):
            self.assertContains(home, f'href="{reverse(page)}"')
        collection = self.client.get(reverse("queens"))
        self.assertContains(collection, 'data-bio="', count=8)
        self.assertContains(collection, 'class="legend">Legend')
        for queen in PirateQueen.objects.order_by("name"):
            self.assertContains(collection, f'data-bio="{queen.pk}"')
            self.assertContains(collection, f'data-story="{queen.pk}"')
            self.assertContains(collection, escape(queen.description))

    def test_guest_battle_has_normal_limit_and_no_save_endpoint(self):
        battle = self.client.get(reverse("game"))
        self.assertContains(battle, 'data-mode="guest"')
        self.assertContains(battle, 'data-level="normal"')
        self.assertContains(battle, 'data-limit="40"')
        self.assertNotContains(battle, reverse("save_game_result"))

    def test_profile_creation_unlocks_member_battle(self):
        self.client.force_login(User.objects.create_user("new-player"))
        home = self.client.get(reverse("home"))
        self.assertContains(home, f'href="{reverse("profile_create")}"')
        queen = PirateQueen.objects.get(name="Mary Read")
        profile = self.client.post(reverse("profile_create"), {
            "pirate_name": "Tide", "preferred_difficulty": "hard",
            "chosen_pirate_queen": queen.pk,
        })
        self.assertRedirects(profile, reverse("dashboard"))
        battle = self.client.get(reverse("game"))
        self.assertContains(battle, 'data-mode="member"')
        self.assertContains(battle, f'data-queen="{queen.pk}"')
        self.assertContains(battle, 'data-level="hard"')
        self.assertContains(battle, 'data-limit="32"')
        self.assertContains(battle, f'data-save="{reverse("save_game_result")}"')
        self.assertContains(battle, 'name="csrfmiddlewaretoken"')

    def test_logbook_links_to_profile_and_saved_history(self):
        user = User.objects.create_user("returning-player")
        self.client.force_login(user)
        captain = UserProfile.objects.create(user=user, pirate_name="Tide")
        Game.objects.create(player=captain, result="win", difficulty="easy",
                            shots_fired=41, ships_sunk=5, duration_seconds=86)
        logbook = self.client.get(reverse("dashboard"))
        for page in ("profile_edit", "game_history", "game"):
            self.assertContains(logbook, f'href="{reverse(page)}"')
        history = self.client.get(reverse("game_history"))
        for text in ("Victory", "Easy", "41 shots", "5/5 sunk", "86 s"):
            self.assertContains(history, text)


@override_settings(STATICFILES_STORAGE="django.contrib.staticfiles.storage.StaticFilesStorage")
class HistoricalImageTests(TestCase):
    def test_archive_has_one_local_image_and_source_per_biography(self):
        from django.contrib.staticfiles.finders import find
        from django.templatetags.static import static
        from .archive import ARCHIVE

        self.assertEqual(set(ARCHIVE), set(PROFILES))
        response = self.client.get(reverse("queens"))
        self.assertContains(response, 'data-enlarge', count=8)
        for queen in PirateQueen.objects.all():
            item = queen.archive_image
            with self.subTest(name=queen.name):
                self.assertTrue(find(item.file))
                self.assertContains(response, static(item.file))
                self.assertContains(response, escape(item.caption))
                self.assertContains(response, escape(item.alt))
                self.assertContains(response, escape(item.url))
                self.assertTrue(item.url.startswith("https://"))

    def test_logbook_retains_avatar_and_separate_historical_image(self):
        captain = User.objects.create_user("reader")
        self.client.force_login(captain)
        queen = PirateQueen.objects.get(name="Rachel Wall")
        queen.image_url = "https://example.org/captain.jpg"
        queen.save()
        UserProfile.objects.create(user=captain, pirate_name="May", chosen_pirate_queen=queen)
        page = self.client.get(reverse("dashboard"))
        self.assertContains(page, queen.image_url)
        self.assertContains(page, queen.archive_image.file, count=2)
        self.assertContains(page, "Boston broadside")

    def test_chart_includes_keyboard_instructions_and_visual_layer(self):
        response = self.client.get(reverse("game"))
        self.assertContains(response, 'js/sea.js')
        self.assertContains(response, '<canvas', count=1)
        self.assertContains(response, 'Your first hit reveals the entire ship')
        self.assertContains(response, 'arrow keys')
