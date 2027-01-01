'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');

function scene(reduced = false) {
    // Drive the same chart clock as the browser and record its draw calls.
    const frames = new Map(), draws = [];
    let now = 0, id = 0, clips = 0;
    const context = {
        canvas:{width:1024,height:1024},
        drawImage(art){draws.push(art);},
        clip(){clips++;},
        setTransform(){}, clearRect(){}, save(){}, restore(){}, translate(){},
        rotate(){}, scale(){}, beginPath(){}, closePath(){}, moveTo(){}, lineTo(){},
        fill(){}, stroke(){}, ellipse(){}, fillRect(){},
        createLinearGradient(){return {addColorStop(){}};},
        createRadialGradient(){return {addColorStop(){}};},
    };
    const canvas=()=>({getContext:()=>context});
    const browser = vm.createContext({
        window:{}, Path2D: class {}, document:{createElement:canvas},
        matchMedia:()=>({matches:reduced}), performance:{now:()=>now},
        cancelAnimationFrame(key){frames.delete(key);},
        requestAnimationFrame(fn){frames.set(++id,fn); return id;},
    });
    for(const file of ['battle.js','sea.js']) {
        vm.runInContext(readFileSync(join(__dirname,'..','..','docs','assets','js',file),'utf8'),browser);
    }
    const game = new browser.window.NavalBattle();
    const chart = new browser.window.BattleChart(canvas());
    return {
        game,chart,frames,draws,clips:()=>clips,
        shoot({row,col}) {
            const shot=game.fireShot(row,col);
            return chart.update(game,row*8+col,shot);
        },
        advance(t){
            now=t;
            const active=Array.from(frames.values());
            frames.clear();
            active.forEach(fn=>fn(now));
        }
    };
}

test('no hull is shown on a miss, the first hit exposes one full ship',()=>{
    const s=scene();
    const r=s.game.grid.findIndex(row=>row.some(cell=>!cell.hasShip));
    s.shoot({row:r,col:s.game.grid[r].findIndex(cell=>!cell.hasShip)});
    assert.equal(s.draws.length,0);
    s.shoot(s.game.ships[0].cells[0]);
    assert.equal(s.draws.length,1);
    assert.equal(s.draws[0].width,500*2);
    assert.equal(s.chart.stills.size,1);
});
test('a moving waterline covers the ship before the last shot report',()=>{
    const s=scene();
    let delay;
    for(const ship of s.game.ships) for(const cell of ship.cells) delay=s.shoot(cell);
    assert.equal(s.game.status,'won');
    assert.ok(delay>2000);
    assert.equal(s.chart.sinking.size,5);
    const before=s.clips();
    s.advance(1240);
    assert.ok(s.clips()>before);
    s.draws.length=0;
    s.advance(delay);
    assert.equal(s.frames.size,0);
    assert.equal(s.chart.sinking.size,0);
    assert.equal(s.draws.length,5);
});
test('a later shot preserves an ongoing sink and reset clears all effects',()=>{
    const s=scene();
    for(const cell of s.game.ships[4].cells) s.shoot(cell);
    s.advance(400);
    assert.ok(s.shoot(s.game.ships[0].cells[1])>1600);
    assert.equal(s.chart.sinking.size,1);
    s.chart.reset();
    assert.equal(s.frames.size,0);
    assert.equal(s.chart.impacts.length,0);
    assert.equal(s.chart.sinking.size,0);
});
test('reduced motion goes straight to the damaged hull or wreck',()=>{
    const s=scene(true);
    for(const cell of s.game.ships[3].cells) assert.equal(s.shoot(cell),0);
    assert.equal(s.frames.size,0);
    assert.equal(s.chart.sinking.size,0);
    assert.equal(s.draws.length,3);
});
