# Pirate Queens · Browser edition

The complete playable site is in [docs](docs/index.html). It uses relative paths and local artwork and fonts. It has no application server, sign-in or database. The older Django application remains outside this directory and is not required for this edition.

## Run locally

From the repository root, serve the site with `python3 -m http.server 8000 --directory docs` or any static server. Open [the local game](http://localhost:8000/). Use `node --test tests/static/*.test.cjs` to test fleet placement, sinking effects, saved progress, migration and file validation.

## Save and resume

Choose a queen and fire a shot. The game saves each chart after every shot and keeps the selected difficulty, results and achievements separate for each queen. Switch captains on **The Queens** screen and return with **Resume**. The home screen also remembers the last captain.

The browser stores one set of eight logbooks per site and browser profile. People using the same profile share these saves. Private browsing, clearing site data or device storage pressure can remove local progress. There is no automatic cloud sync. When storage is unavailable or another tab has updated the same save, the game warns the player and allows a local export.

Use **Game saves** to export a JSON file before changing devices, browsers or site addresses. Importing validates the entire file and asks before replacing all eight local saves. Exporting again before confirming keeps a copy of the current progress. Game files stay on the device. They include ship positions and statistics, so avoid sharing an active puzzle with another player.

On first use at the same site address, the game can read the previous preview’s single local battle and history. It assigns them to the last selected queen, with Grace O’Malley as the fallback for an unassigned guest. It leaves the old keys alone and skips names and personal biography text. Previous server-side account records are separate.

## Hosting

For a public release, the static source folder for GitHub Pages is `/docs`. Keep the hosting address stable to preserve local progress. A move from the private preview to a new address needs a save export and import. The game uses no external services during play. Links to the historical sources open separately.

The tavern scene, artwork and battle mechanics come from this repository. The portrait gallery uses artistic interpretations. For the historical records, caveats and image credits, see the in-game biographies and [source notes](docs/pirate-queens.md).
