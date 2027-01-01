'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
global.window = {};
require('../../docs/assets/js/battle.js');
require('../../docs/assets/js/saves.js');
const {NavalBattle, PirateSaves} = window;
const ids = ['3', '1', '8', '5', '4', '7', '6', '2'];
const win = {won: true, seconds: 67, fired: 25, sunk: 5, level: 'easy', date: Date.now()};
const loss = {won: false, seconds: 90, fired: 32, sunk: 3, level: 'hard', date: Date.now()};

function memory() {
    const items = new Map();
    return {
        items,
        getItem(key) { return items.get(key) ?? null; },
        setItem(key, text) { items.set(key, text); },
    };
}
function underway(shots = 40) {
    const battle = new NavalBattle(shots);
    for (const cell of battle.ships[4].cells) battle.fireShot(cell.row, cell.col);
    return battle;
}
function example(storage) {
    const store = PirateSaves.create(ids, storage);
    store.data.active = '3';
    store.data.captains['3'] = {level: 'normal', battle: underway(), results: [win]};
    store.data.captains['1'] = {level: 'hard', battle: underway(32), results: [loss]};
    return store;
}

test('new players have no selection and eight independent empty slots', () => {
    const storage = memory();
    const {data, warning} = PirateSaves.create(ids, storage);
    assert.equal(warning, '');
    assert.equal(data.active, null);
    assert.equal(storage.items.size, 0);
    assert.equal(new Set(Object.values(data.captains).map(c => c.results)).size, 8);
    for (const id of ids) {
        assert.deepEqual(data.captains[id], {level: 'normal', battle: null, results: []});
    }
});

test('switching queens and reopening preserves separate ships, difficulty and results', () => {
    const storage = memory();
    const store = example(storage);
    assert.ok(store.save());
    store.data.active = '1';
    const active = store.data.captains['1'].battle;
    const cell = active.ships[0].cells[0];
    active.fireShot(cell.row, cell.col);
    assert.ok(store.save());
    const reopened = PirateSaves.create(ids, storage);
    assert.deepEqual(reopened.data, store.data);
    assert.equal(reopened.data.captains['3'].battle.shotsRemaining, 38);
    const resumed = reopened.data.captains['1'].battle;
    assert.equal(resumed.shotsRemaining, 29);
    assert.equal(resumed.shipsSunk, 1);
    assert.equal(resumed.fireShot(cell.row, cell.col), null);
    assert.equal(resumed.shotsRemaining, 29);
});

test('backup parsing is nondestructive, restore is explicit and persists across browsers', () => {
    const original = example(memory());
    const storage = memory();
    const other = PirateSaves.create(ids, storage);
    const candidate = other.parseImport(original.exportJSON());
    assert.equal(other.data.active, null);
    assert.equal(storage.items.size, 0);
    assert.deepEqual(candidate, original.data);
    assert.ok(other.restore(candidate));
    candidate.captains['1'].results.pop();
    assert.deepEqual(other.data, original.data);
    assert.deepEqual(PirateSaves.create(ids, storage).data, original.data);
});

test('invalid backups, even in an inactive slot, never replace current play', () => {
    const storage = memory();
    const store = example(storage);
    store.save();
    const original = store.exportJSON();
    for (const bad of ['{', 'null', '[]', '{}', original + ' '.repeat(PirateSaves.MAX_BYTES)]) {
        assert.throws(() => store.parseImport(bad));
    }
    for (const change of [
        file => file.game = 'another-game',
        file => file.version = 2,
        file => file.active = '__proto__',
        file => delete file.captains['8'],
        file => file.captains.bad = {},
        (_, slot) => slot.level = 'constructor',
        (_, slot) => slot.level = 'normal',
        (_, slot) => slot.battle.grid[0][0].hit = !slot.battle.grid[0][0].hit,
        (_, slot) => slot.battle.shotsRemaining++,
        (_, slot) => slot.battle.gameStartTime = -1,
        (_, slot) => slot.results[0].date = 'December',
        (_, slot) => slot.results[0].sunk = 5,
        (_, slot) => slot.results[0].won = 'true',
        (_, slot) => slot.results[0].fired = 31,
        (_, slot) => slot.results[0].seconds = -5,
        (_, slot) => slot.results[0].notes = '<div>unexpected</div>',
        file => file.captains['3'].results[0].fired = 16,
    ]) {
        const file = JSON.parse(original);
        change(file, file.captains['1']);
        assert.throws(() => store.parseImport(JSON.stringify(file)), change.toString());
    }
    const changed = store.parseImport(original);
    changed.captains['3'].level = 'hard';
    assert.equal(store.restore(changed), false);
    assert.equal(store.exportJSON(), original);
    assert.deepEqual(PirateSaves.create(ids, storage).data, store.data);
});

