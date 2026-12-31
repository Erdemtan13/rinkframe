// The pre-match show: full-screen graphics that play one after another, like a TV build-up.
function createInfo({G,pbp,home,away,opening}){
  const button=$('#infobtn');
  const root=document.createElement('div');root.id='info';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-label',t('info.matchInfo'));
  root.innerHTML=`<div class="ibar"><a class="logo" href="index.html"><img src="logo.svg" alt="" width="40" height="40">${esc(t('info.matchInfo'))}</a><span id="icount"></span><button id="iprev" aria-label="${esc(t('info.previous'))}">◀</button><button id="ipause">${esc(t('controls.pause'))}</button><button id="inext" aria-label="${esc(t('info.next'))}">▶</button><button id="iclose">${esc(t('info.close'))}</button></div><div id="ibar"><i></i></div><div id="ibody"></div>`;
  const curtain=document.createElement('div');curtain.id='infowipe';curtain.className='wipe';curtain.hidden=true;curtain.innerHTML=`<div><img src="logo.svg" alt=""><b>${esc(t('info.matchInfo'))}</b></div>`;
  curtain.style.inset='0';document.body.append(root,curtain);
  const body=root.querySelector('#ibody'),still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let loaded=null,raf,at=0,shown=0,then=0,paused=still,busy=false,slides=[];

  const name=v=>esc(v?.default??'');
  const day=d=>new Date(d+'T12:00:00Z').toLocaleDateString(I18N.lang,{day:'numeric',month:'short',timeZone:'UTC'});
  // The last five finished games for a team, up to and including this one, newest first.
  async function form(team){
    const season=G.season||(y=>`${y}${y+1}`)(+gameId.slice(0,4));
    const {games=[]}=await api(`api/club-schedule-season/${team}/${season}`);
    return games.filter(g=>['OFF','FINAL'].includes(g.gameState)&&g.gameType>1&&g.gameDate<=G.gameDate).sort((a,b)=>b.gameDate.localeCompare(a.gameDate)).slice(0,5).map(g=>{
      const isHome=g.homeTeam.abbrev===team,us=isHome?g.homeTeam:g.awayTeam,them=isHome?g.awayTeam:g.homeTeam,late=['OT','SO'].includes(g.gameOutcome?.lastPeriodType);
      return{id:g.id,date:g.gameDate,opp:them.abbrev,at:isHome?t('info.vs'):t('info.at'),score:`${us.score} – ${them.score}`,result:us.score>them.score?t('info.resultWin'):late&&g.gameType===2?t('info.resultOvertimeLoss'):t('info.resultLoss')};
    });
  }
  const chips=(games,extra=()=>'')=>`<div class="form">${games.map(g=>`<span class="${g.result}"><b>${g.result} ${g.score}</b>${day(g.date)} ${g.at} ${esc(g.opp)}${extra(g)}</span>`).join('')||`<p>${esc(t('info.formNone'))}</p>`}</div>`;

  // Everything a player did in those games, turned so their team always attacks to the right.
  function record(player,games,plays){
    const out={shots:[],by:{}};
    for(const g of games){const data=plays[g.id],me=data?.rosterSpots?.find(p=>p.playerId===player.playerId);if(!me)continue;
      const tally=out.by[g.id]={goals:0,saves:0,against:0},isHome=me.teamId===data.homeTeam.id,id=player.playerId,goalie=player.positionCode==='G';
      for(const e of data.plays){const d=e.details;if(!d||d.xCoord==null||e.periodDescriptor.periodType==='SO')continue;
        const faced=goalie&&d.goalieInNetId===id,shot=d.shootingPlayerId===id||d.scoringPlayerId===id,goal=e.typeDescKey==='goal';
        // Goalie plots show the shots coming at them, so use the shooter's direction.
        const flip=attacking(e,faced?!isHome:isHome),x=d.xCoord*flip,y=d.yCoord*flip;
        if(!shot&&!faced)continue;
        const kind=goal?'goal':e.typeDescKey==='shot-on-goal'?'save':e.typeDescKey==='missed-shot'||e.typeDescKey==='blocked-shot'?'miss':null;
        if(!kind||!(goalie?faced&&kind!=='miss':shot))continue;
        out.shots.push([x,y,kind]);if(kind==='goal')tally[goalie?'against':'goals']++;if(goalie&&kind==='save')tally.saves++;
      }
    }
    return out;
  }
  // Every tracked position, ten a second, for the seconds around each goal. Turned so the player's team attacks right.
  async function positions(plays,progress){
    const goals=Object.values(plays).flatMap(d=>(d?.plays||[]).filter(e=>e.typeDescKey==='goal'&&e.pptReplayUrl).map(e=>({e,data:d})));
    const who={};let next=0,done=0,loadedGoals=0;
    async function worker(){while(next<goals.length){const{e,data}=goals[next++];
      try{const frames=await api(e.pptReplayUrl.slice(e.pptReplayUrl.indexOf('/sprites/')+1));
        const teams=Object.fromEntries(data.rosterSpots.map(p=>[p.playerId,p.teamId]));
        // The end the puck finishes at is the end the scoring team was attacking.
        const puck=frames.map(f=>f.onIce['1']).filter(o=>o?.x!=null),deep=puck.filter(o=>Math.abs(o.x/12-100)>=86),end=Math.sign((deep.at(-1)||puck.at(-1)).x/12-100)||1;
        for(const f of frames)for(const o of Object.values(f.onIce)){if(!o.playerId||o.x==null)continue;
          const dir=teams[o.playerId]===e.details.eventOwnerTeamId?end:-end;(who[o.playerId]||=[]).push([(o.x/12-100)*dir,-(o.y/12-42.5)*dir])}
        loadedGoals++;
      }catch{}
      progress(++done,goals.length)}}
    await Promise.all(Array.from({length:6},worker));
    return{who,goals:loadedGoals,total:goals.length};
  }
  // Time spent in each patch of ice: yellow is a little, red is the most.
  function heatImage(spots){
    const S=4,cv=document.createElement('canvas');cv.width=200*S;cv.height=85*S;const c=cv.getContext('2d'),cells=new Map();
    for(const [x,y] of spots){const k=`${Math.round(x/3)},${Math.round(y/3)}`;cells.set(k,(cells.get(k)||0)+1)}
    const max=Math.max(1,...cells.values());
    for(const [k,n] of [...cells].sort((a,b)=>a[1]-b[1])){const[i,j]=k.split(',').map(Number),px=(i*3+100)*S,py=(42.5-j*3)*S,w=Math.sqrt(n/max),g=c.createRadialGradient(px,py,0,px,py,6*S),hue=55-55*w;
      g.addColorStop(0,`hsla(${hue},95%,50%,${.25+.6*w})`);g.addColorStop(1,`hsla(${hue},95%,50%,0)`);c.fillStyle=g;c.fillRect(px-6*S,py-6*S,12*S,12*S)}
    return cv.toDataURL();
  }
  const rink=(half)=>`<rect x="${half?0:-100}" y="-42.5" width="${half?100:200}" height="85" rx="${half?14:28}" fill="#eef6ff"/>`+
    `<path d="M0 -42.5V42.5" stroke="#c8102e" stroke-width="1"/><path d="M25 -42.5V42.5${half?'':'M-25 -42.5V42.5'}" stroke="#1d50a2" stroke-width="1"/><path d="M89 -36V36${half?'':'M-89 -36V36'}" stroke="#c8102e" stroke-width=".4"/>`+
    (half?[-22,22]:[-22,22]).map(y=>[69,...(half?[]:[-69])].map(x=>`<circle cx="${x}" cy="${y}" r="15" fill="none" stroke="#c8102e" stroke-width=".4"/>`).join('')).join('')+
    (half?[1]:[1,-1]).map(s=>`<path d="M${89*s} -6A6 6 0 0 ${s>0?0:1} ${89*s} 6Z" fill="#8ecbff"/><g transform="translate(${89*s} 0) scale(${s} 1)"><path d="M0 -3H3.5Q5 0 3.5 3H0" fill="#fff"/><path d="M1 -3V3M2 -3V3M3 -3V3M0 -1.5H4M0 0H4.3M0 1.5H4" stroke="#8d99ad" stroke-width=".2"/><path d="M0 -3H3.5Q5 0 3.5 3H0" fill="none" stroke="#8d99ad" stroke-width=".5"/><path d="M0 -3V3" stroke="#d4152f" stroke-width="1.1" stroke-linecap="round"/></g>`).join('');
  // Canvas y grows downwards, so rink y is negated.
  const shotMap=shots=>`<svg viewBox="-1 -44 102 88" aria-label="${esc(t('info.shotMapAria'))}">${rink(true)}${[...shots].sort((a,b)=>(a[2]==='goal')-(b[2]==='goal')).map(([x,y,k])=>k==='goal'?`<circle cx="${x}" cy="${-y}" r="2.4" fill="#ffb238" stroke="#17122b" stroke-width=".8"/>`:k==='save'?`<circle cx="${x}" cy="${-y}" r="1.7" fill="#3fa9e0" stroke="#17122b" stroke-width=".4"/>`:`<path d="M${x-1.3} ${-y-1.3}l2.6 2.6m0 -2.6l-2.6 2.6" stroke="#6b6480" stroke-width=".6"/>`).join('')}</svg>`;
  const heatMap=spots=>`<svg viewBox="-101 -44 202 88" aria-label="${esc(t('info.heatMapAria'))}">${rink(false)}${spots.length?`<image href="${heatImage(spots)}" x="-100" y="-42.5" width="200" height="85"/>`:''}</svg>`;

  function profile(p,team,games,plays,track){
    const r=record(p,games,plays),goalie=p.positionCode==='G',played=games.filter(g=>r.by[g.id]),latest=played[0],full=`${name(p.firstName)} ${name(p.lastName)}`;
    const line=g=>{const rec=r.by[g.id];return !rec?`<br>${esc(t('info.didNotDress'))}`:goalie?`<br>${esc(t('info.goalieLine',{saves:rec.saves,against:rec.against}))}`:`<br>${esc(t('info.goalsLine',{goals:rec.goals}))}`};
    const kinds=k=>r.shots.filter(s=>s[2]===k).length,spots=track.who[p.playerId]||[];
    return `<section style="--c:${COLORS[team]||'#888'}"><div class="phead"><img class="mug" src="${esc(p.headshot)}" alt="${full}" loading="lazy" onerror="this.src='logo.svg'"><div>${logoTag(team,70)}<div class="big-name">${full}</div><p>${esc(t('info.playerLine',{number:p.sweaterNumber,position:{C:t('position.centre'),L:t('position.leftWing'),R:t('position.rightWing'),D:t('position.defence'),G:t('position.goalie')}[p.positionCode]||p.positionCode,team}))}</p>
      <h3>${esc(latest?goalie?t('info.lastMatchGoalie',{saves:r.by[latest.id].saves,against:r.by[latest.id].against}):t('info.goalsLastMatch',{goals:r.by[latest.id].goals}):t('info.noRecentMatches'))}</h3></div></div>
      ${chips(games,line)}
      <div class="maps"><div><h3>${esc(t(goalie?'info.shotsFaced':'info.shotMap'))}</h3>${shotMap(r.shots)}<p class="key">${esc(t('info.shotKey',{goals:kinds('goal'),saves:kinds('save')}))}${goalie?'':esc(t('info.shotKeyMiss',{misses:kinds('miss')}))}</p></div>
      <div><h3>${esc(t('info.heatmapTitle',{count:played.length}))}</h3>${heatMap(spots)}<p class="key">${esc(spots.length?t('info.heatmapWhere',{seconds:(spots.length/10).toFixed(0)}):t('info.heatmapNone'))} ${esc(t('info.trackingNote',{loaded:track.goals,total:track.total}))}</p></div></div></section>`;
  }

  // The dressed players by position. The NHL feeds used here don't give the starting lines.
  function squad(team,players){
    const row=(title,codes)=>{const list=players.filter(p=>codes.includes(p.positionCode));return !list.length?'':`<h3>${title}</h3><div class="squad">${list.map((p,i)=>`<figure style="--d:${i*60}ms"><img src="${esc(p.headshot)}" alt="" onerror="this.src='logo.svg'"><figcaption><b>${p.sweaterNumber}</b> ${name(p.lastName)}</figcaption></figure>`).join('')}</div>`};
    return `<section data-wipe style="--c:${COLORS[team]||'#888'}"><h2>${logoTag(team,70)} ${esc(t('info.squad',{team}))}</h2>${row(t('info.forwards'),['L','C','R'])}${row(t('info.defence'),['D'])}${row(t('info.goalies'),['G'])}</section>`;
  }
  async function build(){
    const [rail,homeForm,awayForm]=await Promise.all([api(`api/gamecenter/${gameId}/right-rail`).catch(()=>({})),form(home).catch(()=>[]),form(away).catch(()=>[])]);
    const plays={[gameId]:pbp};
    await Promise.all([...new Set([...homeForm,...awayForm].map(g=>g.id))].filter(id=>!plays[id]).map(async id=>plays[id]=await api(`api/gamecenter/${id}/play-by-play`).catch(()=>null)));
    const track=await positions(plays,(n,of)=>{body.innerHTML=`<section><h2>${esc(t('info.loadingTracking',{done:n,total:of}))}</h2></section>`});
    const info=rail.gameInfo||{},people=(list,role)=>(list||[]).map(o=>`<p>${role}<b>${name(o.fullName||o)}</b>${o.sweaterNumber?'#'+o.sweaterNumber:''}</p>`).join('');
    const sides=[[away,info.awayTeam,awayForm,pbp.awayTeam?.id],[home,info.homeTeam,homeForm,pbp.homeTeam?.id]];
    let html=`<section class="title" data-wipe><p>${esc(t('info.matchPreview'))}</p><div class="versus">${logoTag(away,260)}<b>${esc(away)} <small>${esc(t('info.at'))}</small> ${esc(home)}</b>${logoTag(home,260)}</div><p>${esc(G.gameDate)} ${name(G.venue)}</p></section>
      <section data-wipe><h2>${esc(t('info.officials'))}</h2><div class="people">${people(info.referees,t('info.referee'))+people(info.linesmen,t('info.linesman'))||`<p>${esc(t('info.notPublishedGame'))}</p>`}</div></section>
      <section><h2>${esc(t('info.coaches'))}</h2><div class="people">${sides.map(([team,s])=>`<p>${logoTag(team,40)} ${esc(t('info.headCoach',{team}))}<b>${name(s?.headCoach)||esc(t('info.notPublished'))}</b></p>`).join('')}</div></section>
      ${sides.map(([team,,games])=>`<section><h2>${logoTag(team,70)} ${esc(t('info.lastMatches',{team,count:games.length}))}</h2>${chips(games)}</section>`).join('')}`;
    for(const [team,,games,teamId] of sides){
      const players=(pbp.rosterSpots||[]).filter(p=>p.teamId===teamId).sort((a,b)=>a.sweaterNumber-b.sweaterNumber);
      html+=squad(team,players)+players.map(p=>profile(p,team,games,plays,track)).join('');
    }
    return html;
  }

  const seconds=el=>el.classList.contains('title')?6:el.querySelector('.phead')?8:el.querySelector('.squad')?9:6;
  const label=()=>root.querySelector('#ipause').textContent=t(paused?'controls.play':'controls.pause');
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
      slides=[];body.innerHTML=`<section class="on"><h2>${esc(t('info.loading'))}</h2></section>`;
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
