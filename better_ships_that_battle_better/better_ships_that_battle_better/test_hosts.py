"""Regression checks for the two Pirate Queens deployments."""

import os
from runpy import run_path
from unittest.mock import patch

from django.test import TestCase, override_settings

from . import settings


@override_settings(STATICFILES_STORAGE="django.contrib.staticfiles.storage.StaticFilesStorage")
class HerokuHostTests(TestCase):
    def test_both_game_hosts_serve_the_homepage(self):
        for host in (
            "better-ships-battle-better.herokuapp.com",
            "pirate-queens-sea-battles-a92eba2c9a74.herokuapp.com",
        ):
            with self.subTest(host=host):
                response = self.client.get("/", HTTP_HOST=host, secure=True)
                self.assertContains(response, "Start battle")

    def test_other_heroku_apps_are_rejected(self):
        response = self.client.get("/", HTTP_HOST="unrelated.herokuapp.com", secure=True)
        self.assertEqual(response.status_code, 400)
        self.assertNotContains(response, "Traceback", status_code=400)

    def test_dynos_never_enable_debug(self):
        # Load the settings file again because the test runner overrides DEBUG.
        with patch.dict(os.environ, {"DYNO": "web.1", "DEV": "True"}):
            self.assertFalse(run_path(settings.__file__)["DEBUG"])
