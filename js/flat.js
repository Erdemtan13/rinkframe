// 2D mode: a top-down board, with each player as a circle carrying the team logo.
const THEMES={
  normal:{nameKey:'theme.normal',bg:'#17122b',ice:'#eef6ff',red:'#c8102e',blue:'#1d50a2',edge:'#ffb238',text:'#17122b'},
  chalk:{nameKey:'theme.chalkboard',bg:'#3a2a1c',ice:'#1f4034',red:'#f2b8ae',blue:'#b7d9f2',edge:'#f1f1e8',text:'#f1f1e8'},
  white:{nameKey:'theme.whiteboard',bg:'#9aa0a8',ice:'#fdfdfb',red:'#d7263d',blue:'#1f4fbf',edge:'#3c4048',text:'#15171c'},
  plan:{nameKey:'theme.plan',bg:'#5b3a1e',ice:'#d9b27c',red:'#8c2f1b',blue:'#24456b',edge:'#3b2412',text:'#2a190b'},
  blueprint:{nameKey:'theme.blueprint',bg:'#06233f',ice:'#0e4a84',red:'#ffffff',blue:'#9fd0ff',edge:'#ffffff',text:'#ffffff'}
};
function createFlat(cv,redraw){
  const c=cv.getContext('2d'),logos={};let k=1,ox=0,oy=0,drawn=[];
  const logo=team=>{if(!(team in logos)){logos[team]=null;loadLogo(team).then(img=>{logos[team]=img;redraw()})}return logos[team]};
  const X=x=>ox+x*k,Y=z=>oy+z*k;
  const line=(x1,z1,x2,z2,col,w)=>{c.strokeStyle=col;c.lineWidth=w*k;c.beginPath();c.moveTo(X(x1),Y(z1));c.lineTo(X(x2),Y(z2));c.stroke()};
  const circle=(x,z,r,fill,stroke,w=.4)=>{c.beginPath();c.arc(X(x),Y(z),r*k,0,7);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=w*k;c.stroke()}};
  return {
    // players: [{id,x,z,team,label,mark}], trails: [{color,points:[[x,z,width]]}]
    draw(theme,players,puck,trails){
      const T=THEMES[theme]||THEMES.normal,w=cv.clientWidth,h=cv.clientHeight,d=Math.min(devicePixelRatio,2);cv.width=w*d;cv.height=h*d;c.setTransform(d,0,0,d,0,0);
      k=Math.min((w-16)/204,(h-70)/89);ox=w/2;oy=h/2+24;
      c.fillStyle=T.bg;c.fillRect(0,0,w,h);
      const rink=()=>{c.beginPath();c.moveTo(X(-72),Y(-42.5));for(const [ax,az,bx,bz] of [[100,-42.5,100,42.5],[100,42.5,-100,42.5],[-100,42.5,-100,-42.5],[-100,-42.5,100,-42.5]])c.arcTo(X(ax),Y(az),X(bx),Y(bz),28*k);c.closePath()};
      rink();c.fillStyle=T.ice;c.fill();
      line(0,-42.5,0,42.5,T.red,1);for(const s of [-1,1]){line(25*s,-42.5,25*s,42.5,T.blue,1);line(89*s,-36,89*s,36,T.red,.4);
        for(const z of [-22,22])circle(69*s,z,15,null,T.red);c.strokeStyle=T.red;c.lineWidth=.6*k;c.strokeRect(X(s>0?89:-92.5),Y(-3),3.5*k,6*k)}
      circle(0,0,15,null,T.blue);rink();c.strokeStyle=T.edge;c.lineWidth=1.2*k;c.stroke();
      c.lineCap='round';
      for(const t of trails){c.globalAlpha=.6;for(let i=1;i<t.points.length;i++){const a=t.points[i-1],b=t.points[i];line(a[0],a[1],b[0],b[1],typeof t.color==='function'?t.color(i):t.color,b[2])}c.globalAlpha=1}
      drawn=players;
      for(const p of players){const col=COLORS[p.team]||'#888';circle(p.x,p.z,3.4,'#fff',col,1.1);if(p.mark)circle(p.x,p.z,4.8,null,'#ffb238',.8);
        const img=logo(p.team);if(img)drawLogo(c,img,X(p.x),Y(p.z),4.8*k);
        c.font=`700 ${Math.max(10,3*k)}px Saira,sans-serif`;c.textAlign='center';c.textBaseline='top';c.lineWidth=3;c.lineJoin='round';c.strokeStyle=T.ice;c.fillStyle=T.text;c.strokeText(p.label,X(p.x),Y(p.z+4.2));c.fillText(p.label,X(p.x),Y(p.z+4.2))}
      if(puck)circle(puck.x,puck.z,1.3,'#111','#ffb238',.5);
    },
    // Which player was clicked, or null.
    hit(e){const b=cv.getBoundingClientRect(),x=(e.clientX-b.left-ox)/k,z=(e.clientY-b.top-oy)/k;return drawn.find(p=>Math.hypot(p.x-x,p.z-z)<5)?.id??null}
  };
}
