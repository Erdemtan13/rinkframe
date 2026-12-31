// 2D mode: a top-down board with each player as a circle carrying the crest.
const THEMES={
  normal:{name:'Normal',bg:'#0d1d16',grass:'#35a05a',line:'#ffffff',text:'#ffffff'},
  chalk:{name:'Chalkboard',bg:'#3a2a1c',grass:'#1f4034',line:'#eceee2',text:'#f1f1e8'},
  white:{name:'Whiteboard',bg:'#9aa0a8',grass:'#fdfdfb',line:'#2c3e63',text:'#15171c'},
  plan:{name:'Plan board',bg:'#5b3a1e',grass:'#d9b27c',line:'#3b2412',text:'#2a190b'},
  blueprint:{name:'Blueprint',bg:'#06233f',grass:'#0e4a84',line:'#cfe6ff',text:'#ffffff'}
};
function createFlat(cv,redraw){
  const c=cv.getContext('2d'),logos={};let k=1,ox=0,oy=0,drawn=[];
  const logo=t=>{if(!(t in logos)){logos[t]=null;loadLogo(t).then(i=>{logos[t]=i;redraw()})}return logos[t]};
  const X=x=>ox+x*k,Y=z=>oy+z*k;
  const line=(a,b,col,w,dash=[])=>{c.strokeStyle=col;c.lineWidth=w*k;c.setLineDash(dash.map(d=>d*k));c.beginPath();c.moveTo(X(a[0]),Y(a[1]));c.lineTo(X(b[0]),Y(b[1]));c.stroke();c.setLineDash([])};
  const circle=(x,z,r,fill,stroke,w=.25)=>{c.beginPath();c.arc(X(x),Y(z),r*k,0,7);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=w*k;c.stroke()}};
  return {
    draw(theme,{players,ball,trails,passes,offside}){
      const T=THEMES[theme]||THEMES.normal,w=cv.clientWidth,h=cv.clientHeight,d=Math.min(devicePixelRatio,2);cv.width=w*d;cv.height=h*d;c.setTransform(d,0,0,d,0,0);
      k=Math.min((w-12)/111,(h-64)/72);ox=w/2;oy=h/2+24;
      c.fillStyle=T.bg;c.fillRect(0,0,w,h);c.fillStyle=T.grass;c.fillRect(X(-55),Y(-36),110*k,72*k);
      const rect=(x,z,a,b)=>{c.strokeStyle=T.line;c.lineWidth=.25*k;c.strokeRect(X(x),Y(z),a*k,b*k)};
      rect(-52.5,-34,105,68);line([0,-34],[0,34],T.line,.25);circle(0,0,9.15,null,T.line);
      for(const s of [-1,1]){rect(s>0?36:-52.5,-20.16,16.5,40.32);rect(s>0?47:-52.5,-9.16,5.5,18.32);rect(s>0?52.5:-54.7,-3.66,2.2,7.32);circle(41.5*s,0,.35,T.line)}
      c.lineCap='round';
      for(const t of trails){c.globalAlpha=.6;for(let i=1;i<t.length;i++)line(t[i-1],t[i],t[i][3],.5+1.2*Math.min(1,t[i][2]/9));c.globalAlpha=1}
      for(const [x1,z1,x2,z2] of passes)line([x1,z1],[x2,z2],T.line,.3,[1.2,.8]);
      if(offside!=null)line([offside,-34],[offside,34],'#ffd21f',.45);
      drawn=players;
      for(const p of players){circle(p.x,p.z,1.7,p.keeper?'#f4d03f':'#fff',COLORS[p.team],.55);if(p.mark)circle(p.x,p.z,2.5,null,'#b6f23a',.45);
        const img=logo(p.team);if(img)drawLogo(c,img,X(p.x),Y(p.z),2.7*k);
        c.font=`700 ${Math.max(9,1.5*k)}px Saira,sans-serif`;c.textAlign='center';c.textBaseline='top';c.lineWidth=3;c.lineJoin='round';c.strokeStyle=T.grass;c.fillStyle=T.text;c.strokeText(p.label,X(p.x),Y(p.z+2.1));c.fillText(p.label,X(p.x),Y(p.z+2.1))}
      if(ball)circle(ball[0],ball[1],.8,'#fff','#111',.3);
    },
    hit(e){const b=cv.getBoundingClientRect(),x=(e.clientX-b.left-ox)/k,z=(e.clientY-b.top-oy)/k;return drawn.find(p=>Math.hypot(p.x-x,p.z-z)<2.6)?.id??null}
  };
}
