/* One local save per browser, with independent battles and logbooks by queen. */
(() => {
    'use strict';

    const KEY = 'pirate-queens:campaigns:v1';
    const MAX_BYTES = 2 * 1024 * 1024;
    const limits = {easy: 48, normal: 40, hard: 32};
    const validLevel = level => typeof level === 'string' && Object.hasOwn(limits, level);
    const validDate = n => Number.isSafeInteger(n) && n >= 0 && n <= 8640000000000000;
    const fields = (value, names) => value !== null && typeof value === 'object'
        && !Array.isArray(value) && Object.keys(value).length === names.length
        && names.every(name => Object.hasOwn(value, name));

    function validResult(row) {
        if (!fields(row, ['won', 'seconds', 'fired', 'sunk', 'level', 'date'])) return false;
        const {won, seconds, fired, sunk, level, date} = row;
        if (!validLevel(level) || !validDate(date) || typeof won !== 'boolean'
            || !Number.isSafeInteger(seconds) || seconds < 0
            || !Number.isInteger(fired) || !Number.isInteger(sunk)) return false;
        return won ? sunk === 5 && fired >= 17 && fired <= limits[level]
            : fired === limits[level] && sunk >= 0 && sunk < 5;
    }

    function emptyData(ids) {
        return {
            version: 1,
            active: null,
            captains: Object.fromEntries(ids.map(id => [id, {
                level: 'normal', battle: null, results: [],
            }])),
        };
    }

    function parseImport(text, ids) {
        if (typeof text !== 'string' || text.length > MAX_BYTES ||
            new TextEncoder().encode(text).length > MAX_BYTES) {
            throw new Error('Choose a Pirate Queens save file of 2 MB or less.');
        }
        let file;
        try { file = JSON.parse(text); }
        catch { throw new Error('This file is not valid JSON. Choose a Pirate Queens save.'); }
        if (!fields(file, ['game', 'version', 'active', 'captains']) ||
            file.game !== 'pirate-queens' || file.version !== 1) {
            throw new Error('This file is not a supported Pirate Queens save.');
        }
        if (!fields(file.captains, ids) || !(file.active === null || ids.includes(file.active))) {
            throw new Error('The saved queens do not match this game.');
        }

        // Recreate every slot before allowing an import to replace anything.
        const data = emptyData(ids);
        data.active = file.active;
        for (const id of ids) {
            const slot = file.captains[id];
            if (!fields(slot, ['level', 'battle', 'results']) || !validLevel(slot.level) ||
                !Array.isArray(slot.results) || !slot.results.every(validResult)) {
                throw new Error('A saved logbook is incomplete or invalid.');
            }
            const battle = slot.battle === null ? null : window.NavalBattle.fromJSON(slot.battle);
            if (slot.battle !== null && (battle?.status !== 'playing' ||
                battle.initialShots !== limits[slot.level] ||
                (battle.shotsFired && !validDate(battle.gameStartTime)))) {
                throw new Error('A saved battle is incomplete or invalid.');
            }
            data.captains[id] = {level: slot.level, battle, results: slot.results};
        }
        return data;
    }

    // Older builds stored one player's history and board under separate keys.
    // Leave those keys intact and never copy any personal profile text.
    function migrate(storage, data, ids) {
        function read(key) {
            const text = storage.getItem(key);
            try { return JSON.parse(text); } catch { return null; }
        }
        const old = read('pirate-queens:pr3:1');
        const profile = validLevel(old?.level) && Array.isArray(old.results) ? old : null;
        const saved = read('pq:battle:2:preview:1') || (!profile && read('pq:battle:2:guest:guest'));
        const battle = window.NavalBattle.fromJSON(saved);
        const level = Object.keys(limits).find(key => limits[key] === battle?.initialShots);
        const underway = level && battle.status === 'playing' && battle.shotsFired &&
            validDate(battle.gameStartTime);
        if (!profile && !underway) return;
        const choice = String(profile?.queen);
        data.active = ids.includes(choice) ? choice : (ids.includes('1') ? '1' : ids[0]);
        data.captains[data.active] = {
            level: underway ? level : profile.level,
            battle: underway ? battle : null,
            results: profile ? profile.results.filter(validResult) : [],
        };
    }

    const encode = data => JSON.stringify({game: 'pirate-queens', ...data});

    function create(ids, storage) {
        let previous;
        let unreadable = false;
        const store = {
            data: emptyData(ids),
            warning: '',
            save() { return write(store.data, false); },
            exportJSON() { return encode(store.data); },
            parseImport(text) { return parseImport(text, ids); },
            restore(data) {
                // Recheck even if the caller changed the proposed save after previewing it.
                let checked;
                try { checked = parseImport(encode(data), ids); }
                catch { return false; }
                if (!write(checked, true)) return false;
                store.data = checked;
                return true;
            },
        };

        function write(data, replace) {
            try {
                const current = storage.getItem(KEY);
                if (!replace && current !== previous) {
                    store.warning = 'Another tab changed this save. Export this game or reload to use the latest progress.';
                    return false;
                }
                const text = encode(data);
                if (text.length > MAX_BYTES) {
                    store.warning = 'This logbook is too large to save. Keep this tab open.';
                    return false;
                }
                if (unreadable && current === previous) storage.setItem(KEY + ':unreadable', previous);
                storage.setItem(KEY, text);
                previous = text;
                unreadable = false;
                store.warning = '';
                return true;
            } catch {
                store.warning = 'Progress could not be saved in this browser. Export it before leaving.';
                return false;
            }
        }

        try {
            if (storage === undefined) storage = window.localStorage;
            previous = storage.getItem(KEY);
            if (previous === null) {
                migrate(storage, store.data, ids);
                if (store.data.active !== null) store.save();
            } else {
                try { store.data = parseImport(previous, ids); }
                catch {
                    unreadable = true;
                    store.warning = 'This browser’s save could not be read. You can import a backup.';
                }
            }
        } catch {
            store.warning = 'Browser storage is unavailable. Export progress before leaving.';
        }
        return store;
    }

    window.PirateSaves = {create, MAX_BYTES};
})();
