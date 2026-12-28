"""Shared context for the fleet, player and selected difficulty."""
from .models import PirateQueen, SHOT_LIMITS, UserProfile


def get_captain(request):
    """Reuse the profile and selected queen within a single page request."""
    user = getattr(request, "user", None)
    if not user or not user.is_authenticated:
        return None
    if not hasattr(request, "_sea_captain"):
        request._sea_captain = (
            UserProfile.objects.select_related("chosen_pirate_queen")
            .filter(user=user)
            .first()
        )
    return request._sea_captain


def difficulty_for(captain):
    if captain and captain.preferred_difficulty in SHOT_LIMITS:
        return captain.preferred_difficulty
    return "normal"


def sea_context(request):
    captain = get_captain(request)
    difficulty = difficulty_for(captain)
    return {
        "pirate_queens": PirateQueen.objects.order_by("name"),
        "captain": captain,
        "active_queen": captain.chosen_pirate_queen if captain else None,
        "difficulty": difficulty,
        "shot_limit": SHOT_LIMITS[difficulty],
    }
