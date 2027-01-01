'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
global.window = {};
require('../../docs/assets/js/battle.js');
const { NavalBattle } = window;

const json = x => JSON.parse(JSON.stringify(x));
const squares = Array.from({length: 64}, (_, i) => [Math.trunc(i / 8), i % 8]);
const occupied = g => squares.filter(([r,c]) => g.grid[r][c].hasShip);
const water = g => squares.filter(([r,c]) => !g.grid[r][c].hasShip);
function roundTrip(g) {
    const original = json(g);
    const next = NavalBattle.fromJSON(original);
    assert.ok(next instanceof NavalBattle);
    assert.deepEqual(next, g);
    assert.notEqual(next.grid,original.grid);
    assert.notEqual(next.grid[0][0],original.grid[0][0]);
    assert.notEqual(next.ships[0].cells[0],original.ships[0].cells[0]);
    return next;
}
function verifyFleet(g) {
    assert.equal(g.status,'playing');
    assert.equal(g.ships.length,5);
    assert.equal(g.grid.length,8);
    assert.equal(g.gameStartTime,null);
    assert.equal(g.shotsRemaining,g.initialShots);
    assert.equal(g.shotsFired,0);
    assert.equal(g.shipsSunk,0);
    assert.equal(occupied(g).length,17);
    const seen = new Set();
    for(const [id,ship] of g.ships.entries()){
        assert.equal(ship.id,id);
        assert.equal(ship.name,['Galleon','Frigate','Brig','Schooner','Sloop'][id]);
        assert.equal(ship.hits,0);
        assert.equal(ship.sunk,false);
        assert.equal(ship.cells.length,[5,4,3,3,2][id]);
        const {row, col} = ship.cells[0];
        const horizontal = ship.cells[1].row === row;
        for(const [i,p] of ship.cells.entries()){
            assert.equal(p.row,horizontal?row:row+i);
            assert.equal(p.col,horizontal?col+i:col);
            const key=p.row*8+p.col;
            assert.equal(seen.has(key),false);
            seen.add(key);
            assert.deepEqual(g.grid[p.row][p.col],{hasShip:true,hit:false,shipId:id});
        }
    }
    for (const [r,c] of water(g)) {
        assert.deepEqual(g.grid[r][c],{hasShip:false,hit:false,shipId:null});
    }
}
test('default, one shot and 64 shots. Invalid allowances are rejected',()=>{
    assert.equal(new NavalBattle().shotsRemaining,40);
    assert.equal(new NavalBattle(1).shotsRemaining,1);
    assert.equal(new NavalBattle(64).shotsRemaining,64);
    for(const v of [0,null,'25',-1,false,25.5,NaN,Infinity,65]) {
        assert.throws(()=>new NavalBattle(v),RangeError);
    }
});
test('500 random fleets with valid distinct cells and variable positions',()=>{
    const fleets=new Set();
    for(let i=0;i<500;i++){
        const g=new NavalBattle(25);
        verifyFleet(g);
        fleets.add(JSON.stringify(g.ships[0].cells));
    }
    assert.ok(fleets.size>30);
});
test('a repeating RNG sequence cannot skip a ship',()=>{
    const rng=Math.random;
    try{
        for(let v of [0,0.5,0.999999]){
            Math.random=()=>v;
            verifyFleet(new NavalBattle(17));
        }
    }finally{Math.random=rng;}
});
test('bounds, duplicate shots, misses, hits, sink only on final segment, and timer',()=>{
    const g=new NavalBattle(64);
    const start=json(g);
    for(const bad of [8,-1,'1',NaN,2.1,undefined,null,Infinity,false,{}]){
        assert.equal(g.fireShot(bad,0),null);
        assert.equal(g.fireShot(0,bad),null);
    }
    assert.deepEqual(json(g),start);
    const miss=water(g)[0];
    const before=Date.now();
    assert.deepEqual(g.fireShot(...miss),{hit:false,shipId:null,sunk:false});
    const stamp=g.gameStartTime;
    assert.ok(stamp>=before && stamp<=Date.now());
    assert.equal(g.fireShot(...miss),null);
    assert.equal(g.shotsFired,1);
    const ship=g.ships[0];
    ship.cells.forEach(({row,col},i)=>{
        assert.deepEqual(g.fireShot(row,col),{hit:true,shipId:0,sunk:i===4});
        assert.equal(g.fireShot(row,col),null);
        assert.equal(ship.hits,i+1);
        assert.equal(g.shipsSunk,i===4?1:0);
    });
    assert.equal(g.shotsRemaining,58);
    assert.equal(g.gameStartTime,stamp);
});
test('victory on last shot takes precedence, early wins stop firing, finished saves',()=>{
    for(const n of [17,32,40,48,64]){
        const g=new NavalBattle(n);
        occupied(g).forEach(([r,c])=>g.fireShot(r,c));
        assert.equal(g.status,'won');
        assert.equal(g.shipsSunk,5);
        assert.equal(g.shotsFired,17);
        assert.equal(g.shotsRemaining,n-17);
        const ended=roundTrip(g);
        assert.equal(ended.fireShot(...water(g)[0]),null);
        assert.deepEqual(ended,g);
    }
});
test('defeat on last miss or nonwinning hit, duplicate misses do not cost shots',()=>{
    for(const lastHit of [false,true]){
        const g=new NavalBattle(15);
        for(const pos of water(g).slice(0,14)){
            g.fireShot(...pos);
            assert.equal(g.fireShot(...pos),null);
            assert.equal(g.status,'playing');
        }
        g.fireShot(...(lastHit?occupied(g)[0]:water(g)[14]));
        assert.equal(g.status,'lost');
        assert.equal(g.shotsRemaining,0);
        const ended=roundTrip(g);
        assert.equal(ended.fireShot(...occupied(g)[3]),null);
        assert.deepEqual(ended,g);
    }
});
test('resuming all stages, including midbattle, produces identical results',()=>{
    for (let i=0; i<10; i++){
        const g=new NavalBattle(20+i);
        const order=squares.slice().sort(()=>Math.random()-0.5);
        for(const pos of order){
            const restored=roundTrip(g);
            assert.deepEqual(restored.fireShot(...pos),g.fireShot(...pos));
            assert.deepEqual(g,restored);
            if(g.status!=='playing') break;
        }
    }
});
test('rejects malformed, inconsistent, truncated and out-of-bounds saves',()=>{
    for(const v of [undefined,null,0,'{}',[],{},false])assert.equal(NavalBattle.fromJSON(v),null);
    const g=new NavalBattle();
    g.fireShot(...occupied(g)[0]);
    for(const alter of [
        v=>v.initialShots=3.5,v=>v.grid.pop(),v=>v.grid[0]=null,
        v=>v.grid[1].push({}),v=>v.grid[0][0]=null,v=>v.grid[0][0].hit='false',
        v=>v.grid[0][0].hit=!v.grid[0][0].hit,v=>v.grid[0][0].hasShip=!v.grid[0][0].hasShip,
        v=>v.grid[0][0].shipId=99,v=>v.ships.pop(),v=>v.ships[1]=null,
        v=>v.ships[1].id=0,v=>v.ships[1].name='other',v=>v.ships[1].cells=null,
        v=>v.ships[2].cells.pop(),v=>v.ships[2].cells=v.ships[3].cells,
        v=>v.ships[3].cells[1].row+=1,v=>v.ships[2].cells[1]=null,
        v=>v.ships[2].cells[0].col=8,v=>v.ships[0].hits++,
        v=>v.ships[4].sunk=true,v=>v.shotsFired++,v=>v.shotsRemaining++,
        v=>v.status='won',v=>v.shipsSunk=1,v=>v.gameStartTime=null,
        v=>v.gameStartTime=-12,v=>v.gameStartTime='0',
    ]){
        const copy=json(g);
        alter(copy);
        assert.equal(NavalBattle.fromJSON(copy),null,alter.toString());
    }
    const before=json(new NavalBattle());
    before.gameStartTime=Date.now();
    assert.equal(NavalBattle.fromJSON(before),null);
});
