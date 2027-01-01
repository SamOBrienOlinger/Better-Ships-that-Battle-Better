/* All screens use one local save, with a separate chart and log for each queen. */
(() => {
    'use strict';
    const $ = (selector, root = document) => root.querySelector(selector);
    const all = (selector, root = document) => [...root.querySelectorAll(selector)];
    function node(tag, text, cls) {
        const element = document.createElement(tag);
        if (text !== undefined) element.textContent = text;
        if (cls) element.className = cls;
        return element;
    }
    const limits = {easy:48, normal:40, hard:32};
    const stories = all('template[data-story]');
    const ids = stories.map(t => t.dataset.story);
    const names = new Map(stories.map(t => [t.dataset.story, $('h2', t.content).textContent.split(' (')[0]]));
    const store = window.PirateSaves.create(ids);
    const active = () => store.data.active;
    const slot = (id = active()) => store.data.captains[id];
    const label = id => (slot(id).battle?.shotsFired ? 'Continue' : 'Play') + ' as ' + names.get(id);
    const art = id => $('.portrait', stories[ids.indexOf(id)].content).cloneNode(true);
    const guide = $('#guide');
    const reader = $('#reader');
    const readArea = $('#reading');
    const viewer = $('#viewer');
    const print = $('.full-print', viewer);
    const level = $('#level');
    const logQueen = $('#log-queen');
    const startText = $('#objective').textContent;
    const cells = [];
    let game, chart, pendingLevel, reportTimer, last = -1, index = 0;

    function showStorage() {
        const error = $('#storage-warning');
        error.hidden = !store.warning;
        error.textContent = store.warning;
        $('#save-status').textContent = store.warning ? 'Local save unavailable' : 'Progress saves in this browser';
        $('#save-message').textContent = store.warning ? 'Unsaved · export a copy' : 'Saved on this device';
    }
    function persist() { store.save(); showStorage(); }

    // Gallery cards use the same names, artwork and identifiers as the biographies.
    function portrait(id, compact) {
        const story = stories[ids.indexOf(id)].content;
        const card = node('button', undefined, 'painting');
        card.dataset.bio = id;
        card.setAttribute('aria-label', 'Read about ' + names.get(id));
        const caption = node('span', undefined, 'caption');
        caption.append(node('small', $('.kicker',story).textContent), node('strong', names.get(id)));
        card.append(art(id), caption);
        if ($('.period', story).textContent.startsWith('Legend')) card.append(node('span', 'Legend', 'legend'));
        if (compact) return card;
        const tile = node('article', undefined, 'queen-card');
        if (active() === id) tile.classList.add('current');
        const actions = node('div', undefined, 'queen-actions');
        const storyButton = node('button', 'Biography', 'story-link');
        storyButton.dataset.bio = id;
        storyButton.setAttribute('aria-label', names.get(id) + ' biography');
        const play = node('button', slot(id).battle?.shotsFired ? 'Resume' : 'Play', 'btn gold');
        play.dataset.choose = id;
        play.setAttribute('aria-label', play.textContent + ' as ' + names.get(id));
        actions.append(storyButton, play);
        tile.append(card, actions);
        const ongoing = slot(id).battle;
        if (ongoing?.shotsFired || active() === id) {
            card.append(node('span', ongoing?.shotsFired ? ongoing.shotsRemaining + ' shots left' : 'Selected', 'progress-flag'));
        }
        return tile;
    }

    function readStory(n) {
        index = (n + stories.length) % stories.length;
        readArea.replaceChildren(stories[index].content.cloneNode(true));
        $('[data-choose]',readArea).textContent = label(ids[index]);
        $('#position').textContent = (index + 1) + ' / ' + stories.length;
        if (!reader.open) reader.showModal();
        reader.scrollTop = 0;
    }
    function selectQueen(id) {
        if (!names.has(id)) return;
        store.data.active = id;
        persist();
        if (reader.open) reader.close();
        if (location.hash === '#battle') navigate();
        else location.hash = 'battle';
    }
    viewer.addEventListener('close', () => print.replaceChildren());
    reader.addEventListener('close', () => readArea.replaceChildren());
    reader.addEventListener('keydown', e => {
        if (viewer.open) return;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') readStory(index + (e.key === 'ArrowLeft' ? -1 : 1));
    });
    document.addEventListener('click', event => {
        const target = event.target.closest('button,a,dialog');
        if (!target) return;
        const data = target.dataset;
        if (target.matches('.skip')) {
            event.preventDefault();
            $('#main').focus();
            return;
        }
        if ('help' in data) guide.showModal();
        if (target.closest('#guide') && target.matches('a') && page() === 'battle') {
            event.preventDefault();
            if (game.status !== 'playing') newGame(level.value);
        }
        if ('close' in data) target.closest('dialog').close();
        if ('enlarge' in data) {
            const image = $('img', target).cloneNode();
            image.loading = 'eager';
            print.replaceChildren(image, $('figcaption',target.closest('figure')).cloneNode(true));
            viewer.showModal();
            viewer.scrollTop = 0;
        }
        if ('bio' in data) readStory(ids.indexOf(data.bio));
        if ('step' in data) readStory(index + Number(data.step));
        if ('choose' in data) selectQueen(data.choose);
        if (target.tagName === 'DIALOG' && event.target === target) {
            const bounds = target.getBoundingClientRect();
            if (event.clientX < bounds.left || event.clientX > bounds.right ||
                event.clientY < bounds.top || event.clientY > bounds.bottom) target.close();
        }
    });

    // Achievements are derived from completed battles so they survive a restart.
    function renderLog(id) {
        const {results, battle, level} = slot(id);
        const total = results.length;
        const wins = results.filter(g => g.won).length;
        const stats = {total, wins, losses:total-wins, rate:(total ? Math.round(wins*100/total) : 0)+'%'};
        stats.sunk = results.reduce((sum,g) => sum + g.sunk, 0);
        stats.avg = total ? Math.round(results.reduce((sum,g) => sum + g.fired, 0) / total) : 0;
        all('[data-stat]').forEach(n => n.textContent = stats[n.dataset.stat]);
        $('#my-story').dataset.bio = id;
        logQueen.value = id;
        $('#log-play').textContent = battle?.shotsFired ? 'Resume battle' : 'Start battle';
        $('#voyage-state').textContent = battle?.shotsFired
            ? battle.shotsRemaining + ' shots left · ' + battle.shipsSunk + ' of 5 sunk'
            : level[0].toUpperCase()+level.slice(1)+' · '+limits[level]+' shots';
        const badges = [
            ['First voyage','Finish a battle',total > 0,'ship'],
            ['Fleet hunter','Win a battle',wins > 0,'swords'],
            ['Queen of the seas','Win on Hard',results.some(g => g.won && g.level==='hard'),'crown'],
        ];
        $('#medals').replaceChildren(...badges.map(([title,hint,earned,symbol]) => {
            const medal = node('div', undefined, earned ? 'medal earned' : 'medal');
            medal.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#'+symbol+'"/></svg>';
            medal.append(node('strong', title), node('small', earned ? 'Earned' : hint));
            return medal;
        }));
        const rows = $('#rows');
        rows.replaceChildren();
        if (!total) rows.append(node('p','Your first completed battle with this captain will appear here.'));
        for (const g of results) {
            const line = node('div', undefined, 'record');
            const details = [
                [g.won ? 'Victory' : 'Defeat',new Date(g.date).toLocaleDateString('en-IE')],
                [g.level[0].toUpperCase()+g.level.slice(1),g.fired+' shots'],
                [g.sunk+' / 5','Ships sunk']
            ];
            for (const [title,sub] of details) {
                const cell = node('div',title);
                cell.append(node('small',sub));
                line.append(cell);
            }
            rows.append(line);
        }
    }
    function refreshActions() {
        const id = active();
        const sailing = !!slot()?.battle?.shotsFired;
        $('#sail').href = $('#guide a').href = id ? '#battle' : '#queens';
        $('[data-tab="battle"]').href = id ? '#battle' : '#queens';
        $('#sail').classList.toggle('returning', !!id);
        $('#sail [data-start]').textContent = id ? label(id) : 'Choose your queen';
        $('#guide [data-start]').textContent = !id ? 'Choose your queen' : sailing ? 'Resume battle' : 'Start battle';
        $('#objective').textContent = sailing
            ? slot().battle.shipsSunk + ' of 5 ships sunk · ' + slot().battle.shotsRemaining + ' shots left'
            : id ? 'Find and sink five hidden ships before you run out of cannonballs.' : startText;
    }
    const titles = {home:'Naval strategy', battle:'Sea battle', queens:'The queens', logbook:'Logbook'};
    function page() {
        const hash = location.hash.slice(1);
        return Object.hasOwn(titles, hash) ? hash : 'home';
    }
    function navigate() {
        for (const modal of all('dialog[open]')) modal.close();
        let route = page();
        const id = active();
        if (route === 'battle' && !id) {
            history.replaceState(null,'','#queens');
            route = 'queens';
        }
        clearTimeout(reportTimer);
        chart.reset();
        all('[data-view]').forEach(v => v.hidden = v.dataset.view !== route);
        for (const link of all('[data-tab]')) {
            if (link.dataset.tab === route) link.setAttribute('aria-current','page');
            else link.removeAttribute('aria-current');
        }
        if (id) {
            all('[data-captain]').forEach(n => n.textContent = names.get(id));
            all('[data-active-art]').forEach(n => n.replaceChildren(art(id)));
        }
        if (route === 'queens') $('.collection').replaceChildren(...ids.map(i => portrait(i,false)));
        if (route === 'logbook') {
            $('#empty-log').hidden = !!id;
            $('.log-layout').hidden = !id;
            if (id) renderLog(id);
        }
        if (route === 'battle') openBattle();
        refreshActions();
        showStorage();
        document.title = 'Pirate Queens · ' + titles[route];
        window.scrollTo(0,0);
    }
    logQueen.onchange = () => {
        store.data.active = logQueen.value;
        persist();
        navigate();
    };
    function drawGrid() {
        const board = $('.board');
        const waters = $('.waters', board);
        chart = new window.BattleChart($('canvas', waters));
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
                waters.append(b);
            }
        }
    }
    function paint(shot) {
        const done = game.status !== 'playing';
        cells.forEach((b,i) => {
            const square = game.grid[Math.floor(i/8)][i%8];
            const ship = game.ships[square.shipId];
            const exposed = ship && (done || ship.hits > 0);
            let mark = exposed ? 'target' : '';
            if (square.hit) mark = ship ? (ship.sunk ? 'down' : 'hit') : 'miss';
            b.className = mark + (i===last ? ' last':'');
            const state = {
                down: 'sunk', hit: 'hit', miss: 'miss',
                target: done ? 'unhit' : 'exposed, fire'
            }[mark] || (done ? 'open water' : 'fire');
            b.setAttribute('aria-label', [b.dataset.coord, exposed ? ship.name : '', state].filter(Boolean).join(' '));
            if (done || square.hit) b.setAttribute('aria-disabled','true'); else b.removeAttribute('aria-disabled');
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
            else if (ship.hits) item.className = 'damaged';
            const bar = node('span');
            bar.setAttribute('role','img');
            bar.setAttribute('aria-label',ship.hits + ' of ' + ship.cells.length + ' hit');
            ship.cells.forEach(({row,col}) => {
                const part=node('i');
                if (game.grid[row][col].hit) part.className='struck';
                bar.append(part);
            });
            item.append(bar);
            fleet.append(item);
        }
        refreshActions();
        return chart.update(game,last,shot);
    }
    function openBattle() {
        clearTimeout(reportTimer);
        chart.reset();
        const current = slot();
        level.value = current.level;
        game = current.battle || new window.NavalBattle(limits[current.level]);
        last = -1;
        cells.forEach((c,i) => c.tabIndex = i === 0 ? 0 : -1);
        $('#report').textContent = game.shotsFired ? 'Battle resumed. Choose your next target.' : 'Pick a square to fire.';
        paint();
    }
    function newGame(difficulty) {
        slot().level = difficulty;
        slot().battle = null;
        persist();
        openBattle();
    }
    function fire(row,col) {
        const outcome = game.fireShot(row,col);
        if (!outcome) return;
        last = row*8+col;
        const ship = game.ships[outcome.shipId];
        const status = outcome.sunk ? ship.name+' sunk!' : ship
            ? ship.name+' hit · '+(ship.cells.length-ship.hits)+' to sink' : 'Open water.';
        $('#report').textContent = cells[last].dataset.coord + ' · ' + status;
        const current = slot();
        const done = game.status !== 'playing';
        current.battle = done ? null : game;
        const won = game.status === 'won';
        if (done) {
            const seconds = Math.max(0, Math.floor((Date.now() - game.gameStartTime)/1000));
            current.results.unshift({won, seconds, fired:game.shotsFired, sunk:game.shipsSunk,
                level:current.level, date:Date.now()});
        }
        persist();
        const animationTime = paint(outcome);
        if (done) {
            const title = won ? 'Victory!' : 'Out of shots';
            $('#result').textContent = title;
            $('#summary').textContent = 'You sank '+game.shipsSunk+' of 5 ships with '+game.shotsFired+' shots.';
            reportTimer = setTimeout(() => {
                $('#report').textContent = title;
                if (!$('dialog[open]')) $('#outcome').showModal();
            },animationTime);
        }
    }

    const confirm = $('#confirm');
    function askRestart(next) {
        if (game.shotsFired && game.status==='playing') {
            pendingLevel = next;
            level.value = slot().level;
            confirm.showModal();
        } else newGame(next);
    }
    $('#restart').onclick = () => askRestart(level.value);
    level.onchange = () => askRestart(level.value);
    $('#begin').onclick = () => {confirm.close(); newGame(pendingLevel);};
    $('#again').onclick = () => {$('#outcome').close(); newGame(level.value);};

    for (const id of ids) logQueen.append(new Option(names.get(id),id));
    $('.strip').replaceChildren(...ids.slice(0,4).map(id => portrait(id,true)));
    drawGrid();
    window.setupBackups(store,names,() => {
        clearTimeout(reportTimer);
        $('#backups').addEventListener('close', () => {
            if (page() === 'home') navigate();
            else location.hash = 'home';
        }, {once:true});
    });
    window.addEventListener('hashchange', navigate);
    navigate();
})();
