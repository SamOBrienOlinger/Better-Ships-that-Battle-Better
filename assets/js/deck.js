/* Shared game and account interactions on Django and the private preview. */
(() => {
    'use strict';
    const $ = (selector, root = document) => root.querySelector(selector);
    const all = (selector, root = document) => [...root.querySelectorAll(selector)];
    const node = (tag, text) => {
        const element = document.createElement(tag);
        if (text !== undefined) element.textContent = text;
        return element;
    };
    const meta = document.body.dataset;
    const preview = meta.mode === 'preview';
    const limits = {easy:48, normal:40, hard:32};
    const levels = Object.keys(limits);
    const stories = all('template[data-story]');
    const form = $('#profile-form');
    const arena = $('#arena');
    const storageKey = 'pirate-queens:pr3:1';
    const voyageKey = 'pq:battle:2:' + meta.mode + ':' + meta.player;
    function load(key) {
        try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
    }
    function store(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); }
        catch { $('.foot').textContent = 'Storage unavailable. Progress lasts for this visit.'; }
    }
    const saved = preview && load(storageKey);
    const profile = saved && levels.includes(saved.level) && Array.isArray(saved.results)
        ? saved : {name: $('[data-captain]')?.textContent || 'Skipper', bio:'', queen:meta.queen, level:meta.level, results:[]};
    const activeStory = id => stories.find(t => t.dataset.story === String(id));
    const guide = $('#guide');
    const reader = $('#reader');
    const readArea = $('#reading');
    let index = 0;
    function readStory(n) {
        index = (n + stories.length) % stories.length;
        readArea.replaceChildren(stories[index].content.cloneNode(true));
        $('#position').textContent = (index + 1) + ' / ' + stories.length;
        if (!reader.open) reader.showModal();
        reader.scrollTop = 0;
    }
    function choose(id) {
        reader.close();
        if (form && (!preview || currentPage() === 'profile')) {
            form.elements.chosen_pirate_queen.value = id;
            $('input[name=chosen_pirate_queen]:checked',form)?.focus();
        } else if (preview) {
            profile.queen = id;
            store(storageKey,profile);
            renderProfile();
            location.hash = 'logbook';
        } else {
            const url = new URL($('.identity').href);
            url.searchParams.set('queen',id);
            location.assign(url.href);
        }
    }
    document.addEventListener('click', event => {
        const target = event.target.closest('button,a,dialog');
        if (!target) return;
        const data = target.dataset;
        if (preview && target.matches('.skip')) {
            event.preventDefault();
            $('#main').focus();
            return;
        }
        if ('help' in data) guide.showModal();
        if (arena && target.closest('#guide') && target.matches('a') && (!preview || currentPage() === 'battle')) {
            event.preventDefault();
            if (game.status !== 'playing') newGame(level.value);
        }
        if ('close' in data) target.closest('dialog').close();
        if ('bio' in data) readStory(stories.indexOf(activeStory(data.bio)));
        if ('step' in data) readStory(index + Number(data.step));
        if ('choose' in data) choose(data.choose);
        if (target.tagName === 'DIALOG' && event.target === target) {
            const bounds = target.getBoundingClientRect();
            if (event.clientX < bounds.left || event.clientX > bounds.right ||
                event.clientY < bounds.top || event.clientY > bounds.bottom) target.close();
        }
    });
    reader.addEventListener('keydown', e => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') readStory(index + (e.key === 'ArrowLeft' ? -1 : 1));
    });
    reader.addEventListener('close', () => readArea.replaceChildren());
    function renderProfile() {
        const bio = activeStory(profile.queen)?.content;
        for (const n of all('[data-active-art]')) {
            n.replaceChildren(bio ? $('.portrait',bio).cloneNode(true) : node('strong',profile.name[0] || '•'));
        }
        for (const n of all('[data-captain]')) n.textContent = profile.name;
        $('[data-player-bio]').textContent = profile.bio;
        const panel = $('#selected-story');
        panel.replaceChildren();
        if (bio) {
            panel.append(node('h3', $('h2',bio).textContent));
            for (const part of all('.period,.story,.sources',bio)) panel.append(part.cloneNode(true));
        }
    }
    function fillProfile() {
        form.elements.pirate_name.value = profile.name;
        form.elements.bio.value = profile.bio;
        form.elements.chosen_pirate_queen.value = profile.queen;
        form.elements.preferred_difficulty.value = profile.level;
    }
    function renderLog() {
        const games = profile.results;
        const total = games.length;
        const wins = games.filter(g=>g.won).length;
        const stats = {total, wins, losses:total-wins, rate:(total ? Math.round(wins*100/total) : 0)+'%'};
        stats.sunk = games.reduce((sum,g) => sum + g.sunk, 0);
        stats.avg = total ? Math.round(games.reduce((sum,g) => sum + g.fired, 0) / total) : 0;
        all('[data-stat]').forEach(n => n.textContent = stats[n.dataset.stat]);
        if (!total) return;
        const rows = $('#rows');
        rows.replaceChildren();
        for (const g of games) {
            const line = node('div');
            line.className = 'record';
            const details = [
                [g.won ? 'Victory' : 'Defeat',new Date(g.date).toLocaleDateString('en-IE')],
                [g.level[0].toUpperCase()+g.level.slice(1),g.fired+' shots'],
                [g.sunk+'/5 sunk',(g.seconds || 0)+' s']
            ];
            for (const [label,sub] of details) {
                const cell = node('div',label);
                cell.append(node('small',sub));
                line.append(cell);
            }
            rows.append(line);
        }
    }
    function currentPage() {
        const name = location.hash.slice(1);
        return ['home','battle','profile','logbook','queens'].includes(name) ? name : 'home';
    }
    function navigate() {
        for (const dialog of all('dialog[open]')) dialog.close();
        const page = currentPage();
        for (const view of all('[data-view]')) view.hidden = view.dataset.view !== page;
        for (const a of all('[data-tab]')) {
            if (preview ? a.dataset.tab === page : location.pathname === a.pathname) {
                a.setAttribute('aria-current','page');
            } else a.removeAttribute('aria-current');
        }
        if (preview) {
            if (page === 'profile') fillProfile();
            if (page === 'battle' && game?.status !== 'playing') newGame(level.value);
            document.title = 'Pirate Queens · ' + ({home:'Naval strategy', battle:'Sea battle',
                profile:'Profile', queens:'The queens', logbook:'Logbook'})[page];
            window.scrollTo(0,0);
        }
    }
    const restored = window.NavalBattle.fromJSON(load(voyageKey));
    const continuing = restored?.status === 'playing' && restored.shotsFired > 0
        && Object.values(limits).includes(restored.initialShots);
    const level = $('#level');
    let game = continuing ? restored : null;
    let pendingLevel = null;
    let cells = [];
    let last = -1;
    function refreshActions() {
        const underway = game?.status === 'playing' && game.shotsFired;
        for (const el of all('[data-start]')) el.textContent = underway ? 'Resume battle' : 'Start battle';
    }
    if (preview) {
        renderProfile();
        renderLog();
        window.addEventListener('hashchange',navigate);
        form.addEventListener('submit', event => {
            event.preventDefault();
            const name = form.elements.pirate_name.value.trim();
            if (!name) {
                form.elements.pirate_name.value = '';
                form.reportValidity();
                return;
            }
            const preferred = form.elements.preferred_difficulty.value;
            if (profile.level !== preferred && (!game?.shotsFired || game.status !== 'playing')) newGame(preferred);
            Object.assign(profile,{name, level:preferred, bio:form.elements.bio.value.trim(),
                queen:form.elements.chosen_pirate_queen.value});
            store(storageKey,profile);
            renderProfile();
            location.hash = 'logbook';
        });
    } else if (form && !$('.errorlist',form)) {
        const requested = new URLSearchParams(location.search).get('queen');
        if (requested && activeStory(requested)) form.elements.chosen_pirate_queen.value = requested;
    }
    function drawGrid() {
        const board = $('.board');
        board.append(node('span',''));
        for (let col=0;col<8;col++) board.append(node('span',col+1));
        for (let row=0;row<8;row++) {
            board.append(node('span','ABCDEFGH'[row]));
            for (let col=0;col<8;col++) {
                const b = node('button');
                b.type = 'button';
                b.dataset.coord = 'ABCDEFGH'[row]+(col+1);
                b.tabIndex = row === 0 && col === 0 ? 0 : -1;
                b.addEventListener('focus', () => {
                    for (const cell of cells) cell.tabIndex = cell === b ? 0 : -1;
                });
                b.addEventListener('click',()=>fire(row,col));
                b.addEventListener('keydown',e => {
                    const d = {ArrowUp:-8,ArrowDown:8,ArrowLeft:-1,ArrowRight:1}[e.key];
                    if (!d) return;
                    e.preventDefault();
                    if ((d === -1 && col === 0) || (d === 1 && col === 7)) return;
                    cells[row*8+col+d]?.focus();
                });
                cells.push(b);
                board.append(b);
            }
        }
    }
    function paint() {
        const done = game.status !== 'playing';
        cells.forEach((b,i) => {
            const square = game.grid[Math.floor(i/8)][i%8];
            const ship = game.ships[square.shipId];
            const mark = square.hit ? (ship ? (ship.sunk ? 'down':'hit'):'miss') : (done && ship ? 'reveal':'');
            b.className = mark + (i===last ? ' last':'');
            b.setAttribute('aria-label',b.dataset.coord + ' ' + ({down:'sunk',reveal:'unhit ship'}[mark] || mark || 'fire'));
            if (done || square.hit) b.setAttribute('aria-disabled','true'); else b.removeAttribute('aria-disabled');
            b.innerHTML = mark === 'reveal' ? '<svg class="icon"><use href="#ship"/></svg>':'';
        });
        $('#shots').textContent = game.shotsRemaining;
        $('#sunk').textContent = game.shipsSunk + ' / 5';
        const fleet = $('#fleet');
        fleet.replaceChildren();
        for (const ship of game.ships) {
            const item = node('li');
            item.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#vessel-' + ship.id + '"/></svg>';
            item.append(ship.name);
            if (ship.sunk) item.className = 'sunk';
            const bar = node('span');
            bar.setAttribute('role','img');
            bar.setAttribute('aria-label',ship.hits + ' of ' + ship.cells.length + ' hit');
            ship.cells.forEach((_,i) => {
                const part=node('i');
                if (i<ship.hits) part.className='struck';
                bar.append(part);
            });
            item.append(bar);
            fleet.append(item);
        }
        refreshActions();
    }
    function newGame(difficulty) {
        level.value = difficulty;
        game = new window.NavalBattle(limits[difficulty]);
        last = -1;
        store(voyageKey,null);
        $('#report').textContent = 'Pick a square to fire.';
        $('#save-message').textContent = '';
        paint();
    }
    function fire(row,col) {
        const outcome = game.fireShot(row,col);
        if (!outcome) return;
        last = row*8+col;
        const status = outcome.sunk ? game.ships[outcome.shipId].name+' sunk!' : outcome.hit ? 'Direct hit!' : 'Open water.';
        $('#report').textContent = cells[last].dataset.coord + ' · ' + status;
        store(voyageKey,game.status === 'playing' ? game : null);
        paint();
        if (game.status !== 'playing') {
            const won = game.status === 'won';
            const seconds = Math.max(0,Math.floor((Date.now()-game.gameStartTime)/1000));
            const title = won ? 'Victory!' : 'Out of shots';
            $('#report').textContent = $('#result').textContent = title;
            $('#summary').textContent = 'You sank '+game.shipsSunk+' of 5 ships with '+game.shotsFired+' shots.';
            $('#outcome').showModal();
            record(won,seconds);
        }
    }
    async function record(won,seconds) {
        if (preview) {
            profile.results.unshift({won,seconds,fired:game.shotsFired,sunk:game.shipsSunk,level:level.value,date:Date.now()});
            store(storageKey,profile);
            renderLog();
        } else if (arena.dataset.save) {
            try {
                const response = await fetch(arena.dataset.save,{method:'POST',
                    headers:{'Content-Type':'application/json','X-CSRFToken':$('input[name=csrfmiddlewaretoken]',arena).value},
                    body:JSON.stringify({result:won?'win':'loss', shots_fired:game.shotsFired,
                        ships_sunk:game.shipsSunk,duration_seconds:seconds,difficulty:level.value})});
                if (!response.ok || !(await response.json()).success) throw new Error();
                $('#save-message').textContent = 'Saved to your logbook.';
            } catch { $('#save-message').textContent = 'Unable to save this result to your logbook.'; }
        }
    }
    if (arena) {
        drawGrid();
        if (continuing) {
            level.value = levels.find(k=>limits[k]===game.initialShots) || profile.level;
            $('#report').textContent = 'Battle resumed. Choose your next target.';
            paint();
        } else newGame(profile.level);
        const confirm = $('#confirm');
        function askRestart(next) {
            if (game.shotsFired && game.status==='playing') {
                pendingLevel = next;
                level.value = levels.find(k=>limits[k]===game.initialShots);
                confirm.showModal();
            } else newGame(next);
        }
        $('#restart').onclick = () => askRestart(level.value);
        level.onchange = () => askRestart(level.value);
        $('#begin').onclick = () => {confirm.close(); newGame(pendingLevel);};
        $('#again').onclick = () => {$('#outcome').close(); newGame(level.value);};
    }
    refreshActions();
    navigate();
})();
