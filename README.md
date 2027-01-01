# Better Ships That Battle Better

**[Account-free Pirate Queens](ACCOUNT-FREE.md)** runs entirely in the browser. The [static edition](docs/index.html) has eight independent saves and a portable backup. The Heroku link and Django instructions below describe the older edition.

**Live website:** https://pirate-queens-sea-battles-a92eba2c9a74.herokuapp.com/

A pirate-themed Django naval-combat project with player accounts and game-history features.

**Python · Django**

[Getting started](#getting-started) · [Data model](#entity-relationship-diagram) · [Repository guide](#repository-guide) · [Checks](#checks-and-review) · [Credits](#credits-and-reuse)

## What you can explore

- Player registration and [eight profiles from history and legend](docs/pirate-queens.md).
- An 8 × 8 sea battle with an interactive chart and a fictional fleet of five sailing vessels.
- A captain’s logbook with results and statistics for signed-in players.

### Playing a battle

Choose **Start battle** to play as a guest. Tap or click any unmarked square to fire. With a keyboard, Tab to the chart, move with the arrow keys and press Enter or Space. The first hit reveals a ship. Aim at the gold outlines on its hull. Flames and crosses mark damage. A splash and a pale dot show a miss. When the last section is hit, the ship sinks bow first, leaving a faint wreck marked by gold diamonds. The chart skips the animation when the device requests reduced motion.

The ships occupy 17 squares in total. Easy allows 48 shots, Normal 40 and Hard 32. Changing the difficulty during a battle asks for confirmation before replacing the board. The browser stores unfinished games separately for guests and each signed-in player. The game sends completed results to a player’s logbook when they have a profile. These are self-reported scores for casual play.

The fleet and battles are fictional. The biographies link to evidence about each woman.

> **Project notes:** The Django project is nested in better_ships_that_battle_better/. Historical Heroku links in the project record describe earlier deployments and are not a service-availability guarantee.

## Entity relationship diagram

A player profile belongs to one user and can select a pirate queen. Each saved game belongs to one profile and records the outcome, shots fired and ships sunk. [Django models](better_ships_that_battle_better/pirates/models.py)

[![A user can have one player profile. A profile can select a pirate queen and record multiple game results.](docs/diagrams/naval-battle-accounts-and-saved-games.svg)](docs/diagrams/naval-battle-accounts-and-saved-games.svg)

## Getting started

Requires Git, Python, pip and a virtual environment. The repository records `3.11` in [.python-version](.python-version). Dependency pins in older projects may need a compatible Python environment; this README does not upgrade them.

```bash
git clone https://github.com/SamOBrienOlinger/Better-Ships-that-Battle-Better.git
cd Better-Ships-that-Battle-Better
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

On Windows, activate the environment with `.venv\Scripts\Activate.ps1` instead.

After resolving the project notes and configuring the local environment, use:

```bash
cd better_ships_that_battle_better
python manage.py check
python manage.py migrate
python manage.py runserver
```

Open [localhost:8000](http://localhost:8000). Stop the server with **Ctrl+C**. Use `python manage.py createsuperuser` in the same project directory if you need access to Django admin.

## Configuration

Settings are defined in [better_ships_that_battle_better/better_ships_that_battle_better/settings.py](better_ships_that_battle_better/better_ships_that_battle_better/settings.py). Set the values used by your chosen local configuration before running Django. A `.env` file is only read when the project explicitly loads it; most of these projects read the process environment or an optional `env.py`.

| Variable | Purpose |
| --- | --- |
| `DEV` | Development-mode switch. Inspect whether the settings test its presence or its value. |
| `SECRET_KEY` | Django signing key. Use a locally generated value and keep it out of Git. |

Use a disposable development database for migrations and tests. Keep service credentials and local configuration out of commits.

## Repository guide

| Path | Purpose |
| --- | --- |
| [requirements.txt](requirements.txt) | Python dependency versions |
| [better_ships_that_battle_better/manage.py](better_ships_that_battle_better/manage.py) | Django management commands |
| [better_ships_that_battle_better/better_ships_that_battle_better/settings.py](better_ships_that_battle_better/better_ships_that_battle_better/settings.py) | Django configuration |
| [assets/](assets/) | Project styles, scripts, data and imagery |

## Pirate Queens

[Read the biographies and their sources](docs/pirate-queens.md). Players can also open the sources on the profile form and dashboard.

Run `python manage.py migrate` to apply the profile review to a new or existing database. Migration 0003 updates the eight built-in entries by name, including the former “Zheng Yi Sao (Shi Xianggu)” label. It preserves player selections, game records and custom artwork. The eight built-in entries use local illustrations in place of unverified default image links. Other entries without artwork display initials. Migration 0004 updates the labels for the difficulty choices and preserves the existing preference values. Rolling back leaves the revised text in place.

To restore missing entries or refresh the managed text later, run `python manage.py populate_pirate_queens`. This replaces descriptions, periods and regions for the built-in names. Other profiles are left alone. Keep [the first edition](better_ships_that_battle_better/pirates/history_v1.py) stable for existing migrations. Future revisions should use a new edition and migration.

## Checks and review

From the directory containing `manage.py`, run `python manage.py check` and `python manage.py test --top-level-directory .` against an isolated development database. The explicit discovery root distinguishes the two directories that share the project name.

From the repository root, run `node --test tests/battle.test.cjs tests/sea.test.cjs` with Node.js 18 or later to check placement, scoring, end conditions and restored games.

See [the username validation guide](USERNAME_VALIDATION_GUIDE.md).

Generate fresh results from the revision you are working on; historical test reports describe earlier runs.

## Deployment

Hosting entry points are recorded in [Procfile](Procfile). Configure the runtime, database, allowed origins and static/media handling for the chosen host. Historical deployment records may describe services that are no longer available.

## Credits and reuse

The home page frames the tavern scene from the [original poster](assets/images/landingpage_draft1.1.png) using CSS. The ocean backdrop, chart water and eight gallery portraits are AI-generated illustrations. The biographies instead show [historical illustrations and documents](docs/pirate-queens.md#images-in-the-biographies). The portraits are artistic interpretations and should not be used as evidence of anyone’s appearance. The local [Cinzel](assets/fonts/cinzel-OFL.txt) and [DM Sans](assets/fonts/dm-sans-OFL.txt) fonts include their SIL Open Font Licences.

Design decisions, original feature notes, historical testing evidence and detailed acknowledgements remain available in the preserved project record:

- [README.md · original project record](https://github.com/SamOBrienOlinger/Better-Ships-that-Battle-Better/blob/5b5ad22513fd39e54b2692cc5e41bb4a5753bbea/README.md)

Learning resources and starter material: [Code Institute](https://codeinstitute.net/).

No repository-level licence file is present in this snapshot. This README does not grant additional reuse permissions. Check with the relevant rights holders before reusing code, written content or assets.

## Support

Repository maintained in [Sam O’Brien-Olinger’s GitHub account](https://github.com/SamOBrienOlinger). For a problem or suggested improvement, [open an issue](https://github.com/SamOBrienOlinger/Better-Ships-that-Battle-Better/issues) with the affected page or command, steps to reproduce, and expected behaviour.

[Back to top](#better-ships-that-battle-better)
