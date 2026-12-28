"""Main application views for Better Ships that Battle Better"""
import json
from django.shortcuts import render, redirect
from django.contrib.auth import login, authenticate, logout
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.http import Http404, JsonResponse
from django.views.decorators.http import require_POST
from django.db.models import Avg
# Django app imports - these are valid at runtime
from pirates.auth_forms import CustomUserCreationForm, CustomAuthenticationForm  # type: ignore
from pirates.forms import UserProfileForm  # type: ignore
from pirates.context_processors import difficulty_for, get_captain
from pirates.models import Game, SHOT_LIMITS  # type: ignore
# Authentication Views
def register_view(request):
    """User registration"""
    if request.method == 'POST':
        form = CustomUserCreationForm(request.POST)
        if form.is_valid():
            user = form.save()
            username = form.cleaned_data.get('username')
            messages.success(
                request,
                f'Account created for {username}! Please create your pirate profile.'
            )
            login(request, user)
            return redirect('profile_create')
    else:
        form = CustomUserCreationForm()
    return render(request, 'registration/register.html', {'form': form})
def login_view(request):
    """Custom login view"""
    if request.method == 'POST':
        form = CustomAuthenticationForm(request, data=request.POST)
        if form.is_valid():
            username = form.cleaned_data.get('username')
            password = form.cleaned_data.get('password')
            user = authenticate(request, username=username, password=password)
            if user is not None:
                login(request, user)
                return redirect('dashboard')
        messages.error(request, 'Invalid username or password.')
    else:
        form = CustomAuthenticationForm()
    return render(request, 'registration/login.html', {'form': form})
def logout_view(request):
    """User logout"""
    logout(request)
    messages.success(request, 'You have been logged out successfully.')
    return redirect('home')
@login_required
def profile_create(request):
    """Create user profile"""
    if get_captain(request) is not None:
        return redirect('profile_edit')
    if request.method == 'POST':
        form = UserProfileForm(request.POST)
        if form.is_valid():
            profile = form.save(commit=False)
            profile.user = request.user
            profile.save()
            messages.success(request, f'Welcome aboard, Captain {profile.pirate_name}!')
            return redirect('dashboard')
    else:
        form = UserProfileForm()
    return render(request, 'pirates/profile_create.html', {
        'form': form,
    })
@login_required
def profile_edit(request):
    """Edit user profile"""
    profile = get_captain(request)
    if profile is None:
        raise Http404('Profile not found')
    if request.method == 'POST':
        form = UserProfileForm(request.POST, instance=profile)
        if form.is_valid():
            form.save()
            messages.success(request, 'Profile updated successfully!')
            return redirect('dashboard')
    else:
        form = UserProfileForm(instance=profile)
    return render(request, 'pirates/profile_edit.html', {
        'form': form,
        'profile': profile,
    })
@login_required
def dashboard(request):
    """User dashboard with stats and recent games"""
    profile = get_captain(request)
    if profile is None:
        return redirect('profile_create')
    games = Game.objects.filter(player=profile)
    recent_games = games.order_by('-played_at')[:5]
    # Calculate stats
    total_games = games.count()
    wins = games.filter(result='win').count()
    losses = games.filter(result='loss').count()
    win_rate = round((wins / total_games * 100) if total_games > 0 else 0)
    avg_shots = games.aggregate(avg=Avg('shots_fired'))['avg']
    avg_shots = round(avg_shots) if avg_shots else 0
    total_ships_sunk = sum(game.ships_sunk for game in games)
    stats = {
        'total_games': total_games,
        'wins': wins,
        'losses': losses,
        'win_rate': win_rate,
        'avg_shots': avg_shots,
        'total_ships_sunk': total_ships_sunk
    }
    return render(request, 'pirates/dashboard.html', {
        'profile': profile,
        'recent_games': recent_games,
        'stats': stats
    })
@login_required
def game_history(request):
    """Full game history"""
    profile = get_captain(request)
    if profile is None:
        return redirect('profile_create')
    games = Game.objects.filter(player=profile).order_by('-played_at')
    # Calculate stats
    total_games = games.count()
    wins = games.filter(result='win').count()
    losses = games.filter(result='loss').count()
    win_rate = round((wins / total_games * 100) if total_games > 0 else 0)
    stats = {
        'total_games': total_games,
        'wins': wins,
        'losses': losses,
        'win_rate': win_rate
    }
    return render(request, 'pirates/game_history.html', {
        'profile': profile,
        'games': games,
        'stats': stats
    })


@login_required
@require_POST
def save_game_result(request):
    """Record the difficulty played without changing the saved preference."""
    profile = get_captain(request)
    if profile is None:
        return JsonResponse({'success': False, 'error': 'Profile required'}, status=400)

    try:
        data = json.loads(request.body)
    except (ValueError, RecursionError):
        data = None
    if not isinstance(data, dict):
        return JsonResponse({'success': False, 'error': 'Expected a JSON object'}, status=400)

    difficulty = data.get('difficulty', difficulty_for(profile))
    if not isinstance(difficulty, str) or difficulty not in SHOT_LIMITS:
        return JsonResponse({'success': False, 'error': 'Invalid difficulty'}, status=400)

    result = data.get('result')
    shots = data.get('shots_fired')
    sunk = data.get('ships_sunk')
    seconds = data.get('duration_seconds')
    limit = SHOT_LIMITS[difficulty]
    # The five ships occupy 17 squares. Defeat occurs only on the last shot.
    if not (
        type(shots) is int and 17 <= shots <= limit
        and type(sunk) is int and 0 <= sunk <= 5
        and type(seconds) is int and 0 <= seconds <= 2_147_483_647
        and ((result == 'win' and sunk == 5)
             or (result == 'loss' and sunk < 5 and shots == limit))
    ):
        return JsonResponse({'success': False, 'error': 'Invalid battle result'}, status=400)

    Game.objects.create(
        player=profile, result=result, shots_fired=shots, ships_sunk=sunk,
        difficulty=difficulty, duration_seconds=seconds,
    )
    return JsonResponse({'success': True})


def home(request):
    """
    Serve the battleship game homepage with authentication
    """
    profile = get_captain(request)
    stats = None
    if profile is not None:
        games = Game.objects.filter(player=profile)
        total_games = games.count()
        wins = games.filter(result='win').count()
        losses = games.filter(result='loss').count()
        win_rate = round((wins / total_games * 100) if total_games > 0 else 0)
        stats = {
            'total_games': total_games,
            'wins': wins,
            'losses': losses,
            'win_rate': win_rate
        }
    return render(request, 'home.html', {'profile': profile, 'stats': stats})


def queens(request):
    """The public collection of historical and legendary profiles."""
    return render(request, 'queens.html')


def game(request):
    """Main game interface for both authenticated and guest users."""
    profile = get_captain(request)
    return render(request, 'game.html', {
        'profile': profile,
        'shots_available': SHOT_LIMITS[difficulty_for(profile)],
    })


def terminal_game(request):
    """
    Serve a simple terminal-style interface for the command line game
    """
    return render(request, 'terminal.html')
