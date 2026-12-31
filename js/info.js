// The pre-match show: full-screen graphics that play one after another.
function createInfo({match,fullName,opening}){
  const button=$('#infobtn');
  const root=document.createElement('div');root.id='info';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-label','Match info');
  root.innerHTML='<div class="ibar"><a class="logo" href="index.html"><img src="logo.svg" alt="" width="40" height="40">Match info</a><span id="icount"></span><button id="iprev" aria-label="Previous">◀</button><button id="ipause">Pause</button><button id="inext" aria-label="Next">▶</button><button id="iclose">Close</button></div><div id="ibar"><i></i></div><div id="ibody"></div>';
  const curtain=document.createElement('div');curtain.id='infowipe';curtain.className='wipe';curtain.hidden=true;curtain.innerHTML='<div><img src="logo.svg" alt=""><b>Match info</b></div>';
  curtain.style.inset='0';document.body.append(root,curtain);
  const body=root.querySelector('#ibody'),still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let loaded=null,raf,at=0,shown=0,then=0,paused=still,busy=false,slides=[];

  const rink=pitch=>`<rect x="-55" y="-36" width="110" height="72" fill="#2f8f4e"/><g fill="none" stroke="#fff" stroke-width=".35"><rect x="-52.5" y="-34" width="105" height="68"/><path d="M0-34V34"/><circle r="9.15"/><path d="M36-20.16H52.5V20.16H36ZM-36-20.16H-52.5V20.16H-36ZM47-9.16H52.5V9.16H47ZM-47-9.16H-52.5V9.16H-47Z"/><path d="M52.5-3.66h2.2v7.32h-2.2M-52.5-3.66h-2.2v7.32h2.2"/></g>`;
  const svg=(inner,label)=>`<svg viewBox="-56 -37 112 74" aria-label="${label}">${rink()}${inner}</svg>`;
  function heat(cells){
    const K=6,cv=document.createElement('canvas');cv.width=105*K;cv.height=68*K;const c=cv.getContext('2d'),max=Math.max(1,...Object.values(cells));
    for(const [k,n] of Object.entries(cells).sort((a,b)=>a[1]-b[1])){const [i,j]=k.split(',').map(Number),x=(i*3+1.5)*K,y=(j*3+1.5)*K,w=Math.sqrt(n/max),g=c.createRadialGradient(x,y,0,x,y,6*K),hue=55-55*w;
      g.addColorStop(0,`hsla(${hue},95%,50%,${.1+.75*w})`);g.addColorStop(1,`hsla(${hue},95%,50%,0)`);c.fillStyle=g;c.fillRect(x-6*K,y-6*K,12*K,12*K)}
    return `<image href="${cv.toDataURL()}" x="-52.5" y="-34" width="105" height="68"/>`;
  }
  const shots=list=>list.map(([x,y,k])=>k==='goal'?`<circle cx="${x}" cy="${y}" r="2" fill="#ffd21f" stroke="#0d2418" stroke-width=".6"/>`:k==='save'?`<circle cx="${x}" cy="${y}" r="1.4" fill="#3fd0c9" stroke="#0d2418" stroke-width=".4"/>`:`<path d="M${x-1.1} ${y-1.1}l2.2 2.2m0-2.2l-2.2 2.2" stroke="#fff" stroke-width=".5"/>`).join('');
  async function build(){
    const matches=await load('data/matches.json'),ps=match.players;
    const card=m=>{const r=m.score.home>m.score.away?'W':m.score.home<m.score.away?'L':'D';return `<span class="${r}"><b>${m.score.home} – ${m.score.away}</b>Sample match ${m.id}<br>Home v Away</span>`};
    let html=`<section class="title" data-wipe><p>Match preview</p><div class="versus">${logoTag('home',260)}<b>Home <small>v</small> Away</b>${logoTag('away',260)}</div><p>Sample match ${match.id}</p></section>
      <section data-wipe><h2>Results in this data set</h2><div class="form">${matches.map(card).join('')}</div><p class="key" style="text-align:center">The data is anonymised: no dates, names, coaches or referees. The two matches may not involve the same players.</p></section>`;
    for(const team of ['home','away']){
      const squad=ps.filter(p=>p.team===team);
      html+=`<section data-wipe style="--c:${COLORS[team]}"><h2>${logoTag(team,70)} ${TEAM[team]} average positions</h2><div class="pitchbig">${svg(squad.filter(p=>p.minutes>=45).map(p=>`<g transform="translate(${p.avg[0]} ${p.avg[1]})"><circle r="2.8" fill="${p.keeper?'#f4d03f':COLORS[team]}" stroke="#fff" stroke-width=".5"/><text y="1" text-anchor="middle" font-size="2.9" font-weight="700" fill="${p.keeper?'#111':'#fff'}">${p.num}</text></g>`).join(''),'Average positions')}</div><p class="key" style="text-align:center">Where each player spent the match on average, attacking to the right. Players with 45 minutes or more.</p></section>`;
      html+=squad.sort((a,b)=>a.num-b.num).map(p=>`<section style="--c:${COLORS[team]}"><div class="phead">${logoTag(team,150)}<div><div class="big-name">${esc(fullName(p.id)||`Player ${p.num}`)}</div><p>#${p.num} · ${TEAM[team]}${p.keeper?' · Goalkeeper':''}</p>
        <h3>Goals this match: ${p.goals}</h3></div></div><div class="form"><span><b>${p.minutes}′</b>played</span><span><b>${p.dist} km</b>covered</span><span><b>${p.top} km/h</b>top speed</span><span><b>${p.shots.length}</b>shots</span><span><b>${p.passes}</b>passes</span></div>
        <div class="maps"><div><h3>Shot map</h3>${svg(shots(p.shots),'Shot map')}<p class="key">Gold: goal. Teal: saved. ×: off target or blocked.</p></div><div><h3>Heatmap, whole match</h3>${svg(heat(p.heat),'Heatmap')}<p class="key">Tracked position, five times a second, attacking to the right.</p></div></div></section>`).join('');
    }
    return html;
  }

  const seconds=el=>el.classList.contains("title")?6:el.querySelector(".phead")?8:el.querySelector(".pitchbig")?9:6;
  const label=()=>root.querySelector('#ipause').textContent=paused?'Play':'Pause';
  function show(i){
    at=(i+slides.length)%slides.length;shown=0;slides.forEach((el,j)=>el.classList.toggle('on',j===at));
    slides[at].scrollTop=0;root.querySelector('#icount').textContent=`${at+1} / ${slides.length}`;
  }
  // Section openers get the logo sweep; player graphics just slide in.
  function go(i){if(busy||!slides.length)return;const next=slides[(i+slides.length)%slides.length];if(next.hasAttribute('data-wipe'))sweep(()=>show(i));else show(i)}
  function play(now){
    const step=Math.min(100,now-then);then=now;
    if(!paused&&!busy&&slides.length){shown+=step;const length=seconds(slides[at])*1000;root.querySelector('#ibar i').style.width=Math.min(100,shown/length*100)+'%';if(shown>=length)go(at+1)}
    raf=requestAnimationFrame(play);
  }
  const start=()=>{slides=[...body.querySelectorAll('section')];show(0)};
  function sweep(cut){
    busy=true;curtain.hidden=false;const at=x=>`translateX(${x}%) skewX(-12deg)`;
    curtain.firstElementChild.animate(still?[{opacity:0,transform:at(0)},{opacity:1,transform:at(0),offset:.4},{opacity:0,transform:at(0)}]:[{transform:at(-130)},{transform:at(0),offset:.38},{transform:at(0),offset:.62},{transform:at(130)}],{duration:1100,easing:'ease-in-out'});
    setTimeout(cut,500);setTimeout(()=>{curtain.hidden=true;busy=false},1100);
  }
  function open(){
    if(busy||!root.hidden)return;opening();
    sweep(()=>{
      root.hidden=false;document.body.style.overflow='hidden';then=performance.now();label();root.querySelector('#iclose').focus();raf=requestAnimationFrame(play);
      if(loaded){if(slides.length)show(0);return}
      slides=[];body.innerHTML='<section class="on"><h2>Loading match info…</h2></section>';
      loaded=build().then(html=>{body.innerHTML=html;start()},e=>{loaded=null;body.innerHTML=`<section class="on"><p>${esc(help(e))}</p></section>`});
    });
  }
  function close(){if(busy||root.hidden)return;sweep(()=>{root.hidden=true;document.body.style.overflow='';cancelAnimationFrame(raf);button.focus()})}
  button.onclick=open;root.querySelector('#iclose').onclick=close;
  const toggle=()=>{paused=!paused;label()};
  root.querySelector('#ipause').onclick=toggle;root.querySelector('#iprev').onclick=()=>go(at-1);root.querySelector('#inext').onclick=()=>go(at+1);
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||/INPUT|SELECT/.test(e.target.tagName))return;
    if(e.key==='i'){root.hidden?open():close();return}
    if(root.hidden)return;
    if(e.key==='Escape')close();else if(e.key==='ArrowRight')go(at+1);else if(e.key==='ArrowLeft')go(at-1);else if(e.key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();toggle()}
  });
}
