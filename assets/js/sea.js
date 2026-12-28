/* The chart uses 100 drawing units per square. Buttons above the water handle
   input. Art and effects never intercept a pointer or change the game state. */
(() => {
    'use strict';
    const TAU = Math.PI * 2;
    const clamp = n => Math.max(0, Math.min(1, n));
    const ease = n => n * n * (3 - 2 * n);
    const sinkDuration = 2450;
    const rigs = [
        {masts:[.2,.46,.72], beam:32, trim:'#bc3341', lateen:1},
        {masts:[.22,.47,.71], beam:28, trim:'#234786', lateen:1},
        {masts:[.32,.68], beam:27, trim:'#118580', lateen:0},
        {masts:[.38,.68], beam:25, trim:'#943835', lateen:2},
        {masts:[.55], beam:24, trim:'#20577b', lateen:1},
    ];
    function path(c,d,fill,stroke,width=1) {
        const p = new Path2D(d);
        if (fill) {c.fillStyle = fill; c.fill(p);}
        if (stroke) {c.strokeStyle = stroke; c.lineWidth = width; c.stroke(p);}
        return p;
    }
    function oval(c,x,y,rx,ry,fill,stroke,width=1) {
        c.beginPath();
        c.ellipse(x,y,rx,ry,0,0,TAU);
        if (fill) {c.fillStyle=fill; c.fill();}
        if (stroke) {c.strokeStyle=stroke; c.lineWidth=width; c.stroke();}
    }
    function gradient(g,...colors) {
        colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
        return g;
    }
    function glow(c,x,y,r,...colors) {
        oval(c,x,y,r,r,gradient(c.createRadialGradient(x,y,0,x,y,r),...colors));
    }

    // Draw and cache individual wooden decks, guns, stays and billowing sails.
    // The ships all point east in their own frame, with the stern on the left.
    function vessel(ship) {
        const {masts,beam:h,trim,lateen} = rigs[ship.id];
        const w = 100 * ship.cells.length;
        const art = document.createElement('canvas');
        art.width = w * 2;
        art.height = 200;
        const c = art.getContext('2d');
        c.scale(2,2);
        c.translate(0,50);
        c.lineJoin = c.lineCap = 'round';
        const bow = w-30;
        const deck = 'M16 '+(-h*.8)+' Q4 0 16 '+(h*.8)+' C'+(w*.29)+' '+(h+3)+' '+(w*.76)+' '+(h+10)+' '+bow+' 0 C'+(w*.76)+' '+(-h-10)+' '+(w*.29)+' '+(-h-3)+' 16 '+(-h*.8)+'Z';
        path(c,deck,'#351c12','#160f0c',12);
        path(c,deck,null,'#e6b866',7);
        const wood = gradient(c.createLinearGradient(0,-h,0,h),'#65341b','#c58a43','#e6b66e','#a66933','#492416');
        const edge = path(c,deck,wood,'#713c22',3);
        c.save();
        c.clip(edge);
        for (let y=-h;y<h;y+=6) {
            path(c,'M0 '+y+'h'+w,null,'#4e281970',1.25);
            for (let x=22+Math.abs(y*5)%48;x<bow;x+=48) c.fillRect(x,y,1,6);
        }
        // Raised quarterdeck and hatch covers.
        const cabin = Math.min(62,w*.17);
        c.fillStyle='#482014';
        c.fillRect(11,-h,cabin,h*2);
        c.fillStyle=trim;
        c.fillRect(14,-h,cabin-6,h*2);
        for(let x=19;x<cabin+6;x+=8) {
            c.fillStyle='#ffc983';
            c.fillRect(x,-h+6,3,h*2-12);
        }
        for(let x=cabin+32;x<bow-34;x+=52) {
            c.fillStyle='#402219';
            c.fillRect(x,-10,21,20);
            c.fillStyle='#9f6434';
            for(let a=2;a<=18;a+=4) c.fillRect(x+a,-8,1.4,16);
        }
        c.restore();
        for (let x=cabin+26;x<bow-50;x+=21) {
            const rail = h * (.8+.19*Math.sin(Math.PI*x/bow));
            for (const sign of [-1,1]) {
                c.fillStyle='#27180f';
                c.fillRect(x,sign*(rail-7),8,sign*15);
                c.fillStyle='#baab84';
                c.fillRect(x+2,sign*rail,2,sign*7);
            }
        }
        const bowsprit = 'M'+(bow-15)+' 0H'+(w-5);
        path(c,bowsprit,null,'#3f210f',5);
        path(c,bowsprit,null,'#fbd185',2);
        const fore = w*masts.at(-1);
        path(c,'M'+(fore+14)+' -7 Q'+(bow-30)+' -30 '+(w-8)+' 0 L'+(fore+19)+' 6Z','#efe3be','#5f3c1f',1.4);
        for (let i=0;i<masts.length;i++) {
            const x=masts[i]*w;
            c.save();
            c.translate(x,0);
            c.rotate(.09);
            const reach = 44 - (i!==1?4:0);
            for(const sign of [-1,1]) {
                path(c,'M'+(-Math.min(x-15,64))+' 0L0 '+sign*reach+'L'+Math.min(68,w-x-9)+' 0',null,'#e4c195cf',1.3);
            }
            const cloth = gradient(c.createLinearGradient(0,-40,6,40),'#fae2ad','#fff9de','#d8b27d','#ffefc0','#bb925e');
            const side = i<lateen;
            const sail = side ? 'M0 -39Q-8 -14 -62 19Q-20 11 8 26Q22 -3 0 -39Z' :
                'M0 -42Q48 -36 38 0Q49 34 0 42Q9 0 0 -42Z';
            c.shadowColor='#210d09c4'; c.shadowBlur=10; c.shadowOffsetY=9;
            const face = path(c,sail,cloth,'#745539',2);
            c.shadowColor='transparent';
            c.save(); c.clip(face);
            for(let y=-32;y<=32;y+=12) {
                path(c,'M-63 '+y+'Q9 '+(y-5)+' 43 '+y,null,'#80502266',1.5);
            }
            if (!side) path(c,'M6 -36Q32 0 6 36',null,trim,5);
            else path(c,'M-56 20Q-21 7 11 24',null,trim,6);
            c.restore();
            const yard=side?'M-60 19L0 -39':'M-1 -45L-1 45';
            path(c,yard,null,'#3f2112',4);
            path(c,yard,null,'#d7ad71',1.4);
            oval(c,0,0,7,7,'#3d1c0c','#f0c17a',2);
            path(c,'M0 0Q-16 -12 -36 -3L-30 3L-37 10Q-22 4 0 8Z',trim,'#ffdea4',1.3);
            c.restore();
        }
        return art;
    }

    function drawHull(c,ship,art,depth) {
        const start = ship.cells[0], end = ship.cells.at(-1);
        const w=ship.cells.length*100;
        c.save();
        c.translate((start.col+.5)*100,(start.row+.5)*100);
        if (start.row!==end.row) c.rotate(Math.PI/2);
        c.translate(-50,-50);
        // An underwater silhouette stays behind after the stern disappears.
        if (depth>0) {
            c.save();
            c.globalAlpha=.16;
            c.drawImage(art,0,3,w,100);
            c.restore();
        }
        if (depth<1) {
            // The bow goes under first. Clip the visible planks at a moving wave front.
            const front=(w+30)*(1-depth)-15;
            if (depth>0) {
                c.beginPath();
                c.moveTo(-20,-20);
                for(let y=-20;y<=120;y+=3) c.lineTo(front+Math.sin(y*.19+depth*18)*5+(y-50)*.18,y);
                c.lineTo(-20,120);c.closePath();c.clip();
            }
            c.translate(0,50+depth*10);
            c.rotate(depth*.074);
            c.scale(1-.12*depth,1-.56*depth);
            c.shadowColor='#010b13';c.shadowBlur=9;c.shadowOffsetY=4;
            c.drawImage(art,0,-50,w,100);
        }
        c.restore();
    }
    function impact(c,hit,t) {
        const wave=1-(1-t)**3;
        c.save();
        c.globalAlpha=1-t;
        oval(c,0,0,8+wave*63,5+wave*52,null,hit?'#ffbf6d':'#bbfffd',3-2*t);
        oval(c,0,0,4+wave*45,3+wave*38,null,'#bdfbfe',2);
        if (hit) glow(c,0,0,80*wave+4,'#fffada','#ffb22b','#ff4e1080','#ff370000');
        for(let i=0;i<30;i++) {
            const a=i*2.4, v=20+(i*19)%53;
            const x=Math.cos(a)*wave*v, y=Math.sin(a)*wave*v*.64-155*t*(1-t);
            const size=(1-t)*((i%5)+1)+.5;
            oval(c,x,y,size*.75,size,hit?(i%2?'#ffae43':'#fff4bf'):'#b7faff');
        }
        c.restore();
    }
    function burn(c,phase) {
        glow(c,0,0,36,'#220b02','#511700ee','#7b1a0080','#ff540000');
        for(let i=0;i<6;i++) {
            const t=(phase+i/6)%1;
            oval(c,Math.sin(i*3.1+t*5)*9+14*t,-7-35*t,6+10*t,6+10*t,'rgba(24,22,25,'+(.62*(1-t))+')');
        }
        for(let i=0;i<7;i++) {
            const t=(phase+i/7)%1;
            const x=11*Math.sin(i*4.5+t*2)*(1-t);
            glow(c,x,-4-25*t,16-8*t,'#fff6a5','#ff8313','#e43700a0','#f5000000');
        }
        const cross='M-11 -11L11 11M-11 11L11 -11';
        path(c,cross,null,'#7c1b07',10);
        path(c,cross,null,'#fff5d5',5);
    }
    function foam(c,t) {
        c.save();
        c.globalAlpha=Math.sin(t*Math.PI);
        for(let i=0;i<26;i++) {
            const x=(i*41)%98-49;
            const y=Math.sin(i*2.6+t*3)*(16+29*t);
            const r=2+(i*3)%8;
            oval(c,x,y,r,r*.75,'#cdffff6b','#affcff',1.6);
        }
        oval(c,0,0,32+25*t,22+26*t,null,'#caefff',2);
        c.restore();
    }

    window.BattleChart = class BattleChart {
        constructor(canvas) {
            this.ctx=canvas.getContext('2d');
            this.stills=new Map();
            this.reduced=matchMedia('(prefers-reduced-motion: reduce)');
            this.reset();
        }
        reset() {
            cancelAnimationFrame(this.frame);
            this.sinking=new Map();
            this.impacts=[];
        }
        update(game,last,shot) {
            const now=performance.now();
            if (shot && !this.reduced.matches) {
                this.impacts.push({last,hit:shot.hit,at:now});
                if (shot.sunk) this.sinking.set(shot.shipId,now);
            }
            // Wait for earlier sinks too when the final shot is a miss.
            const duration=this.reduced.matches ? 0 : Math.max(shot?800:0,
                ...Array.from(this.sinking.values(),at=>at+sinkDuration-now));
            cancelAnimationFrame(this.frame);
            const tick=time=>{
                const moving=!this.reduced.matches && time < now+duration;
                this.paint(game,time,moving);
                if (moving) this.frame=requestAnimationFrame(tick);
            };
            tick(now);
            return duration;
        }
        paint(game,time,moving) {
            const c=this.ctx;
            c.setTransform(c.canvas.width/800,0,0,c.canvas.height/800,0,0);
            c.clearRect(0,0,800,800);
            for(const ship of game.ships) {
                if (!ship.hits && game.status==='playing') continue;
                if (!this.stills.has(ship.id)) this.stills.set(ship.id,vessel(ship));
                const at=this.sinking.get(ship.id);
                const elapsed=moving && at!==undefined ? time-at : Infinity;
                const depth=ship.sunk?ease(clamp((elapsed-480)/1500)):0;
                drawHull(c,ship,this.stills.get(ship.id),depth);
                ship.cells.forEach(({row,col},part)=>{
                    if (!game.grid[row][col].hit) return;
                    c.save();c.translate((col+.5)*100,(row+.5)*100);
                    const submersion=(ship.cells.length-part-.5)/ship.cells.length;
                    if (!ship.sunk || depth<submersion) burn(c,(time/670+part*.19)%1);
                    else path(c,'M0 -12L12 0L0 12L-12 0Z','#ffe4a0','#644721',2);
                    if (ship.sunk) {
                        const t=clamp((elapsed-400-950*submersion)/1050);
                        if(t>0 && t<1) foam(c,t);
                    }
                    c.restore();
                });
            }
            this.impacts=this.impacts.filter(s=>moving && time-s.at<800);
            for (const s of this.impacts) {
                c.save();
                c.translate((s.last%8+.5)*100,(Math.floor(s.last/8)+.5)*100);
                impact(c,s.hit,clamp((time-s.at)/800));
                c.restore();
            }
            for (const [id,at] of this.sinking) if (!moving || time-at>=sinkDuration) this.sinking.delete(id);
        }
    };
})();
