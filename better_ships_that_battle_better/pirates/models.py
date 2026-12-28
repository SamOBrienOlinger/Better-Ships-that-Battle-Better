from typing import TYPE_CHECKING
from django.db import models
from django.contrib.auth.models import User
from django.utils import timezone
from .history_v1 import PROFILES
from .archive import ARCHIVE

SHOT_LIMITS = {"easy": 48, "normal": 40, "hard": 32}

if TYPE_CHECKING:
    from django.db.models.manager import RelatedManager
    from django.db.models.query import QuerySet
class PirateQueen(models.Model):
    """Historical figures and legends available as player avatars."""
    name = models.CharField(max_length=100)
    description = models.TextField()
    historical_period = models.CharField(max_length=100)
    region = models.CharField(max_length=100)
    image_url = models.URLField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    @property
    def archive_image(self):
        return ARCHIVE.get(self.name)

    @property
    def sources(self):
        return PROFILES.get(self.name, {}).get("sources", ())

    @property
    def initials(self):
        parts = self.name.partition(" (")[0].split()
        if len(parts) < 2:
            return self.name[:1].upper()
        return (parts[0][0] + parts[-1][0]).upper()

    def __str__(self) -> str:
        return f"{self.name} ({self.historical_period})"
    class Meta:
        ordering = ['name']
class UserProfile(models.Model):
    """Extended user profile for pirate captains"""
    user = models.OneToOneField(User, on_delete=models.CASCADE)
    pirate_name = models.CharField(max_length=100, help_text="Your captain name")
    chosen_pirate_queen = models.ForeignKey(
        PirateQueen, on_delete=models.SET_NULL, null=True, blank=True
    )
    bio = models.TextField(
        max_length=500, blank=True,
        help_text="Tell us about your pirate adventures"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    # Type hints for Django reverse relations
    if TYPE_CHECKING:
        game_set: 'RelatedManager[Game]'
    # Game preferences
    preferred_difficulty = models.CharField(
        max_length=20,
        choices=[
            (level, f"{level.title()} ({shots} shots)")
            for level, shots in SHOT_LIMITS.items()
        ],
        default='normal'
    )
    def __str__(self) -> str:
        # Django provides access to related model fields at runtime
        return f"Captain {self.pirate_name} ({self.user.username})"  # type: ignore[attr-defined]
    @property
    def total_games(self) -> int:
        # Django automatically creates reverse relationship managers at runtime
        return self.game_set.count()  # type: ignore[attr-defined]
    @property
    def wins(self) -> int:
        return self.game_set.filter(result='win').count()  # type: ignore[attr-defined]
    @property
    def losses(self) -> int:
        return self.game_set.filter(result='loss').count()  # type: ignore[attr-defined]
    @property
    def win_percentage(self) -> float:
        if self.total_games == 0:
            return 0
        return round((self.wins / self.total_games) * 100, 1)
class Game(models.Model):
    """Individual game records"""
    RESULT_CHOICES = [
        ('win', 'Victory'),
        ('loss', 'Defeat'),
    ]
    player = models.ForeignKey(UserProfile, on_delete=models.CASCADE)
    result = models.CharField(max_length=10, choices=RESULT_CHOICES)
    shots_fired = models.IntegerField()
    ships_sunk = models.IntegerField()
    total_ships = models.IntegerField(default=5)
    difficulty = models.CharField(max_length=20, default='normal')
    duration_seconds = models.IntegerField(null=True, blank=True)
    played_at = models.DateTimeField(default=timezone.now)
    def __str__(self) -> str:
        # Django provides get_*_display methods for choice fields and
        # related field access at runtime
        date_str = self.played_at.strftime('%Y-%m-%d')
        return (
            f"{self.player.pirate_name} - "
            f"{self.get_result_display()} ({date_str})"
        )  # type: ignore[attr-defined]
    class Meta:
        ordering = ['-played_at']
