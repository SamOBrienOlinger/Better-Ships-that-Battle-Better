/* Fleet placement, firing and resumable state. No browser storage or rendering. */
(() => {
    'use strict';

    const SIZE = 8;
    const FLEET = [
        ['Galleon', 5], ['Frigate', 4], ['Brig', 3],
        ['Schooner', 3], ['Sloop', 2],
    ];
    const validShots = n => Number.isInteger(n) && n > 0 && n <= SIZE * SIZE;
    const onBoard = n => Number.isInteger(n) && n >= 0 && n < SIZE;
    const hasLength = (a, n) => Array.isArray(a) && a.length === n;

    function emptyGrid() {
        return Array.from({length: SIZE}, () => Array.from({length: SIZE},
            () => ({hasShip: false, hit: false, shipId: null})));
    }

    // Enumerate legal starts in both directions. Random retries could silently
    // skip a ship, making a five-ship victory impossible.
    function placements(grid, length) {
        const choices = [];
        for (const [dr, dc] of [[0, 1], [1, 0]]) {
            for (let r = 0; r + dr * (length - 1) < SIZE; r++) {
                for (let c = 0; c + dc * (length - 1) < SIZE; c++) {
                    const cells = Array.from({length}, (_, i) => ({
                        row: r + i * dr, col: c + i * dc,
                    }));
                    if (cells.every(({row, col}) => !grid[row][col].hasShip)) {
                        choices.push(cells);
                    }
                }
            }
        }
        return choices;
    }

    function placeFleet(grid, savedShips) {
        const ships = [];
        for (const [id, [name, length]] of FLEET.entries()) {
            const choices = placements(grid, length);
            let cells;
            if (savedShips) {
                const ship = savedShips[id];
                if (ship?.id !== id || ship.name !== name || !hasLength(ship.cells, length)) {
                    return null;
                }
                cells = choices.find(line => line.every(({row, col}, i) =>
                    row === ship.cells[i]?.row && col === ship.cells[i]?.col));
                if (!cells) return null;
            } else {
                cells = choices[Math.floor(Math.random() * choices.length)];
            }
            for (const {row, col} of cells) {
                grid[row][col].hasShip = true;
                grid[row][col].shipId = id;
            }
            ships.push({id, name, cells, hits: 0, sunk: false});
        }
        return ships;
    }

    function outcome(game) {
        if (game.shipsSunk === FLEET.length) return 'won';
        return game.shotsRemaining === 0 ? 'lost' : 'playing';
    }

    window.NavalBattle = class NavalBattle {
        constructor(shots = 40) {
            if (!validShots(shots)) throw new RangeError('Expected 1 to 64 shots');
            this.initialShots = this.shotsRemaining = shots;
            this.shotsFired = this.shipsSunk = 0;
            this.gameStartTime = null;
            this.status = 'playing';
            this.grid = emptyGrid();
            this.ships = placeFleet(this.grid);
        }

        fireShot(row, col) {
            if (this.status !== 'playing' || !onBoard(row) || !onBoard(col)) return null;
            const cell = this.grid[row][col];
            if (cell.hit) return null;
            if (this.gameStartTime === null) this.gameStartTime = Date.now();
            cell.hit = true;
            this.shotsFired++;
            this.shotsRemaining--;
            const ship = cell.hasShip ? this.ships[cell.shipId] : null;
            if (ship) {
                ship.hits++;
                ship.sunk = ship.hits === ship.cells.length;
                if (ship.sunk) this.shipsSunk++;
            }
            this.status = outcome(this);
            return {hit: cell.hasShip, shipId: cell.shipId, sunk: ship?.sunk ?? false};
        }

        // Rebuild the board from verified positions, then derive counters from
        // marked squares. An inconsistent save never replaces a playable game.
        static fromJSON(saved) {
            if (!validShots(saved?.initialShots) || !hasLength(saved.grid, SIZE) ||
                !hasLength(saved.ships, FLEET.length)) return null;

            const game = Object.create(NavalBattle.prototype);
            game.initialShots = saved.initialShots;
            game.grid = emptyGrid();
            game.ships = placeFleet(game.grid, saved.ships);
            if (!game.ships) return null;

            game.shotsFired = 0;
            for (let r = 0; r < SIZE; r++) {
                if (!hasLength(saved.grid[r], SIZE)) return null;
                for (let c = 0; c < SIZE; c++) {
                    const cell = game.grid[r][c];
                    const old = saved.grid[r][c];
                    if (typeof old?.hit !== 'boolean' || old.hasShip !== cell.hasShip ||
                        old.shipId !== cell.shipId) return null;
                    if (old.hit) {
                        cell.hit = true;
                        game.shotsFired++;
                        if (cell.hasShip) game.ships[cell.shipId].hits++;
                    }
                }
            }

            game.shipsSunk = 0;
            for (const ship of game.ships) {
                ship.sunk = ship.hits === ship.cells.length;
                const old = saved.ships[ship.id];
                if (old.hits !== ship.hits || old.sunk !== ship.sunk) return null;
                if (ship.sunk) game.shipsSunk++;
            }
            game.shotsRemaining = game.initialShots - game.shotsFired;
            game.status = outcome(game);
            if (game.shotsRemaining < 0 || game.shotsRemaining !== saved.shotsRemaining ||
                game.shotsFired !== saved.shotsFired || game.shipsSunk !== saved.shipsSunk ||
                game.status !== saved.status) return null;

            const start = saved.gameStartTime;
            if (game.shotsFired === 0 ? start !== null : !Number.isSafeInteger(start) || start < 0) {
                return null;
            }
            game.gameStartTime = start;
            return game;
        }
    };
})();