test('blocked storage permits in-memory play and file export', () => {
    Object.defineProperty(window, 'localStorage', {
        configurable: true, get() { throw new Error('Blocked'); },
    });
    try {
        const store = example();
        assert.ok(store.warning);
        assert.equal(store.save(), false);
        assert.deepEqual(store.parseImport(store.exportJSON()), store.data);
    } finally { delete window.localStorage; }
});

test('a failed restore retains memory and disk until storage recovers', () => {
    const storage = memory();
    const store = example(storage);
    store.save();
    const original = store.exportJSON();
    const set = storage.setItem;
    storage.setItem = () => { throw new Error('Quota'); };
    const incoming = PirateSaves.create(ids, memory()).data;
    assert.equal(store.restore(incoming), false);
    assert.ok(store.warning);
    assert.equal(store.exportJSON(), original);
    assert.deepEqual(PirateSaves.create(ids, storage).data, store.data);
    storage.setItem = set;
    assert.ok(store.restore(incoming));
    assert.equal(store.warning, '');
});

test('corrupt local data is recoverable and a stale tab cannot overwrite a later save', () => {
    const storage = memory();
    example(storage).save();
    const [key] = storage.items.keys();
    storage.setItem(key, '{invalid');
    const first = PirateSaves.create(ids, storage);
    assert.ok(first.warning);
    assert.equal(first.data.active, null);
    first.data.active = '5';
    assert.ok(first.save());
    assert.equal(first.warning, '');
    assert.ok([...storage.items.values()].includes('{invalid'));
    const tab = PirateSaves.create(ids, storage);
    first.data.active = '3';
    first.save();
    assert.equal(tab.save(), false);
    assert.ok(tab.warning);
    assert.equal(PirateSaves.create(ids, storage).data.active, '3');
    assert.ok(tab.restore(tab.parseImport(tab.exportJSON())));
    assert.equal(PirateSaves.create(ids, storage).data.active, '5');
});

test('the preview board sets difficulty, keeping earlier results without profile text', () => {
    const storage = memory();
    const battle = underway(32);
    storage.setItem('pirate-queens:pr3:1', JSON.stringify({
        name: 'Private name', queen: '5', results: [win, loss], level: 'easy',
    }));
    storage.setItem('pq:battle:2:preview:1', JSON.stringify(battle));
    const migrated = PirateSaves.create(ids, storage);
    assert.equal(migrated.data.active, '5');
    assert.deepEqual(migrated.data.captains['5'], {level: 'hard', results: [win, loss], battle});
    assert.ok(!migrated.exportJSON().includes('Private name'));
    assert.deepEqual(PirateSaves.create(ids, storage).data, migrated.data);
});

test('unnamed guest board migrates once to Grace and never comes back after completion', () => {
    const storage = memory();
    const battle = underway();
    storage.setItem('pq:battle:2:guest:guest', JSON.stringify(battle));
    const store = PirateSaves.create(ids, storage);
    assert.equal(store.data.active, '1');
    assert.deepEqual(store.data.captains['1'].battle, battle);
    store.data.captains['1'].battle = null;
    assert.ok(store.save());
    assert.equal(PirateSaves.create(ids, storage).data.captains['1'].battle, null);
});
